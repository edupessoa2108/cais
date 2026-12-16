import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ListTodo, Plus, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { CALENDAR_SCOPE } from "@/lib/google/auth";
import { eventsBetween, refreshOwner, type AgendaEvent } from "@/lib/agenda-data";
import { addDays, dayKey, dayLabel, monthGrid, startOfDayIso, timeLabel, todayKey, weekday } from "@/lib/dates";
import { EVENT_KIND_LABEL, EVENT_KIND_STYLE, type EventKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { syncNow } from "./actions";

export const metadata: Metadata = { title: "Agenda" };

const VIEWS = { dia: "Dia", semana: "Semana", mes: "Mês", lista: "Próximos" } as const;
type View = keyof typeof VIEWS;
type DueTask = { id: string; title: string; due_at: string; done: boolean };

function range(view: View, key: string) {
  if (view === "dia") return { from: key, days: 1, step: 1 };
  if (view === "semana") return { from: addDays(key, -weekday(key)), days: 7, step: 7 };
  if (view === "mes") {
    const grid = monthGrid(key);
    return { from: grid[0], days: 42, step: 0 };
  }
  return { from: key, days: 30, step: 30 };
}

function shiftMonth(key: string, n: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

function EventChip({ e, compact = false }: { e: AgendaEvent; compact?: boolean }) {
  return (
    <Link
      href={`/app/agenda/evento?id=${e.id}`}
      className={cn("block truncate rounded-md border px-1.5 py-0.5 text-xs", EVENT_KIND_STYLE[e.kind as EventKind])}
      title={`${e.title}${e.clients ? ` · ${e.clients.name}` : ""}`}
    >
      {!e.all_day && <span className="font-medium">{timeLabel(e.starts_at)} </span>}
      {e.title}
      {!compact && e.clients && <span className="opacity-70"> · {e.clients.name}</span>}
    </Link>
  );
}

function EventCard({ e }: { e: AgendaEvent }) {
  return (
    <Link href={`/app/agenda/evento?id=${e.id}`} className={cn("block space-y-1 rounded-xl border p-3 text-sm", EVENT_KIND_STYLE[e.kind as EventKind])}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{e.title}</span>
        <span className="text-xs">{e.all_day ? "Dia inteiro" : `${timeLabel(e.starts_at)} – ${timeLabel(e.ends_at)}`}</span>
      </div>
      <p className="flex flex-wrap gap-x-2 text-xs opacity-80">
        <span>{EVENT_KIND_LABEL[e.kind as EventKind]}</span>
        {e.clients && <span>· {e.clients.name}</span>}
        {e.projects && <span>· {e.projects.title}</span>}
        <span>· {e.origin === "google" ? "criado no Google" : "criado na plataforma"}</span>
      </p>
      {e.description && <p className="line-clamp-2 text-xs opacity-80">{e.description}</p>}
    </Link>
  );
}

const occursOn = (e: AgendaEvent, key: string) => {
  const start = dayKey(e.starts_at);
  // Fim exclusivo em eventos de dia inteiro e que terminam à meia-noite.
  const end = dayKey(new Date(new Date(e.ends_at).getTime() - 1));
  return key >= start && key <= (end < start ? start : end);
};

async function Content({ searchParams }: { searchParams: PageProps<"/app/agenda">["searchParams"] }) {
  const sp = await searchParams;
  const supabase = await createClient(); // antes de ler a data atual (página dinâmica)
  const view: View = typeof sp.v === "string" && sp.v in VIEWS ? (sp.v as View) : "semana";
  const key = typeof sp.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : todayKey();

  const { syncError } = await refreshOwner(supabase);
  const { from, days, step } = range(view, key);
  const to = addDays(from, days);
  const [events, { data: tasks }, { data: conn }] = await Promise.all([
    eventsBetween(supabase, startOfDayIso(from), startOfDayIso(to)),
    supabase
      .from("tasks")
      .select("id, title, due_at, done")
      .not("due_at", "is", null)
      .gte("due_at", startOfDayIso(from))
      .lt("due_at", startOfDayIso(to))
      .returns<DueTask[]>(),
    supabase.from("google_connections").select("status, scopes").maybeSingle(),
  ]);

  const dayList = Array.from({ length: days }, (_, i) => addDays(from, i));
  const prev = view === "mes" ? shiftMonth(key, -1) : addDays(key, -step);
  const next = view === "mes" ? shiftMonth(key, 1) : addDays(key, step);
  const today = todayKey();
  const title =
    view === "mes"
      ? dayLabel(key, { month: "long", year: "numeric" })
      : view === "dia"
        ? dayLabel(key)
        : `${dayLabel(dayList[0], { day: "numeric", month: "short" })} – ${dayLabel(dayList.at(-1)!, { day: "numeric", month: "short", year: "numeric" })}`;
  const tasksOn = (k: string) => (tasks ?? []).filter((t) => dayKey(t.due_at) === k);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`/app/agenda?v=${view}&d=${prev}`} className="rounded-lg border bg-white p-2 hover:bg-muted" aria-label="Anterior">
            <ChevronLeft className="size-4" />
          </Link>
          <Link href={`/app/agenda?v=${view}`} className="rounded-lg border bg-white px-3 py-1.5 text-sm hover:bg-muted">
            Hoje
          </Link>
          <Link href={`/app/agenda?v=${view}&d=${next}`} className="rounded-lg border bg-white p-2 hover:bg-muted" aria-label="Próximo">
            <ChevronRight className="size-4" />
          </Link>
          <h2 className="ml-2 font-heading text-lg font-semibold first-letter:uppercase">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav className="flex rounded-lg border bg-white p-0.5 text-sm">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <Link key={v} href={`/app/agenda?v=${v}&d=${key}`} className={cn("rounded-md px-3 py-1", v === view ? "bg-petroleo text-white" : "hover:bg-muted")}>
                {VIEWS[v]}
              </Link>
            ))}
          </nav>
          <form action={syncNow}>
            <button className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm hover:bg-muted" title="Buscar mudanças do Google Agenda">
              <RefreshCw className="size-3.5" /> Sincronizar
            </button>
          </form>
          <Link href={`/app/agenda/evento?d=${view === "dia" ? key : today}`} className="flex items-center gap-1.5 rounded-lg bg-sunset px-3 py-1.5 text-sm font-medium text-white">
            <Plus className="size-4" /> Compromisso
          </Link>
        </div>
      </div>

      {!conn && (
        <Link href="/app/configuracoes" className="block rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Conecte sua conta Google em Configurações para sincronizar a agenda.
        </Link>
      )}
      {conn && !(conn.scopes as string[] | null)?.includes(CALENDAR_SCOPE) && (
        <a href="/api/google/connect?agenda=1" className="block rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Seus compromissos ficam salvos aqui na cais. <span className="font-medium underline">Ativar sincronização com a Google Agenda</span> para ver
          seus eventos do Google e enviar as captações para lá.
        </a>
      )}
      {(sp.google === "negado" || sp.google === "permissoes") && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          Para sincronizar, marque a permissão da Google Agenda na tela do Google. Seus compromissos continuam salvos na cais.
        </p>
      )}
      {syncError &&<p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">{syncError}</p>}

      <div className="flex flex-wrap gap-2 text-xs">
        {(Object.keys(EVENT_KIND_LABEL) as EventKind[]).map((k) => (
          <span key={k} className={cn("rounded-full border px-2 py-0.5", EVENT_KIND_STYLE[k])}>
            {EVENT_KIND_LABEL[k]}
          </span>
        ))}
        <span className="flex items-center gap-1 rounded-full border bg-white px-2 py-0.5">
          <ListTodo className="size-3" /> Prazo de tarefa
        </span>
      </div>

      {view === "mes" ? (
        <div className="overflow-hidden rounded-xl border bg-white">
          <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-medium">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {dayList.map((k) => {
              const dayEvents = events.filter((e) => occursOn(e, k));
              const dayTasks = tasksOn(k);
              return (
                <Link
                  key={k}
                  href={`/app/agenda?v=dia&d=${k}`}
                  className={cn("min-h-20 space-y-1 border-b border-r p-1 sm:min-h-28", k.slice(0, 7) !== key.slice(0, 7) && "bg-muted/30 text-muted-foreground")}
                >
                  <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-xs", k === today && "bg-sunset text-white")}>
                    {Number(k.slice(8))}
                  </span>
                  <div className="hidden space-y-0.5 sm:block">
                    {dayEvents.slice(0, 3).map((e) => (
                      <p key={e.id} className={cn("truncate rounded border px-1 text-[11px]", EVENT_KIND_STYLE[e.kind as EventKind])}>
                        {e.title}
                      </p>
                    ))}
                    {dayEvents.length > 3 && <p className="text-[11px] text-muted-foreground">+{dayEvents.length - 3}</p>}
                  </div>
                  {(dayEvents.length > 0 || dayTasks.length > 0) && (
                    <div className="flex gap-0.5 sm:hidden">
                      {dayEvents.length > 0 && <span className="size-1.5 rounded-full bg-sunset" />}
                      {dayTasks.length > 0 && <span className="size-1.5 rounded-full bg-petroleo" />}
                    </div>
                  )}
                  {dayTasks.length > 0 && <p className="hidden text-[11px] text-muted-foreground sm:block">{dayTasks.length} prazo(s)</p>}
                </Link>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={cn("grid gap-3", view === "semana" && "lg:grid-cols-7")}>
          {dayList
            .filter((k) => view !== "lista" || events.some((e) => occursOn(e, k)) || tasksOn(k).length)
            .map((k) => {
              const dayEvents = events.filter((e) => occursOn(e, k));
              const dayTasks = tasksOn(k);
              return (
                <section key={k} className={cn("space-y-2 rounded-xl border bg-white p-3", k === today && "border-sunset")}>
                  <Link href={`/app/agenda?v=dia&d=${k}`} className="block text-sm font-medium first-letter:uppercase">
                    {dayLabel(k, view === "semana" ? { weekday: "short", day: "numeric" } : undefined)}
                  </Link>
                  {dayEvents.map((e) => (view === "semana" ? <EventChip key={e.id} e={e} compact /> : <EventCard key={e.id} e={e} />))}
                  {dayTasks.map((t) => (
                    <Link key={t.id} href={`/app/tarefas/${t.id}`} className={cn("flex items-center gap-1.5 text-xs", t.done && "text-muted-foreground line-through")}>
                      <ListTodo className="size-3 shrink-0" /> <span className="truncate">{t.title}</span>
                    </Link>
                  ))}
                  {!dayEvents.length && !dayTasks.length && <p className="text-xs text-muted-foreground">Livre</p>}
                </section>
              );
            })}
          {view === "lista" && !events.length && !(tasks ?? []).length && (
            <p className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">Nada nos próximos 30 dias.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AgendaPage({ searchParams }: PageProps<"/app/agenda">) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-3xl font-semibold">Agenda</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando agenda...</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
