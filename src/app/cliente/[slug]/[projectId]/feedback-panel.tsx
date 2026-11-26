"use client";

import { useActionState, useState } from "react";
import { Check, Download, MessageSquare, PencilLine } from "lucide-react";
import { FEEDBACK_LABEL, REVIEW_LABEL, REVIEW_STYLE, type FeedbackKind, type ReviewStatus } from "@/lib/types";
import type { FeedbackState } from "../actions";

export type HistoryItem = {
  id: string;
  kind: FeedbackKind;
  message: string | null;
  author: string;
  role: "client" | "owner";
  version: number;
  at: string;
};
export type VersionLink = { id: string; version: number; name: string; download: string; at: string };

const NAME_KEY = "cais-portal-nome";
const fmt = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export function FeedbackPanel({
  action,
  status,
  version,
  history,
  versions,
  accent,
}: {
  action: (state: FeedbackState, formData: FormData) => Promise<FeedbackState>;
  status: ReviewStatus;
  version: number;
  history: HistoryItem[];
  versions: VersionLink[];
  accent: string;
}) {
  const [mode, setMode] = useState<"comment" | "changes_requested" | null>(null);
  const [name, setName] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [state, formAction, pending] = useActionState(async (prev: FeedbackState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result?.ok) setMode(null);
    return result;
  }, null);

  // Lembra o nome digitado antes (só neste navegador).
  const openMode = (m: "comment" | "changes_requested") => {
    if (mode === m) return setMode(null);
    if (!name) {
      try {
        setName(localStorage.getItem(NAME_KEY) ?? "");
      } catch {}
    }
    setMode(m);
  };

  const remember = (v: string) => {
    setName(v);
    try {
      localStorage.setItem(NAME_KEY, v);
    } catch {}
  };

  return (
    <div className="space-y-3 border-t px-3 pb-3 pt-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${REVIEW_STYLE[status]}`}>{REVIEW_LABEL[status]}</span>
        {version > 1 && <span className="text-xs text-neutral-500">Versão {version}</span>}
      </div>

      <form action={formAction} className="space-y-2">
        <input type="hidden" name="author_name" value={name} />
        <div className="flex flex-wrap gap-2">
          {status !== "approved" && (
            <button
              name="kind"
              value="approved"
              formNoValidate
              disabled={pending}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
              style={{ backgroundColor: accent }}
            >
              <Check className="size-3.5" /> Aprovar
            </button>
          )}
          <button
            type="button"
            onClick={() => openMode("changes_requested")}
            className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-neutral-50"
          >
            <PencilLine className="size-3.5" /> Pedir ajustes
          </button>
          <button
            type="button"
            onClick={() => openMode("comment")}
            className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-neutral-50"
          >
            <MessageSquare className="size-3.5" /> Comentar
          </button>
        </div>

        {mode && (
          <div className="space-y-2 rounded-xl bg-neutral-50 p-3">
            <input
              value={name}
              onChange={(e) => remember(e.target.value)}
              maxLength={120}
              placeholder="Seu nome (opcional)"
              className="h-9 w-full rounded-lg border bg-white px-3"
            />
            <textarea
              name="message"
              required
              maxLength={5000}
              rows={3}
              placeholder={mode === "changes_requested" ? "Descreva exatamente o que deseja alterar..." : "Escreva seu comentário..."}
              className="w-full rounded-lg border bg-white p-3"
            />
            <button
              name="kind"
              value={mode}
              disabled={pending}
              className="rounded-full px-4 py-1.5 text-xs font-medium text-white disabled:opacity-60"
              style={{ backgroundColor: accent }}
            >
              {pending ? "Enviando..." : mode === "changes_requested" ? "Enviar pedido de ajuste" : "Enviar comentário"}
            </button>
          </div>
        )}
        {!mode && <input type="hidden" name="message" value="" />}
        {state && <p className={state.error ? "text-red-600" : "text-emerald-700"}>{state.error ?? state.ok}</p>}
      </form>

      {(history.length > 0 || versions.length > 0) && (
        <button type="button" onClick={() => setShowHistory(!showHistory)} className="text-xs text-neutral-500 underline">
          {showHistory ? "Ocultar histórico" : `Ver histórico (${history.length})${versions.length ? ` e versões anteriores (${versions.length})` : ""}`}
        </button>
      )}

      {showHistory && (
        <div className="space-y-3">
          {history.length > 0 && (
            <ol className="space-y-2">
              {history.map((h) => (
                <li key={h.id} className={`rounded-xl p-2.5 ${h.role === "owner" ? "bg-sky-50" : "bg-neutral-50"}`}>
                  <p className="text-xs text-neutral-500">
                    <strong className="text-neutral-800">{h.author}</strong> · {FEEDBACK_LABEL[h.kind]} · v{h.version} · {fmt(h.at)}
                  </p>
                  {h.message && <p className="mt-1 whitespace-pre-line">{h.message}</p>}
                </li>
              ))}
            </ol>
          )}
          {versions.length > 0 && (
            <ul className="space-y-1">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate">
                    Versão {v.version} · {v.name}
                  </span>
                  <a href={v.download} className="flex shrink-0 items-center gap-1 underline">
                    <Download className="size-3" /> Baixar
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
