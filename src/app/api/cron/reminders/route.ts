import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncCalendar } from "@/lib/google/calendar";
import { runReminders } from "@/lib/reminders";

export const maxDuration = 300;

// Rotina agendada (Vercel Cron): sincroniza agendas e gera lembretes de todos os profissionais.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return new Response("Não autorizado.", { status: 401 });
  }

  const admin = createAdminClient();
  const { data: owners } = await admin.from("profiles").select("id");
  const { data: conns } = await admin.from("google_connections").select("owner_id").eq("status", "connected");
  const connected = new Set((conns ?? []).map((c) => c.owner_id));

  let reminders = 0;
  for (const { id } of owners ?? []) {
    if (connected.has(id)) await syncCalendar(id, { force: true }).catch((e) => console.error("[cron sync]", id, e));
    reminders += await runReminders(id).catch(() => 0);
  }
  return Response.json({ owners: owners?.length ?? 0, reminders });
}
