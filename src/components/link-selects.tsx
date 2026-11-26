"use client";

import { useState } from "react";

export type Option = { id: string; label: string; client_id?: string | null };

/** Seleção de cliente → projeto (filtrado pelo cliente) e, opcionalmente, compromisso. */
export function LinkSelects({
  clients,
  projects,
  events,
  defaults,
}: {
  clients: Option[];
  projects: Option[];
  events?: Option[];
  defaults: { client_id?: string | null; project_id?: string | null; event_id?: string | null };
}) {
  const [client, setClient] = useState(defaults.client_id ?? "");
  const [project, setProject] = useState(defaults.project_id ?? "");
  const visible = projects.filter((p) => !client || p.client_id === client);
  const cls = "h-10 w-full rounded-lg border bg-white px-3 text-sm";

  return (
    <>
      <label className="space-y-1.5 text-sm">
        <span className="font-medium">Cliente</span>
        <select
          name="client_id"
          value={client}
          onChange={(e) => {
            setClient(e.target.value);
            if (project && projects.find((p) => p.id === project)?.client_id !== e.target.value) setProject("");
          }}
          className={cls}
        >
          <option value="">Nenhum</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1.5 text-sm">
        <span className="font-medium">Projeto / entrega</span>
        <select name="project_id" value={project} onChange={(e) => setProject(e.target.value)} className={cls}>
          <option value="">Nenhum</option>
          {visible.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      {events && (
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Compromisso</span>
          <select name="event_id" defaultValue={defaults.event_id ?? ""} className={cls}>
            <option value="">Nenhum</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
