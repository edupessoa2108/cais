"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { localInputToIso } from "@/lib/format";
import type { ChecklistEntry } from "@/lib/types";

const optionalUuid = z.string().optional().transform((v) => v || null).pipe(z.uuid().nullable());

const taskSchema = z.object({
  title: z.string().trim().min(1, "Informe o título.").max(200),
  description: z.string().trim().max(5000).optional().transform((v) => v || null),
  due_at: z.string().regex(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})?$/).optional().default(""),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["todo", "doing", "done"]).default("todo"),
  client_id: optionalUuid,
  project_id: optionalUuid,
  event_id: optionalUuid,
});

const safePath = (p: FormDataEntryValue | null) => (typeof p === "string" && p.startsWith("/app") ? p : "/app/tarefas");

/** Herda o cliente do projeto/compromisso quando não informado, e impede vínculos cruzados. */
async function resolveLinks(supabase: Awaited<ReturnType<typeof createClient>>, d: z.infer<typeof taskSchema>) {
  if (d.event_id && (!d.client_id || !d.project_id)) {
    const { data: ev } = await supabase.from("calendar_events").select("client_id, project_id").eq("id", d.event_id).maybeSingle();
    d.client_id ??= ev?.client_id ?? null;
    d.project_id ??= ev?.project_id ?? null;
  }
  if (d.project_id) {
    const { data: p } = await supabase.from("projects").select("client_id").eq("id", d.project_id).maybeSingle();
    if (!p) return "Projeto inválido.";
    if (d.client_id && d.client_id !== p.client_id) return "Esse projeto é de outro cliente.";
    d.client_id = p.client_id;
  }
  return null;
}

export async function createTask(formData: FormData) {
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const supabase = await createClient();
  const d = parsed.data;
  if (await resolveLinks(supabase, d)) return;
  await supabase.from("tasks").insert({ ...d, due_at: localInputToIso(d.due_at) });
  revalidatePath("/app", "layout");
}

export type TaskFormState = { error?: string; ok?: string } | null;

export async function updateTask(id: string, _: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const d = parsed.data;
  const linkError = await resolveLinks(supabase, d);
  if (linkError) return { error: linkError };
  const { error } = await supabase.from("tasks").update({ ...d, due_at: localInputToIso(d.due_at) }).eq("id", id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/app", "layout");
  return { ok: "Tarefa salva." };
}

export async function setTaskDone(id: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("tasks").update({ status: done ? "done" : "todo" }).eq("id", id);
  revalidatePath("/app", "layout");
}

export async function deleteTaskAction(id: string, formData: FormData) {
  const supabase = await createClient();
  await supabase.from("tasks").delete().eq("id", id);
  revalidatePath("/app", "layout");
  redirect(safePath(formData.get("back")));
}

// Checklist da tarefa (lista simples guardada na própria tarefa).
async function editChecklist(id: string, change: (items: ChecklistEntry[]) => ChecklistEntry[]) {
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").select("checklist").eq("id", id).maybeSingle<{ checklist: ChecklistEntry[] }>();
  if (!data) return;
  await supabase.from("tasks").update({ checklist: change(data.checklist).slice(0, 100) }).eq("id", id);
  revalidatePath(`/app/tarefas/${id}`);
}

export async function addChecklistItem(id: string, formData: FormData) {
  const label = z.string().trim().min(1).max(200).safeParse(formData.get("label"));
  if (label.success) await editChecklist(id, (items) => [...items, { label: label.data, done: false }]);
}

export async function toggleChecklistItem(id: string, index: number) {
  await editChecklist(id, (items) => items.map((it, i) => (i === index ? { ...it, done: !it.done } : it)));
}

export async function removeChecklistItem(id: string, index: number) {
  await editChecklist(id, (items) => items.filter((_, i) => i !== index));
}
