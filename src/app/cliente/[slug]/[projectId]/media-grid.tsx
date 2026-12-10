"use client";

import { useState } from "react";
import type { MediaCategory, ReviewStatus } from "@/lib/types";
import type { Section, SocialItem } from "@/lib/portal-media";
import { kindIndex } from "@/lib/portal-labels";
import type { FeedbackState } from "../actions";
import { ChapterBlock, ChapterNav } from "../chapters";
import { MediaCard } from "../media-card";
import { Lightbox } from "../ui";
import { FeedbackPanel, type HistoryItem, type VersionLink } from "./feedback-panel";

export type PortalMedia = {
  id: string;
  category: MediaCategory;
  media: SocialItem;
  status: ReviewStatus;
  version: number;
  history: HistoryItem[];
  versions: VersionLink[];
  feedback: (state: FeedbackState, formData: FormData) => Promise<FeedbackState>;
};

/** Seção montada no servidor: só os ids, os dados vêm de `items`. */
export type GridSection = Omit<Section, "items"> & { ids: string[] };

// Entregas sem capítulos: agrupamento automático por tipo (como antes).
const CATEGORY_SECTIONS: { category: MediaCategory; title: string }[] = [
  { category: "video", title: "Vídeos" },
  { category: "story", title: "Stories" },
  { category: "photo", title: "Fotografias" },
  { category: "cover", title: "Capas" },
  { category: "other", title: "Outros arquivos" },
];

export function MediaGrid({ items, sections, accent }: { items: PortalMedia[]; sections: GridSection[] | null; accent: string }) {
  const [open, setOpen] = useState<SocialItem | null>(null);
  const byId = new Map(items.map((i) => [i.id, i]));

  const groups =
    sections?.map((s) => ({ ...s, list: s.ids.map((id) => byId.get(id)).filter((i): i is PortalMedia => !!i) })) ??
    CATEGORY_SECTIONS.map((c, i) => ({
      id: c.category,
      label: `Seção ${String(i + 1).padStart(2, "0")}`,
      title: c.title,
      description: null,
      ids: [],
      list: items.filter((it) => it.category === c.category),
    }));
  const visible = groups.filter((g) => g.list.length);

  return (
    <div className="space-y-14">
      {sections && <ChapterNav sections={visible.map((g) => ({ ...g, items: g.list.map((l) => l.media) }))} accent={accent} />}
      {visible.map((g, gi) => (
        <ChapterBlock key={g.id} section={g} index={gi} accent={accent}>
          {g.list.map((item, n) => (
            <MediaCard key={item.id} item={item.media} index={kindIndex(g.list.map((l) => l.media), n)} accent={accent} onOpen={setOpen} solo={g.list.length === 1}>
              <FeedbackPanel
                action={item.feedback}
                status={item.status}
                version={item.version}
                history={item.history}
                versions={item.versions}
                accent={accent}
              />
            </MediaCard>
          ))}
        </ChapterBlock>
      ))}
      {open && <Lightbox item={open} accent={accent} onClose={() => setOpen(null)} />}
    </div>
  );
}
