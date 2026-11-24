"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { localInputToIso } from "@/lib/format";

const base = (clientId: string) => `/app/clientes/${clientId}`;

// Recarrega as abas do cliente (e o dashboard) depois de cada alteração.
function refresh(clientId: string) {
  revalidatePath(base(clientId), "layout");
  revalidatePath("/app");
}

const text = (max: number) => z.string().trim().min(1).max(max);

// ---------- Checklist ----------

export async function addChecklistItem(clientId: string, formData: FormData) {
  const label = text(200).safeParse(formData.get("label"));
  if (!label.success) return;
  const supabase = await createClient();
  const { count } = await supabase
    .from("client_checklist_items")
    .select("id", { count: "exact", head: true })
    .eq("client_id", clientId);
  await supabase
    .from("client_checklist_items")
    .insert({ client_id: clientId, label: label.data, position: count ?? 0 });
  refresh(clientId);
}

export async function toggleChecklistItem(clientId: string, id: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("client_checklist_items").update({ done }).eq("id", id);
  refresh(clientId);
}

export async function deleteChecklistItem(clientId: string, id: string) {
  const supabase = await createClient();
  await supabase.from("client_checklist_items").delete().eq("id", id);
  refresh(clientId);
}

export async function applyTemplate(clientId: string, formData: FormData) {
  const templateId = z.uuid().safeParse(formData.get("template_id"));
  if (!templateId.success) return;
  const supabase = await createClient();
  const { data: template } = await supabase
    .from("checklist_templates")
    .select("items")
    .eq("id", templateId.data)
    .maybeSingle<{ items: string[] }>();
  if (!template?.items.length) return;

  const { count } = await supabase
    .from("client_checklist_items")
    .select("id", { count: "exact", head: true })
    .eq("client_id", clientId);
  const start = count ?? 0;
  await supabase.from("client_checklist_items").insert(
    template.items.map((label, i) => ({ client_id: clientId, label, position: start + i })),
  );
  refresh(clientId);
}

export async function saveAsTemplate(clientId: string, formData: FormData) {
  const name = text(80).safeParse(formData.get("name"));
  if (!name.success) return;
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("client_checklist_items")
    .select("label")
    .eq("client_id", clientId)
    .order("position");
  if (!items?.length) return;
  await supabase
    .from("checklist_templates")
    .insert({ name: name.data, items: items.map((i) => i.label) });
  refresh(clientId);
}

// ---------- Anotações ----------

export async function addNote(clientId: string, formData: FormData) {
  const content = text(20000).safeParse(formData.get("content"));
  if (!content.success) return;
  const supabase = await createClient();
  await supabase.from("client_notes").insert({ client_id: clientId, content: content.data });
  refresh(clientId);
}

export async function deleteNote(clientId: string, id: string) {
  const supabase = await createClient();
  await supabase.from("client_notes").delete().eq("id", id);
  refresh(clientId);
}

// ---------- Pendências e prazos ----------

const taskSchema = z.object({
  title: text(200),
  due_at: z.string().regex(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})?$/),
  priority: z.enum(["low", "medium", "high"]),
});

export async function addTask(clientId: string, formData: FormData) {
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const supabase = await createClient();
  await supabase.from("tasks").insert({
    client_id: clientId,
    title: parsed.data.title,
    priority: parsed.data.priority,
    due_at: localInputToIso(parsed.data.due_at),
  });
  refresh(clientId);
}

export async function toggleTask(clientId: string, id: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("tasks").update({ done }).eq("id", id);
  refresh(clientId);
}

export async function deleteTask(clientId: string, id: string) {
  const supabase = await createClient();
  await supabase.from("tasks").delete().eq("id", id);
  refresh(clientId);
}
