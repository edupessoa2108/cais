// Vídeos do portal vêm direto do Google Drive. O Drive recusa pedidos grandes de arquivos públicos
// ("downloadQuotaExceeded"), mas aceita trechos pequenos: este service worker atende /drive-video/<id>
// pedindo o vídeo ao Google em partes de 8 MB. Nada passa pelo servidor da cais.
const CHUNK = 8 * 1024 * 1024;
const MIN_CHUNK = 512 * 1024;
const limits = new Map(); // maior parte que o Google aceitou por arquivo

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  const m = /^\/drive-video\/([\w-]+)$/.exec(url.pathname);
  const size = Number(url.searchParams.get("size"));
  const key = url.searchParams.get("key");
  if (!m || !size || !key) return;
  const google = `https://www.googleapis.com/drive/v3/files/${m[1]}?alt=media&key=${encodeURIComponent(key)}`;
  e.respondWith(piece(e.request, google, size));
});

async function piece(request, google, size) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") || "");
  const start = m ? Number(m[1]) : 0;
  if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const last = Math.min(m && m[2] ? Number(m[2]) : size - 1, size - 1);
  // O limite do Google varia (já aceitou 8 MB, depois só 2 MB): se recusar, tenta partes menores.
  let chunk = limits.get(google) ?? CHUNK;
  let end, res;
  for (;;) {
    end = Math.min(last, start + chunk - 1);
    res = await fetch(google, { headers: { range: `bytes=${start}-${end}` }, mode: "cors", credentials: "omit" });
    if (res.status !== 403 || chunk <= MIN_CHUNK) break;
    chunk /= 4;
    limits.set(google, chunk);
  }
  // Erro do Google: devolve como veio; o portal cai no player do Drive.
  if (res.status !== 206) return new Response(res.body, { status: res.status === 200 ? 502 : res.status });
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
