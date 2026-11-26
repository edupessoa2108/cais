import { type NextRequest } from "next/server";
import { downloadZip } from "client-zip";
import { createAdminClient } from "@/lib/supabase/admin";
import { verify } from "@/lib/portal";
import { getAccessToken } from "@/lib/google/auth";
import { contentDisposition } from "@/lib/google/stream";

// Pacote ZIP com fotos, capas e stories (vídeos ficam de fora: são grandes demais para um ZIP no servidor).
const ZIP_CATEGORIES = ["photo", "cover", "story"];
const MAX_ZIP_BYTES = 1024 * 1024 * 1024;
export const maxDuration = 300;

export async function GET(request: NextRequest, ctx: RouteContext<"/api/portal/zip/[projectId]">) {
  const { projectId } = await ctx.params;
  const claim = verify<{ p: string }>(request.nextUrl.searchParams.get("t"));
  if (claim?.p !== projectId) return new Response("Link expirado. Recarregue a página.", { status: 403 });

  const admin = createAdminClient();
  const { data: project } = await admin
    .from("projects")
    .select("title, owner_id, published, clients!inner(portal_enabled), media_files(drive_file_id, name, size_bytes, category, visible, status)")
    .eq("id", projectId)
    .maybeSingle<{
      title: string;
      owner_id: string;
      published: boolean;
      clients: { portal_enabled: boolean };
      media_files: { drive_file_id: string; name: string; size_bytes: number | null; category: string; visible: boolean; status: string }[];
    }>();
  if (!project?.published || !project.clients.portal_enabled) return new Response("Indisponível.", { status: 404 });

  const files = project.media_files.filter((f) => f.visible && f.status === "active" && ZIP_CATEGORIES.includes(f.category));
  if (!files.length) return new Response("Não há fotos, capas ou stories para baixar.", { status: 404 });
  if (files.reduce((s, f) => s + (f.size_bytes ?? 0), 0) > MAX_ZIP_BYTES) {
    return new Response("Pacote grande demais. Baixe os arquivos individualmente.", { status: 413 });
  }

  const token = await getAccessToken(project.owner_id).catch(() => null);
  if (!token) return new Response("Os arquivos estão temporariamente indisponíveis.", { status: 503 });

  // Nomes repetidos ganham sufixo para não se sobrescreverem dentro do ZIP.
  const used = new Map<string, number>();
  const uniqueName = (name: string) => {
    const n = used.get(name) ?? 0;
    used.set(name, n + 1);
    return n ? name.replace(/(\.[^.]*)?$/, ` (${n})$1`) : name;
  };

  async function* entries() {
    for (const f of files) {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.drive_file_id)}?alt=media`, {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok || !res.body) continue;
      yield { name: uniqueName(f.name), input: res.body, lastModified: new Date() };
    }
  }

  const zip = downloadZip(entries());
  return new Response(zip.body, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": contentDisposition(`${project.title}.zip`, true),
      "cache-control": "private, no-store",
    },
  });
}
