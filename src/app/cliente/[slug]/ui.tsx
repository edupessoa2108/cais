"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Play, X } from "lucide-react";
import type { SocialItem } from "@/lib/portal-media";
import { cn } from "@/lib/utils";

/** Imagem com skeleton enquanto carrega e fallback quando a miniatura ainda não existe. */
type Dims = (width: number, height: number) => void;

/**
 * Miniaturas do Google Drive às vezes falham por instantes (o Google limita rajadas de pedidos ou ainda está
 * gerando a imagem). Tenta de novo até 3 vezes, com intervalo crescente, antes de desistir.
 */
export function useRetrySrc(src: string) {
  const [attempt, setAttempt] = useState(0);
  const current = attempt ? `${src}${src.includes("?") ? "&" : "?"}r=${attempt}` : src;
  const onError = () => {
    if (attempt >= 3) return false;
    setTimeout(() => setAttempt((a) => a + 1), 700 * (attempt + 1));
    return true;
  };
  return [current, onError] as const;
}

export function Img({ src, alt, className, fallbackSrc, onDims }: { src: string; alt: string; className?: string; fallbackSrc?: string; onDims?: Dims }) {
  const [base, setCurrent] = useState(src);
  const [current, retry] = useRetrySrc(base);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const loaded = (el: HTMLImageElement) => {
    setState("ok");
    if (el.naturalWidth && el.naturalHeight) onDims?.(el.naturalWidth, el.naturalHeight);
  };
  return (
    <span className={cn("relative block overflow-hidden bg-grafite/10", className)}>
      {state === "loading" && <span className="absolute inset-0 animate-pulse bg-grafite/15" />}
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
          onError={() => {
            if (retry()) return;
            if (fallbackSrc && base !== fallbackSrc) setCurrent(fallbackSrc);
            else setState("error");
          }}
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

// Arquivos que o Google recusou no player nativo (API desativada, formato sem suporte): esses usam o player do Drive.
const streamFailed = new Set<string>();

/**
 * Endereço direto do vídeo para o player nativo (controles do próprio celular, que somem sozinhos),
 * ou null para usar o player do Drive. `fail` troca para o player do Drive quando o navegador não consegue tocar.
 */
// O Google só entrega vídeos grandes em partes: o service worker precisa estar no controle antes do player pedir o arquivo.
let workerReady: Promise<void> | null = null;
function streamWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve();
  workerReady ??= new Promise<void>((resolve) => {
    if (navigator.serviceWorker.controller) return resolve();
    navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
    navigator.serviceWorker.register("/drive-stream-sw.js").catch(() => resolve());
    setTimeout(resolve, 4000); // sem resposta: tenta direto (o player do Drive fica de reserva)
  });
  return workerReady;
}

export function useStream(item: SocialItem | undefined) {
  const [, rerender] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    streamWorker().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  const url = item?.stream;
  const src = ready && url && !streamFailed.has(url) ? url : null;
  const fail = useCallback(() => {
    if (!url) return;
    streamFailed.add(url);
    rerender((n) => n + 1);
  }, [url]);
  // pending: ainda esperando o service worker (não mostrar o player do Drive por engano).
  return [src, fail, !!url && !ready] as const;
}

/** Vídeo sob demanda: mostra a capa e só busca o vídeo quando o cliente toca em reproduzir. */
export function VideoBox({ item, className, accent, onDims }: { item: SocialItem; className?: string; accent: string; onDims?: Dims }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [stream, failStream, pending] = useStream(item);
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
  // No toque, o player do Google não cabe num cartão (controles cortados): abre em tela inteira.
  const overlay = playing && !pending && !stream && !!item.embed && window.matchMedia("(pointer: coarse)").matches;
  if (!playing || overlay || pending) {
    return (
      <>
      {overlay && <VideoOverlay item={item} onClose={() => setPlaying(false)} />}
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
      </>
    );
  }
  if (item.embed && !stream) return <DriveEmbed item={item} className={className} />;
  return (
    <video
      key={stream ?? item.src}
      src={stream ?? item.src}
      poster={item.thumb}
      controls
      autoPlay
      playsInline
      preload="metadata"
      // A proporção real do vídeo (já com a rotação do celular aplicada) corrige o quadro durante a reprodução.
      onLoadedMetadata={(e) => e.currentTarget.videoWidth && onDims?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
      onError={() => (stream ? failStream() : setFailed(true))}
      className={cn("w-full bg-black object-contain", className)}
    />
  );
}

/** Vídeo do Drive em tela inteira no celular, com espaço para os controles do player. */
function VideoOverlay({ item, onClose }: { item: SocialItem; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={item.title ?? item.name} className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <p className="truncate text-sm text-white/80">{item.title ?? item.name}</p>
        <button type="button" onClick={onClose} className="rounded-full p-2.5 hover:bg-white/10" aria-label="Fechar">
          <X className="size-5" />
        </button>
      </div>
      <DriveEmbed item={item} className="min-h-0 flex-1" />
    </div>,
    document.body,
  );
}

/**
 * Player do Google Drive: o vídeo vem direto do Google, sem passar pelo servidor da cais.
 * No celular o player do Google só responde ao toque se nascer no tamanho final e não for
 * redimensionado depois (criado em 0×0 ou redimensionado, o play/pause deixa de funcionar).
 * Por isso o iframe só é criado quando o espaço já tem tamanho e, em telas de toque,
 * é recriado no tamanho novo se o espaço mudar (ex.: girar o celular). No desktop o player
 * aguenta o redimensionamento, então lá ele é mantido para não reiniciar o vídeo.
 */
export function DriveEmbed({ item, className }: { item: SocialItem; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<string | null>(null);
  const [touch, setTouch] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    setTouch(coarse);
    const read = () => {
      const r = el.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1 ? `${Math.round(r.width)}x${Math.round(r.height)}` : null;
    };
    setSize(read());
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      // Espera o tamanho assentar (rotação dispara vários eventos) antes de recriar o player.
      timer = setTimeout(() => {
        const s = read();
        if (s) setSize((prev) => (!prev || coarse ? s : prev));
      }, 150);
    });
    ro.observe(el);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={box} className={cn("w-full bg-black", className)}>
      {size && (
        <iframe
          key={touch ? size : undefined}
          src={item.embed!}
          title={item.title ?? item.name}
          allow="autoplay; fullscreen; encrypted-media"
          allowFullScreen
          referrerPolicy="no-referrer"
          className="block size-full border-0"
        />
      )}
    </div>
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
