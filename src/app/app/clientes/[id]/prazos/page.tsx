import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TaskList } from "@/components/task-list";
import { getClient } from "@/lib/data";
import type { Task } from "@/lib/types";
import { addTask, deleteTask, toggleTask } from "../actions";

async function Deadlines({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getClient(id);
  const { data } = await supabase
    .from("tasks")
    .select("id, client_id, title, due_at, priority, done")
    .eq("client_id", id)
    .order("done")
    .order("due_at", { nullsFirst: false })
    .returns<Task[]>();

  return (
    <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Pendências e prazos</h2>

      <form action={addTask.bind(null, id)} className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <Input name="title" placeholder="Ex: Enviar corte final" required maxLength={200} />
        <Input name="due_at" type="datetime-local" aria-label="Prazo" className="sm:w-52" />
        <select name="priority" defaultValue="medium" aria-label="Prioridade" className="h-9 rounded-lg border bg-white px-2 text-sm">
          <option value="low">Baixa</option>
          <option value="medium">Média</option>
          <option value="high">Alta</option>
        </select>
        <Button type="submit" variant="outline">Adicionar</Button>
      </form>

      <TaskList
        tasks={data ?? []}
        onToggle={(t) => toggleTask.bind(null, id, t.id, !t.done)}
        onDelete={(t) => deleteTask.bind(null, id, t.id)}
      />
    </section>
  );
}

export default function DeadlinesPage({ params }: PageProps<"/app/clientes/[id]/prazos">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <Deadlines params={params} />
    </Suspense>
  );
}
