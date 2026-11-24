import { Suspense } from "react";
import Link from "next/link";
import { TaskList } from "@/components/task-list";
import { getClient } from "@/lib/data";
import { formatDate } from "@/lib/format";
import type { Note, Task } from "@/lib/types";

async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getClient(id);
  const [{ data: tasks }, { data: checklist }, { data: notes }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, client_id, title, due_at, priority, done")
      .eq("client_id", id)
      .eq("done", false)
      .order("due_at", { nullsFirst: false })
      .limit(5)
      .returns<Task[]>(),
    supabase.from("client_checklist_items").select("done").eq("client_id", id),
    supabase
      .from("client_notes")
      .select("id, content, created_at")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<Note[]>(),
  ]);
  const total = checklist?.length ?? 0;
  const done = checklist?.filter((i) => i.done).length ?? 0;
  const lastNote = notes?.[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="rounded-xl border bg-white p-4 sm:p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Próximos prazos</h2>
          <Link href={`/app/clientes/${id}/prazos`} className="text-sm text-primary hover:underline">Ver todos</Link>
        </div>
        <TaskList tasks={tasks ?? []} />
      </section>

      <div className="space-y-4">
        <Link href={`/app/clientes/${id}/checklist`} className="block rounded-xl border bg-white p-4 hover:shadow-sm">
          <h3 className="text-sm font-semibold">Checklist</h3>
          <p className="font-heading text-3xl font-semibold">
            {done}<span className="text-lg text-muted-foreground">/{total}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-success" style={{ width: total ? `${(done / total) * 100}%` : "0%" }} />
          </div>
        </Link>

        <Link href={`/app/clientes/${id}/notas`} className="block rounded-xl border bg-white p-4 hover:shadow-sm">
          <h3 className="text-sm font-semibold">Última anotação</h3>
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
