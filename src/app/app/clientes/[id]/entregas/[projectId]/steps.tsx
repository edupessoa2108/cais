"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, Circle, ExternalLink, Eye, EyeOff, Rocket } from "lucide-react";
import { PROJECT_STATUS_LABEL, type Project } from "@/lib/types";
import { setPublished, updateProject, type ActionResult } from "../actions";

/** Cabeçalho numerado de cada etapa do fluxo de entrega. */
export function Step({ n, title, hint, done, children, id }: { n: number; title: string; hint: string; done?: boolean; children: React.ReactNode; id: string }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-2xl border bg-white">
      <header className="flex items-start gap-3 border-b px-4 py-4 sm:px-5">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${done ? "bg-success text-white" : "bg-petroleo text-white"}`}
          aria-hidden
        >
          {done ? <CheckCircle2 className="size-4" /> : n}
        </span>
        <div className="min-w-0">
          <h3 className="font-heading text-base font-semibold">
            <span className="sr-only">Etapa {n}: </span>
            {title}
          </h3>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Mapa do fluxo: mostra em que ponto a entrega está e leva a cada etapa. */
export function StepNav({ steps }: { steps: { id: string; label: string; done: boolean }[] }) {
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-sm transition hover:border-petroleo/40">
            {s.done ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <Circle className="size-4 shrink-0 text-muted-foreground" />}
            <span className="truncate">
              <span className="text-muted-foreground">{i + 1}.</span> {s.label}
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

function Feedback({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.error ? "text-destructive" : "text-success"}`}>
      {state.error ?? state.ok}
    </p>
  );
}

export function InfoForm({ clientId, project }: { clientId: string; project: Project }) {
  const [state, action, pending] = useActionState(updateProject.bind(null, clientId, project.id), null);
  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">Título da entrega</span>
        <input name="title" required maxLength={120} defaultValue={project.title} className="h-10 w-full rounded-lg border px-3" />
        <span className="block text-xs text-muted-foreground">É o nome que o cliente vê no portal.</span>
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">Descrição (opcional)</span>
        <textarea
          name="description"
          rows={3}
          maxLength={5000}
          defaultValue={project.description ?? ""}
          placeholder="Ex: Aqui estão os vídeos da campanha, organizados em capítulos. Assista na ordem e aprove cada um."
          className="w-full rounded-lg border p-3"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Data de entrega</span>
          <input name="delivery_date" type="date" defaultValue={project.delivery_date ?? ""} className="h-10 w-full rounded-lg border px-3" />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Status interno</span>
          <select name="status" defaultValue={project.status} className="h-10 w-full rounded-lg border bg-white px-3">
            {Object.entries(PROJECT_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Estilo (se não houver capítulos)</span>
          <select name="presentation" defaultValue={project.presentation ?? ""} className="h-10 w-full rounded-lg border bg-white px-3">
            <option value="">Igual ao portal do cliente</option>
            <option value="social">Social (Stories, Feed e Reels)</option>
            <option value="album">Álbum / Evento</option>
            <option value="files">Só arquivos para avaliar e baixar</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-xl bg-petroleo px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {pending ? "Salvando..." : "Salvar informações"}
        </button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function PublishPanel({
  clientId,
  projectId,
  published,
  previewUrl,
  checks,
}: {
  clientId: string;
  projectId: string;
  published: boolean;
  previewUrl: string | null;
  checks: { label: string; ok: boolean; optional?: boolean }[];
}) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<ActionResult | null>(null);
  const blocking = checks.filter((c) => !c.ok && !c.optional);

  return (
    <div className="space-y-5">
      <ul className="space-y-2 text-sm">
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-2">
            {c.ok ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
            ) : (
              <Circle className={`mt-0.5 size-4 shrink-0 ${c.optional ? "text-muted-foreground" : "text-amber-600"}`} />
            )}
            <span className={c.ok ? "" : "text-muted-foreground"}>
              {c.label}
              {!c.ok && c.optional && " (opcional)"}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        {previewUrl ? (
          <a
            href={previewUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <Eye className="size-4" /> Ver como o cliente <ExternalLink className="size-3.5 text-muted-foreground" />
          </a>
        ) : null}
        <button
          type="button"
          disabled={pending || (!published && blocking.length > 0)}
          onClick={() => start(async () => setState(await setPublished(clientId, projectId, !published)))}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-50 ${
            published ? "border text-foreground hover:bg-muted" : "bg-sunset text-white hover:bg-sunset/90"
          }`}
        >
          {published ? <EyeOff className="size-4" /> : <Rocket className="size-4" />}
          {pending ? "Aguarde..." : published ? "Retirar do portal" : "Publicar para o cliente"}
        </button>
        <Feedback state={state} />
      </div>
      <p className="text-xs text-muted-foreground">
        {published
          ? "Publicada: o cliente assiste e baixa direto do seu Google Drive (link de leitura ativo só enquanto estiver publicada). Alterações nos capítulos aparecem na hora."
          : "Rascunho: só você vê. Ao publicar, a cais ativa o link de leitura dos arquivos no seu Drive; ao retirar, desativa."}
      </p>
    </div>
  );
}
