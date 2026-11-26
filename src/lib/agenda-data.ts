import type { SupabaseClient } from "@supabase/supabase-js";
import { syncCalendar } from "@/lib/google/calendar";
import { runReminders } from "@/lib/reminders";
import type { CalendarEvent } from "@/lib/types";

export type AgendaEvent = CalendarEvent & { clients: { name: string } | null; projects: { title: string } | null };

export const EVENT_SELECT = "*, clients(name), projects(title)";

/** Atualiza a agenda do Google (no máximo 1x/min) e os lembretes antes de mostrar a tela. */
export async function refreshOwner(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getClaims();
  const ownerId = data?.claims?.sub;
  if (!ownerId) return { ownerId: null, syncError: null };
  let syncError: string | null = null;
  try {
    await syncCalendar(ownerId);
  } catch (e) {
    console.error("[agenda sync]", e);
    syncError = "Não foi possível sincronizar com o Google Agenda agora.";
  }
  await runReminders(ownerId).catch((e) => console.error("[reminders]", e));
  return { ownerId, syncError };
}

export async function eventsBetween(supabase: SupabaseClient, fromIso: string, toIso: string) {
  const { data } = await supabase
    .from("calendar_events")
    .select(EVENT_SELECT)
    .neq("status", "cancelled")
    .lt("starts_at", toIso)
    .gte("ends_at", fromIso)
    .order("starts_at")
    .returns<AgendaEvent[]>();
  return data ?? [];
}
