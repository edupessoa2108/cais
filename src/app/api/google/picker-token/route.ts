import { getOwner, jsonError } from "@/lib/auth";
import { getScopedAccessToken } from "@/lib/google/auth";
import { googleErrorResponse } from "@/lib/google/errors";

// Token de curta duração, restrito a drive.file, para o Google Picker no navegador do próprio dono.
export async function GET() {
  const owner = await getOwner();
  if (!owner) return jsonError("Sessão expirada.", 401);
  try {
    const token = await getScopedAccessToken(owner.userId, ["https://www.googleapis.com/auth/drive.file"]);
    return Response.json({ token }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return googleErrorResponse(e, "google/picker-token");
  }
}
