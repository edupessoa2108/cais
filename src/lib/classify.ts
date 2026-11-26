import type { MediaCategory } from "@/lib/types";

export type Format = "feed" | "story" | "reel" | "highlight" | "other";

export type MediaFacts = {
  mime: string;
  name: string;
  category: MediaCategory;
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

const STORY_MAX_MS = 15_000; // vídeos até 15 s funcionam como story
const HINTS: { re: RegExp; format: Format }[] = [
  { re: /\b(reels?|vertical|9x16|9-16)\b/i, format: "reel" },
  { re: /\b(stor(y|ies)|bastidor(es)?)\b/i, format: "story" },
  { re: /\b(capa|cover|thumb)\b/i, format: "highlight" },
];

/**
 * Sugere o formato a partir das características reais (dimensões, duração, tipo).
 * O nome do arquivo só desempata quando faltam dados.
 * `confident` = false indica sugestão fraca, destacada para revisão no painel.
 */
export function classify(f: MediaFacts): { format: Format; confident: boolean } {
  const isImage = f.mime.startsWith("image/");
  const isVideo = f.mime.startsWith("video/");
  if (!isImage && !isVideo) return { format: "other", confident: true };
  if (f.category === "cover") return { format: "highlight", confident: true };

  const known = f.width && f.height;
  const ratio = known ? f.height! / f.width! : null; // > 1 = vertical
  const hint = HINTS.find((h) => h.re.test(f.name))?.format;

  if (isImage) {
    if (ratio === null) return { format: hint === "story" ? "story" : "feed", confident: false };
    if (f.category === "story") return { format: "story", confident: true };
    // Formato 9:16 (≈1.78) é story; vertical mais "quadrado" (4:5) fica melhor no feed.
    if (ratio >= 1.6) return { format: "story", confident: true };
    return { format: "feed", confident: true };
  }

  // Vídeo
  if (ratio === null) {
    if (f.category === "story") return { format: "story", confident: false };
    return { format: hint === "reel" || hint === "story" ? hint : "feed", confident: false };
  }
  const vertical = ratio > 1.1;
  const short = f.durationMs !== null && f.durationMs <= STORY_MAX_MS;
  if (vertical && (short || f.category === "story")) return { format: "story", confident: f.durationMs !== null };
  if (vertical) return { format: "reel", confident: true };
  return { format: "feed", confident: true };
}

export const FORMAT_LABEL: Record<Format, string> = {
  feed: "Feed",
  story: "Story",
  reel: "Reel",
  highlight: "Destaque",
  other: "Outros",
};

/** Dimensões reais: o Drive informa a rotação da foto separadamente. */
export function orientedSize(meta: { width?: number; height?: number; rotation?: number } | undefined) {
  if (!meta?.width || !meta?.height) return { width: null, height: null };
  const turned = meta.rotation === 1 || meta.rotation === 3 || meta.rotation === 90 || meta.rotation === 270;
  return turned ? { width: meta.height, height: meta.width } : { width: meta.width, height: meta.height };
}
