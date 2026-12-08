import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const CACHE_HEADERS = ["cache-control", "expires", "pragma"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );

  // Valida o JWT e renova a sessão quando necessário.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  let redirectTo: string | null = null;
  if (!isLoggedIn && (pathname.startsWith("/app") || pathname.startsWith("/assinar"))) redirectTo = "/login";
  if (isLoggedIn && ["/login", "/cadastro", "/esqueci-senha"].includes(pathname)) redirectTo = "/app";

  if (!redirectTo) return response;

  // Redireciona preservando os cookies de sessão renovados.
  const redirect = NextResponse.redirect(new URL(redirectTo, request.url));
  response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  for (const h of CACHE_HEADERS) {
    const v = response.headers.get(h);
    if (v) redirect.headers.set(h, v);
  }
  return redirect;
}
