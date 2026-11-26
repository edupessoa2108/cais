import { mediaUrl, thumbUrl } from "@/lib/portal";
import type { PortalProject, PortalStoryGroup } from "@/lib/portal-data";

/** Item pronto para a tela do portal: só dados de apresentação e links assinados temporários. */
export type SocialItem = {
  id: string;
  projectId: string;
  projectTitle: string;
  kind: "image" | "video" | "other";
  format: "feed" | "story" | "reel" | "highlight" | "other";
  name: string;
  title: string | null;
  caption: string | null;
  date: string;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  featured: boolean;
  groupId: string | null;
  src: string;
  download: string;
  thumb: string;
};

export type SocialGroup = { id: string; title: string; cover: string | null; items: SocialItem[] };

export function buildSocial(projects: PortalProject[], groups: PortalStoryGroup[]) {
  const items: SocialItem[] = projects.flatMap((p) =>
    p.files.map((f) => ({
      id: f.id,
      projectId: p.id,
      projectTitle: p.title,
      kind: f.mime_type.startsWith("image/") ? "image" : f.mime_type.startsWith("video/") ? "video" : "other",
      format: f.format,
      name: f.name,
      title: f.title,
      caption: f.caption,
      date: f.drive_created_at ?? f.created_at,
      width: f.width,
      height: f.height,
      durationMs: f.duration_ms,
      featured: f.featured,
      groupId: f.story_group_id,
      src: mediaUrl(f.id),
      download: mediaUrl(f.id, { download: true }),
      // A versão e a capa entram no link para o navegador não reaproveitar imagem antiga.
      thumb: `${thumbUrl(f.id)}&v=${f.version}${f.cover_path ? `&c=${f.cover_path.slice(-18)}` : ""}`,
    })),
  );

  const stories: SocialGroup[] = groups
    .map((g) => {
      const list = items.filter((i) => i.groupId === g.id && i.format === "story");
      const cover = items.find((i) => i.id === g.cover_file_id) ?? list[0];
      return { id: g.id, title: g.title, cover: cover?.thumb ?? null, items: list };
    })
    .filter((g) => g.items.length);

  // Destaques também viram uma bolha própria no topo.
  const highlights = items.filter((i) => i.featured || i.format === "highlight");
  if (highlights.length) stories.unshift({ id: "destaques", title: "Destaques", cover: highlights[0].thumb, items: highlights });

  const byDate = (a: SocialItem, b: SocialItem) => b.date.localeCompare(a.date);
  return {
    stories,
    feed: items.filter((i) => i.format === "feed" || (i.format === "highlight" && i.kind !== "other")).sort(byDate),
    reels: items.filter((i) => i.format === "reel").sort(byDate),
    others: items.filter((i) => i.format === "other"),
    all: items,
  };
}
