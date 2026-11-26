"use client";

import { useState } from "react";
import { Download, Play, X } from "lucide-react";
import type { MediaCategory, ReviewStatus } from "@/lib/types";
import type { FeedbackState } from "../actions";
import { FeedbackPanel, type HistoryItem, type VersionLink } from "./feedback-panel";

export type PortalMedia = {
  id: string;
  name: string;
  mime: string;
  category: MediaCategory;
  size: number | null;
  src: string;
  download: string;
  thumb: string;
  status: ReviewStatus;
  version: number;
  history: HistoryItem[];
  versions: VersionLink[];
  feedback: (state: FeedbackState, formData: FormData) => Promise<FeedbackState>;
};

const SECTIONS: { category: MediaCategory; title: string }[] = [
  { category: "video", title: "Vídeos" },
  { category: "story", title: "Stories" },
  { category: "photo", title: "Fotografias" },
  { category: "cover", title: "Capas" },
  { category: "other", title: "Outros arquivos" },
];

function Thumb({ item, className }: { item: PortalMedia; className: string }) {
  const [src, setSrc] = useState(item.thumb);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={`flex items-center justify-center bg-neutral-200 ${className}`}>
        <Play className="size-8 text-neutral-500" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária
    <img
      src={src}
      alt={item.name}
      loading="lazy"
      className={`object-cover ${className}`}
      onError={() => (item.mime.startsWith("image/") && src !== item.src ? setSrc(item.src) : setFailed(true))}
    />
  );
}

function DownloadButton({ item, accent }: { item: PortalMedia; accent: string }) {
  return (
    <a
      href={item.download}
      className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white"
      style={{ backgroundColor: accent }}
    >
      <Download className="size-3.5" /> Baixar
    </a>
  );
}

export function MediaGrid({ items, accent }: { items: PortalMedia[]; accent: string }) {
  const [open, setOpen] = useState<PortalMedia | null>(null);

  return (
    <div className="space-y-10">
      {SECTIONS.map(({ category, title }) => {
        const list = items.filter((i) => i.category === category);
        if (!list.length) return null;
        const vertical = category === "story";
        return (
          <section key={category} className="space-y-4">
            <h2 className="font-editorial text-2xl">
              {title} <span className="text-sm font-normal text-neutral-400">({list.length})</span>
            </h2>
            <div className={vertical ? "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
              {list.map((item) => {
                const isVideo = item.mime.startsWith("video/");
                const aspect = vertical ? "aspect-[9/16]" : isVideo ? "aspect-video" : "aspect-[4/3]";
                return (
                  <article key={item.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    {isVideo ? (
                      <video
                        controls
                        playsInline
                        preload="none"
                        poster={item.thumb}
                        src={item.src}
                        className={`w-full bg-black ${aspect}`}
                      />
                    ) : (
                      <button type="button" onClick={() => setOpen(item)} className="block w-full" aria-label={`Ampliar ${item.name}`}>
                        <Thumb item={item} className={`w-full ${aspect}`} />
                      </button>
                    )}
                    <div className="flex items-center justify-between gap-2 p-3">
                      <p className="truncate text-sm" title={item.name}>
                        {item.name}
                      </p>
                      <DownloadButton item={item} accent={accent} />
                    </div>
                    <FeedbackPanel
                      action={item.feedback}
                      status={item.status}
                      version={item.version}
                      history={item.history}
                      versions={item.versions}
                      accent={accent}
                    />
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4"
          onClick={() => setOpen(null)}
        >
          <div className="flex items-center justify-between gap-3 text-white" onClick={(e) => e.stopPropagation()}>
            <p className="truncate text-sm">{open.name}</p>
            <div className="flex items-center gap-2">
              <DownloadButton item={open} accent={accent} />
              <button type="button" onClick={() => setOpen(null)} className="rounded-full p-2 hover:bg-white/10" aria-label="Fechar">
                <X className="size-5" />
              </button>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- original em alta resolução */}
          <img src={open.src} alt={open.name} className="m-auto max-h-[85vh] max-w-full object-contain" />
        </div>
      )}
    </div>
  );
}
