"use client";

import type { MediaCategory } from "@/lib/types";

const CHUNK = 8 * 1024 * 1024; // múltiplo de 256 KB, exigido pelo Drive

type ChunkResult = { status: number; range: string | null; body: string };

function put(url: string, body: Blob | null, contentRange: string, onProgress?: (loaded: number) => void) {
  return new Promise<ChunkResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Range", contentRange);
    if (onProgress) xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, range: xhr.getResponseHeader("Range"), body: xhr.responseText });
    xhr.onerror = () => reject(new Error("Falha de rede durante o upload."));
    xhr.send(body);
  });
}

async function apiJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Erro inesperado.");
  return json as T;
}

type LocalMeta = { width?: number; height?: number; durationMs?: number };

/**
 * Lê largura/altura do cabeçalho MP4/MOV ("tkhd") quando o navegador não consegue abrir o vídeo
 * (codec sem suporte). Considera a matriz de rotação gravada pelos celulares.
 */
async function mp4Size(file: File): Promise<LocalMeta> {
  const SPAN = 4 * 1024 * 1024; // o "moov" fica no início ou no fim do arquivo
  const parts = file.size <= SPAN * 2 ? [file] : [file.slice(0, SPAN), file.slice(file.size - SPAN)];
  for (const part of parts) {
    const buf = new DataView(await part.arrayBuffer());
    for (let i = 4; i + 92 < buf.byteLength; i++) {
      // "tkhd"
      if (buf.getUint32(i) !== 0x746b6864) continue;
      const v1 = buf.getUint8(i + 4) === 1;
      const m = i + 8 + (v1 ? 32 : 20) + 16; // início da matriz
      if (m + 44 > buf.byteLength) continue;
      const w = buf.getUint32(m + 36) / 65536;
      const h = buf.getUint32(m + 40) / 65536;
      if (!w || !h) continue; // trilha de áudio
      const rotated = buf.getInt32(m) === 0 && buf.getInt32(m + 16) === 0;
      return rotated ? { width: Math.round(h), height: Math.round(w) } : { width: Math.round(w), height: Math.round(h) };
    }
  }
  return {};
}

/** Mede a mídia local no navegador (proporção e duração). A miniatura fica por conta do Google Drive. */
export async function inspectLocal(file: File): Promise<LocalMeta> {
  if (file.type.startsWith("image/")) {
    try {
      const bmp = await createImageBitmap(file);
      const meta = { width: bmp.width, height: bmp.height };
      bmp.close();
      return meta;
    } catch {
      return {};
    }
  }
  if (!file.type.startsWith("video/")) return {};

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.src = url;
  try {
    await new Promise<void>((ok, fail) => {
      video.onloadedmetadata = () => ok();
      video.onerror = () => fail(new Error("vídeo ilegível"));
      setTimeout(() => fail(new Error("tempo esgotado")), 15000);
    });
    // Alguns WebM não trazem a duração no cabeçalho: pular para o fim obriga o navegador a calculá-la.
    if (!Number.isFinite(video.duration)) {
      await new Promise<void>((ok) => {
        video.onseeked = () => {
          video.onseeked = null;
          ok();
        };
        video.currentTime = 1e9;
        setTimeout(ok, 8000);
      });
    }
    const meta: LocalMeta = {
      width: video.videoWidth || undefined,
      height: video.videoHeight || undefined,
      durationMs: Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : undefined,
    };
    // Sem dimensões (ex.: 4K/HEVC que o navegador não decodifica), lê do cabeçalho do arquivo:
    // sem elas o portal não sabe que o vídeo é vertical.
    if (!meta.width || !meta.height) return { ...meta, ...(await mp4Size(file).catch(() => ({}))) };
    return meta;
  } catch {
    return mp4Size(file).catch(() => ({}));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Reduz fotos grandes (câmera, 10+ MB) para JPEG de até 2560 px, abaixo do limite de 2 MB da capa. */
export async function fitCover(image: File): Promise<Blob> {
  if (image.size <= 1_800_000) return image;
  const bmp = await createImageBitmap(image);
  const scale = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const q of [0.88, 0.8, 0.7]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= 1_900_000) return blob;
  }
  throw new Error("Não foi possível reduzir a imagem. Use uma foto menor.");
}

/** Capa de um arquivo (fileId) ou da entrega inteira (projectId). */
export async function uploadCover(target: { fileId: string } | { projectId: string }, image: File) {
  const blob = await fitCover(image);
  const url = "fileId" in target ? `/api/media/${target.fileId}/cover` : `/api/projects/${target.projectId}/cover`;
  const res = await fetch(url, { method: "POST", headers: { "content-type": blob.type }, body: blob });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Falha ao salvar a capa.");
}

// Envia o arquivo em partes direto para o Google Drive e registra na entrega.
// Se a rede cair, consulta o Drive e continua de onde parou (até 3 tentativas por parte).
export async function uploadToDrive(opts: {
  file: File;
  projectId: string;
  category: MediaCategory;
  versionOf?: string;
  chapterId?: string | null;
  onProgress: (fraction: number) => void;
}) {
  const { file, projectId, category, versionOf, chapterId, onProgress } = opts;
  if (file.size === 0) throw new Error("Arquivo vazio.");

  const { uploadUrl } = await apiJson<{ uploadUrl: string }>("/api/drive/upload-session", {
    projectId,
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
  });

  let offset = 0;
  let driveFileId: string | null = null;
  let retries = 0;

  while (!driveFileId) {
    const end = Math.min(offset + CHUNK, file.size);
    let res: ChunkResult;
    try {
      res = await put(uploadUrl, file.slice(offset, end), `bytes ${offset}-${end - 1}/${file.size}`, (loaded) =>
        onProgress((offset + loaded) / file.size),
      );
    } catch (e) {
      if (++retries > 3) throw e;
      await new Promise((r) => setTimeout(r, 1000 * retries));
      res = await put(uploadUrl, null, `bytes */${file.size}`).catch(() => ({ status: 0, range: null, body: "" }));
    }

    if (res.status === 200 || res.status === 201) {
      driveFileId = (JSON.parse(res.body) as { id: string }).id;
    } else if (res.status === 308) {
      offset = res.range ? Number(res.range.split("-")[1]) + 1 : end;
      retries = 0;
    } else if (res.status === 0) {
      continue;
    } else if (res.status === 404 || res.status === 410) {
      throw new Error("A sessão de upload expirou. Envie o arquivo de novo.");
    } else {
      throw new Error(`O Google Drive recusou o upload (${res.status}).`);
    }
  }

  onProgress(1);
  const meta = await inspectLocal(file);
  return apiJson<{ ids: string[] }>("/api/drive/files", {
    projectId,
    source: "upload",
    files: [{ driveFileId, category, meta }],
    versionOf,
    chapterId: chapterId ?? undefined,
  });
}

export async function registerPicked(projectId: string, driveFileIds: string[], chapterId?: string | null) {
  return apiJson<{ ids: string[] }>("/api/drive/files", {
    projectId,
    source: "picker",
    files: driveFileIds.map((driveFileId) => ({ driveFileId })),
    chapterId: chapterId ?? undefined,
  });
}
