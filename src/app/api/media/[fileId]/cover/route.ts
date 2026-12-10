import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwner, jsonError } from "@/lib/auth";
import { getAccessToken } from "@/lib/google/auth";
import { googleErrorResponse } from "@/lib/google/errors";
import { trashIfUploaded } from "@/lib/google/media";
import { IMAGE_TYPES, uploadPublicImage } from "@/lib/google/images";

const MAX = 2 * 1024 * 1024;

// Capa escolhida pelo profissional: vai para a pasta da entrega no Google Drive (nada fica na cais).
// É uma imagem de apresentação, então já sai com link de leitura para o portal exibir.
export async function POST(request: Request, ctx: RouteContext<"/api/media/[fileId]/cover">) {
  const owner = await getOwner();
  if (!owner) return jsonError("Sessão expirada.", 401);
  const { fileId } = await ctx.params;
  if (!z.uuid().safeParse(fileId).success) return jsonError("Arquivo inválido.", 400);

  const type = request.headers.get("content-type")?.split(";")[0] ?? "";
  if (!IMAGE_TYPES[type]) return jsonError("Use uma imagem JPG, PNG ou WebP.", 415);
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX) return jsonError("A capa precisa ter até 2 MB.", 413);

  // RLS garante que o arquivo é do profissional logado.
  const { data: file } = await owner.supabase
    .from("media_files")
    .select("id, client_id, name, cover_drive_id, projects!inner(drive_folder_id)")
    .eq("id", fileId)
    .maybeSingle<{ id: string; client_id: string; name: string; cover_drive_id: string | null; projects: { drive_folder_id: string | null } }>();
  if (!file) return jsonError("Arquivo não encontrado.", 404);

  try {
    const token = await getAccessToken(owner.userId);
    const id = await uploadPublicImage(token, {
      name: `capa - ${file.name.replace(/\.[^.]+$/, "")}.${IMAGE_TYPES[type]}`,
      type,
      body,
      parentId: file.projects.drive_folder_id,
    });

    await owner.supabase.from("media_files").update({ cover_drive_id: id, cover_path: null }).eq("id", fileId);
    if (file.cover_drive_id) await trashIfUploaded(token, { drive_file_id: file.cover_drive_id, source: "upload" }).catch(() => null);

    revalidatePath(`/app/clientes/${file.client_id}`, "layout");
    return Response.json({ ok: true });
  } catch (e) {
    return googleErrorResponse(e, "media/cover");
  }
}
