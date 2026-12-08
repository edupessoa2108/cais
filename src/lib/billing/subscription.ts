import { createClient } from "@/lib/supabase/server";
import type { SubscriptionRow } from "./plans";

/** Assinatura do usuário logado (RLS garante que só lê a própria). */
export async function getMySubscription() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { userId: null, email: null, sub: null };
  const { data } = await supabase
    .from("subscriptions")
    .select("plan, billing_type, status, trial_ends_at, paid_until, asaas_subscription_id")
    .eq("owner_id", userId)
    .maybeSingle<SubscriptionRow>();
  const email = typeof claims.claims.email === "string" ? claims.claims.email : null;
  return { userId, email, sub: data ?? null };
}
