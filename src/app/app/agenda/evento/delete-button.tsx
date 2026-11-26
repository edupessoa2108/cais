"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteEvent } from "../actions";

export function DeleteEventButton({ id }: { id: string }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {confirm ? (
        <>
          <span>Excluir aqui e no Google Agenda?</span>
          <button
            disabled={pending}
            onClick={() => start(async () => setError((await deleteEvent(id))?.error ?? null))}
            className="rounded-lg bg-destructive px-3 py-1.5 text-white disabled:opacity-60"
          >
            {pending ? "Excluindo..." : "Sim, excluir"}
          </button>
          <button onClick={() => setConfirm(false)} className="rounded-lg border px-3 py-1.5">
            Cancelar
          </button>
        </>
      ) : (
        <button onClick={() => setConfirm(true)} className="flex items-center gap-1.5 text-destructive hover:underline">
          <Trash2 className="size-3.5" /> Excluir compromisso
        </button>
      )}
      {error && <p className="w-full text-destructive">{error}</p>}
    </div>
  );
}
