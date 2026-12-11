"use client";

import { useActionState, useState, useTransition } from "react";
import { Copy, ExternalLink, RefreshCw } from "lucide-react";
import type { PortalFormState } from "./actions";
import { DEFAULT_BG, PORTAL_PRESETS, portalTheme, type PortalFont } from "@/lib/portal-theme";

type Props = {
  enabled: boolean;
  slug: string | null;
  welcome: string | null;
  hasPassword: boolean;
  design: { template: "social" | "album" | "files"; title: string | null; feed: boolean; stories: boolean; reels: boolean };
  appearance: { bg: string | null; font: PortalFont; accent: string };
  /** Classes das fontes do portal (para a prévia ficar igual ao portal). */
  fontVars: string;
  toggle: (enabled: boolean) => Promise<PortalFormState>;
  regenerate: () => Promise<PortalFormState>;
  save: (state: PortalFormState, formData: FormData) => Promise<PortalFormState>;
};

const TEMPLATES = [
  { value: "social", title: "Social", desc: "Stories no topo, Feed e Reels. Ideal para conteúdo de redes." },
  { value: "album", title: "Álbum / Evento", desc: "Capa grande e capítulos com fotos e filmes. Ideal para casamentos e eventos." },
  { value: "files", title: "Entregas", desc: "Lista simples de entregas com download e aprovação." },
] as const;

/** Aparência do portal: fundo (modelos prontos ou cor livre), destaque e fonte, com prévia ao vivo. */
function Appearance({ initial, fontVars }: { initial: Props["appearance"]; fontVars: string }) {
  const [bg, setBg] = useState(initial.bg ?? DEFAULT_BG);
  const [accent, setAccent] = useState(initial.accent);
  const [font, setFont] = useState<PortalFont>(initial.font);
  const theme = portalTheme(bg, font);

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Aparência do portal</legend>
      <input type="hidden" name="portal_bg" value={bg} />
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-3 text-sm">
          <div className="space-y-1.5">
            <span className="text-muted-foreground">Fundo</span>
            <div className="flex flex-wrap items-center gap-2">
              {PORTAL_PRESETS.map((p) => (
                <button
                  key={p.bg}
                  type="button"
                  onClick={() => setBg(p.bg)}
                  aria-pressed={bg.toLowerCase() === p.bg}
                  title={p.name}
                  className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs ${bg.toLowerCase() === p.bg ? "border-sunset ring-1 ring-sunset" : ""}`}
                >
                  <span className="size-5 rounded-full border" style={{ backgroundColor: p.bg }} />
                  {p.name}
                </button>
              ))}
              <label className="flex cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs">
                <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label="Cor de fundo personalizada" />
                Outra cor
              </label>
            </div>
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2">
              <input type="color" name="accent_color" value={accent} onChange={(e) => setAccent(e.target.value)} className="size-8 cursor-pointer rounded border p-0.5" />
              <span>
                <span className="block">Cor de destaque</span>
                <span className="text-xs text-muted-foreground">Botões e detalhes</span>
              </span>
            </label>
            <div className="space-y-1">
              <span className="text-muted-foreground">Títulos</span>
              <div className="flex gap-2">
                {(
                  [
                    ["serif", "Clássico", "font-serif"],
                    ["sans", "Moderno", "font-sans"],
                  ] as const
                ).map(([v, label, cls]) => (
                  <label key={v} className={`cursor-pointer rounded-lg border px-3 py-1.5 has-checked:border-sunset has-checked:ring-1 has-checked:ring-sunset ${cls}`}>
                    <input type="radio" name="portal_font" value={v} checked={font === v} onChange={() => setFont(v)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
        {/* Prévia: o mesmo cálculo de cores usado no portal. */}
        <div className={`${fontVars} portal overflow-hidden rounded-xl border`} style={theme} aria-hidden>
          <div className="relative flex h-24 items-end justify-center bg-gradient-to-b from-neutral-500 to-neutral-800 pb-3">
            <span className="font-editorial text-2xl text-white">Ana &amp; Pedro</span>
          </div>
          <div className="space-y-2 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: accent }}>
                Capítulo 01
              </span>
              <span className="rounded-full border border-grafite/20 px-2 py-0.5 text-[10px]">Baixar</span>
            </div>
            <p className="font-editorial text-lg leading-tight">Cerimônia</p>
            <div className="flex gap-1.5">
              <span className="h-14 w-8 rounded bg-grafite/15" />
              <span className="h-14 w-24 rounded bg-grafite/15" />
              <span className="h-14 w-8 rounded bg-grafite/15" />
            </div>
            <p className="text-[11px] text-nevoa">Texto secundário</p>
          </div>
        </div>
      </div>
    </fieldset>
  );
}

export function PortalSettings({ enabled, slug, welcome, hasPassword, design, appearance, fontVars, toggle, regenerate, save }: Props) {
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
        <Appearance initial={appearance} fontVars={fontVars} />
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
          <p className="text-xs text-muted-foreground">O modelo vale para a página inicial do portal. Cada entrega abre numa galeria com capa em tela cheia.</p>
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
