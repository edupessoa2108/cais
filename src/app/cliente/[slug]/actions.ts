"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyOwner } from "@/lib/notify";
import { checkPassword, portalCookie, sessionFingerprint, sign } from "@/lib/portal";
import { getPortalClient, hasPortalAccess } from "@/lib/portal-data";

export type FeedbackState = { ok?: string; error?: string } | null;

const feedbackSchema = z
  .object({
    kind: z.enum(["comment", "approved", "changes_requested"]),
    message: z.string().trim().max(5000),
    author_name: z.string().trim().max(120),
  })
  .refine((d) => d.kind === "approved" || d.message.length > 0, { message: "Escreva sua mensagem." });

const NEXT_STATUS = { approved: "approved", changes_requested: "changes_requested" } as const;

// Feedback do cliente: valida acesso ao portal e o vínculo do arquivo antes de gravar.
export async function submitFeedback(slug: string, fileId: string, _: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const parsed = feedbackSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!z.uuid().safeParse(fileId).success) return { error: "Arquivo inválido." };

  const client = await getPortalClient(slug);
  if (!client || !(await hasPortalAccess(client))) return { error: "Acesso expirado. Recarregue a página." };

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("media_files")
    .select("id, name, project_id, client_id, version, visible, status, projects!inner(title, published)")
    .eq("id", fileId)
    .eq("client_id", client.id)
    .maybeSingle<{
      id: string;
      name: string;
      project_id: string;
      client_id: string;
      version: number;
      visible: boolean;
      status: string;
      projects: { title: string; published: boolean };
    }>();
  if (!file?.visible || file.status !== "active" || !file.projects.published) return { error: "Arquivo indisponível." };

  // Freio simples contra envio em massa.
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await admin
    .from("feedbacks")
    .select("id", { count: "exact", head: true })
    .eq("file_id", fileId)
    .eq("author_role", "client")
    .gte("created_at", since);
  if ((count ?? 0) >= 30) return { error: "Muitas mensagens em pouco tempo. Tente mais tarde." };

  const { kind, message, author_name } = parsed.data;
  const { error } = await admin.from("feedbacks").insert({
    owner_id: client.owner_id,
    client_id: client.id,
    project_id: file.project_id,
    file_id: file.id,
    kind,
    message: message || null,
    author_name: author_name || null,
    author_role: "client",
    version: file.version,
  });
  if (error) return { error: "Não foi possível enviar. Tente de novo." };

  if (kind !== "comment") await admin.from("media_files").update({ review_status: NEXT_STATUS[kind] }).eq("id", file.id);

  const who = author_name || client.name;
  const title =
    kind === "approved" ? `${who} aprovou um material` : kind === "changes_requested" ? `${who} pediu ajustes` : `Novo comentário de ${who}`;
  await notifyOwner(client.owner_id, {
    title,
    body: `${file.projects.title} · ${file.name}${message ? `: "${message.slice(0, 300)}"` : ""}`,
    link: `/app/clientes/${client.id}/entregas/${file.project_id}`,
  });

  revalidatePath(`/cliente/${slug}`, "layout");
  return { ok: kind === "approved" ? "Material aprovado. Obrigado!" : "Mensagem enviada ao profissional." };
}

export type UnlockState = { error: string } | null;

export async function unlockPortal(slug: string, _: UnlockState, formData: FormData): Promise<UnlockState> {
  const password = String(formData.get("password") ?? "");
  const client = await getPortalClient(slug);
  if (!client?.portal_password_hash) return { error: "Portal indisponível." };

  // Limite de tentativas: 8 erros por origem ou 40 no total em 15 minutos.
  const admin = createAdminClient();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const ipHash = createHash("sha256").update(`${client.id}|${ip}`).digest("base64url");
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data: recent } = await admin
    .from("portal_login_failures")
    .select("ip_hash")
    .eq("client_id", client.id)
    .gte("created_at", since)
    .limit(100);
  if ((recent ?? []).filter((r) => r.ip_hash === ipHash).length >= 8 || (recent?.length ?? 0) >= 40) {
    return { error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };
  }

  if (!password || !(await checkPassword(password, client.portal_password_hash))) {
    await admin.from("portal_login_failures").insert({ client_id: client.id, ip_hash: ipHash });
    await new Promise((r) => setTimeout(r, 800));
    return { error: "Senha incorreta." };
  }

  const maxAge = 30 * 24 * 60 * 60;
  (await cookies()).set(
    portalCookie(client.id),
    sign({ c: client.id, fp: sessionFingerprint(client.portal_slug, client.portal_password_hash) }, maxAge),
    { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge },
  );
  return null;
}
