import { type NextRequest } from "next/server";
import { verify } from "@/lib/portal";
import { getServableFile } from "@/lib/portal-data";
import { getAccessToken } from "@/lib/google/auth";
import { markMissing } from "@/lib/google/stream";

// Miniatura de arquivo ainda sem link público no Drive (prévia do dono e lista do painel).
// No portal publicado as miniaturas vêm direto do Google. Nada é guardado na cais.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/portal/thumb/[fileId]">) {
  const { fileId } = await ctx.params;
  const claim = verify<{ f: string; pv?: number }>(request.nextUrl.searchParams.get("t"));
  if (claim?.f !== fileId) return new Response(null, { status: 403 });

  const file = await getServableFile(fileId, undefined, claim.pv === 1);
  if (!file) return new Response(null, { status: 404 });

  try {
    const token = await getAccessToken(file.owner_id);
    const meta = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.cover_drive_id ?? file.drive_file_id)}?fields=thumbnailLink,trashed`,
      { headers: { authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (meta.status === 404 && !file.cover_drive_id) {
      await markMissing(file);
      return new Response(null, { status: 404 });
    }
    const { thumbnailLink } = (await meta.json()) as { thumbnailLink?: string };
    // Vídeos recém-enviados podem ainda não ter miniatura (o Drive processa em segundo plano).
    if (!thumbnailLink) return new Response(null, { status: 404 });

    const img = await fetch(thumbnailLink.replace(/=s\d+$/, "=s800"), { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!img.ok || !img.body) return new Response(null, { status: 404 });
    return new Response(img.body, {
      headers: {
        "content-type": img.headers.get("content-type") ?? "image/jpeg",
        "cache-control": "private, max-age=3600",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[portal/thumb]", e);
    return new Response(null, { status: 502 });
  }
}
