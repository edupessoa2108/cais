import { createClient } from "@/lib/supabase/server";

export type GoogleConnection = {
  google_email: string;
  status: "connected" | "error" | "revoked";
  last_error: string | null;
  connected_at: string;
  root_folder_id: string | null;
  scopes: string[] | null;
};

// Lê só colunas não sensíveis (o banco bloqueia o resto para o navegador).
export async function getGoogleConnection() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("google_connections")
    .select("google_email, status, last_error, connected_at, root_folder_id, scopes")
    .maybeSingle<GoogleConnection>();
  return data;
}
