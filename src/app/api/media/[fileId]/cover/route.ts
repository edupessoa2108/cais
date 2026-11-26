import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwner, jsonError } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 2 * 1024 * 1024;

// Capa de um arquivo (quadro do vídeo capturado no navegador ou imagem escolhida pelo profissional).
// Fica no bucket privado "thumbnails"; o original continua só no Drive.
export async function POST(request: Request, ctx: RouteContext<"/api/media/[fileId]/cover">) {
  const owner = await getOwner();
  if (!owner) return jsonError("Sessão expirada.", 401);
  const { fileId } = await ctx.params;
  if (!z.uuid().safeParse(fileId).success) return jsonError("Arquivo inválido.", 400);

  const type = request.headers.get("content-type")?.split(";")[0] ?? "";
  if (!TYPES[type]) return jsonError("Use uma imagem JPG, PNG ou WebP.", 415);
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX) return jsonError("A capa precisa ter até 2 MB.", 413);

  // RLS garante que o arquivo é do profissional logado.
  const { data: file } = await owner.supabase.from("media_files").select("id, client_id, cover_path").eq("id", fileId).maybeSingle();
  if (!file) return jsonError("Arquivo não encontrado.", 404);

  const admin = createAdminClient();
  const path = `${owner.userId}/${fileId}-cover-${Date.now()}.${TYPES[type]}`;
  const { error } = await admin.storage.from("thumbnails").upload(path, body, { contentType: type });
  if (error) return jsonError("Não foi possível salvar a capa.", 500);
  await owner.supabase.from("media_files").update({ cover_path: path }).eq("id", fileId);
  if (file.cover_path) await admin.storage.from("thumbnails").remove([file.cover_path]);

  revalidatePath(`/app/clientes/${file.client_id}`, "layout");
  return Response.json({ ok: true });
}
