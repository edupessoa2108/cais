"use client";

import { useState } from "react";
import Link from "next/link";
import type { SocialItem } from "@/lib/portal-media";
import { Img, Lightbox, VideoBox, dateLabel } from "./ui";

export type Chapter = { id: string; title: string; description: string | null; date: string | null; items: SocialItem[] };

/**
 * Modelo Álbum/Evento (casamentos e eventos): capítulos em sequência, fotos em mosaico
 * e filmes em destaque, com leitura calma, sem cara de rede social.
 */
export function Album({ slug, chapters, accent, linkChapters }: { slug: string; chapters: Chapter[]; accent: string; linkChapters: boolean }) {
  const [photo, setPhoto] = useState<SocialItem | null>(null);
  return (
    <div className="space-y-20">
      {chapters.map((c) => {
        const films = c.items.filter((i) => i.kind === "video");
        const photos = c.items.filter((i) => i.kind === "image");
        return (
          <section key={c.id} className="space-y-8">
            <header className="mx-auto max-w-2xl space-y-2 text-center">
              {c.date && <p className="text-sm text-nevoa">{dateLabel(c.date)}</p>}
              {c.title && <h2 className="font-editorial text-4xl leading-tight sm:text-5xl">{c.title}</h2>}
              {c.description && <p className="font-editorial text-lg italic leading-relaxed text-grafite/75">{c.description}</p>}
            </header>

            {films.map((f) => (
              <figure key={f.id} className={`mx-auto space-y-3 ${f.width && f.height && f.height > f.width ? "max-w-sm" : "max-w-4xl"}`}>
                <div className="overflow-hidden rounded-[14px]" style={{ aspectRatio: f.width && f.height ? `${f.width} / ${f.height}` : "16 / 9" }}>
                  <VideoBox item={f} accent={accent} className="size-full" />
                </div>
                {(f.title || f.caption) && (
                  <figcaption className="text-center font-editorial text-lg text-grafite/80">{f.title ?? f.caption}</figcaption>
                )}
              </figure>
            ))}

            {photos.length > 0 && (
              <div className="columns-2 gap-3 sm:columns-3 [&>*]:mb-3">
                {photos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPhoto(p)}
                    style={{ aspectRatio: p.width && p.height ? `${p.width} / ${p.height}` : "4 / 5" }}
                    className="block w-full break-inside-avoid overflow-hidden rounded-[10px]"
                    aria-label={`Ampliar ${p.title ?? p.name}`}
                  >
                    <Img src={p.thumb} fallbackSrc={p.src} alt={p.title ?? p.name} className="size-full" />
                  </button>
                ))}
              </div>
            )}

            {linkChapters && (
              <p className="text-center">
                <Link href={`/cliente/${slug}/${c.id}`} className="text-sm font-medium underline-offset-4 hover:underline" style={{ color: accent }}>
                  Aprovar, comentar e baixar este capítulo
                </Link>
              </p>
            )}
          </section>
        );
      })}
      {photo && <Lightbox item={photo} accent={accent} onClose={() => setPhoto(null)} />}
    </div>
  );
}
