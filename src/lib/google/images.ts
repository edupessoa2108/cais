import { createAdminClient } from "@/lib/supabase/admin";
import { getAccessToken } from "./auth";
import { ensureRootFolder, findOrCreateChild } from "./folders";
import { shareFile } from "./share";

export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * Envia uma imagem pequena (capa, logo) para o Drive do profissional e ativa o link de leitura,
 * para o portal exibir direto do Google. Nada fica guardado na cais.
 */
export async function uploadPublicImage(token: string, opts: { name: string; type: string; body: ArrayBuffer | Blob; parentId?: string | null }) {
  const boundary = `cais${crypto.randomUUID()}`;
  const meta = JSON.stringify({ name: opts.name, ...(opts.parentId ? { parents: [opts.parentId] } : {}) });
  const multipart = new Blob([
    `--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\ncontent-type: ${opts.type}\r\n\r\n`,
    opts.body,
    `\r\n--${boundary}--`,
  ]);
  const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  if (!res.ok) throw new Error(`O Google Drive recusou a imagem (${res.status}).`);
  const { id } = (await res.json()) as { id: string };
  await shareFile(token, id);
  return id;
}

/** Pasta "CLIENTES/Identidade visual" (logos e capas de portal). */
export async function brandingFolder(token: string, ownerId: string) {
  return findOrCreateChild(token, await ensureRootFolder(token, ownerId), "Identidade visual");
}

export const DRIVE_REF = /^drive:([\w-]{10,200})$/;

/**
 * Move para o Drive o logo e a capa de portal de um cliente que ainda estejam no armazenamento antigo da cais
 * e apaga a cópia da cais. Sem Google conectado, não faz nada (tenta de novo na próxima visita).
 */
export async function migrateClientBranding(clientId: string) {
  const admin = createAdminClient();
  const { data: client } = await admin
    .from("clients")
    .select("owner_id, name, logo_path, cover_path")
    .eq("id", clientId)
    .maybeSingle<{ owner_id: string; name: string; logo_path: string | null; cover_path: string | null }>();
  if (!client) return;
  const legacy = (["logo_path", "cover_path"] as const).filter((k) => client[k] && !DRIVE_REF.test(client[k]!));
  if (!legacy.length) return;

  const token = await getAccessToken(client.owner_id);
  const folder = await brandingFolder(token, client.owner_id);
  for (const key of legacy) {
    const path = client[key]!;
    const { data: blob } = await admin.storage.from("branding").download(path);
    if (!blob) {
      await admin.from("clients").update({ [key]: null }).eq("id", clientId);
      continue;
    }
    const type = IMAGE_TYPES[blob.type] ? blob.type : "image/png";
    const label = key === "logo_path" ? "logo" : "capa";
    const id = await uploadPublicImage(token, { name: `${label} - ${client.name}.${IMAGE_TYPES[type]}`, type, body: blob, parentId: folder });
    await admin.from("clients").update({ [key]: `drive:${id}` }).eq("id", clientId);
    await admin.storage.from("branding").remove([path]);
  }
}
