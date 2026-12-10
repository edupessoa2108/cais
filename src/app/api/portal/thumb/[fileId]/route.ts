import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verify } from "@/lib/portal";
import { getServableFile } from "@/lib/portal-data";
import { getAccessToken } from "@/lib/google/auth";
import { markMissing } from "@/lib/google/stream";

const imageHeaders = (type: string) => ({
  "content-type": type,
  "cache-control": "private, max-age=86400",
  "x-content-type-options": "nosniff",
});

// Miniatura: gerada pelo Drive uma vez e guardada no bucket privado "thumbnails".
export async function GET(request: NextRequest, ctx: RouteContext<"/api/portal/thumb/[fileId]">) {
  const { fileId } = await ctx.params;
  const claim = verify<{ f: string; pv?: number }>(request.nextUrl.searchParams.get("t"));
  if (claim?.f !== fileId) return new Response(null, { status: 403 });

  const file = await getServableFile(fileId, undefined, claim.pv === 1);
  if (!file) return new Response(null, { status: 404 });

  const admin = createAdminClient();
  // Capa escolhida ou capturada no upload tem prioridade sobre a miniatura do Drive.
  if (file.cover_path) {
    const cover = await admin.storage.from("thumbnails").download(file.cover_path);
    if (cover.data) return new Response(cover.data, { headers: imageHeaders(cover.data.type || "image/jpeg") });
  }
  // Uma miniatura por versão: a nova versão não reaproveita a imagem antiga.
  const path = `${file.owner_id}/${file.id}-v${file.version}.jpg`;
  const cached = await admin.storage.from("thumbnails").download(path);
  if (cached.data) return new Response(cached.data, { headers: imageHeaders(cached.data.type || "image/jpeg") });

  try {
    const token = await getAccessToken(file.owner_id);
    const meta = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.drive_file_id)}?fields=thumbnailLink,trashed`,
      { headers: { authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (meta.status === 404) {
      await markMissing(file);
      return new Response(null, { status: 404 });
    }
    const { thumbnailLink } = (await meta.json()) as { thumbnailLink?: string };
    // Vídeos recém-enviados podem ainda não ter miniatura (o Drive processa em segundo plano).
    if (!thumbnailLink) return new Response(null, { status: 404 });

    const img = await fetch(thumbnailLink.replace(/=s\d+$/, "=s800"), {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!img.ok) return new Response(null, { status: 404 });
    const bytes = await img.arrayBuffer();
    const type = img.headers.get("content-type") ?? "image/jpeg";
    await admin.storage.from("thumbnails").upload(path, bytes, { contentType: type, upsert: true });
    return new Response(bytes, { headers: imageHeaders(type) });
  } catch (e) {
    console.error("[portal/thumb]", e);
    return new Response(null, { status: 502 });
  }
}
