import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { STATE_COOKIE, buildAuthUrl } from "@/lib/google/auth";

// Inicia o OAuth do Google para o profissional logado.
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(`${origin}/login`);

  const state = randomBytes(24).toString("base64url");
  const hint = request.nextUrl.searchParams.get("email") ?? undefined;
  const response = NextResponse.redirect(buildAuthUrl(`${origin}/api/google/callback`, state, hint));
  response.cookies.set(STATE_COOKIE, `${state}.${data.claims.sub}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/api/google",
    maxAge: 600,
  });
  return response;
}
