import { Suspense } from "react";
import Link from "next/link";
import { TaskList } from "@/components/task-list";
import { getClient } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { startOfDayIso, todayKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  CONTRACT_LABEL,
  EVENT_KIND_LABEL,
  EVENT_KIND_STYLE,
  PAYMENT_LABEL,
  PROJECT_STATUS_LABEL,
  RELATIONSHIP_LABEL,
  type CalendarEvent,
  type Note,
  type Project,
  type Task,
} from "@/lib/types";

const PAYMENT_STYLE = { paid: "text-emerald-700", pending: "text-amber-700", overdue: "text-red-700" } as const;
const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client, supabase } = await getClient(id);
  const nowIso = startOfDayIso(todayKey());
  const [{ data: tasks }, { data: checklist }, { data: notes }, { data: events }, { data: projects }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, client_id, title, due_at, priority, done")
      .eq("client_id", id)
      .eq("done", false)
      .order("due_at", { nullsFirst: false })
      .limit(5)
      .returns<Task[]>(),
    supabase.from("client_checklist_items").select("done").eq("client_id", id),
    supabase.from("client_notes").select("id, content, created_at").eq("client_id", id).order("created_at", { ascending: false }).limit(1).returns<Note[]>(),
    supabase.from("calendar_events").select("*").eq("client_id", id).gte("starts_at", nowIso).order("starts_at").limit(4).returns<CalendarEvent[]>(),
    supabase.from("projects").select("id, title, status, delivery_date, published").eq("client_id", id).order("created_at", { ascending: false }).limit(4).returns<Project[]>(),
  ]);
  const total = checklist?.length ?? 0;
  const done = checklist?.filter((i) => i.done).length ?? 0;
  const lastNote = notes?.[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-4">
        <section className="rounded-xl border bg-white p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Próximos compromissos</h2>
            <Link href={`/app/agenda/evento?cliente=${id}`} className="text-sm text-primary hover:underline">
              Agendar
            </Link>
          </div>
          {!events?.length ? (
            <p className="py-2 text-sm text-muted-foreground">Nenhum compromisso agendado.</p>
          ) : (
            <ul className="space-y-1.5">
              {events.map((e) => (
                <li key={e.id}>
                  <Link href={`/app/agenda/evento?id=${e.id}`} className={cn("flex justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-sm", EVENT_KIND_STYLE[e.kind])}>
                    <span className="truncate">{e.title}</span>
                    <span className="shrink-0 text-xs">
                      {EVENT_KIND_LABEL[e.kind]} · {formatDate(e.starts_at, !e.all_day)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border bg-white p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Próximos prazos</h2>
            <Link href={`/app/clientes/${id}/prazos`} className="text-sm text-primary hover:underline">
              Ver todos
            </Link>
          </div>
          <TaskList tasks={tasks ?? []} />
        </section>

        <section className="rounded-xl border bg-white p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Projetos e entregas</h2>
            <Link href={`/app/clientes/${id}/entregas`} className="text-sm text-primary hover:underline">
              Ver todos
            </Link>
          </div>
          {!projects?.length ? (
            <p className="py-2 text-sm text-muted-foreground">Nenhuma entrega criada.</p>
          ) : (
            <ul className="divide-y">
              {projects.map((p) => (
                <li key={p.id}>
                  <Link href={`/app/clientes/${id}/entregas/${p.id}`} className="flex justify-between gap-2 py-2 text-sm hover:text-primary">
                    <span className="truncate">{p.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {PROJECT_STATUS_LABEL[p.status]}
                      {p.published ? " · no portal" : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="space-y-4">
        <Link href={`/app/clientes/${id}/editar`} className="block space-y-2 rounded-xl border bg-white p-4 text-sm hover:shadow-sm">
          <h3 className="font-semibold">Contrato</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-muted-foreground">Status</dt>
            <dd>{RELATIONSHIP_LABEL[client.relationship_status]}</dd>
            <dt className="text-muted-foreground">Tipo</dt>
            <dd>{CONTRACT_LABEL[client.contract_type]}</dd>
            {client.start_date && (
              <>
                <dt className="text-muted-foreground">Início</dt>
                <dd>{formatDate(`${client.start_date}T12:00:00Z`)}</dd>
              </>
            )}
            {client.contract_value != null && (
              <>
                <dt className="text-muted-foreground">Valor</dt>
                <dd>{money(Number(client.contract_value))}</dd>
              </>
            )}
            <dt className="text-muted-foreground">Pagamento</dt>
            <dd className={cn("font-medium", PAYMENT_STYLE[client.payment_status])}>{PAYMENT_LABEL[client.payment_status]}</dd>
            {client.contact_name && (
              <>
                <dt className="text-muted-foreground">Responsável</dt>
                <dd className="truncate">{client.contact_name}</dd>
              </>
            )}
          </dl>
          {client.general_notes && <p className="line-clamp-3 border-t pt-2 text-muted-foreground">{client.general_notes}</p>}
        </Link>

        <Link href={`/app/clientes/${id}/checklist`} className="block rounded-xl border bg-white p-4 hover:shadow-sm">
          <h3 className="text-sm font-semibold">Checklist</h3>
          <p className="font-heading text-3xl font-semibold">
            {done}
            <span className="text-lg text-muted-foreground">/{total}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-success" style={{ width: total ? `${(done / total) * 100}%` : "0%" }} />
          </div>
        </Link>

        <Link href={`/app/clientes/${id}/notas`} className="block rounded-xl border bg-white p-4 hover:shadow-sm">
          <h3 className="text-sm font-semibold">Última anotação (privada)</h3>
          {lastNote ? (
            <>
              <p className="text-xs text-muted-foreground">{formatDate(lastNote.created_at)}</p>
              <p className="mt-1 line-clamp-3 text-sm">{lastNote.content}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma anotação.</p>
          )}
        </Link>
      </div>
    </div>
  );
}

export default function ClientOverviewPage({ params }: PageProps<"/app/clientes/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <Overview params={params} />
    </Suspense>
  );
}
