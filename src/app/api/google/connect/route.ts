import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { STATE_COOKIE, buildAuthUrl } from "@/lib/google/auth";

// Inicia o OAuth do Google para o profissional logado.
export async function GET(request: NextRequest) {
  const { origin, search } = request.nextUrl;

  // O Google só aceita o callback no domínio oficial (cadastrado no OAuth client).
  // Quem chega por outro domínio (preview do Vercel, www etc.) é levado para o oficial.
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const canonical = site && !site.includes("localhost") ? new URL(site).origin : null;
  if (canonical && canonical !== origin) {
    return NextResponse.redirect(`${canonical}/api/google/connect${search}`);
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(`${origin}/login`);

  const state = randomBytes(24).toString("base64url");
  const hint = request.nextUrl.searchParams.get("email") ?? undefined;
  const agenda = request.nextUrl.searchParams.get("agenda") === "1";
  const response = NextResponse.redirect(buildAuthUrl(`${origin}/api/google/callback`, state, hint, agenda));
  response.cookies.set(STATE_COOKIE, `${state}.${data.claims.sub}.${agenda ? "a" : ""}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/api/google",
    maxAge: 600,
  });
  return response;
}
