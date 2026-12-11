// Vídeos do portal vêm direto do Google Drive. O Drive recusa pedidos grandes de arquivos públicos
// ("downloadQuotaExceeded"), mas aceita trechos pequenos: este service worker pede o vídeo em partes de 8 MB.
// Só age em links do player marcados com cais_size (tamanho do arquivo, para montar o Content-Range).
const CHUNK = 8 * 1024 * 1024;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.hostname !== "www.googleapis.com" || !url.pathname.startsWith("/drive/v3/files/")) return;
  const size = Number(url.searchParams.get("cais_size"));
  if (!size) return;
  url.searchParams.delete("cais_size");
  e.respondWith(piece(e.request, url, size));
});

async function piece(request, url, size) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") || "");
  const start = m ? Number(m[1]) : 0;
  if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const end = Math.min(m && m[2] ? Number(m[2]) : size - 1, start + CHUNK - 1, size - 1);
  const res = await fetch(url, { headers: { range: `bytes=${start}-${end}` }, mode: "cors", credentials: "omit" });
  // Erro (ou arquivo trocado): devolve como veio; o portal cai no player do Drive.
  if (res.status !== 206) return res;
  return new Response(res.body, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": res.headers.get("content-type") || "video/mp4",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
