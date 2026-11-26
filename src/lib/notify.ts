import { createAdminClient } from "@/lib/supabase/admin";

type Notice = { title: string; body?: string; link?: string; type?: "feedback" | "integration" | "system" };

// Notificação interna sempre; e-mail via Resend quando RESEND_API_KEY estiver configurada.
export async function notifyOwner(ownerId: string, notice: Notice) {
  const admin = createAdminClient();
  await admin.from("notifications").insert({
    owner_id: ownerId,
    type: notice.type ?? "feedback",
    title: notice.title,
    body: notice.body ?? null,
    link: notice.link ?? null,
  });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    const { data } = await admin.auth.admin.getUserById(ownerId);
    const to = data.user?.email;
    if (!to) return;
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "cais <onboarding@resend.dev>",
        to,
        subject: notice.title,
        html: `<p>${escape(notice.body ?? notice.title)}</p>${notice.link ? `<p><a href="${site}${notice.link}">Abrir na plataforma</a></p>` : ""}`,
      }),
    });
    if (!res.ok) console.error("[resend]", res.status, await res.text());
  } catch (e) {
    console.error("[resend]", e);
  }
}
