import { z } from "zod";
import { getOwner, jsonError } from "@/lib/auth";
import { getAccessToken } from "@/lib/google/auth";
import { googleErrorResponse } from "@/lib/google/errors";
import { ensureProjectFolder } from "@/lib/google/folders";
import type { Project } from "@/lib/types";

const bodySchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(255),
  mimeType: z.string().min(1).max(255),
  size: z.number().int().positive(),
});

// Abre uma sessão de upload resumível no Drive do profissional.
// O navegador envia o arquivo direto para o Google (não passa pelo nosso servidor).
export async function POST(request: Request) {
  const owner = await getOwner();
  if (!owner) return jsonError("Sessão expirada.", 401);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Dados do arquivo inválidos.", 400);
  const { projectId, name, mimeType, size } = parsed.data;

  const { data: project } = await owner.supabase
    .from("projects")
    .select("id, client_id, kind, title, period_month, drive_folder_id")
    .eq("id", projectId)
    .maybeSingle<Project>();
  if (!project) return jsonError("Entrega não encontrada.", 404);

  try {
    const token = await getAccessToken(owner.userId);
    const folderId = await ensureProjectFolder(owner.supabase, token, owner.userId, project);

    const origin = request.headers.get("origin") ?? new URL(request.url).origin;
    const res = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,parents",
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json; charset=UTF-8",
          "x-upload-content-type": mimeType,
          "x-upload-content-length": String(size),
          // Necessário para o Google liberar CORS no PUT feito pelo navegador.
          origin,
        },
        body: JSON.stringify({ name, parents: [folderId] }),
        cache: "no-store",
      },
    );
    const uploadUrl = res.headers.get("location");
    if (!res.ok || !uploadUrl) {
      const detail = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (res.status === 403 && detail?.error?.message?.toLowerCase().includes("quota")) {
        return jsonError("Seu Google Drive está sem espaço para este arquivo.", 507);
      }
      return jsonError(`O Drive não aceitou o upload: ${detail?.error?.message ?? res.status}`, 502);
    }
    return Response.json({ uploadUrl });
  } catch (e) {
    return googleErrorResponse(e, "drive/upload-session");
  }
}
