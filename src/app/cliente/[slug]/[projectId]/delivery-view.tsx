"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Download, MessageSquare, Play, Share2, X } from "lucide-react";
import { itemLabel, kindIndex } from "@/lib/portal-labels";
import type { MediaCategory, ReviewStatus } from "@/lib/types";
import type { SocialItem } from "@/lib/portal-media";
import type { FeedbackState } from "../actions";
import { DriveEmbed, duration, useRetrySrc, useStream } from "../ui";
import { FeedbackPanel, type HistoryItem, type VersionLink } from "./feedback-panel";

export type DeliveryItem = {
  id: string;
  category: MediaCategory;
  media: SocialItem;
  status: ReviewStatus;
  version: number;
  history: HistoryItem[];
  versions: VersionLink[];
  feedback: (state: FeedbackState, formData: FormData) => Promise<FeedbackState>;
};

export type DeliverySection = { id: string; label: string | null; title: string | null; description: string | null; items: DeliveryItem[] };

type Props = {
  title: string;
  subtitle: string;
  description: string | null;
  cover: string | null;
  coverPortrait: boolean;
  accent: string;
  backHref: string | null;
  sections: DeliverySection[];
};


/** Largura do contêiner, atualizada ao redimensionar a tela. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    setWidth(Math.floor(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Miniatura da galeria (direto do Google Drive), com novas tentativas se o Google falhar por instantes. */
function Thumb({ src, onRatio }: { src: string; onRatio?: (r: number) => void }) {
  const [current, retry] = useRetrySrc(src);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- miniatura direto do Google Drive
    <img
      src={current}
      alt=""
      loading="lazy"
      decoding="async"
      onError={retry}
      onLoad={(e) => {
        const img = e.currentTarget;
        if (onRatio && img.naturalWidth && img.naturalHeight) onRatio(img.naturalWidth / img.naturalHeight);
      }}
      className="size-full object-cover transition duration-700 group-hover:scale-[1.02]"
    />
  );
}

const ratioOf = (m: SocialItem) => (m.width && m.height ? m.width / m.height : null);
const displayName = (m: SocialItem, n: number) => m.title || itemLabel(m, n);

/**
 * Galeria em linhas justificadas: cada linha preenche a largura e todo material mantém a proporção
 * real (vertical, horizontal ou quadrado), sem cortes.
 */
function JustifiedGallery({
  items,
  onOpen,
  accent,
  measured,
  onMeasure,
}: {
  items: DeliveryItem[];
  onOpen: (id: string) => void;
  accent: string;
  measured: Record<string, number>;
  onMeasure: (id: string, ratio: number) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const mobile = width < 640;
  const target = mobile ? 300 : 400;
  const GAP = mobile ? 8 : 20;

  const rows = useMemo(() => {
    if (!width) return [];
    type Cell = { item: DeliveryItem; r: number };
    const fit = (cells: Cell[]) => (width - GAP * (cells.length - 1)) / cells.reduce((s, c) => s + c.r, 0);
    const groups: Cell[][] = [];
    let row: Cell[] = [];
    for (const item of items) {
      row.push({ item, r: ratioOf(item.media) ?? measured[item.id] ?? 1 });
      if (fit(row) <= target) {
        groups.push(row);
        row = [];
      }
    }
    // Última linha incompleta: junta com a anterior se não ficar baixa demais; senão estica até a largura
    // (com limite de altura). Assim nenhuma linha fica "solta" no fim.
    let lastFull = true;
    if (row.length) {
      const prev = groups[groups.length - 1];
      if (prev && fit([...prev, ...row]) >= target * 0.6) groups[groups.length - 1] = [...prev, ...row];
      else {
        groups.push(row);
        lastFull = fit(row) <= target * 1.6;
      }
    }
    return groups.map((cells, i) => {
      const full = i < groups.length - 1 || lastFull;
      const h = full ? fit(cells) : target;
      // Larguras inteiras que somam exatamente a largura útil: a sobra de arredondamento vai para o último item.
      const widths = cells.map((c) => Math.floor(c.r * h));
      if (full) widths[widths.length - 1] += width - GAP * (cells.length - 1) - widths.reduce((s, w) => s + w, 0);
      return { cells: cells.map((c, k) => ({ ...c, w: widths[k] })), h: Math.round(h), full };
    });
  }, [items, measured, width, target, GAP]);

  return (
    <div ref={ref} className="flex flex-col" style={{ gap: GAP }}>
      {rows.map((row, i) => (
        <div key={i} className={`flex ${row.full ? "" : "justify-center"}`} style={{ gap: GAP }}>
          {row.cells.map(({ item, w }) => {
            const m = item.media;
            const n = kindIndex(items.map((x) => x.media), items.indexOf(item));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpen(item.id)}
                style={{ width: w, height: row.h }}
                className="group relative shrink-0 overflow-hidden bg-grafite/10 outline-offset-4"
                aria-label={`Abrir ${displayName(m, n)}`}
              >
                <Thumb src={m.thumb} onRatio={ratioOf(m) || measured[item.id] ? undefined : (r) => onMeasure(item.id, r)} />
                <span className="pointer-events-none absolute inset-0 bg-black/0 transition duration-300 group-hover:bg-black/15" />
                {m.kind === "video" && (
                  <>
                    <span className="pointer-events-none absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full border border-white/70 bg-black/20 backdrop-blur-[2px] transition group-hover:scale-105">
                      <Play className="ml-0.5 size-5 fill-white text-white" strokeWidth={1.5} />
                    </span>
                    {m.durationMs ? (
                      <span className="pointer-events-none absolute bottom-3 right-3 font-editorial text-sm text-white drop-shadow">{duration(m.durationMs)}</span>
                    ) : null}
                  </>
                )}
                {item.status === "approved" && (
                  <span className="pointer-events-none absolute left-2 top-2 flex size-6 items-center justify-center rounded-full text-white" style={{ backgroundColor: accent }} title="Aprovado">
                    <Check className="size-3.5" />
                  </span>
                )}
                {item.status === "changes_requested" && (
                  <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-medium text-amber-950">Ajustes</span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Tamanho que cabe na tela mantendo a proporção do material. */
// Calculado no próprio render (o visualizador só abre no navegador): o player já nasce no tamanho certo,
// sem o quadro inicial 0×0 que quebra o player do Google Drive no celular.
function useFit(ratio: number, reserveRight: number) {
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    // No celular, barra de endereço e teclado mudam só a altura: ignorar evita redimensionar o player durante o uso.
    const onResize = () => setVp((v) => (touch && v.w === window.innerWidth ? v : { w: window.innerWidth, h: window.innerHeight }));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [touch]);
  // Celular deitado: só o cabeçalho ocupa altura (as setas ficam nas laterais).
  const landscapePhone = touch && vp.h < 500;
  const maxW = Math.max(1, vp.w - reserveRight - (vp.w < 640 ? 16 : landscapePhone ? 112 : 120));
  const maxH = Math.max(1, vp.h - (landscapePhone ? 64 : vp.w < 640 ? 150 : 140));
  const w = Math.max(1, Math.min(maxW, maxH * ratio));
  return { w: Math.round(w), h: Math.round(w / ratio), maxW: Math.round(maxW), maxH: Math.round(maxH), touch };
}

/** Visualizador em tela cheia: vídeo no player do Google Drive, foto em alta, setas, download e avaliação. */
function Viewer({
  items,
  index,
  onIndex,
  onClose,
  accent,
  measured,
  onMeasure,
}: {
  items: DeliveryItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  accent: string;
  measured: Record<string, number>;
  onMeasure: (id: string, ratio: number) => void;
}) {
  const item = items[index];
  const m = item.media;
  const [panel, setPanel] = useState(false);
  // Proporção salva, ou medida na miniatura da galeria; nunca presume 16:9 se já foi medida.
  const ratio = ratioOf(m) ?? measured[item.id] ?? 16 / 9;
  const setRatio = (r: number) => onMeasure(item.id, r);
  const wide = typeof window !== "undefined" && window.innerWidth >= 1024;
  const fit = useFit(ratio, panel && wide ? 380 : 0);
  // Player nativo com o arquivo direto do Google; o player do Drive fica de reserva.
  const [stream, failStream, pending] = useStream(m);
  const drive = !!m.embed && !stream && !pending;
  const touch = useRef<number | null>(null);
  const n = kindIndex(items.map((x) => x.media), index);

  const go = useCallback((d: number) => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("textarea, input")) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [go, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={displayName(m, n)}
      className="fixed inset-0 z-50 flex flex-col bg-[#0b0b0c] text-white"
      // Deslizar troca de item, mas não ao arrastar a barra do player nem ao rolar o painel de avaliação.
      onTouchStart={(e) => (touch.current = (e.target as HTMLElement).closest("video, aside") ? null : e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <div className="flex items-center justify-between gap-3 px-3 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="truncate font-editorial text-lg leading-tight">{displayName(m, n)}</p>
          <p className="text-xs text-white/55">
            {index + 1} de {items.length}
            {m.durationMs ? ` · ${duration(m.durationMs)}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPanel(!panel)}
            aria-pressed={panel}
            className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
          >
            <MessageSquare className="size-3.5" /> Avaliar
          </button>
          <a
            href={m.download}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white"
            style={{ backgroundColor: accent }}
          >
            <Download className="size-3.5" /> Baixar
          </a>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="Fechar">
            <X className="size-5" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 items-center justify-center">
          {/* No toque, o player do Google precisa de altura para os controles (num quadro baixo eles ficam cortados): ocupa a área toda e centraliza o vídeo sozinho. */}
          <div
            key={item.id}
            style={m.kind === "video" && drive && fit.touch ? { width: fit.maxW, height: fit.maxH } : { width: fit.w, height: fit.h }}
            className="overflow-hidden rounded-[4px] bg-black"
          >
            {m.kind === "video" ? (
              drive ? (
                <DriveEmbed item={m} className="size-full" />
              ) : (
                <video
                  key={stream ?? m.src}
                  src={pending ? undefined : (stream ?? m.src)}
                  poster={m.thumb}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  onError={stream ? failStream : undefined}
                  onLoadedMetadata={(e) => e.currentTarget.videoWidth && setRatio(e.currentTarget.videoWidth / e.currentTarget.videoHeight)}
                  className="size-full object-contain"
                />
              )
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- foto em alta direto do Google Drive
              <img
                src={m.src}
                alt={displayName(m, n)}
                onLoad={(e) => !ratioOf(m) && e.currentTarget.naturalWidth && setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
                className="size-full object-contain"
              />
            )}
          </div>
          {items.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:block" aria-label="Anterior">
                <ChevronLeft className="size-6" />
              </button>
              <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:block" aria-label="Próximo">
                <ChevronRight className="size-6" />
              </button>
            </>
          )}
        </div>

        {panel && (
          // Painel claro e fixo (independe do tema): avaliar, comentar e ver o histórico.
          <aside className="absolute inset-x-0 bottom-0 max-h-[70%] overflow-y-auto rounded-t-2xl bg-white text-[#22252a] lg:static lg:max-h-none lg:w-[380px] lg:rounded-none">
            <div className="flex items-center justify-between px-4 pt-4">
              <p className="font-editorial text-lg">Sua avaliação</p>
              <button type="button" onClick={() => setPanel(false)} className="rounded-full p-1.5 hover:bg-neutral-100" aria-label="Fechar avaliação">
                <X className="size-4" />
              </button>
            </div>
            <FeedbackPanel key={item.id} action={item.feedback} status={item.status} version={item.version} history={item.history} versions={item.versions} accent={accent} />
          </aside>
        )}
      </div>

      {/* No celular o player do Google captura o toque: setas visíveis em vez de depender do deslizar. */}
      {items.length > 1 && (
        <div className="flex items-center justify-between px-3 pb-4 pt-2 font-editorial text-base sm:hidden">
          <button type="button" onClick={() => go(-1)} className="flex items-center gap-1 rounded-full px-3 py-2 text-white/85 active:bg-white/10">
            <ChevronLeft className="size-5" strokeWidth={1.5} /> Anterior
          </button>
          <span className="text-sm text-white/50">
            {index + 1} / {items.length}
          </span>
          <button type="button" onClick={() => go(1)} className="flex items-center gap-1 rounded-full px-3 py-2 text-white/85 active:bg-white/10">
            Próximo <ChevronRight className="size-5" strokeWidth={1.5} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Lista de downloads: cada arquivo sai direto do Google Drive. */
function DownloadsDialog({ sections, onClose, accent }: { sections: DeliverySection[]; onClose: () => void; accent: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Baixar arquivos" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 text-[#22252a] sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-editorial text-2xl">Baixar arquivos</p>
            <p className="text-sm text-neutral-500">Os arquivos originais saem direto do Google Drive.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-neutral-100" aria-label="Fechar">
            <X className="size-5" />
          </button>
        </div>
        <div className="space-y-5">
          {sections.map((s) => (
            <div key={s.id} className="space-y-1">
              {s.title && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">{s.title}</p>}
              <ul className="divide-y rounded-xl border">
                {s.items.map((it, i) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate">{displayName(it.media, kindIndex(s.items.map((x) => x.media), i))}</span>
                    <a
                      href={it.media.download}
                      target="_blank"
                      rel="noreferrer"
                      className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white"
                      style={{ backgroundColor: accent }}
                    >
                      <Download className="size-3.5" /> Baixar
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DeliveryView({ title, subtitle, description, cover, coverPortrait, accent, backHref, sections }: Props) {
  const all = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const [open, setOpen] = useState<number | null>(null);
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const onMeasure = useCallback((id: string, r: number) => setMeasured((prev) => (prev[id] === r ? prev : { ...prev, [id]: r })), []);
  const [downloads, setDownloads] = useState(false);
  const [shared, setShared] = useState(false);
  const total = all.length;
  const videos = all.filter((i) => i.media.kind === "video").length;
  const photos = all.filter((i) => i.media.kind === "image").length;

  async function share() {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2500);
      }
    } catch {}
  }

  return (
    <>
      {/* Capa em tela cheia, nítida: o trabalho é o protagonista (inspiração editorial, sem moldura). */}
      <header className={`relative flex h-[100svh] min-h-[480px] items-end justify-center overflow-hidden bg-black text-white ${coverPortrait && cover ? "sm:items-center" : ""}`}>
        {cover && (
          // Capa vertical (ex.: Reels) não é esticada: vira um fundo desfocado de propósito.
          // eslint-disable-next-line @next/next/no-img-element -- capa direto do Google Drive
          <img
            src={cover}
            alt=""
            className={`absolute inset-0 size-full object-cover ${coverPortrait ? "scale-110 opacity-60 blur-2xl" : "animate-[portal-zoom_18s_ease-out_forwards]"}`}
          />
        )}
        <div className="absolute inset-0 bg-black/15" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
        {backHref && (
          <Link href={backHref} className="absolute left-5 top-5 flex items-center gap-2 font-editorial text-base text-white/85 hover:text-white sm:left-10 sm:top-8">
            <ArrowLeft className="size-4" strokeWidth={1.5} /> Entregas
          </Link>
        )}
        {coverPortrait && cover ? (
          // Capa vertical: o quadro nítido ao lado do título, sobre o fundo desfocado.
          <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-8 px-6 pb-24 sm:flex-row sm:justify-center sm:gap-16 sm:pb-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- capa direto do Google Drive */}
            <img src={cover} alt="" className="h-[44svh] w-auto object-cover shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] sm:order-2 sm:h-[70svh]" />
            <div className="max-w-xl text-center sm:text-left">
              <h1 className="font-editorial text-5xl font-medium leading-[1.02] tracking-tight sm:text-8xl">{title}</h1>
              <p className="mt-5 font-editorial text-lg text-white/90 sm:text-xl">{subtitle}</p>
            </div>
          </div>
        ) : (
          // Título na base da capa: o centro costuma ter o nome escrito na própria foto.
          <div className="relative mx-auto w-full max-w-[1500px] px-6 pb-24 sm:px-12 sm:pb-20">
            <h1 className="font-editorial text-5xl font-medium leading-[1.02] tracking-tight sm:text-7xl">{title}</h1>
            <p className="mt-4 font-editorial text-lg text-white/90 sm:text-xl">{subtitle}</p>
          </div>
        )}
        <a href="#galeria" className="absolute bottom-8 left-1/2 -translate-x-1/2 p-2 text-white/80 transition hover:translate-y-1 hover:text-white" aria-label="Ver os materiais">
          <ArrowDown className="size-6" strokeWidth={1.25} />
        </a>
      </header>

      {/* Barra fixa, discreta e na cor do fundo: capítulos à esquerda, ações à direita. */}
      <div id="galeria" className="sticky top-0 z-30 bg-mesa">
        <div className="mx-auto flex max-w-[1500px] items-center gap-2 px-4 py-4 font-editorial sm:gap-6 sm:px-12 sm:py-6">
          <nav aria-label="Capítulos" className="no-scrollbar flex min-w-0 flex-1 gap-5 overflow-x-auto text-base sm:text-lg">
            {sections.length > 1 ? (
              sections.map((s) => (
                <a key={s.id} href={`#cap-${s.id}`} className="shrink-0 text-nevoa transition hover:text-grafite">
                  {s.title}
                </a>
              ))
            ) : (
              <span className="truncate text-nevoa">
                {[videos && `${videos} ${videos === 1 ? "vídeo" : "vídeos"}`, photos && `${photos} ${photos === 1 ? "foto" : "fotos"}`].filter(Boolean).join(" · ") || `${total} arquivos`}
              </span>
            )}
          </nav>
          <button type="button" onClick={share} className="flex shrink-0 items-center gap-2 px-2 py-2 text-base transition hover:opacity-70 sm:text-lg" aria-label="Compartilhar">
            <Share2 className="size-[18px]" strokeWidth={1.5} /> <span className="hidden sm:inline">{shared ? "Link copiado" : "Compartilhar"}</span>
          </button>
          <button
            type="button"
            onClick={() => setDownloads(true)}
            className="flex shrink-0 items-center gap-2 rounded-[6px] border border-grafite/40 px-4 py-2.5 text-base transition hover:border-grafite hover:bg-grafite/5 sm:px-7 sm:py-3 sm:text-lg"
          >
            <span className="sm:hidden">
              <Download className="size-[18px]" strokeWidth={1.5} />
            </span>
            <span className="hidden sm:inline">Baixar arquivos</span>
            <ChevronDown className="hidden size-4 sm:block" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-[1500px] space-y-24 px-2 pb-16 pt-2 sm:px-12 sm:pb-24">
        {description && <p className="mx-auto max-w-2xl whitespace-pre-line pt-8 text-center font-editorial text-xl leading-relaxed text-grafite/80 sm:text-2xl">{description}</p>}
        {!total && <p className="py-16 text-center font-editorial text-lg text-nevoa">Os arquivos desta entrega aparecem aqui assim que forem publicados.</p>}
        {sections.map((s) => (
          <section key={s.id} id={`cap-${s.id}`} className="scroll-mt-24 space-y-10">
            {s.title && (
              <header className="mx-auto max-w-2xl space-y-3 pt-6 text-center">
                {s.label && <p className="font-editorial text-sm italic tracking-wide text-nevoa">{s.label}</p>}
                <h2 className="font-editorial text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{s.title}</h2>
                <span aria-hidden className="mx-auto block h-px w-12" style={{ backgroundColor: accent }} />
                {s.description && <p className="whitespace-pre-line font-editorial text-lg leading-relaxed text-nevoa">{s.description}</p>}
              </header>
            )}
            <JustifiedGallery
              items={s.items}
              accent={accent}
              measured={measured}
              onMeasure={onMeasure}
              onOpen={(id) => setOpen(all.findIndex((x) => x.id === id))}
            />
          </section>
        ))}
      </main>

      {open !== null && all[open] && (
        <Viewer items={all} index={open} onIndex={setOpen} onClose={() => setOpen(null)} accent={accent} measured={measured} onMeasure={onMeasure} />
      )}
      {downloads && <DownloadsDialog sections={sections} accent={accent} onClose={() => setDownloads(false)} />}
    </>
  );
}
