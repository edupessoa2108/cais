import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { eventsBetween, refreshOwner, type AgendaEvent } from "@/lib/agenda-data";
import { addDays, startOfDayIso, timeLabel, todayKey } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { EVENT_KIND_LABEL, EVENT_KIND_STYLE, FEEDBACK_LABEL, PROJECT_STATUS_LABEL, type FeedbackKind, type ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Início" };

type ProjectRow = { id: string; client_id: string; title: string; status: ProjectStatus; delivery_date: string | null; clients: { name: string } | null };
type TaskRow = { id: string; title: string; due_at: string | null; clients: { name: string } | null };
type FeedbackRow = { id: string; kind: FeedbackKind; message: string | null; client_id: string; project_id: string; created_at: string; projects: { title: string; clients: { name: string } | null } | null };

function Block({ title, href, count, children, empty }: { title: string; href: string; count?: number; children: React.ReactNode; empty: boolean }) {
  return (
    <section className="min-w-0 space-y-3 rounded-xl border bg-white p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-heading font-semibold">
          {title} {count ? <span className="ml-1 rounded-full bg-muted px-2 text-xs">{count}</span> : null}
        </h2>
        <Link href={href} className="text-xs text-primary hover:underline">
          Ver tudo
        </Link>
      </div>
      {empty ? <p className="text-sm text-muted-foreground">Nada por aqui.</p> : <ul className="space-y-1.5">{children}</ul>}
    </section>
  );
}

function EventItem({ e, showDate }: { e: AgendaEvent; showDate?: boolean }) {
  return (
    <li>
      <Link href={`/app/agenda/evento?id=${e.id}`} className={cn("flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-sm", EVENT_KIND_STYLE[e.kind])}>
        <span className="truncate">
          {e.title}
          {e.clients && <span className="opacity-70"> · {e.clients.name}</span>}
        </span>
        <span className="shrink-0 text-xs">{e.all_day ? (showDate ? formatDate(e.starts_at) : "Dia inteiro") : showDate ? formatDate(e.starts_at, true) : timeLabel(e.starts_at)}</span>
      </Link>
    </li>
  );
}

async function Dashboard() {
  const supabase = await createClient();
  const { syncError } = await refreshOwner(supabase);
  const today = todayKey();
  const nowIso = new Date().toISOString();

  const [todayEvents, upcoming, { data: open }, { data: overdue }, { data: projects }, { data: feedbacks }] = await Promise.all([
    eventsBetween(supabase, startOfDayIso(today), startOfDayIso(addDays(today, 1))),
    eventsBetween(supabase, startOfDayIso(addDays(today, 1)), startOfDayIso(addDays(today, 15))),
    supabase.from("tasks").select("id, title, due_at, clients(name)").eq("done", false).or(`due_at.gte.${nowIso},due_at.is.null`).order("due_at", { nullsFirst: false }).limit(8).returns<TaskRow[]>(),
    supabase.from("tasks").select("id, title, due_at, clients(name)").eq("done", false).lt("due_at", nowIso).order("due_at").limit(8).returns<TaskRow[]>(),
    supabase.from("projects").select("id, client_id, title, status, delivery_date, clients(name)").in("status", ["planning", "production", "review"]).order("delivery_date", { nullsFirst: false }).limit(20).returns<ProjectRow[]>(),
    supabase
      .from("feedbacks")
      .select("id, kind, message, client_id, project_id, created_at, projects(title, clients(name))")
      .eq("author_role", "client")
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(8)
      .returns<FeedbackRow[]>(),
  ]);

  const shoots = upcoming.filter((e) => e.kind === "shoot");
  const deliveries = [
    ...upcoming.filter((e) => e.kind === "delivery").map((e) => ({ id: e.id, href: `/app/agenda/evento?id=${e.id}`, title: e.title, who: e.clients?.name, date: e.starts_at })),
    ...(projects ?? [])
      .filter((p) => p.delivery_date && p.delivery_date >= today)
      .map((p) => ({ id: p.id, href: `/app/clientes/${p.client_id}/entregas/${p.id}`, title: p.title, who: p.clients?.name, date: `${p.delivery_date}T12:00:00Z` })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const inProgress = (projects ?? []).filter((p) => p.status !== "planning");

  return (
    <div className="space-y-4">
      {syncError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">{syncError}</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Block title="Hoje" href={`/app/agenda?v=dia&d=${today}`} count={todayEvents.length} empty={!todayEvents.length}>
          {todayEvents.map((e) => (
            <EventItem key={e.id} e={e} />
          ))}
        </Block>
        <Block title="Próximas captações" href="/app/agenda?v=lista" count={shoots.length} empty={!shoots.length}>
          {shoots.slice(0, 6).map((e) => (
            <EventItem key={e.id} e={e} showDate />
          ))}
        </Block>
        <Block title="Próximas entregas" href="/app/entregas" count={deliveries.length} empty={!deliveries.length}>
          {deliveries.slice(0, 6).map((d) => (
            <li key={d.id}>
              <Link href={d.href} className={cn("flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-sm", EVENT_KIND_STYLE.delivery)}>
                <span className="truncate">
                  {d.title}
                  {d.who && <span className="opacity-70"> · {d.who}</span>}
                </span>
                <span className="shrink-0 text-xs">{formatDate(d.date)}</span>
              </Link>
            </li>
          ))}
        </Block>
        <Block title="Tarefas atrasadas" href="/app/tarefas?f=atrasadas" count={overdue?.length} empty={!overdue?.length}>
          {overdue?.map((t) => (
            <li key={t.id}>
              <Link href={`/app/tarefas/${t.id}`} className="flex justify-between gap-2 rounded-lg px-1 py-1 text-sm hover:bg-muted">
                <span className="truncate">
                  {t.title}
                  {t.clients && <span className="text-muted-foreground"> · {t.clients.name}</span>}
                </span>
                <span className="shrink-0 text-xs font-medium text-destructive">{formatDate(t.due_at!)}</span>
              </Link>
            </li>
          ))}
        </Block>
        <Block title="Tarefas pendentes" href="/app/tarefas" count={open?.length} empty={!open?.length}>
          {open?.map((t) => (
            <li key={t.id}>
              <Link href={`/app/tarefas/${t.id}`} className="flex justify-between gap-2 rounded-lg px-1 py-1 text-sm hover:bg-muted">
                <span className="truncate">
                  {t.title}
                  {t.clients && <span className="text-muted-foreground"> · {t.clients.name}</span>}
                </span>
                {t.due_at && <span className="shrink-0 text-xs text-muted-foreground">{formatDate(t.due_at, true)}</span>}
              </Link>
            </li>
          ))}
        </Block>
        <Block title="Feedbacks aguardando resposta" href="/app/feedbacks" count={feedbacks?.length} empty={!feedbacks?.length}>
          {feedbacks?.map((f) => (
            <li key={f.id}>
              <Link href={`/app/clientes/${f.client_id}/entregas/${f.project_id}`} className="block rounded-lg px-1 py-1 text-sm hover:bg-muted">
                <span className="font-medium">{FEEDBACK_LABEL[f.kind]}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {f.projects?.clients?.name} · {f.projects?.title}
                </span>
                {f.message && <p className="truncate text-xs text-muted-foreground">{f.message}</p>}
              </Link>
            </li>
          ))}
        </Block>
        <Block title="Projetos em andamento" href="/app/entregas" count={inProgress.length} empty={!inProgress.length}>
          {inProgress.slice(0, 8).map((p) => (
            <li key={p.id}>
              <Link href={`/app/clientes/${p.client_id}/entregas/${p.id}`} className="flex justify-between gap-2 rounded-lg px-1 py-1 text-sm hover:bg-muted">
                <span className="truncate">
                  {p.title}
                  {p.clients && <span className="text-muted-foreground"> · {p.clients.name}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{PROJECT_STATUS_LABEL[p.status]}</span>
              </Link>
            </li>
          ))}
        </Block>
      </div>
      <p className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        Legenda:
        {(["shoot", "meeting", "delivery", "personal"] as const).map((k) => (
          <span key={k} className={cn("rounded-full border px-2", EVENT_KIND_STYLE[k])}>
            {EVENT_KIND_LABEL[k]}
          </span>
        ))}
      </p>
    </div>
  );
}

function Greeting() {
  const hour = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return <h1 className="text-3xl font-semibold">{hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"} 👋</h1>;
}

async function Header() {
  await createClient(); // marca a página como dinâmica antes de ler a hora
  return <Greeting />;
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Suspense fallback={<h1 className="text-3xl font-semibold">Olá 👋</h1>}>
          <Header />
        </Suspense>
        <p className="text-muted-foreground">Aqui está o resumo da sua operação.</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}
