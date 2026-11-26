import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { linkOptions } from "@/lib/link-options";
import { addDays, dayKey, timeInput, todayKey } from "@/lib/dates";
import { TaskPanel } from "@/components/task-panel";
import type { CalendarEvent } from "@/lib/types";
import { saveEvent } from "../actions";
import { DeleteEventButton } from "./delete-button";
import { EventForm, type EventDefaults } from "./event-form";

export const metadata: Metadata = { title: "Compromisso" };

async function Content({ searchParams }: { searchParams: PageProps<"/app/agenda/evento">["searchParams"] }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const id = typeof sp.id === "string" && z.uuid().safeParse(sp.id).success ? sp.id : null;
  const [options, { data: event }] = await Promise.all([
    linkOptions(supabase),
    id ? supabase.from("calendar_events").select("*").eq("id", id).maybeSingle<CalendarEvent>() : Promise.resolve({ data: null }),
  ]);
  if (id && !event) notFound();

  const date = typeof sp.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : todayKey();
  const pick = (v: unknown) => (typeof v === "string" && z.uuid().safeParse(v).success ? v : null);
  const defaults: EventDefaults = event
    ? {
        id: event.id,
        title: event.title,
        kind: event.kind,
        date: dayKey(event.starts_at),
        end_date: event.all_day ? addDays(dayKey(event.ends_at), -1) : dayKey(event.ends_at),
        start_time: timeInput(event.starts_at),
        end_time: timeInput(event.ends_at),
        all_day: event.all_day,
        location: event.location ?? "",
        description: event.description ?? "",
        client_id: event.client_id,
        project_id: event.project_id,
      }
    : {
        title: "",
        kind: sp.tipo === "delivery" ? "delivery" : "shoot",
        date,
        end_date: date,
        start_time: "09:00",
        end_time: "11:00",
        all_day: false,
        location: "",
        description: "",
        client_id: pick(sp.cliente),
        project_id: pick(sp.projeto),
      };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/app/agenda" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Agenda
        </Link>
        {event?.html_link && (
          <a href={event.html_link} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm text-primary hover:underline">
            Abrir no Google Agenda <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
      {sp.salvo && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Salvo na plataforma e no Google Agenda.</p>}
      {event && (
        <p className="text-xs text-muted-foreground">
          {event.origin === "google" ? "Criado diretamente no Google Agenda" : "Criado pela plataforma"}
          {!event.can_edit && " · organizado por outra pessoa (somente leitura)"}
        </p>
      )}
      <EventForm action={saveEvent} defaults={defaults} clients={options.clients} projects={options.projects} readOnly={Boolean(event && !event.can_edit)} />
      {event && event.can_edit && <DeleteEventButton id={event.id} />}
      {event && (
        <TaskPanel
          filter={{ event_id: event.id, ...(event.client_id ? { client_id: event.client_id } : {}) }}
          title="Tarefas deste compromisso"
          showLinks={false}
        />
      )}
    </div>
  );
}

export default function EventPage({ searchParams }: PageProps<"/app/agenda/evento">) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-semibold">Compromisso</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
