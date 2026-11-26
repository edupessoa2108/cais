import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2, X } from "lucide-react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { linkOptions } from "@/lib/link-options";
import { formatDate } from "@/lib/format";
import { daysAgoIso } from "@/lib/dates";
import { CheckButton } from "@/components/check-button";
import type { TaskFull } from "@/lib/types";
import { addChecklistItem, deleteTaskAction, removeChecklistItem, toggleChecklistItem, updateTask } from "../actions";
import { TaskForm } from "./task-form";

async function Content({ params }: { params: PageProps<"/app/tarefas/[id]">["params"] }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [{ data: task }, options, { data: events }] = await Promise.all([
    supabase.from("tasks").select("*").eq("id", id).maybeSingle<TaskFull>(),
    linkOptions(supabase),
    supabase
      .from("calendar_events")
      .select("id, title, starts_at")
      .gte("starts_at", daysAgoIso(30))
      .order("starts_at")
      .limit(200),
  ]);
  if (!task) notFound();
  const back = task.project_id && task.client_id ? `/app/clientes/${task.client_id}/entregas/${task.project_id}` : task.client_id ? `/app/clientes/${task.client_id}/prazos` : "/app/tarefas";

  return (
    <div className="space-y-6">
      <Link href={back} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar
      </Link>
      <p className="text-xs text-muted-foreground">
        Criada em {formatDate(task.created_at, true)}
        {task.completed_at && ` · Concluída em ${formatDate(task.completed_at, true)}`}
      </p>
      <TaskForm
        // Recria o formulário com os valores salvos (o React reinicia campos após enviar).
        key={[task.title, task.description, task.status, task.priority, task.due_at, task.client_id, task.project_id, task.event_id].join("|")}
        task={task}
        action={updateTask.bind(null, id)}
        clients={options.clients}
        projects={options.projects}
        events={(events ?? []).map((e) => ({ id: e.id, label: `${formatDate(e.starts_at, true)} · ${e.title}` }))}
      />

      <section className="space-y-3 rounded-xl border bg-white p-4 sm:p-6">
        <h2 className="font-semibold">Checklist</h2>
        <ul className="space-y-1">
          {task.checklist.map((item, i) => (
            <li key={i} className="flex items-center gap-3">
              <CheckButton done={item.done} action={toggleChecklistItem.bind(null, id, i)} />
              <span className={item.done ? "flex-1 text-sm text-muted-foreground line-through" : "flex-1 text-sm"}>{item.label}</span>
              <form action={removeChecklistItem.bind(null, id, i)}>
                <button className="rounded p-1 text-muted-foreground hover:text-destructive" aria-label="Remover item">
                  <X className="size-3.5" />
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addChecklistItem.bind(null, id)} className="flex gap-2">
          <input name="label" required maxLength={200} placeholder="Novo item" className="h-9 min-w-0 flex-1 rounded-lg border px-3 text-sm" />
          <button className="rounded-lg border px-3 text-sm hover:bg-muted">Adicionar</button>
        </form>
      </section>

      <form action={deleteTaskAction.bind(null, id)}>
        <input type="hidden" name="back" value={back} />
        <button className="flex items-center gap-1.5 text-sm text-destructive hover:underline">
          <Trash2 className="size-3.5" /> Excluir tarefa
        </button>
      </form>
    </div>
  );
}

export default function TaskPage({ params }: PageProps<"/app/tarefas/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-semibold">Tarefa</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}
