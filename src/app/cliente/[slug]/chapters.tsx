"use client";

import { useState } from "react";
import type { Section, SocialItem } from "@/lib/portal-media";
import { kindIndex } from "@/lib/portal-labels";
import { Lightbox } from "./ui";
import { MediaCard } from "./media-card";

/** Índice da entrega: mostra de cara o que o cliente está recebendo e leva direto a cada capítulo. */
export function ChapterNav({ sections, accent }: { sections: Pick<Section, "id" | "label" | "title" | "items">[]; accent: string }) {
  if (sections.length < 2) return null;
  return (
    <nav aria-label="Capítulos desta entrega" className="rounded-[20px] bg-cartao p-2 shadow-[0_1px_2px_rgba(34,37,42,0.06)]">
      <ol className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <li key={s.id}>
            <a href={`#cap-${s.id}`} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-mesa">
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full font-editorial text-sm text-white"
                style={{ backgroundColor: accent }}
              >
                {s.label.match(/\d+/)?.[0] ?? "+"}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{s.title}</span>
                <span className="block text-xs text-nevoa">
                  {s.items.length} {s.items.length === 1 ? "material" : "materiais"}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Cabeçalho e grade de um capítulo. Cada capítulo tem seu número em destaque e um fundo alternado. */
export function ChapterBlock({
  section,
  index,
  accent,
  children,
}: {
  section: Pick<Section, "id" | "label" | "title" | "description">;
  index: number;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <section id={`cap-${section.id}`} className="scroll-mt-6 space-y-6">
      <header className="flex items-start gap-4 sm:gap-6">
        <span aria-hidden className="font-editorial text-5xl leading-none sm:text-6xl" style={{ color: accent, opacity: index % 2 ? 0.75 : 1 }}>
          {section.label.match(/\d+/)?.[0] ?? "+"}
        </span>
        <div className="min-w-0 space-y-1.5 border-l border-grafite/10 pl-4 sm:pl-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-nevoa">{section.label}</p>
          <h3 className="font-editorial text-3xl leading-tight sm:text-4xl">{section.title}</h3>
          {section.description && <p className="max-w-2xl whitespace-pre-line leading-relaxed text-grafite/75">{section.description}</p>}
        </div>
      </header>
      <div className="grid grid-flow-dense grid-cols-1 gap-5 sm:grid-cols-6">{children}</div>
    </section>
  );
}

/** Apresentação por capítulos, só para assistir e baixar (o "avaliar" fica na página da entrega). */
export function ChapterView({ sections, accent }: { sections: Section[]; accent: string }) {
  const [photo, setPhoto] = useState<SocialItem | null>(null);
  return (
    <div className="space-y-14">
      <ChapterNav sections={sections} accent={accent} />
      {sections.map((s, i) => (
        <ChapterBlock key={s.id} section={s} index={i} accent={accent}>
          {s.items.map((item, n) => (
            <MediaCard key={item.id} item={item} index={kindIndex(s.items, n)} accent={accent} onOpen={setPhoto} solo={s.items.length === 1} />
          ))}
        </ChapterBlock>
      ))}
      {photo && <Lightbox item={photo} accent={accent} onClose={() => setPhoto(null)} />}
    </div>
  );
}
