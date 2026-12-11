"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import type { SocialGroup } from "@/lib/portal-media";
import { DriveEmbed, useStream } from "./ui";

const PHOTO_MS = 5000;

/**
 * Stories em tela cheia: barras de progresso, pausar, avançar e voltar.
 * Vídeos começam sem som; o cliente liga o áudio se quiser.
 */
export function StoryViewer({ groups, start, onClose, accent }: { groups: SocialGroup[]; start: number; onClose: () => void; accent: string }) {
  const [g, setG] = useState(start);
  const [i, setI] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const group = groups[g];
  const item = group?.items[i];
  const [stream, failStream, pending] = useStream(item);
  const drive = !!item?.embed && !stream && !pending;

  const next = useCallback(() => {
    setProgress(0);
    if (i < group.items.length - 1) setI(i + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setI(0);
    } else onClose();
  }, [g, i, group, groups.length, onClose]);

  const prev = useCallback(() => {
    setProgress(0);
    if (i > 0) setI(i - 1);
    else if (g > 0) {
      setG(g - 1);
      setI(groups[g - 1].items.length - 1);
    }
  }, [g, i, groups]);

  // Fotos avançam sozinhas em 5 s (respeitando a pausa).
  useEffect(() => {
    if (!item || item.kind === "video" || paused) return;
    const begin = performance.now() - progress * PHOTO_MS;
    let raf = 0;
    const tick = (t: number) => {
      const p = (t - begin) / PHOTO_MS;
      if (p >= 1) return next();
      setProgress(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reinicia só ao trocar de item ou pausar
  }, [item, paused]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => setPaused(true));
  }, [paused, item]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [next, prev, onClose]);

  if (!item) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={`Stories: ${group.title}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div className="relative h-full w-full max-w-[min(100vw,calc(100vh*9/16))] overflow-hidden bg-black sm:h-[92vh] sm:rounded-2xl">
        {drive ? (
          // Player do Google Drive: o cliente dá o play nele; avança pelas laterais.
          <DriveEmbed key={item.id} item={item} className="size-full" />
        ) : item.kind === "video" ? (
          <video
            key={stream ?? item.id}
            ref={video}
            src={pending ? undefined : (stream ?? item.src)}
            onError={stream ? failStream : undefined}
            poster={item.thumb}
            muted={muted}
            playsInline
            autoPlay
            preload="auto"
            onTimeUpdate={(e) => {
              // Alguns vídeos não informam a duração ao navegador: usa a medida no upload.
              const d = Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : (item.durationMs ?? 0) / 1000;
              setProgress(d ? Math.min(1, e.currentTarget.currentTime / d) : 0);
            }}
            onEnded={next}
            className="size-full object-contain"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada
          <img key={item.id} src={item.src} alt={item.title ?? item.name} className="size-full object-contain" />
        )}

        <div className="absolute inset-x-0 top-0 space-y-3 bg-gradient-to-b from-black/60 to-transparent p-3 pb-10">
          <div className="flex gap-1">
            {group.items.map((it, n) => (
              <span key={it.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
                <span className="block h-full bg-cartao" style={{ width: `${n < i ? 100 : n === i ? progress * 100 : 0}%` }} />
              </span>
            ))}
          </div>
          <div className="flex items-center justify-between text-white">
            <p className="font-editorial text-lg">{group.title}</p>
            <div className="flex items-center gap-1">
              {item.kind === "video" && !drive && (
                <button onClick={() => setMuted(!muted)} className="rounded-full p-2 hover:bg-white/10" aria-label={muted ? "Ativar som" : "Desativar som"}>
                  {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
                </button>
              )}
              <button onClick={() => setPaused(!paused)} className="rounded-full p-2 hover:bg-white/10" aria-label={paused ? "Continuar" : "Pausar"}>
                {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
              </button>
              <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="Fechar">
                <X className="size-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Toque nas laterais para voltar/avançar (estreitas no player do Drive, para o play no centro funcionar) */}
        <button className={`absolute inset-y-16 left-0 ${drive ? "w-1/6" : "w-1/3"}`} onClick={prev} aria-label="Anterior" />
        <button className={`absolute inset-y-16 right-0 ${drive ? "w-1/6" : "w-1/3"}`} onClick={next} aria-label="Próximo" />

        <div
          className={`absolute inset-x-0 flex items-end justify-between gap-3 p-4 text-white ${
            drive ? "pointer-events-none top-14 bg-transparent [&_a]:pointer-events-auto" : "bottom-0 bg-gradient-to-t from-black/70 to-transparent pt-12"
          }`}
        >
          <p className="line-clamp-3 text-sm">{item.caption ?? item.title ?? ""}</p>
          <a href={item.download} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium" style={{ backgroundColor: accent }}>
            <Download className="size-3.5" /> Baixar
          </a>
        </div>
      </div>
      <button onClick={prev} className="absolute left-4 hidden rounded-full bg-white/10 p-3 text-white hover:bg-white/20 sm:block" aria-label="Anterior">
        <ChevronLeft className="size-6" />
      </button>
      <button onClick={next} className="absolute right-4 hidden rounded-full bg-white/10 p-3 text-white hover:bg-white/20 sm:block" aria-label="Próximo">
        <ChevronRight className="size-6" />
      </button>
    </div>
  );
}
