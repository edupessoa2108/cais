import { createClient } from "@/lib/supabase/server";

// Para rotas de API: devolve o usuário logado e o client com RLS, ou null.
export async function getOwner() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}
