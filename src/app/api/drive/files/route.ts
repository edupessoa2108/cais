import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwner, jsonError } from "@/lib/auth";
import { getAccessToken } from "@/lib/google/auth";
import { driveFetch } from "@/lib/google/drive";
import { DRIVE_META_FIELDS, assignStoryGroups, factsFrom, folderName, type DriveMeta } from "@/lib/google/analyze";
import { googleErrorResponse } from "@/lib/google/errors";
import { probeVideoCodec } from "@/lib/google/codec";
import { revokeFileShare, syncProjectSharing } from "@/lib/google/share";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MediaCategory } from "@/lib/types";

const category = z.enum(["video", "photo", "cover", "story", "other"]);
const bodySchema = z.object({
  projectId: z.uuid(),
  source: z.enum(["upload", "picker"]),
  files: z
    .array(
      z.object({
        driveFileId: z.string().regex(/^[\w-]{10,200}$/),
        category: category.optional(),
        // Medido no navegador durante o upload (o Drive demora a processar vídeos).
        meta: z
          .object({
            width: z.number().int().positive().max(20000).optional(),
            height: z.number().int().positive().max(20000).optional(),
            durationMs: z.number().int().nonnegative().max(86_400_000).optional(),
          })
          .optional(),
      }),
    )
    .min(1)
    .max(50),
  versionOf: z.uuid().optional(),
  chapterId: z.uuid().optional(),
});

function guessCategory(mime: string): MediaCategory {
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "photo";
  return "other";
}

type Row = {
  drive_file_id: string;
  name: string;
  mime_type: string;
  size_bytes: number | null;
  client_id: string;
  source: string;
  video_codec: string | null;
} & ReturnType<typeof factsFrom>;

// Arquiva a versão atual (que continua no Drive) e aponta o arquivo para a nova.
async function registerVersion(supabase: SupabaseClient, ownerId: string, fileId: string, projectId: string, row: Row) {
  const { data: cur } = await supabase
    .from("media_files")
    .select("id, version, drive_file_id, name, mime_type, size_bytes, share_permission_id")
    .eq("id", fileId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!cur || cur.drive_file_id === row.drive_file_id) return null;
  // A versão anterior continua no Drive, mas sem link público; a nova é compartilhada no sync.
  await revokeFileShare(createAdminClient(), ownerId, cur);

  const { error: vErr } = await supabase.from("media_versions").insert({
    file_id: cur.id,
    version: cur.version,
    drive_file_id: cur.drive_file_id,
    name: cur.name,
    mime_type: cur.mime_type,
    size_bytes: cur.size_bytes,
  });
  if (vErr) return null;

  const version = cur.version + 1;
  const { error } = await supabase
    .from("media_files")
    .update({
      drive_file_id: row.drive_file_id,
      name: row.name,
      mime_type: row.mime_type,
      size_bytes: row.size_bytes,
      source: row.source,
      width: row.width,
      height: row.height,
      duration_ms: row.duration_ms,
      video_codec: row.video_codec,
      drive_created_at: row.drive_created_at,
      auto_format: row.auto_format,
      auto_confident: row.auto_confident,
      cover_path: null, // a capa da versão anterior não serve mais
      cover_drive_id: null,
      share_permission_id: null,
      version,
      status: "active",
      review_status: "revision_done",
    })
    .eq("id", cur.id);
  if (error) return null;

  await supabase.from("feedbacks").insert({
    owner_id: ownerId,
    client_id: row.client_id,
    project_id: projectId,
    file_id: cur.id,
    kind: "new_version",
    author_role: "owner",
    version,
    message: `Versão ${version}: ${row.name}`,
    read_at: new Date().toISOString(),
  });
  return cur.id as string;
}

// Registra arquivos (enviados ou escolhidos no Picker) numa entrega.
// Só aceita IDs que o Drive confirma que a conta conectada consegue acessar.
export async function POST(request: Request) {
  const owner = await getOwner();
  if (!owner) return jsonError("Sessão expirada.", 401);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Dados inválidos.", 400);
  const { projectId, source, files, versionOf, chapterId } = parsed.data;
  if (versionOf && files.length !== 1) return jsonError("Envie um arquivo por vez como nova versão.", 400);

  const [{ data: project }, { data: chapter }, { data: last }] = await Promise.all([
    owner.supabase
      .from("projects")
      .select("id, client_id, drive_folder_id")
      .eq("id", projectId)
      .maybeSingle<{ id: string; client_id: string; drive_folder_id: string | null }>(),
    chapterId
      ? owner.supabase.from("chapters").select("id").eq("id", chapterId).eq("project_id", projectId).maybeSingle()
      : Promise.resolve({ data: null }),
    owner.supabase.from("media_files").select("position").eq("project_id", projectId).order("position", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!project) return jsonError("Entrega não encontrada.", 404);
  if (chapterId && !chapter) return jsonError("Capítulo não encontrado.", 400);
  // Novos arquivos entram no fim, na ordem em que foram escolhidos.
  const nextPosition = (last?.position ?? -1) + 1;

  try {
    const token = await getAccessToken(owner.userId);
    const rows = [];
    for (const f of files) {
      const meta = await driveFetch<DriveMeta>(token, `/files/${encodeURIComponent(f.driveFileId)}?fields=${DRIVE_META_FIELDS}`);
      if (meta.trashed) return jsonError(`"${meta.name}" está na lixeira do Drive.`, 400);
      if (meta.mimeType.startsWith("application/vnd.google-apps.")) {
        return jsonError(`"${meta.name}" é um documento do Google, não um arquivo de mídia.`, 400);
      }
      if (source === "upload" && !meta.parents?.includes(project.drive_folder_id ?? "")) {
        return jsonError("O arquivo enviado não está na pasta desta entrega.", 400);
      }
      const cat = f.category ?? guessCategory(meta.mimeType);
      rows.push({
        client_id: project.client_id,
        project_id: project.id,
        drive_file_id: meta.id,
        name: meta.name,
        mime_type: meta.mimeType,
        size_bytes: meta.size ? Number(meta.size) : null,
        category: cat,
        source,
        status: "active",
        source_folder: await folderName(token, meta.parents?.[0]),
        position: nextPosition + rows.length,
        ...(chapterId ? { chapter_id: chapterId } : {}),
        ...factsFrom(meta, cat, f.meta),
        video_codec: meta.mimeType.startsWith("video/") ? await probeVideoCodec(token, meta.id, meta.size ? Number(meta.size) : null) : null,
      });
    }

    if (versionOf) {
      const id = await registerVersion(owner.supabase, owner.userId, versionOf, projectId, rows[0]);
      if (!id) return jsonError("Não foi possível registrar a nova versão.", 500);
      await syncProjectSharing(createAdminClient(), project.id).catch(() => null);
      revalidatePath(`/app/clientes/${project.client_id}`, "layout");
      return Response.json({ ids: [id] });
    }

    const { data, error } = await owner.supabase
      .from("media_files")
      .upsert(rows, { onConflict: "project_id,drive_file_id" })
      .select("id");
    if (error) return jsonError("Não foi possível registrar os arquivos.", 500);
    await assignStoryGroups(owner.supabase, projectId);
    // Entrega já publicada: o arquivo novo ganha o link do Drive na hora.
    await syncProjectSharing(createAdminClient(), projectId).catch(() => null);

    revalidatePath(`/app/clientes/${project.client_id}/entregas`, "layout");
    return Response.json({ ids: data.map((d) => d.id) });
  } catch (e) {
    return googleErrorResponse(e, "drive/files");
  }
}
