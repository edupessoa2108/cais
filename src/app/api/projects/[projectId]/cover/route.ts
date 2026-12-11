import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwner, jsonError } from "@/lib/auth";
import { getAccessToken } from "@/lib/google/auth";
import { googleErrorResponse } from "@/lib/google/errors";
import { trashIfUploaded } from "@/lib/google/media";
import { IMAGE_TYPES, uploadPublicImage } from "@/lib/google/images";

const MAX = 2 * 1024 * 1024;
const DRIVE_REF = /^drive:([\w-]+)$/;

type ProjectRow = { id: string; client_id: string; title: string; cover_path: string | null; drive_folder_id: string | null };

async function load(projectId: string) {
  const owner = await getOwner();
  if (!owner) return { error: jsonError("Sessão expirada.", 401) } as const;
  if (!z.uuid().safeParse(projectId).success) return { error: jsonError("Entrega inválida.", 400) } as const;
  // RLS garante que a entrega é do profissional logado.
  const { data: project } = await owner.supabase
    .from("projects")
    .select("id, client_id, title, cover_path, drive_folder_id")
    .eq("id", projectId)
    .maybeSingle<ProjectRow>();
  if (!project) return { error: jsonError("Entrega não encontrada.", 404) } as const;
  return { owner, project } as const;
}

async function trashOld(token: string, cover: string | null) {
  const old = cover && DRIVE_REF.exec(cover)?.[1];
  if (old) await trashIfUploaded(token, { drive_file_id: old, source: "upload" }).catch(() => null);
}

// Capa da entrega (fundo do topo no portal): vai para a pasta da entrega no Google Drive, com link de leitura.
export async function POST(request: Request, ctx: RouteContext<"/api/projects/[projectId]/cover">) {
  const r = await load((await ctx.params).projectId);
  if ("error" in r) return r.error;
  const { owner, project } = r;

  const type = request.headers.get("content-type")?.split(";")[0] ?? "";
  if (!IMAGE_TYPES[type]) return jsonError("Use uma imagem JPG, PNG ou WebP.", 415);
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX) return jsonError("A capa precisa ter até 2 MB.", 413);

  try {
    const token = await getAccessToken(owner.userId);
    const id = await uploadPublicImage(token, { name: `capa da entrega - ${project.title}.${IMAGE_TYPES[type]}`, type, body, parentId: project.drive_folder_id });
    const { error } = await owner.supabase.from("projects").update({ cover_path: `drive:${id}` }).eq("id", project.id);
    if (error) return jsonError("Não foi possível salvar a capa.", 500);
    await trashOld(token, project.cover_path);
    revalidatePath(`/app/clientes/${project.client_id}`, "layout");
    return Response.json({ ok: true });
  } catch (e) {
    return googleErrorResponse(e, "projects/cover");
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/projects/[projectId]/cover">) {
  const r = await load((await ctx.params).projectId);
  if ("error" in r) return r.error;
  const { owner, project } = r;
  const { error } = await owner.supabase.from("projects").update({ cover_path: null }).eq("id", project.id);
  if (error) return jsonError("Não foi possível remover a capa.", 500);
  try {
    await trashOld(await getAccessToken(owner.userId), project.cover_path);
  } catch {
    // A capa sai do portal mesmo se o Drive não responder; o arquivo fica na pasta.
  }
  revalidatePath(`/app/clientes/${project.client_id}`, "layout");
  return Response.json({ ok: true });
}
