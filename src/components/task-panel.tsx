import Link from "next/link";
import { CheckButton } from "@/components/check-button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { formatDate, isOverdue } from "@/lib/format";
import { PRIORITY_LABEL, TASK_STATUS_LABEL, type TaskFull } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createTask, setTaskDone } from "@/app/app/tarefas/actions";

type Filter = { client_id?: string; project_id?: string; event_id?: string };
type Row = TaskFull & { clients: { name: string } | null; projects: { title: string } | null };

const PRIORITY_STYLE = { low: "bg-muted text-muted-foreground", medium: "bg-accent text-accent-foreground", high: "bg-sunset/15 text-sunset" };

/** Lista + criação rápida de tarefas, filtrada por cliente, projeto ou compromisso. */
export async function TaskPanel({ filter, title = "Tarefas", showLinks = true }: { filter: Filter; title?: string; showLinks?: boolean }) {
  const supabase = await createClient();
  let q = supabase.from("tasks").select("*, clients(name), projects(title)");
  for (const [k, v] of Object.entries(filter)) if (v) q = q.eq(k, v);
  const { data } = await q.order("done").order("due_at", { nullsFirst: false }).order("created_at").returns<Row[]>();
  const tasks = data ?? [];

  return (
    <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <form action={createTask} className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        {Object.entries(filter).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <input name="title" placeholder="Nova tarefa (ex: Editar vídeo)" required maxLength={200} className="h-9 rounded-lg border px-3 text-sm" />
        <input name="due_at" type="datetime-local" aria-label="Prazo" className="h-9 rounded-lg border px-2 text-sm sm:w-52" />
        <select name="priority" defaultValue="medium" aria-label="Prioridade" className="h-9 rounded-lg border bg-white px-2 text-sm">
          <option value="low">Baixa</option>
          <option value="medium">Média</option>
          <option value="high">Alta</option>
        </select>
        <button className="h-9 rounded-lg border px-3 text-sm font-medium hover:bg-muted">Adicionar</button>
      </form>

      {!tasks.length ? (
        <p className="py-2 text-sm text-muted-foreground">Nenhuma tarefa.</p>
      ) : (
        <ul className="divide-y">
          {tasks.map((t) => {
            const overdue = isOverdue(t.due_at, t.done);
            const checked = t.checklist.filter((c) => c.done).length;
            return (
              <li key={t.id} className="flex items-center gap-3 py-2.5">
                <CheckButton done={t.done} action={setTaskDone.bind(null, t.id, !t.done)} />
                <Link href={`/app/tarefas/${t.id}`} className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm", t.done && "text-muted-foreground line-through")}>{t.title}</p>
                  <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                    {t.status === "doing" && <span className="text-sky-700">{TASK_STATUS_LABEL.doing}</span>}
                    {t.due_at && (
                      <span className={cn(overdue && "font-medium text-destructive")}>
                        {overdue ? "Atrasada · " : ""}
                        {formatDate(t.due_at, true)}
                      </span>
                    )}
                    {t.checklist.length > 0 && (
                      <span>
                        ☑ {checked}/{t.checklist.length}
                      </span>
                    )}
                    {showLinks && t.clients && <span>· {t.clients.name}</span>}
                    {showLinks && t.projects && <span>· {t.projects.title}</span>}
                  </p>
                </Link>
                <Badge className={PRIORITY_STYLE[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
