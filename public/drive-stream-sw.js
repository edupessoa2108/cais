// Vídeos do portal: atende /drive-video/<id> pedindo o arquivo ao Google em partes (o Drive recusa pedidos
// grandes de arquivos públicos: "downloadQuotaExceeded"). Quando o Google recusa até as partes pequenas,
// busca o trecho pelo link assinado da cais (conta do dono, sem esse limite) e fica nele por 10 min.
const CHUNK = 8 * 1024 * 1024;
const MIN_CHUNK = 512 * 1024;
const limits = new Map(); // maior parte que o Google aceitou, por arquivo
const blocked = new Map(); // arquivo -> até quando usar a cais direto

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
  const fallback = url.searchParams.get("via");
  e.respondWith(piece(e.request, { id: m[1], google, size, fallback: fallback && fallback.startsWith("/api/portal/media/") ? fallback : null }));
});

const partial = (body, type, start, end, size) =>
  new Response(body, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": type || "video/mp4",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });

async function piece(request, { id, google, size, fallback }) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") || "");
  const start = m ? Number(m[1]) : 0;
  if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const last = Math.min(m && m[2] ? Number(m[2]) : size - 1, size - 1);

  if (!(fallback && (blocked.get(id) ?? 0) > Date.now())) {
    // O limite do Google varia (já aceitou 8 MB, depois só 2 MB): se recusar, tenta partes menores.
    let chunk = limits.get(id) ?? CHUNK;
    for (;;) {
      const end = Math.min(last, start + chunk - 1);
      const res = await fetch(google, { headers: { range: `bytes=${start}-${end}` }, mode: "cors", credentials: "omit" }).catch(() => null);
      if (res?.status === 206) return partial(res.body, res.headers.get("content-type"), start, end, size);
      if (res?.status !== 403 || chunk <= MIN_CHUNK) break;
      chunk /= 4;
      limits.set(id, chunk);
    }
    if (!fallback) return new Response(null, { status: 502 });
    blocked.set(id, Date.now() + 10 * 60 * 1000);
  }

  // Reserva: o mesmo trecho pela cais. Reembalada: o player recusa partes vindas de endereços diferentes.
  const end = Math.min(last, start + CHUNK - 1);
  const res = await fetch(fallback, { headers: { range: `bytes=${start}-${end}` } });
  if (res.status !== 206) return new Response(res.body, { status: res.status });
  return partial(res.body, res.headers.get("content-type"), start, end, size);
}
