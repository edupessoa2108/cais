import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckButton, DeleteButton } from "@/components/check-button";
import { getClient } from "@/lib/data";
import type { ChecklistItem, ChecklistTemplate } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  addChecklistItem,
  applyTemplate,
  deleteChecklistItem,
  saveAsTemplate,
  toggleChecklistItem,
} from "../actions";

async function Checklist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getClient(id);
  const [{ data: items }, { data: templates }] = await Promise.all([
    supabase
      .from("client_checklist_items")
      .select("id, label, done, position")
      .eq("client_id", id)
      .order("position")
      .returns<ChecklistItem[]>(),
    supabase.from("checklist_templates").select("id, name, items").order("name").returns<ChecklistTemplate[]>(),
  ]);
  const list = items ?? [];
  const doneCount = list.filter((i) => i.done).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Checklist</h2>
          <span className="text-sm text-muted-foreground">
            {doneCount}/{list.length} concluídos
          </span>
        </div>

        {list.length > 0 && (
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-success transition-all" style={{ width: `${(doneCount / list.length) * 100}%` }} />
          </div>
        )}

        <ul className="divide-y">
          {list.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2.5">
              <CheckButton done={item.done} action={toggleChecklistItem.bind(null, id, item.id, !item.done)} />
              <span className={cn("flex-1", item.done && "text-muted-foreground line-through")}>{item.label}</span>
              <DeleteButton label="Remover item" action={deleteChecklistItem.bind(null, id, item.id)} />
            </li>
          ))}
        </ul>

        <form action={addChecklistItem.bind(null, id)} className="flex gap-2">
          <Input name="label" placeholder="Ex: Roteiro aprovado" required maxLength={200} />
          <Button type="submit" variant="outline">Adicionar</Button>
        </form>
      </section>

      <aside className="space-y-4">
        <form action={applyTemplate.bind(null, id)} className="space-y-2 rounded-xl border bg-white p-4">
          <h3 className="text-sm font-semibold">Usar um modelo</h3>
          {templates?.length ? (
            <>
              <select name="template_id" className="h-9 w-full rounded-lg border bg-white px-2 text-sm">
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.items.length})
                  </option>
                ))}
              </select>
              <Button type="submit" variant="outline" size="sm" className="w-full">Aplicar modelo</Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Você ainda não tem modelos.</p>
          )}
        </form>

        {list.length > 0 && (
          <form action={saveAsTemplate.bind(null, id)} className="space-y-2 rounded-xl border bg-white p-4">
            <h3 className="text-sm font-semibold">Salvar como modelo</h3>
            <Input name="name" placeholder="Nome do modelo" required maxLength={80} />
            <Button type="submit" variant="outline" size="sm" className="w-full">Salvar modelo</Button>
          </form>
        )}
      </aside>
    </div>
  );
}

export default function ChecklistPage({ params }: PageProps<"/app/clientes/[id]/checklist">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <Checklist params={params} />
    </Suspense>
  );
}
