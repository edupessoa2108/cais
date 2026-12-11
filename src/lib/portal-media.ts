import { mediaUrl, thumbUrl } from "@/lib/portal";
import { driveDownload, drivePreview, driveStream, driveThumb } from "@/lib/google/share";
import { brandingUrl } from "@/lib/format";
import type { PortalChapter, PortalFile, PortalProject, PortalStoryGroup } from "@/lib/portal-data";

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
  chapterId: string | null;
  src: string;
  download: string;
  thumb: string;
  /** Player do Google Drive (vídeos compartilhados): o vídeo toca direto do Google. */
  embed: string | null;
  /** Arquivo direto do Google para o player nativo; se falhar, o portal volta para `embed`. */
  stream: string | null;
};

export type SocialGroup = { id: string; title: string; cover: string | null; items: SocialItem[] };

/** Seção do portal: um capítulo criado pelo profissional (ou "Outros materiais" para os soltos). */
export type Section = { id: string; label: string; title: string; description: string | null; items: SocialItem[] };

/**
 * Capa de uma entrega: a foto escolhida pelo profissional; senão o destaque, a capa ou a primeira foto;
 * senão um vídeo com capa própria; senão a capa do portal do cliente (a miniatura de vídeo recém-enviado
 * pode demorar no Drive e ficar preta); por fim, o primeiro arquivo.
 */
export function pickProjectCover(p: PortalProject, portalCover: string | null): { url: string } | { file: PortalFile } | null {
  if (p.cover_path) {
    const url = brandingUrl(p.cover_path);
    if (url) return { url };
  }
  const file =
    p.files.find((f) => f.featured) ??
    p.files.find((f) => f.category === "cover") ??
    p.files.find((f) => f.mime_type.startsWith("image/")) ??
    p.files.find((f) => f.cover_drive_id);
  if (file) return { file };
  if (portalCover) return { url: portalCover };
  return p.files[0] ? { file: p.files[0] } : null;
}

/** Agrupa os itens pelos capítulos da entrega. Sem capítulos, devolve null (o portal usa a apresentação antiga). */
export function buildSections(items: SocialItem[], chapters: PortalChapter[]): Section[] | null {
  if (!chapters.length) return null;
  const sections: Section[] = chapters.map((c, i) => ({
    id: c.id,
    label: `Capítulo ${String(i + 1).padStart(2, "0")}`,
    title: c.title,
    description: c.description,
    items: items.filter((it) => it.chapterId === c.id),
  }));
  const loose = items.filter((it) => !it.chapterId || !chapters.some((c) => c.id === it.chapterId));
  if (loose.length) sections.push({ id: `outros-${loose[0].projectId}`, label: "Extras", title: "Outros materiais", description: null, items: loose });
  return sections.filter((s) => s.items.length);
}

export function buildSocial(projects: PortalProject[], groups: PortalStoryGroup[], preview = false) {
  const items: SocialItem[] = projects.flatMap((p) =>
    p.files.map((f) => {
      const kind = f.mime_type.startsWith("image/") ? "image" : f.mime_type.startsWith("video/") ? "video" : "other";
      // Compartilhado no Drive: tudo vem do Google. Senão (prévia do dono ou link ainda sendo criado), usa o link assinado da cais.
      const urls = f.shared
        ? {
            src: kind === "image" ? driveThumb(f.drive_file_id, 2400) : drivePreview(f.drive_file_id),
            download: driveDownload(f.drive_file_id),
            // Fotos em 1600 px para as linhas altas da galeria; vídeo o Drive gera no tamanho do quadro.
            thumb: driveThumb(f.cover_drive_id ?? f.drive_file_id, kind === "image" || f.cover_drive_id ? 1600 : 1000),
            embed: kind === "video" ? drivePreview(f.drive_file_id) : null,
            stream: kind === "video" ? driveStream(f.drive_file_id, f.size_bytes, mediaUrl(f.id, { preview })) : null,
          }
        : {
            src: mediaUrl(f.id, { preview }),
            download: mediaUrl(f.id, { download: true, preview }),
            // A versão entra no link para o navegador não reaproveitar imagem antiga.
            thumb: `${thumbUrl(f.id, preview)}&v=${f.version}`,
            embed: null,
            stream: null,
          };
      return {
        id: f.id,
        projectId: p.id,
        projectTitle: p.title,
        kind: kind as SocialItem["kind"],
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
        chapterId: f.chapter_id,
        ...urls,
      };
    }),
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
