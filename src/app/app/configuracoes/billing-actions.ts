"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteSubscription, updateSubscription } from "@/lib/billing/asaas";
import { PLANS, isPlanId } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";

// Cancela no Asaas; o acesso continua até o fim do período já pago.
export async function cancelSubscription() {
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  if (!sub?.asaas_subscription_id || sub.billing_type === "COMP") redirect("/app/configuracoes?assinatura=erro");
  try {
    await deleteSubscription(sub.asaas_subscription_id);
  } catch (e) {
    console.error("[assinatura/cancelar]", e);
    redirect("/app/configuracoes?assinatura=erro");
  }
  await createAdminClient()
    .from("subscriptions")
    .update({ status: "canceled", updated_at: new Date().toISOString() })
    .eq("owner_id", userId);
  revalidatePath("/app", "layout");
  redirect("/app/configuracoes?assinatura=cancelada");
}

// Troca de plano: vale a partir da próxima mensalidade (e das que estão em aberto).
export async function changePlan(formData: FormData) {
  const plan = formData.get("plan");
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  if (!isPlanId(plan) || !sub?.asaas_subscription_id || sub.billing_type === "COMP" || sub.plan === plan) {
    redirect("/app/configuracoes?assinatura=erro");
  }
  try {
    await updateSubscription(sub.asaas_subscription_id, {
      value: PLANS[plan].price,
      description: `cais. · Plano ${PLANS[plan].name}`,
      updatePendingPayments: true,
    });
  } catch (e) {
    console.error("[assinatura/plano]", e);
    redirect("/app/configuracoes?assinatura=erro");
  }
  await createAdminClient().from("subscriptions").update({ plan, updated_at: new Date().toISOString() }).eq("owner_id", userId);
  revalidatePath("/app", "layout");
  redirect("/app/configuracoes?assinatura=plano");
}
