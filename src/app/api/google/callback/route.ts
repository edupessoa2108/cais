import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";
import { CALENDAR_SCOPE, GOOGLE_SCOPES, STATE_COOKIE, exchangeCode, fetchGoogleEmail, revokeToken } from "@/lib/google/auth";
import { ensureFolder } from "@/lib/google/drive";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const [cookieState, cookieUser, cookieFlag] = (request.cookies.get(STATE_COOKIE)?.value ?? "").split(".");
  const agenda = cookieFlag === "a"; // a pessoa pediu para ativar a Agenda
  const back = (status: string) => {
    const res = NextResponse.redirect(`${origin}${agenda ? "/app/agenda" : "/app/configuracoes"}?google=${status}`);
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/google" });
    return res;
  };

  if (searchParams.get("error")) return back("negado");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(`${origin}/login`);
  const userId = data.claims.sub;

  // Protege contra CSRF: o state precisa bater com o cookie e com o usuário logado.
  const state = searchParams.get("state") ?? "";
  const code = searchParams.get("code");
  if (!code || !cookieState || cookieUser !== userId || !safeEqual(state, cookieState)) return back("invalido");

  try {
    const tokens = await exchangeCode(code, `${origin}/api/google/callback`);
    const granted = new Set(tokens.scope.split(" "));
    const required = agenda ? [...GOOGLE_SCOPES, CALENDAR_SCOPE] : GOOGLE_SCOPES;
    const missing = required.filter((s) => s !== "openid" && !granted.has(s));
    if (missing.length || !tokens.refresh_token) {
      await revokeToken(tokens.access_token);
      return back("permissoes");
    }

    const email = await fetchGoogleEmail(tokens.access_token);
    const admin = createAdminClient();
    const { data: previous } = await admin
      .from("google_connections")
      .select("root_folder_id, google_email")
      .eq("owner_id", userId)
      .maybeSingle();

    // Mesma conta: reaproveita a pasta CLIENTES; conta diferente: cria uma nova.
    const reuse = previous?.google_email === email ? previous.root_folder_id : null;
    const rootFolderId = await ensureFolder(tokens.access_token, reuse, "CLIENTES");

    const { error } = await admin.from("google_connections").upsert({
      owner_id: userId,
      google_email: email,
      scopes: [...granted],
      refresh_token_enc: encrypt(tokens.refresh_token),
      access_token_enc: encrypt(tokens.access_token),
      access_token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      root_folder_id: rootFolderId,
      status: "connected",
      last_error: null,
      connected_at: new Date().toISOString(),
      ...(previous && previous.google_email !== email
        ? { calendar_sync_token: null, calendar_channel_id: null, calendar_channel_resource_id: null }
        : {}),
    });
    if (error) throw new Error(error.message);

    // Teste por código: a mesma conta Google não pode servir a dois testes (várias contas da mesma pessoa).
    const { data: mine } = await admin.from("trial_redemptions").select("id").eq("owner_id", userId).maybeSingle();
    if (mine) {
      const { data: other } = await admin
        .from("trial_redemptions")
        .select("id")
        .eq("google_email", email)
        .neq("id", mine.id)
        .limit(1)
        .maybeSingle();
      if (other) {
        await admin
          .from("subscriptions")
          .update({ trial_ends_at: new Date().toISOString() })
          .eq("owner_id", userId)
          .eq("billing_type", "TRIAL")
          .eq("status", "trialing");
        const res = NextResponse.redirect(`${origin}/assinar?teste=repetido`);
        res.cookies.delete({ name: STATE_COOKIE, path: "/api/google" });
        return res;
      }
      await admin.from("trial_redemptions").update({ google_email: email }).eq("id", mine.id);
    }

    return back("ok");
  } catch (e) {
    console.error("[google/callback]", e);
    return back("erro");
  }
}
