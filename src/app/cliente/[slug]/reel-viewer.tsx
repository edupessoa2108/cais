"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Maximize, X } from "lucide-react";
import type { SocialItem } from "@/lib/portal-media";
import { DriveEmbed, useStream } from "./ui";

/**
 * Reels em tela vertical com rolagem por vídeo. Só o vídeo visível recebe o endereço
 * (os demais mostram apenas a capa), então nunca há vários vídeos carregando ao mesmo tempo.
 */
export function ReelViewer({ reels, start, onClose, accent }: { reels: SocialItem[]; start: number; onClose: () => void; accent: string }) {
  const [active, setActive] = useState(start);
  const [failed, setFailed] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Só o reel visível toca: player nativo com o arquivo direto do Google, ou o do Drive se ele falhar.
  const [stream, failStream, pending] = useStream(reels[active]);

  useEffect(() => {
    list.current?.children[start]?.scrollIntoView({ block: "start" });
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { root: list.current, threshold: 0.6 },
    );
    Array.from(list.current?.children ?? []).forEach((c) => io.observe(c));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      io.disconnect();
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [start, onClose]);

  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="Reels" className="fixed inset-0 z-50 bg-black">
      <div ref={list} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto">
        {reels.map((r, n) => (
          <section key={r.id} data-i={n} className="relative flex h-full snap-start items-center justify-center">
            <div className="relative h-full w-full max-w-[min(100vw,calc(100vh*9/16))]">
              {n === active ? (
                failed === r.id ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-white">
                    <p>Este vídeo não pode ser reproduzido no navegador.</p>
                    <a href={r.download} target="_blank" rel="noreferrer" className="rounded-full px-4 py-2 font-medium" style={{ backgroundColor: accent }}>
                      Baixar o original
                    </a>
                  </div>
                ) : r.embed && !stream && !pending ? (
                  <DriveEmbed item={r} className="size-full" />
                ) : (
                  <video
                    key={stream ?? r.src}
                    src={pending ? undefined : (stream ?? r.src)}
                    poster={r.thumb}
                    controls
                    autoPlay
                    muted
                    playsInline
                    loop
                    preload="metadata"
                    onError={() => (stream ? failStream() : setFailed(r.id))}
                    className="size-full object-contain"
                  />
                )
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- capa assinada
                <img src={r.thumb} alt="" loading="lazy" className="size-full object-cover opacity-60" />
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-14 p-4 text-white">
                {r.title && <p className="font-editorial text-xl">{r.title}</p>}
                {r.caption && <p className="mt-1 line-clamp-2 text-sm text-white/80">{r.caption}</p>}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="absolute right-3 top-3 flex gap-2 text-white">
        <a href={reels[active]?.download} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium" style={{ backgroundColor: accent }}>
          <Download className="size-3.5" /> Baixar original
        </a>
        <button onClick={() => box.current?.requestFullscreen?.().catch(() => {})} className="rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="Tela cheia">
          <Maximize className="size-5" />
        </button>
        <button onClick={onClose} className="rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="Fechar">
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}
