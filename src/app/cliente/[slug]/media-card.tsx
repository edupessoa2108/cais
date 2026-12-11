"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { itemLabel } from "@/lib/portal-labels";
import type { SocialItem } from "@/lib/portal-media";
import { cn } from "@/lib/utils";
import { Img, VideoBox, duration } from "./ui";

export type Orientation = "vertical" | "horizontal" | "square";

function orientationOf(w: number, h: number): Orientation {
  const r = w / h;
  return r < 0.9 ? "vertical" : r > 1.1 ? "horizontal" : "square";
}

/**
 * Proporção real do material: usa as dimensões salvas e, se faltarem (vídeo que o Drive ainda
 * não processou), mede a miniatura ou o próprio vídeo no navegador. Nunca presume 16:9.
 */
function useRatio(item: SocialItem) {
  const [dims, setDims] = useState(item.width && item.height ? { w: item.width, h: item.height } : null);
  const update = (w: number, h: number) => {
    if (!dims || Math.abs(w / h - dims.w / dims.h) > 0.02) setDims({ w, h });
  };
  return { dims, update, orientation: dims ? orientationOf(dims.w, dims.h) : null };
}

// Largura do card na grade de 6 colunas: verticais lado a lado, horizontais com mais espaço.
const SPAN: Record<Orientation | "unknown", string> = {
  vertical: "sm:col-span-2",
  square: "sm:col-span-2",
  horizontal: "sm:col-span-6 lg:col-span-3",
  unknown: "sm:col-span-2",
};

export function displayName(item: SocialItem, index: number) {
  return item.title || itemLabel(item, index);
}

/** Card de um material: mídia na proporção correta, identificação clara e download. */
export function MediaCard({
  item,
  index,
  accent,
  onOpen,
  solo = false,
  children,
}: {
  item: SocialItem;
  index: number;
  accent: string;
  onOpen?: (item: SocialItem) => void;
  /** Único item da seção horizontal: ocupa a largura toda. */
  solo?: boolean;
  children?: React.ReactNode;
}) {
  const { dims, update, orientation } = useRatio(item);
  const ratio = dims ? `${dims.w} / ${dims.h}` : "4 / 5";
  const name = displayName(item, index);
  const secondary = item.caption || (item.title ? null : item.name);

  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-[20px] bg-cartao shadow-[0_1px_2px_rgba(34,37,42,0.06),0_8px_24px_-12px_rgba(34,37,42,0.18)]",
        solo && orientation === "horizontal" ? "sm:col-span-6" : SPAN[orientation ?? "unknown"],
      )}
    >
      <div className="relative bg-grafite" style={{ aspectRatio: ratio }}>
        {item.kind === "video" ? (
          <VideoBox item={item} accent={accent} className="absolute inset-0 size-full" onDims={update} />
        ) : item.kind === "image" ? (
          <button type="button" onClick={() => onOpen?.(item)} className="absolute inset-0 block" aria-label={`Ampliar ${name}`}>
            <Img src={item.thumb} fallbackSrc={item.src} alt={name} className="size-full" onDims={update} />
          </button>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white/80">{item.name}</div>
        )}
        {orientation && item.kind === "video" && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium tracking-wide text-white backdrop-blur">
            {orientation === "vertical" ? "Vertical" : orientation === "square" ? "Quadrado" : "Horizontal"}
          </span>
        )}
      </div>
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: accent }}>
            {itemLabel(item, index)}
            {item.durationMs ? <span className="font-normal text-nevoa"> · {duration(item.durationMs)}</span> : null}
          </p>
          {name !== itemLabel(item, index) && <p className="font-editorial text-lg leading-snug">{name}</p>}
          {secondary && (
            <p className="line-clamp-2 text-sm text-nevoa" title={secondary}>
              {secondary}
            </p>
          )}
        </div>
        <a
          href={item.download} target="_blank" rel="noreferrer"
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-grafite/10 px-3 py-1.5 text-xs font-medium text-grafite transition hover:bg-mesa"
          aria-label={`Baixar ${name}`}
        >
          <Download className="size-3.5" /> Baixar
        </a>
      </div>
      {children}
    </article>
  );
}
