import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DeleteButton } from "@/components/check-button";
import { getClient } from "@/lib/data";
import { formatDate } from "@/lib/format";
import type { Note } from "@/lib/types";
import { addNote, deleteNote } from "../actions";

async function Notes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getClient(id);
  const { data: notes } = await supabase
    .from("client_notes")
    .select("id, content, created_at")
    .eq("client_id", id)
    .order("created_at", { ascending: false })
    .returns<Note[]>();

  return (
    <div className="space-y-6">
      <form action={addNote.bind(null, id)} className="space-y-3 rounded-xl border bg-white p-4 sm:p-6">
        <Textarea name="content" rows={4} placeholder="Escreva uma anotação..." required maxLength={20000} />
        <Button type="submit" className="bg-sunset text-white hover:bg-sunset/90">Salvar anotação</Button>
      </form>

      {notes?.length ? (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl border bg-white p-4 sm:p-6">
              <div className="mb-2 flex items-center justify-between">
                <time className="text-xs font-medium text-muted-foreground">{formatDate(n.created_at, true)}</time>
                <DeleteButton label="Apagar anotação" action={deleteNote.bind(null, id, n.id)} />
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{n.content}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Nenhuma anotação ainda.</p>
      )}
    </div>
  );
}

export default function NotesPage({ params }: PageProps<"/app/clientes/[id]/notas">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <Notes params={params} />
    </Suspense>
  );
}
