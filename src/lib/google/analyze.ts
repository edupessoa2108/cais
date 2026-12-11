import type { SupabaseClient } from "@supabase/supabase-js";
import { classify, orientedSize, type Format } from "@/lib/classify";
import { driveFetch } from "./drive";
import { probeVideoCodec } from "./codec";
import type { MediaCategory } from "@/lib/types";

export const DRIVE_META_FIELDS =
  "id,name,mimeType,size,parents,trashed,createdTime,imageMediaMetadata(width,height,rotation,time),videoMediaMetadata(width,height,durationMillis)";

export type DriveMeta = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  trashed: boolean;
  createdTime?: string;
  imageMediaMetadata?: { width?: number; height?: number; rotation?: number; time?: string };
  videoMediaMetadata?: { width?: number; height?: number; durationMillis?: string };
};

export type ClientHint = { width?: number; height?: number; durationMs?: number };

/** Junta o que o Drive sabe com o que o navegador mediu no upload (o Drive pode levar minutos para processar vídeos). */
export function factsFrom(meta: DriveMeta, category: MediaCategory, hint?: ClientHint) {
  const img = orientedSize(meta.imageMediaMetadata);
  const vid = meta.videoMediaMetadata;
  const width = img.width ?? vid?.width ?? hint?.width ?? null;
  const height = img.height ?? vid?.height ?? hint?.height ?? null;
  const durationMs = vid?.durationMillis ? Number(vid.durationMillis) : (hint?.durationMs ?? null);
  // Data real da captura quando a foto traz EXIF ("2026:11:24 10:30:00"); senão, a criação no Drive.
  const exif = meta.imageMediaMetadata?.time?.replace(/^(\d{4}):(\d{2}):(\d{2}) /, "$1-$2-$3T");
  const created = exif && !Number.isNaN(Date.parse(exif)) ? new Date(exif).toISOString() : (meta.createdTime ?? null);
  const { format, confident } = classify({ mime: meta.mimeType, name: meta.name, category, width, height, durationMs });
  return {
    width,
    height,
    duration_ms: durationMs,
    drive_created_at: created,
    auto_format: format as Format,
    auto_confident: confident,
  };
}

const folderNames = new Map<string, string | null>();

/** Nome da pasta de origem (melhor esforço: com drive.file só lemos pastas do app ou escolhidas). */
export async function folderName(token: string, parentId: string | undefined) {
  if (!parentId) return null;
  if (folderNames.has(parentId)) return folderNames.get(parentId)!;
  try {
    const f = await driveFetch<{ name: string }>(token, `/files/${encodeURIComponent(parentId)}?fields=name`);
    folderNames.set(parentId, f.name);
    return f.name;
  } catch {
    folderNames.set(parentId, null);
    return null;
  }
}

/** Coloca os arquivos com formato "story" sem grupo no grupo automático da entrega (criado se faltar). */
export async function assignStoryGroups(supabase: SupabaseClient, projectId: string) {
  const { data: loose } = await supabase
    .from("media_files")
    .select("id, auto_format, manual_format")
    .eq("project_id", projectId)
    .is("story_group_id", null);
  const stories = (loose ?? []).filter((f) => (f.manual_format ?? f.auto_format) === "story");
  if (!stories.length) return;

  let { data: group } = await supabase
    .from("story_groups")
    .select("id")
    .eq("project_id", projectId)
    .eq("auto", true)
    .order("position")
    .limit(1)
    .maybeSingle();
  if (!group) {
    const { data: project } = await supabase.from("projects").select("title").eq("id", projectId).single();
    const { data: created } = await supabase
      .from("story_groups")
      .insert({ project_id: projectId, title: (project?.title ?? "Momentos").slice(0, 60), cover_file_id: stories[0].id })
      .select("id")
      .single();
    group = created;
  }
  if (group) {
    await supabase.from("media_files").update({ story_group_id: group.id }).in("id", stories.map((s) => s.id));
  }
}

/** Reanalisa arquivos ainda sem dimensões (vídeos que o Drive terminou de processar depois). */
export async function reanalyzePending(supabase: SupabaseClient, token: string, projectId: string, limit = 15) {
  const { data: pending } = await supabase
    .from("media_files")
    .select("id, drive_file_id, category, width, height, duration_ms")
    .eq("project_id", projectId)
    .or("width.is.null,and(duration_ms.is.null,mime_type.like.video/*)")
    .limit(limit);
  let updated = 0;
  for (const f of pending ?? []) {
    try {
      const meta = await driveFetch<DriveMeta>(token, `/files/${encodeURIComponent(f.drive_file_id)}?fields=${DRIVE_META_FIELDS}`);
      const facts = factsFrom(meta, f.category as MediaCategory, {
        width: f.width ?? undefined,
        height: f.height ?? undefined,
        durationMs: f.duration_ms ?? undefined,
      });
      await supabase.from("media_files").update(facts).eq("id", f.id);
      updated++;
    } catch {
      // Arquivo inacessível: o portal já trata como indisponível.
    }
  }
  if (updated) await assignStoryGroups(supabase, projectId);

  // Vídeos antigos sem codec conhecido: lê só o cabeçalho no Drive. "unknown" evita repetir a leitura.
  const { data: noCodec } = await supabase
    .from("media_files")
    .select("id, drive_file_id, size_bytes")
    .eq("project_id", projectId)
    .like("mime_type", "video/%")
    .is("video_codec", null)
    .limit(limit);
  for (const f of noCodec ?? []) {
    const codec = await probeVideoCodec(token, f.drive_file_id, f.size_bytes);
    await supabase.from("media_files").update({ video_codec: codec ?? "unknown" }).eq("id", f.id);
    updated++;
  }
  return updated;
}
