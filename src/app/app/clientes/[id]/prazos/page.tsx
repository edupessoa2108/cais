import { Suspense } from "react";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { getClient } from "@/lib/data";
import { TaskPanel } from "@/components/task-panel";
import { formatDate } from "@/lib/format";
import { daysAgoIso } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { EVENT_KIND_LABEL, EVENT_KIND_STYLE, type CalendarEvent } from "@/lib/types";

// Agenda + tarefas do cliente no mesmo lugar.
async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getClient(id);
  const { data: events } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("client_id", id)
    .gte("ends_at", daysAgoIso(7))
    .order("starts_at")
    .limit(30)
    .returns<CalendarEvent[]>();

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Agenda do cliente</h2>
          <div className="flex gap-2">
            <Link href={`/app/agenda/evento?cliente=${id}`} className="flex items-center gap-1.5 rounded-lg bg-sunset px-3 py-1.5 text-sm font-medium text-white">
              <CalendarPlus className="size-4" /> Agendar captação
            </Link>
            <Link href={`/app/agenda/evento?cliente=${id}&tipo=delivery`} className="rounded-lg border px-3 py-1.5 text-sm hover:bg-muted">
              Data de entrega
            </Link>
          </div>
        </div>
        {!events?.length ? (
          <p className="text-sm text-muted-foreground">Nenhum compromisso recente ou futuro.</p>
        ) : (
          <ul className="space-y-2">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/app/agenda/evento?id=${e.id}`} className={cn("flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-sm", EVENT_KIND_STYLE[e.kind])}>
                  <span className="font-medium">{e.title}</span>
                  <span className="text-xs">
                    {EVENT_KIND_LABEL[e.kind]} · {formatDate(e.starts_at, !e.all_day)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <TaskPanel filter={{ client_id: id }} title="Tarefas e pendências" />
    </div>
  );
}

export default function DeadlinesPage({ params }: PageProps<"/app/clientes/[id]/prazos">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <Content params={params} />
    </Suspense>
  );
}
