import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/format";

const HOUR = 3_600_000;

/**
 * Gera lembretes de tarefas e compromissos. Cada fato tem uma chave única
 * (dedupe_key), então rodar várias vezes nunca duplica a notificação.
 */
export async function runReminders(ownerId: string) {
  const admin = createAdminClient();
  const now = Date.now();
  const in24h = new Date(now + 24 * HOUR).toISOString();
  const nowIso = new Date(now).toISOString();

  const [{ data: tasks }, { data: events }] = await Promise.all([
    admin
      .from("tasks")
      .select("id, title, due_at, client_id")
      .eq("owner_id", ownerId)
      .eq("done", false)
      .not("due_at", "is", null)
      .lte("due_at", in24h),
    admin
      .from("calendar_events")
      .select("id, title, starts_at, kind")
      .eq("owner_id", ownerId)
      .neq("status", "cancelled")
      .gte("starts_at", nowIso)
      .lte("starts_at", in24h),
  ]);

  const rows = [
    ...(tasks ?? []).map((t) => {
      const overdue = new Date(t.due_at!).getTime() < now;
      return {
        owner_id: ownerId,
        type: "reminder",
        title: overdue ? `Tarefa atrasada: ${t.title}` : `Tarefa vence em breve: ${t.title}`,
        body: `Prazo: ${formatDate(t.due_at!, true)}`,
        link: `/app/tarefas/${t.id}`,
        dedupe_key: `${overdue ? "task-overdue" : "task-soon"}:${t.id}:${t.due_at}`,
      };
    }),
    ...(events ?? []).map((e) => ({
      owner_id: ownerId,
      type: "reminder",
      title: `Compromisso próximo: ${e.title}`,
      body: formatDate(e.starts_at, true),
      link: `/app/agenda/evento?id=${e.id}`,
      dedupe_key: `event-soon:${e.id}:${e.starts_at}`,
    })),
  ];
  if (!rows.length) return 0;

  const { data, error } = await admin
    .from("notifications")
    .upsert(rows, { onConflict: "owner_id,dedupe_key", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(`Lembretes: ${error.message}`);
  return data?.length ?? 0;
}
