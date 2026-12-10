"use client";

import { useEffect, useState } from "react";
import { Download, Play, X } from "lucide-react";
import type { SocialItem } from "@/lib/portal-media";
import { cn } from "@/lib/utils";

/** Imagem com skeleton enquanto carrega e fallback quando a miniatura ainda não existe. */
type Dims = (width: number, height: number) => void;

export function Img({ src, alt, className, fallbackSrc, onDims }: { src: string; alt: string; className?: string; fallbackSrc?: string; onDims?: Dims }) {
  const [current, setCurrent] = useState(src);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const loaded = (el: HTMLImageElement) => {
    setState("ok");
    if (el.naturalWidth && el.naturalHeight) onDims?.(el.naturalWidth, el.naturalHeight);
  };
  return (
    <span className={cn("relative block overflow-hidden bg-[#dfe2e6]", className)}>
      {state === "loading" && <span className="absolute inset-0 animate-pulse bg-[#d6dade]" />}
      {state !== "error" ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária
        <img
          src={current}
          alt={alt}
          loading="lazy"
          decoding="async"
          // Em conexões rápidas a imagem termina antes do React assumir a página e o onLoad se perde.
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0) loaded(el);
          }}
          onLoad={(e) => loaded(e.currentTarget)}
          onError={() => (fallbackSrc && current !== fallbackSrc ? setCurrent(fallbackSrc) : setState("error"))}
          className={cn("size-full object-cover transition-opacity duration-300", state === "ok" ? "opacity-100" : "opacity-0")}
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-nevoa">
          <Play className="size-8" />
        </span>
      )}
    </span>
  );
}

/** Vídeo sob demanda: mostra a capa e só busca o vídeo quando o cliente toca em reproduzir. */
export function VideoBox({ item, className, accent, onDims }: { item: SocialItem; className?: string; accent: string; onDims?: Dims }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-3 bg-grafite p-6 text-center text-sm text-white", className)}>
        <p>Este vídeo não pode ser reproduzido no navegador.</p>
        <a href={item.download} target="_blank" rel="noreferrer" className="rounded-full px-4 py-2 font-medium" style={{ backgroundColor: accent }}>
          Baixar o original
        </a>
      </div>
    );
  }
  if (!playing) {
    return (
      <button type="button" onClick={() => setPlaying(true)} className={cn("group relative block w-full", className)} aria-label={`Assistir ${item.title ?? item.name}`}>
        <Img src={item.thumb} alt="" className="size-full" onDims={onDims} />
        <span className="absolute inset-0 flex items-center justify-center bg-black/10 transition group-hover:bg-black/20">
          <span className="flex size-16 items-center justify-center rounded-full bg-white/90 shadow-lg">
            <Play className="ml-1 size-7 fill-grafite text-grafite" />
          </span>
        </span>
        {item.durationMs ? (
          <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{duration(item.durationMs)}</span>
        ) : null}
      </button>
    );
  }
  if (item.embed) return <DriveEmbed item={item} className={className} />;
  return (
    <video
      src={item.src}
      poster={item.thumb}
      controls
      autoPlay
      playsInline
      preload="metadata"
      // A proporção real do vídeo (já com a rotação do celular aplicada) corrige o quadro durante a reprodução.
      onLoadedMetadata={(e) => e.currentTarget.videoWidth && onDims?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
      onError={() => setFailed(true)}
      className={cn("w-full bg-black object-contain", className)}
    />
  );
}

/** Player do Google Drive: o vídeo vem direto do Google, sem passar pelo servidor da cais. */
export function DriveEmbed({ item, className }: { item: SocialItem; className?: string }) {
  return (
    <iframe
      src={item.embed!}
      title={item.title ?? item.name}
      allow="autoplay; fullscreen; encrypted-media"
      referrerPolicy="no-referrer"
      className={cn("w-full border-0 bg-black", className)}
    />
  );
}

export function duration(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function dateLabel(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

/** Foto em tela cheia, carregando o original em alta resolução. */
export function Lightbox({ item, onClose, accent }: { item: SocialItem; onClose: () => void; accent: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={item.title ?? item.name} className="fixed inset-0 z-50 flex flex-col bg-black" onClick={onClose}>
      <div className="flex items-center justify-between gap-3 p-3 text-white" onClick={(e) => e.stopPropagation()}>
        <p className="truncate text-sm text-white/80">{item.title ?? item.name}</p>
        <div className="flex items-center gap-2">
          <a href={item.download} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium" style={{ backgroundColor: accent }}>
            <Download className="size-3.5" /> Baixar original
          </a>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="Fechar">
            <X className="size-5" />
          </button>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- original em alta resolução */}
      <img src={item.src} alt={item.title ?? item.name} className="m-auto max-h-[88vh] max-w-full object-contain" />
    </div>
  );
}
