import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Só rotas que dependem de sessão; o portal público (/p) fica de fora.
  matcher: ["/app/:path*", "/assinar/:path*", "/login", "/cadastro", "/esqueci-senha", "/redefinir-senha", "/auth/:path*"],
};
