// Endereço do vídeo no portal. Normalmente o service worker (public/drive-stream-sw.js) atende antes de chegar
// aqui; sem ele (navegador antigo, primeira carga), só redireciona para o arquivo direto no Google.
export async function GET(_request: Request, ctx: RouteContext<"/drive-video/[id]">) {
  const { id } = await ctx.params;
  const key = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
  if (!/^[\w-]{10,200}$/.test(id) || !key) return new Response("Not found", { status: 404 });
  return Response.redirect(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(key)}`, 302);
}
