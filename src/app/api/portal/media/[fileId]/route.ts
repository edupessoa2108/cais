import { type NextRequest } from "next/server";
import { verify } from "@/lib/portal";
import { getServableFile } from "@/lib/portal-data";
import { contentDisposition, fetchFromDrive } from "@/lib/google/stream";

// Vídeos longos: o repasse precisa de mais tempo que o padrão da função.
export const maxDuration = 300;

// Entrega o arquivo original do Drive sem expor o Drive: o link é assinado e expira.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/portal/media/[fileId]">) {
  const { fileId } = await ctx.params;
  const claim = verify<{ f: string; v?: string; pv?: number }>(request.nextUrl.searchParams.get("t"));
  if (claim?.f !== fileId) return new Response("Link expirado. Recarregue a página.", { status: 403 });

  const file = await getServableFile(fileId, claim.v, claim.pv === 1);
  if (!file) return new Response("Arquivo indisponível.", { status: 404 });

  const result = await fetchFromDrive(file, request.headers.get("range"), !claim.v);
  if ("error" in result) return new Response(result.error, { status: result.status });

  const { res } = result;
  const headers = new Headers({
    "content-type": file.mime_type,
    "content-disposition": contentDisposition(file.name, request.nextUrl.searchParams.has("download")),
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=3600",
    "x-content-type-options": "nosniff",
  });
  for (const h of ["content-length", "content-range"]) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { status: res.status, headers });
}
