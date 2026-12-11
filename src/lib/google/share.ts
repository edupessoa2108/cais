import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccessToken } from "./auth";
import { DriveError, driveFetch } from "./drive";

// Os arquivos ficam só no Google Drive do profissional. Ao publicar uma entrega, a cais cria um
// link de leitura ("qualquer pessoa com o link", fora das buscas) para o cliente assistir e baixar
// direto do Google; ao despublicar, ocultar ou remover, o link é revogado.

export async function shareFile(token: string, driveId: string) {
  const p = await driveFetch<{ id: string }>(token, `/files/${encodeURIComponent(driveId)}/permissions?fields=id&supportsAllDrives=true`, {
    method: "POST",
    body: JSON.stringify({ role: "reader", type: "anyone", allowFileDiscovery: false }),
  });
  return p.id;
}

export async function unshareFile(token: string, driveId: string, permissionId: string) {
  try {
    await driveFetch(token, `/files/${encodeURIComponent(driveId)}/permissions/${encodeURIComponent(permissionId)}?supportsAllDrives=true`, {
      method: "DELETE",
    });
  } catch (e) {
    // Já removido (ou arquivo apagado no Drive): nada a revogar.
    if (!(e instanceof DriveError && e.status === 404)) throw e;
  }
}

type ShareRow = { id: string; drive_file_id: string; visible: boolean; status: string; share_permission_id: string | null };

/**
 * Deixa o compartilhamento dos arquivos de uma entrega igual ao que o portal deve mostrar:
 * entrega publicada + arquivo visível e ativo = link aberto; qualquer outro caso = link revogado.
 * Usa o cliente admin (o chamador já validou que a entrega é do profissional).
 */
export async function syncProjectSharing(admin: SupabaseClient, projectId: string) {
  const { data: project } = await admin
    .from("projects")
    .select("owner_id, published")
    .eq("id", projectId)
    .maybeSingle<{ owner_id: string; published: boolean }>();
  if (!project) return { shared: 0, revoked: 0, failed: 0 };

  const { data: files } = await admin
    .from("media_files")
    .select("id, drive_file_id, visible, status, share_permission_id")
    .eq("project_id", projectId)
    .returns<ShareRow[]>();
  const pending = (files ?? []).filter((f) => {
    const want = project.published && f.visible && f.status === "active";
    return want !== Boolean(f.share_permission_id);
  });
  if (!pending.length) return { shared: 0, revoked: 0, failed: 0 };

  const token = await getAccessToken(project.owner_id);
  let shared = 0;
  let revoked = 0;
  let failed = 0;
  for (const f of pending) {
    try {
      if (f.share_permission_id) {
        await unshareFile(token, f.drive_file_id, f.share_permission_id);
        await admin.from("media_files").update({ share_permission_id: null }).eq("id", f.id);
        revoked++;
      } else {
        const permission = await shareFile(token, f.drive_file_id);
        await admin.from("media_files").update({ share_permission_id: permission }).eq("id", f.id);
        shared++;
      }
    } catch (e) {
      // Ex.: arquivo de outra pessoa (sem permissão para compartilhar) ou política do Workspace.
      failed++;
      console.error("[drive share]", f.id, e instanceof Error ? e.message : e);
    }
  }
  return { shared, revoked, failed };
}

/** Revoga o link de um arquivo antes de ele sair da plataforma ou trocar de versão. */
export async function revokeFileShare(admin: SupabaseClient, ownerId: string, file: { id: string; drive_file_id: string; share_permission_id: string | null }) {
  if (!file.share_permission_id) return;
  await unshareFile(await getAccessToken(ownerId), file.drive_file_id, file.share_permission_id);
  await admin.from("media_files").update({ share_permission_id: null }).eq("id", file.id);
}

// URLs públicas do Google para arquivos compartilhados por link.
export const driveThumb = (driveId: string, width = 1000) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveId)}&sz=w${width}`;
export const drivePreview = (driveId: string) => `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview`;
export const driveDownload = (driveId: string) => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`;
/**
 * Arquivo direto do Google (com suporte a Range) para o player nativo do navegador. Usa a chave pública
 * (restrita por domínio) e exige a "Google Drive API" ativada nela; sem chave, o portal usa o player do Drive.
 */
export const driveStream = (driveId: string, size: number | null, fallback?: string) => {
  const key = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
  if (!key) return null;
  const google = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}?alt=media&key=${encodeURIComponent(key)}`;
  // /drive-video é atendido pelo service worker do portal (public/drive-stream-sw.js), que pede o vídeo ao
  // Google em partes (e, se o Google recusar, pelo link assinado `fallback`); sem o worker, a rota só redireciona.
  if (!size) return google;
  return `/drive-video/${encodeURIComponent(driveId)}?size=${size}&key=${encodeURIComponent(key)}${fallback ? `&via=${encodeURIComponent(fallback)}` : ""}`;
};
