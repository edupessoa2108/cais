"use client";

import { useActionState, useState, useTransition } from "react";
import { Copy, ExternalLink, RefreshCw } from "lucide-react";
import type { PortalFormState } from "./actions";

type Props = {
  enabled: boolean;
  slug: string | null;
  welcome: string | null;
  hasPassword: boolean;
  design: { template: "social" | "album" | "files"; title: string | null; feed: boolean; stories: boolean; reels: boolean };
  toggle: (enabled: boolean) => Promise<PortalFormState>;
  regenerate: () => Promise<PortalFormState>;
  save: (state: PortalFormState, formData: FormData) => Promise<PortalFormState>;
};

const TEMPLATES = [
  { value: "social", title: "Social", desc: "Stories no topo, Feed e Reels. Ideal para conteúdo de redes." },
  { value: "album", title: "Álbum / Evento", desc: "Capa grande e capítulos com fotos e filmes. Ideal para casamentos e eventos." },
  { value: "files", title: "Entregas", desc: "Lista simples de entregas com download e aprovação." },
] as const;

export function PortalSettings({ enabled, slug, welcome, hasPassword, design, toggle, regenerate, save }: Props) {
  const [msg, setMsg] = useState<PortalFormState>(null);
  const [pending, start] = useTransition();
  const [state, formAction, saving] = useActionState(save, null);
  const url = slug ? `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/cliente/${slug}` : "";
  const run = (fn: () => Promise<PortalFormState>) => start(async () => setMsg(await fn()));
  const feedback = msg ?? state;

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-heading font-semibold">Portal do cliente</p>
            <p className="text-sm text-muted-foreground">
              Página exclusiva onde o cliente assiste, baixa e comenta os materiais. Só aparecem as entregas marcadas como
              visíveis.
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => toggle(!enabled))}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium ${enabled ? "border hover:bg-muted" : "bg-sunset text-white hover:bg-sunset/90"}`}
          >
            {enabled ? "Desativar portal" : "Ativar portal"}
          </button>
        </div>

        {enabled && slug && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3 text-sm">
              <code className="min-w-0 flex-1 truncate">{url}</code>
              <button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => setMsg({ ok: "Link copiado." }))} className="flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-white">
                <Copy className="size-3.5" /> Copiar
              </button>
              <a href={`/cliente/${slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-white">
                <ExternalLink className="size-3.5" /> Abrir
              </a>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(regenerate)}
              className="flex items-center gap-1.5 text-sm text-destructive hover:underline"
            >
              <RefreshCw className="size-3.5" /> Gerar link novo (revoga o atual)
            </button>
          </div>
        )}
      </section>

      <form action={formAction} className="space-y-4 rounded-xl border bg-white p-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Modelo de apresentação</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {TEMPLATES.map((t) => (
              <label key={t.value} className="flex cursor-pointer gap-3 rounded-xl border p-3 text-sm has-checked:border-sunset has-checked:ring-1 has-checked:ring-sunset">
                <input type="radio" name="template" value={t.value} defaultChecked={design.template === t.value} className="mt-1 accent-sunset" />
                <span>
                  <span className="block font-medium">{t.title}</span>
                  <span className="text-muted-foreground">{t.desc}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Cada entrega pode usar outro modelo (escolha na página da entrega).</p>
        </fieldset>
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="font-medium">No modelo Social, mostrar:</span>
          {(
            [
              ["show_stories", "Stories", design.stories],
              ["show_feed", "Feed", design.feed],
              ["show_reels", "Reels", design.reels],
            ] as const
          ).map(([name, label, on]) => (
            <label key={name} className="flex items-center gap-1.5">
              <input type="checkbox" name={name} defaultChecked={on} className="size-4 accent-sunset" /> {label}
            </label>
          ))}
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Título da experiência (opcional)</span>
          <input name="title" maxLength={80} defaultValue={design.title ?? ""} placeholder="Ex: Ana & Pedro, ou o nome do cliente" className="h-10 w-full rounded-lg border px-3" />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Mensagem de boas-vindas</span>
          <textarea
            name="welcome"
            rows={3}
            maxLength={1000}
            defaultValue={welcome ?? ""}
            placeholder="Olá! Aqui estão todos os materiais produzidos para você."
            className="w-full rounded-lg border p-3"
          />
        </label>
        <div className="space-y-2 text-sm">
          <span className="font-medium">Senha de acesso {hasPassword ? "(ativa)" : "(opcional)"}</span>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            maxLength={100}
            placeholder={hasPassword ? "Digite para trocar a senha" : "Deixe em branco para acesso só pelo link"}
            className="h-10 w-full rounded-lg border px-3"
          />
          {hasPassword && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="remove_password" className="size-4" /> Remover senha
            </label>
          )}
          <p className="text-xs text-muted-foreground">Trocar a senha desconecta quem já tinha entrado.</p>
        </div>
        <button disabled={saving} className="rounded-xl bg-petroleo px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </form>

      {feedback && <p className={`text-sm ${feedback.error ? "text-destructive" : "text-emerald-700"}`}>{feedback.error ?? feedback.ok}</p>}
    </div>
  );
}
