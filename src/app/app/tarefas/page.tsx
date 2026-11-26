import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TaskPanel } from "@/components/task-panel";
import { CheckButton } from "@/components/check-button";
import { formatDate } from "@/lib/format";
import { PRIORITY_LABEL, type TaskFull } from "@/lib/types";
import { cn } from "@/lib/utils";
import { setTaskDone } from "./actions";

export const metadata: Metadata = { title: "Tarefas" };

const FILTERS = { abertas: "Abertas", atrasadas: "Atrasadas", concluidas: "Concluídas" } as const;
type FilterKey = keyof typeof FILTERS;
type Row = TaskFull & { clients: { name: string } | null; projects: { title: string } | null };

async function Filtered({ filter }: { filter: FilterKey }) {
  const supabase = await createClient();
  let q = supabase.from("tasks").select("*, clients(name), projects(title)");
  if (filter === "concluidas") q = q.eq("done", true).order("completed_at", { ascending: false }).limit(100);
  else if (filter === "atrasadas") q = q.eq("done", false).lt("due_at", new Date().toISOString()).order("due_at");
  const { data } = await q.returns<Row[]>();
  const rows = data ?? [];
  return (
    <section className="space-y-2 rounded-xl border bg-white p-4 sm:p-6">
      {!rows.length && <p className="text-sm text-muted-foreground">Nada por aqui.</p>}
      <ul className="divide-y">
        {rows.map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2.5">
            <CheckButton done={t.done} action={setTaskDone.bind(null, t.id, !t.done)} />
            <Link href={`/app/tarefas/${t.id}`} className="min-w-0 flex-1">
              <p className={cn("truncate text-sm", t.done && "text-muted-foreground line-through")}>{t.title}</p>
              <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                {t.due_at && <span className={cn(filter === "atrasadas" && "font-medium text-destructive")}>{formatDate(t.due_at, true)}</span>}
                {t.completed_at && <span>Concluída em {formatDate(t.completed_at, true)}</span>}
                {t.clients && <span>· {t.clients.name}</span>}
                {t.projects && <span>· {t.projects.title}</span>}
                <span>· {PRIORITY_LABEL[t.priority]}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/tarefas">["searchParams"] }) {
  const { f } = await searchParams;
  const filter: FilterKey = typeof f === "string" && f in FILTERS ? (f as FilterKey) : "abertas";
  return (
    <div className="space-y-4">
      <nav className="flex w-fit rounded-lg border bg-white p-0.5 text-sm">
        {(Object.keys(FILTERS) as FilterKey[]).map((k) => (
          <Link key={k} href={`/app/tarefas?f=${k}`} className={cn("rounded-md px-3 py-1", k === filter ? "bg-petroleo text-white" : "hover:bg-muted")}>
            {FILTERS[k]}
          </Link>
        ))}
      </nav>
      {filter === "abertas" ? <TaskPanel filter={{}} title="Todas as tarefas" /> : <Filtered filter={filter} />}
      <p className="text-xs text-muted-foreground">
        Os prazos também aparecem na <Link href="/app/agenda?v=mes" className="underline">Agenda (visão mensal)</Link>.
      </p>
    </div>
  );
}

export default function TasksPage({ searchParams }: PageProps<"/app/tarefas">) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-semibold">Tarefas</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
