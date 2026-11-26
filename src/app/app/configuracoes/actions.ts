"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";
import { revokeToken } from "@/lib/google/auth";

// Revoga o acesso no Google e apaga os tokens. Os arquivos no Drive continuam lá.
export async function disconnectGoogle() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("google_connections")
    .select("refresh_token_enc")
    .eq("owner_id", data.claims.sub)
    .maybeSingle();

  if (conn) {
    try {
      await revokeToken(decrypt(conn.refresh_token_enc));
    } catch (e) {
      console.error("[google/disconnect]", e);
    }
    await admin.from("google_connections").delete().eq("owner_id", data.claims.sub);
  }

  revalidatePath("/app", "layout");
  redirect("/app/configuracoes?google=desconectado");
}
