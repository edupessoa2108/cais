"use client";

import { useActionState, useState } from "react";
import { LinkSelects, type Option } from "@/components/link-selects";
import { EVENT_KIND_LABEL, type EventKind } from "@/lib/types";
import type { EventFormState } from "../actions";

export type EventDefaults = {
  id?: string;
  title: string;
  kind: EventKind;
  date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  all_day: boolean;
  location: string;
  description: string;
  client_id: string | null;
  project_id: string | null;
};

export function EventForm({
  action,
  defaults,
  clients,
  projects,
  readOnly,
}: {
  action: (s: EventFormState, fd: FormData) => Promise<EventFormState>;
  defaults: EventDefaults;
  clients: Option[];
  projects: Option[];
  readOnly: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [allDay, setAllDay] = useState(defaults.all_day);
  const cls = "h-10 w-full rounded-lg border bg-white px-3 text-sm";

  return (
    <form action={formAction} className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
      <fieldset disabled={readOnly || pending} className="space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Título</span>
          <input name="title" required maxLength={300} defaultValue={defaults.title} placeholder="Ex: Captação no estúdio" className={cls} />
        </label>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(EVENT_KIND_LABEL) as EventKind[]).map((k) => (
            <label key={k} className="cursor-pointer rounded-lg border px-3 py-1.5 text-sm has-checked:border-sunset has-checked:bg-sunset/10">
              <input type="radio" name="kind" value={k} defaultChecked={defaults.kind === k} className="sr-only" />
              {EVENT_KIND_LABEL[k]}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Data</span>
            <input name="date" type="date" required defaultValue={defaults.date} className={cls} />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Data de término (opcional)</span>
            <input name="end_date" type="date" defaultValue={defaults.end_date === defaults.date ? "" : defaults.end_date} className={cls} />
          </label>
          {!allDay && (
            <>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Início</span>
                <input name="start_time" type="time" required defaultValue={defaults.start_time} className={cls} />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Término</span>
                <input name="end_time" type="time" required defaultValue={defaults.end_time} className={cls} />
              </label>
            </>
          )}
          {allDay && (
            <>
              <input type="hidden" name="start_time" value="" />
              <input type="hidden" name="end_time" value="" />
            </>
          )}
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="all_day" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-4" />
            Dia inteiro
          </label>
          <LinkSelects clients={clients} projects={projects} defaults={defaults} />
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Local</span>
          <input name="location" maxLength={500} defaultValue={defaults.location} className={cls} />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Descrição</span>
          <textarea name="description" rows={3} maxLength={8000} defaultValue={defaults.description} className="w-full rounded-lg border p-3" />
        </label>
      </fieldset>
      {!readOnly && (
        <button disabled={pending} className="rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60">
          {pending ? "Salvando no Google Agenda..." : "Salvar compromisso"}
        </button>
      )}
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
