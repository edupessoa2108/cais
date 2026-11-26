import { createAdminClient } from "@/lib/supabase/admin";
import { getAccessToken, GoogleAuthError } from "./auth";

/** Marca o arquivo como "não encontrado" e avisa o profissional (uma vez). */
export async function markMissing(file: { id: string; owner_id: string; name: string }) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("media_files")
    .update({ status: "missing" })
    .eq("id", file.id)
    .eq("status", "active")
    .select("id");
  if (data?.length) {
    await admin.from("notifications").insert({
      owner_id: file.owner_id,
      type: "system",
      title: "Arquivo não encontrado no Drive",
      body: `"${file.name}" foi apagado ou movido no Google Drive e saiu do portal do cliente.`,
    });
  }
}

/** Busca o arquivo original no Drive do dono (com suporte a Range para vídeo). */
export async function fetchFromDrive(
  file: { id: string; owner_id: string; drive_file_id: string; name: string },
  range: string | null,
  trackMissing = true,
) {
  let token: string;
  try {
    token = await getAccessToken(file.owner_id);
  } catch (e) {
    if (e instanceof GoogleAuthError) return { error: "Os arquivos estão temporariamente indisponíveis.", status: 503 } as const;
    throw e;
  }
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.drive_file_id)}?alt=media&acknowledgeAbuse=false`,
    { headers: { authorization: `Bearer ${token}`, ...(range ? { range } : {}) }, cache: "no-store" },
  );
  if (res.status === 404) {
    if (trackMissing) await markMissing(file);
    return { error: "Este arquivo não está mais disponível.", status: 404 } as const;
  }
  if (!res.ok && res.status !== 206) {
    console.error("[drive stream]", res.status, await res.text().catch(() => ""));
    return { error: "Não foi possível carregar o arquivo agora.", status: 502 } as const;
  }
  return { res } as const;
}

export function contentDisposition(name: string, download: boolean) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  return `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
