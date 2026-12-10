"use client";

import { useState } from "react";
import Link from "next/link";
import type { Section, SocialItem } from "@/lib/portal-media";
import { Img, Lightbox, dateLabel } from "./ui";
import { ChapterView } from "./chapters";
import { MediaCard } from "./media-card";

export type Chapter = { id: string; title: string; description: string | null; date: string | null; items: SocialItem[]; sections?: Section[] | null };

/**
 * Modelo Álbum/Evento: cada entrega em sequência, com leitura calma. Se a entrega tem capítulos,
 * eles organizam os materiais; senão, filmes em grade (respeitando a orientação) e fotos em mosaico.
 */
export function Album({ slug, chapters, accent, linkChapters }: { slug: string; chapters: Chapter[]; accent: string; linkChapters: boolean }) {
  const [photo, setPhoto] = useState<SocialItem | null>(null);
  return (
    <div className="space-y-24">
      {chapters.map((c) => {
        const films = c.items.filter((i) => i.kind === "video");
        const photos = c.items.filter((i) => i.kind === "image");
        return (
          <section key={c.id} className="space-y-10">
            {(c.date || c.title || c.description) && (
              <header className="mx-auto max-w-2xl space-y-3 text-center">
                {c.date && <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-nevoa">{dateLabel(c.date)}</p>}
                {c.title && <h2 className="font-editorial text-4xl leading-tight sm:text-5xl">{c.title}</h2>}
                {c.description && <p className="font-editorial text-lg italic leading-relaxed text-grafite/75">{c.description}</p>}
              </header>
            )}

            {c.sections ? (
              <ChapterView sections={c.sections} accent={accent} />
            ) : (
              <>
                {films.length > 0 && (
                  <div className="grid grid-flow-dense grid-cols-1 gap-5 sm:grid-cols-6">
                    {films.map((f, n) => (
                      <MediaCard key={f.id} item={f} index={n} accent={accent} solo={films.length === 1} />
                    ))}
                  </div>
                )}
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
              </>
            )}

            {linkChapters && (
              <p className="text-center">
                <Link
                  href={`/cliente/${slug}/${c.id}`}
                  className="inline-flex items-center rounded-full bg-white px-5 py-2.5 text-sm font-medium shadow-sm transition hover:shadow"
                  style={{ color: accent }}
                >
                  Aprovar, comentar e baixar esta entrega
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
