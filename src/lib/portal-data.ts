import { cache } from "react";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { portalCookie, sessionFingerprint, verify } from "@/lib/portal";
import type { Feedback, MediaFile, MediaVersion, Project } from "@/lib/types";
import { naturalCompare } from "@/lib/portal-labels";

export type PortalClient = {
  id: string;
  owner_id: string;
  name: string;
  accent_color: string;
  logo_path: string | null;
  cover_path: string | null;
  portal_slug: string;
  portal_welcome: string | null;
  portal_password_hash: string | null;
  portal_template: "social" | "album" | "files";
  portal_title: string | null;
  portal_show_feed: boolean;
  portal_show_stories: boolean;
  portal_show_reels: boolean;
  portal_bg: string | null;
  portal_font: "serif" | "sans";
};

// Só colunas públicas: nada de dados financeiros ou anotações.
export const getPortalClient = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{8,80}$/.test(slug)) return null;
  const { data } = await createAdminClient()
    .from("clients")
    .select(
      "id, owner_id, name, accent_color, logo_path, cover_path, portal_slug, portal_welcome, portal_password_hash, portal_template, portal_title, portal_show_feed, portal_show_stories, portal_show_reels, portal_bg, portal_font",
    )
    .eq("portal_slug", slug)
    .eq("portal_enabled", true)
    .maybeSingle<PortalClient>();
  return data;
});

export async function hasPortalAccess(client: PortalClient) {
  if (!client.portal_password_hash) return true;
  const store = await cookies();
  const session = verify<{ c: string; fp: string }>(store.get(portalCookie(client.id))?.value);
  return session?.c === client.id && session.fp === sessionFingerprint(client.portal_slug, client.portal_password_hash);
}

export type PortalFile = Pick<
  MediaFile,
  "id" | "name" | "mime_type" | "size_bytes" | "category" | "created_at" | "review_status" | "version"
> & {
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  drive_created_at: string | null;
  format: "feed" | "story" | "reel" | "highlight" | "other";
  title: string | null;
  caption: string | null;
  featured: boolean;
  story_group_id: string | null;
  chapter_id: string | null;
  drive_file_id: string;
  cover_drive_id: string | null;
  /** Tem link de leitura no Drive: o portal usa as URLs do Google, sem passar pela cais. */
  shared: boolean;
};

export type PortalProject = Pick<Project, "id" | "kind" | "title" | "description" | "period_month" | "delivery_date" | "status" | "published"> & {
  presentation: "social" | "album" | "files" | null;
  /** Capa escolhida para a entrega ("drive:<id>"). */
  cover_path: string | null;
  files: PortalFile[];
};

export type PortalStoryGroup = { id: string; project_id: string; title: string; cover_file_id: string | null; position: number };
export type PortalChapter = { id: string; project_id: string; title: string; description: string | null; position: number };

/** Capítulos das entregas, na ordem definida pelo profissional. */
export async function getPortalChapters(projectIds: string[]) {
  if (!projectIds.length) return [];
  const { data } = await createAdminClient()
    .from("chapters")
    .select("id, project_id, title, description, position")
    .in("project_id", projectIds)
    .order("position")
    .order("created_at")
    .returns<PortalChapter[]>();
  return data ?? [];
}

/** Grupos de Stories das entregas publicadas. */
export async function getPortalStoryGroups(projectIds: string[]) {
  if (!projectIds.length) return [];
  const { data } = await createAdminClient()
    .from("story_groups")
    .select("id, project_id, title, cover_file_id, position")
    .in("project_id", projectIds)
    .order("position")
    .returns<PortalStoryGroup[]>();
  return data ?? [];
}

/** Histórico (cliente + respostas do profissional) e versões anteriores dos arquivos de uma entrega. */
export async function getPortalHistory(projectId: string) {
  const admin = createAdminClient();
  const [{ data: feedbacks }, { data: versions }] = await Promise.all([
    admin
      .from("feedbacks")
      .select("id, file_id, kind, message, author_name, author_role, version, created_at")
      .eq("project_id", projectId)
      .order("created_at")
      .returns<Omit<Feedback, "project_id" | "read_at">[]>(),
    admin
      .from("media_versions")
      .select("id, file_id, version, name, mime_type, size_bytes, created_at, media_files!inner(project_id)")
      .eq("media_files.project_id", projectId)
      .order("version", { ascending: false })
      .returns<MediaVersion[]>(),
  ]);
  return { feedbacks: feedbacks ?? [], versions: versions ?? [] };
}

type RawFile = Omit<PortalFile, "format" | "shared"> & {
  share_permission_id: string | null;
  visible: boolean;
  status: string;
  position: number;
  auto_format: PortalFile["format"];
  manual_format: PortalFile["format"] | null;
};
type RawProject = Omit<PortalProject, "files"> & { files: RawFile[] };

/** Entregas publicadas. `previewProjectId` inclui também essa entrega (prévia do dono, mesmo sem publicar). */
export async function getPortalProjects(clientId: string, previewProjectId?: string): Promise<PortalProject[]> {
  const query = createAdminClient()
    .from("projects")
    .select(
      "id, kind, title, description, period_month, delivery_date, status, published, presentation, cover_path, files:media_files(id, name, mime_type, size_bytes, category, created_at, review_status, version, visible, status, position, width, height, duration_ms, drive_created_at, auto_format, manual_format, title, caption, featured, story_group_id, chapter_id, drive_file_id, cover_drive_id, share_permission_id)",
    )
    .eq("client_id", clientId);
  const preview = previewProjectId && /^[0-9a-f-]{36}$/.test(previewProjectId) ? previewProjectId : null;
  const { data } = await (preview ? query.or(`published.eq.true,id.eq.${preview}`) : query.eq("published", true))
    .order("period_month", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .returns<RawProject[]>();

  return (data ?? []).map((p) => ({
    ...p,
    files: p.files
      .filter((f) => f.visible && f.status === "active")
      // Empate de posição (entregas antigas): ordem natural do nome ("2.mp4" antes de "10.mp4").
      .sort((a, b) => a.position - b.position || naturalCompare(a.name, b.name) || a.created_at.localeCompare(b.created_at))
      // Só campos de apresentação: o formato efetivo é o manual (se houver) ou o automático.
      .map((f) => ({
        id: f.id,
        name: f.name,
        mime_type: f.mime_type,
        size_bytes: f.size_bytes,
        category: f.category,
        created_at: f.created_at,
        review_status: f.review_status,
        version: f.version,
        width: f.width,
        height: f.height,
        duration_ms: f.duration_ms,
        drive_created_at: f.drive_created_at,
        format: f.manual_format ?? f.auto_format,
        title: f.title,
        caption: f.caption,
        featured: f.featured,
        story_group_id: f.story_group_id,
        chapter_id: f.chapter_id,
        drive_file_id: f.drive_file_id,
        cover_drive_id: f.cover_drive_id,
        shared: Boolean(f.share_permission_id),
      })),
  }));
}

/** Valida que um arquivo (ou uma versão anterior dele) pode ser servido no portal. */
export async function getServableFile(fileId: string, versionId?: string, preview = false) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("media_files")
    .select("id, owner_id, drive_file_id, name, mime_type, size_bytes, status, visible, version, cover_drive_id, projects!inner(published, clients!inner(portal_enabled))")
    .eq("id", fileId)
    .maybeSingle<{
      id: string;
      owner_id: string;
      drive_file_id: string;
      name: string;
      mime_type: string;
      size_bytes: number | null;
      status: string;
      visible: boolean;
      version: number;
      cover_drive_id: string | null;
      projects: { published: boolean; clients: { portal_enabled: boolean } };
    }>();
  if (!data || !data.visible || data.status !== "active" || (!data.projects.published && !preview) || !data.projects.clients.portal_enabled) {
    return null;
  }
  if (!versionId) return data;

  const { data: v } = await admin
    .from("media_versions")
    .select("drive_file_id, name, mime_type, size_bytes")
    .eq("id", versionId)
    .eq("file_id", fileId)
    .maybeSingle();
  return v ? { ...data, ...v } : null;
}
