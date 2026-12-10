import { getOwner, jsonError } from "@/lib/auth";
import { getAccessToken } from "@/lib/google/auth";
import { googleErrorResponse } from "@/lib/google/errors";
import { IMAGE_TYPES, brandingFolder, uploadPublicImage } from "@/lib/google/images";

const MAX = 5 * 1024 * 1024;

// Logo ou capa de portal: vai para "CLIENTES/Identidade visual" no Drive do profissional.
// Devolve a referência "drive:<id>" que o formulário do cliente salva.
export async function POST(request: Request) {
  const owner = await getOwner();
  if (!owner) return jsonError("Sessão expirada.", 401);

  const type = request.headers.get("content-type")?.split(";")[0] ?? "";
  if (!IMAGE_TYPES[type]) return jsonError("Use uma imagem PNG, JPG ou WEBP.", 415);
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX) return jsonError("A imagem deve ter até 5 MB.", 413);
  const kind = new URL(request.url).searchParams.get("kind") === "logo" ? "logo" : "capa";

  try {
    const token = await getAccessToken(owner.userId);
    const id = await uploadPublicImage(token, {
      name: `${kind} - ${new Date().toISOString().slice(0, 10)}.${IMAGE_TYPES[type]}`,
      type,
      body,
      parentId: await brandingFolder(token, owner.userId),
    });
    return Response.json({ path: `drive:${id}` });
  } catch (e) {
    return googleErrorResponse(e, "branding");
  }
}
