"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Play } from "lucide-react";
import type { SocialGroup, SocialItem } from "@/lib/portal-media";
import { cn } from "@/lib/utils";
import { ReelViewer } from "./reel-viewer";
import { StoryViewer } from "./story-viewer";
import { Img, Lightbox, VideoBox, dateLabel, duration } from "./ui";

export type ProjectLink = { id: string; title: string; count: number; cover: string | null; date: string | null };

type Props = {
  slug: string;
  accent: string;
  stories: SocialGroup[];
  feed: SocialItem[];
  reels: SocialItem[];
  projects: ProjectLink[];
  show: { feed: boolean; stories: boolean; reels: boolean };
};

function FeedPost({ item, accent, onOpen }: { item: SocialItem; accent: string; onOpen: () => void }) {
  // Sem dimensões salvas, mede a miniatura/vídeo no navegador em vez de presumir 16:9.
  const [ratio, setRatio] = useState(item.width && item.height ? `${item.width} / ${item.height}` : "4 / 5");
  const onDims = (w: number, h: number) => !(item.width && item.height) && setRatio(`${w} / ${h}`);
  return (
    <article className="overflow-hidden rounded-[22px] bg-cartao shadow-[0_1px_0_rgba(34,37,42,0.06)]">
      <header className="flex items-baseline justify-between gap-3 px-5 pb-3 pt-4">
        <p className="truncate text-sm font-medium">{item.projectTitle}</p>
        <time className="shrink-0 text-xs text-nevoa">{dateLabel(item.date)}</time>
      </header>
      {/* Vertical alto não é cortado: a largura diminui para caber em 80% da tela mantendo a proporção. */}
      <div style={{ aspectRatio: ratio, width: `min(100%, calc(80vh * (${ratio})))` }} className="mx-auto bg-grafite/10">
        {item.kind === "video" ? (
          <VideoBox item={item} accent={accent} className="size-full" onDims={onDims} />
        ) : (
          <button type="button" onClick={onOpen} className="block size-full" aria-label={`Ampliar ${item.title ?? item.name}`}>
            <Img src={item.thumb} fallbackSrc={item.src} alt={item.title ?? item.name} className="size-full" onDims={onDims} />
          </button>
        )}
      </div>
      <footer className="flex items-start justify-between gap-4 px-5 py-4">
        <div className="min-w-0 space-y-1">
          {item.title && <p className="font-editorial text-xl leading-snug">{item.title}</p>}
          {item.caption && <p className="whitespace-pre-line text-[15px] leading-relaxed text-grafite/80">{item.caption}</p>}
        </div>
        <a href={item.download} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-mesa" style={{ borderColor: accent, color: accent }}>
          <Download className="size-3.5" /> Baixar
        </a>
      </footer>
    </article>
  );
}

export function Social({ slug, accent, stories, feed, reels, projects, show }: Props) {
  const tabs = [
    show.feed && feed.length ? { id: "feed", label: "Feed", count: feed.length } : null,
    show.reels && reels.length ? { id: "reels", label: "Reels", count: reels.length } : null,
    projects.length ? { id: "entregas", label: "Entregas", count: projects.length } : null,
  ].filter(Boolean) as { id: string; label: string; count: number }[];
  const [tab, setTab] = useState(tabs[0]?.id ?? "entregas");
  const [story, setStory] = useState<number | null>(null);
  const [reel, setReel] = useState<number | null>(null);
  const [photo, setPhoto] = useState<SocialItem | null>(null);

  return (
    <div className="space-y-8">
      {show.stories && stories.length > 0 && (
        <nav aria-label="Stories" className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {stories.map((g, n) => (
            <button key={g.id} type="button" onClick={() => setStory(n)} className="flex w-[76px] shrink-0 flex-col items-center gap-2">
              <span className="rounded-full p-[3px]" style={{ background: `conic-gradient(${accent}, ${accent}55, ${accent})` }}>
                <span className="block rounded-full bg-mesa p-[2px]">
                  {g.cover ? <Img src={g.cover} alt="" className="size-16 rounded-full" /> : <span className="block size-16 rounded-full bg-grafite/15" />}
                </span>
              </span>
              <span className="w-full truncate text-center text-xs">{g.title}</span>
            </button>
          ))}
        </nav>
      )}

      {tabs.length > 1 && (
        <div role="tablist" className="flex gap-6 border-b border-grafite/10">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn("-mb-px border-b-2 pb-3 text-[15px] transition-colors", tab === t.id ? "font-medium" : "border-transparent text-nevoa hover:text-grafite")}
              style={tab === t.id ? { borderColor: accent } : undefined}
            >
              {t.label} <span className="text-nevoa">{t.count}</span>
            </button>
          ))}
        </div>
      )}

      {tab === "feed" && (
        <div className="mx-auto max-w-[620px] space-y-8">
          {feed.map((item) => (
            <FeedPost key={item.id} item={item} accent={accent} onOpen={() => setPhoto(item)} />
          ))}
        </div>
      )}

      {tab === "reels" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {reels.map((r, n) => (
            <button key={r.id} type="button" onClick={() => setReel(n)} className="group relative overflow-hidden rounded-[18px] text-left">
              <Img src={r.thumb} alt="" className="aspect-[9/16] w-full transition-transform duration-500 group-hover:scale-[1.03]" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <span className="absolute left-3 top-3 flex items-center gap-1 text-xs text-white">
                <Play className="size-3.5 fill-white" /> {r.durationMs ? duration(r.durationMs) : ""}
              </span>
              <span className="absolute inset-x-3 bottom-3 line-clamp-2 text-sm text-white">{r.title ?? r.caption ?? ""}</span>
            </button>
          ))}
        </div>
      )}

      {tab === "entregas" && (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/cliente/${slug}/${p.id}`} className="group block overflow-hidden rounded-[22px] bg-cartao">
                {p.cover ? <Img src={p.cover} alt="" className="aspect-[4/3] w-full" /> : <span className="block aspect-[4/3] w-full" style={{ backgroundColor: `${accent}22` }} />}
                <span className="block space-y-1 p-5">
                  <span className="block font-editorial text-xl">{p.title}</span>
                  <span className="block text-sm text-nevoa">
                    {p.count} {p.count === 1 ? "arquivo" : "arquivos"}
                    {p.date ? `, ${dateLabel(p.date)}` : ""}
                  </span>
                  <span className="block pt-1 text-sm font-medium" style={{ color: accent }}>
                    Ver, aprovar e baixar
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {story !== null && <StoryViewer groups={stories} start={story} accent={accent} onClose={() => setStory(null)} />}
      {reel !== null && <ReelViewer reels={reels} start={reel} accent={accent} onClose={() => setReel(null)} />}
      {photo && <Lightbox item={photo} accent={accent} onClose={() => setPhoto(null)} />}
    </div>
  );
}
