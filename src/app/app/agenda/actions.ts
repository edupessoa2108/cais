"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GoogleAuthError } from "@/lib/google/auth";
import { CalendarError, deleteGoogleEvent, syncCalendar, upsertGoogleEvent } from "@/lib/google/calendar";
import { combine } from "@/lib/dates";

export type EventFormState = { error: string } | null;

const optionalUuid = z.string().transform((v) => v || null).pipe(z.uuid().nullable());
const schema = z
  .object({
    id: z.string().optional(),
    title: z.string().trim().min(1, "Informe o título.").max(300),
    kind: z.enum(["shoot", "meeting", "delivery", "personal", "other"]),
    client_id: optionalUuid,
    project_id: optionalUuid,
    date: z.iso.date("Data inválida."),
    end_date: z.string().transform((v) => v || null).pipe(z.iso.date().nullable()),
    start_time: z.string().regex(/^(\d{2}:\d{2})?$/),
    end_time: z.string().regex(/^(\d{2}:\d{2})?$/),
    all_day: z.enum(["on"]).optional(),
    location: z.string().trim().max(500).transform((v) => v || null),
    description: z.string().trim().max(8000).transform((v) => v || null),
  })
  .transform((d) => {
    const allDay = d.all_day === "on";
    const endDate = d.end_date ?? d.date;
    return {
      ...d,
      all_day: allDay,
      starts_at: combine(d.date, allDay ? "00:00" : d.start_time || "09:00"),
      ends_at: combine(endDate, allDay ? "00:00" : d.end_time || d.start_time || "10:00"),
    };
  })
  .refine((d) => new Date(d.ends_at) >= new Date(d.starts_at), { message: "O término precisa ser depois do início." });

function googleMessage(e: unknown) {
  if (e instanceof GoogleAuthError) return "Conecte (ou reconecte) sua conta Google em Configurações.";
  if (e instanceof CalendarError) return `O Google Agenda recusou: ${e.message}`;
  console.error("[agenda]", e);
  return "Não foi possível falar com o Google Agenda. Tente de novo.";
}

// Cria/edita na plataforma e grava no Google no mesmo passo. Se o Google falhar, nada fica pela metade.
export async function saveEvent(_: EventFormState, formData: FormData): Promise<EventFormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const ownerId = claims?.claims?.sub;
  if (!ownerId) return { error: "Sessão expirada." };

  if (d.project_id) {
    const { data: p } = await supabase.from("projects").select("client_id").eq("id", d.project_id).maybeSingle();
    if (!p) return { error: "Projeto inválido." };
    if (d.client_id && p.client_id !== d.client_id) return { error: "Esse projeto é de outro cliente." };
    d.client_id ??= p.client_id;
  }

  const fields = {
    title: d.title,
    kind: d.kind,
    client_id: d.client_id,
    project_id: d.project_id,
    starts_at: d.starts_at,
    ends_at: d.ends_at,
    all_day: d.all_day,
    location: d.location,
    description: d.description,
  };

  let id = d.id && z.uuid().safeParse(d.id).success ? d.id : null;
  let googleId: string | null = null;

  if (id) {
    const { data: cur } = await supabase.from("calendar_events").select("google_event_id, can_edit").eq("id", id).maybeSingle();
    if (!cur) return { error: "Compromisso não encontrado." };
    if (!cur.can_edit) return { error: "Este evento foi criado por outra pessoa. Edite-o no Google Agenda." };
    googleId = cur.google_event_id;
    try {
      const g = await upsertGoogleEvent(ownerId, { id, ...fields }, googleId);
      await supabase.from("calendar_events").update({ ...fields, ...g }).eq("id", id);
    } catch (e) {
      return { error: googleMessage(e) };
    }
  } else {
    const { data: row, error } = await supabase
      .from("calendar_events")
      .insert({ ...fields, origin: "platform" })
      .select("id")
      .single();
    if (error || !row) return { error: "Não foi possível salvar o compromisso." };
    id = row.id as string;
    try {
      const g = await upsertGoogleEvent(ownerId, { id, ...fields }, null);
      await supabase.from("calendar_events").update(g).eq("id", id);
    } catch (e) {
      await supabase.from("calendar_events").delete().eq("id", id);
      return { error: googleMessage(e) };
    }
  }

  revalidatePath("/app", "layout");
  redirect(`/app/agenda/evento?id=${id}&salvo=1`);
}

export async function deleteEvent(id: string): Promise<EventFormState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { data: cur } = await supabase.from("calendar_events").select("google_event_id, can_edit").eq("id", id).maybeSingle();
  if (!cur || !claims?.claims) return { error: "Compromisso não encontrado." };
  if (!cur.can_edit) return { error: "Este evento foi criado por outra pessoa. Remova-o no Google Agenda." };
  try {
    if (cur.google_event_id) await deleteGoogleEvent(claims.claims.sub, cur.google_event_id);
  } catch (e) {
    return { error: googleMessage(e) };
  }
  await supabase.from("calendar_events").delete().eq("id", id);
  revalidatePath("/app", "layout");
  redirect("/app/agenda");
}

export async function syncNow() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return;
  await syncCalendar(claims.claims.sub, { force: true }).catch((e) => console.error("[syncNow]", e));
  revalidatePath("/app", "layout");
}
