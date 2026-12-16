import { decrypt, encrypt } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

// Conexão básica (Drive): escopos não sensíveis, sem o aviso de "app não verificado".
export const GOOGLE_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/drive.file",
];
// Agenda: escopo sensível, pedido só quando a pessoa ativa a sincronização na tela de Agenda.
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const STATE_COOKIE = "g_oauth_state";

export class GoogleAuthError extends Error {
  constructor(
    message: string,
    readonly code: "not_connected" | "revoked" | "failed",
  ) {
    super(message);
  }
}

function credentials() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET não configurados.");
  return { id, secret };
}

export function buildAuthUrl(redirectUri: string, state: string, loginHint?: string, withCalendar = false) {
  const params = new URLSearchParams({
    client_id: credentials().id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: [...GOOGLE_SCOPES, ...(withCalendar ? [CALENDAR_SCOPE] : [])].join(" "),
    access_type: "offline",
    prompt: "consent",
    // Só junta permissões antigas quando a Agenda é pedida: senão o Google soma a Agenda já autorizada
    // e mostra o aviso de "app não verificado" mesmo pedindo só o Drive.
    include_granted_scopes: withCalendar ? "true" : "false",
    state,
  });
  if (loginHint) params.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

async function tokenRequest(body: Record<string, string>) {
  const { id, secret } = credentials();
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }),
    cache: "no-store",
  });
  const json = (await res.json()) as TokenResponse;
  return { ok: res.ok, json };
}

export async function exchangeCode(code: string, redirectUri: string) {
  const { ok, json } = await tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (!ok) throw new GoogleAuthError(json.error_description ?? json.error ?? "Falha ao trocar o código.", "failed");
  return json;
}

export async function fetchGoogleEmail(accessToken: string) {
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new GoogleAuthError("Não foi possível ler o e-mail da conta Google.", "failed");
  const { email } = (await res.json()) as { email?: string };
  if (!email) throw new GoogleAuthError("A conta Google não informou o e-mail.", "failed");
  return email;
}

export async function revokeToken(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST",
    cache: "no-store",
  }).catch(() => {});
}

async function markProblem(ownerId: string, status: "error" | "revoked", message: string) {
  const admin = createAdminClient();
  await admin.from("google_connections").update({ status, last_error: message }).eq("owner_id", ownerId);
  await admin.from("notifications").insert({
    owner_id: ownerId,
    type: "integration",
    title: status === "revoked" ? "Google desconectado" : "Problema na conexão com o Google",
    body: message,
    link: "/app/configuracoes",
  });
}

/**
 * Token de curta duração só com as permissões pedidas (ex.: apenas drive.file para o Picker).
 * Usado quando o token vai para o navegador: nunca leva o acesso à Agenda junto.
 */
export async function getScopedAccessToken(ownerId: string, scopes: string[]) {
  await getAccessToken(ownerId); // valida a conexão e atualiza o status
  const { data: conn } = await createAdminClient()
    .from("google_connections")
    .select("refresh_token_enc")
    .eq("owner_id", ownerId)
    .single();
  const { ok, json } = await tokenRequest({
    refresh_token: decrypt(conn!.refresh_token_enc),
    grant_type: "refresh_token",
    scope: scopes.join(" "),
  });
  if (!ok) throw new GoogleAuthError("Não foi possível autorizar o Google Drive agora.", "failed");
  return json.access_token;
}

// Devolve um access token válido, renovando quando faltar menos de 1 minuto.
export async function getAccessToken(ownerId: string) {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("google_connections")
    .select("refresh_token_enc, access_token_enc, access_token_expires_at, status")
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (!conn) throw new GoogleAuthError("Conta Google não conectada.", "not_connected");
  if (conn.status === "revoked") throw new GoogleAuthError("Acesso ao Google revogado. Reconecte a conta.", "revoked");

  const expiresAt = conn.access_token_expires_at ? new Date(conn.access_token_expires_at).getTime() : 0;
  if (conn.access_token_enc && expiresAt - Date.now() > 60_000) return decrypt(conn.access_token_enc);

  const { ok, json } = await tokenRequest({
    refresh_token: decrypt(conn.refresh_token_enc),
    grant_type: "refresh_token",
  });

  if (!ok) {
    const revoked = json.error === "invalid_grant";
    const message = revoked
      ? "O Google recusou a renovação do acesso (revogado ou expirado). Reconecte a conta."
      : `Falha ao renovar o acesso: ${json.error_description ?? json.error ?? "erro desconhecido"}`;
    await markProblem(ownerId, revoked ? "revoked" : "error", message);
    throw new GoogleAuthError(message, revoked ? "revoked" : "failed");
  }

  await admin
    .from("google_connections")
    .update({
      access_token_enc: encrypt(json.access_token),
      access_token_expires_at: new Date(Date.now() + json.expires_in * 1000).toISOString(),
      ...(json.refresh_token ? { refresh_token_enc: encrypt(json.refresh_token) } : {}),
      status: "connected",
      last_error: null,
    })
    .eq("owner_id", ownerId);

  return json.access_token;
}
