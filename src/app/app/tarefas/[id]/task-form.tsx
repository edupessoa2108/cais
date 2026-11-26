"use client";

import { useActionState } from "react";
import { LinkSelects, type Option } from "@/components/link-selects";
import { PRIORITY_LABEL, TASK_STATUS_LABEL, type TaskFull } from "@/lib/types";
import type { TaskFormState } from "../actions";

const toLocalInput = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() - 3 * 3_600_000).toISOString().slice(0, 16) : "";

export function TaskForm({
  task,
  action,
  clients,
  projects,
  events,
}: {
  task: TaskFull;
  action: (s: TaskFormState, fd: FormData) => Promise<TaskFormState>;
  clients: Option[];
  projects: Option[];
  events: Option[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const cls = "h-10 w-full rounded-lg border bg-white px-3 text-sm";
  return (
    <form action={formAction} className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">Título</span>
        <input name="title" required maxLength={200} defaultValue={task.title} className={cls} />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">Descrição</span>
        <textarea name="description" rows={3} maxLength={5000} defaultValue={task.description ?? ""} className="w-full rounded-lg border p-3" />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Prazo</span>
          <input name="due_at" type="datetime-local" defaultValue={toLocalInput(task.due_at)} className={cls} />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Prioridade</span>
          <select name="priority" defaultValue={task.priority} className={cls}>
            {Object.entries(PRIORITY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Status</span>
          <select name="status" defaultValue={task.status} className={cls}>
            {Object.entries(TASK_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <LinkSelects clients={clients} projects={projects} events={events} defaults={task} />
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-xl bg-petroleo px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {pending ? "Salvando..." : "Salvar"}
        </button>
        {state && <p className={state.error ? "text-sm text-destructive" : "text-sm text-emerald-700"}>{state.error ?? state.ok}</p>}
      </div>
    </form>
  );
}
