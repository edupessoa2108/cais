"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { TRIAL_ERRORS, ipHash, normalizeEmail } from "@/lib/billing/trial";
import { createAdminClient } from "@/lib/supabase/admin";
import { AsaasError, asaasDate, checkoutUrl, createCheckout, createCustomer, createSubscription, deleteSubscription } from "@/lib/billing/asaas";
import { cleanDocument, isValidDocument } from "@/lib/billing/document";
import { PLANS, hasAccess } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";

export type SubscribeState = { message: string } | null;

const codeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,32}$/, "Código inválido.");

/** Ativa um código de teste (uso único). As regras contra repetição ficam no banco (redeem_trial_code). */
export async function redeemTrialCode(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  const { userId, email, sub } = await getMySubscription();
  if (!userId || !email) redirect("/login");
  const code = codeSchema.safeParse(formData.get("code") ?? "");
  if (!code.success) return { message: TRIAL_ERRORS.invalido };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  const admin = createAdminClient();
  const { data: result, error } = await admin.rpc("redeem_trial_code", {
    p_code: code.data,
    p_owner: userId,
    p_email_norm: normalizeEmail(email),
    p_ip_hash: ip ? ipHash(ip) : null,
  });
  if (error) {
    console.error("[teste] resgatar código", error.message);
    return { message: "Não foi possível ativar o código agora. Tente de novo em instantes." };
  }
  if (result !== "ok") return { message: TRIAL_ERRORS[result as string] ?? TRIAL_ERRORS.invalido };

  // Pix gerado e não pago antes do código: apaga no Asaas para não gerar cobrança durante o teste.
  if (sub?.asaas_subscription_id) {
    await deleteSubscription(sub.asaas_subscription_id).catch((e) => console.warn("[teste] apagar pendente", e));
  }
  redirect("/app?teste=ok");
}

const schema = z.object({
  plan: z.enum(["profissional", "estudio"]),
  method: z.enum(["CREDIT_CARD", "PIX"]),
  name: z.string().trim().min(3, "Informe o nome completo ou a razão social.").max(100),
  document: z.string().refine(isValidDocument, "CPF ou CNPJ inválido."),
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function startSubscription(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  const { userId, email, sub } = await getMySubscription();
  if (!userId || !email) redirect("/login");
  // Quem está no teste por código pode assinar antes do fim.
  if (hasAccess(sub) && sub?.billing_type !== "TRIAL") redirect("/app");

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Confira os dados." };
  const { plan, method, name } = parsed.data;
  const cpfCnpj = cleanDocument(parsed.data.document);
  const { price, name: planName } = PLANS[plan];
  // Primeira cobrança hoje: o cartão é cobrado na hora e o Pix vence hoje. O acesso só libera com o pagamento confirmado.
  const firstDue = new Date(Date.now() + 5 * 60 * 1000);
  const description = `cais. · Plano ${planName}`;
  const admin = createAdminClient();

  let target: string;
  try {
    // Sem acesso e com assinatura antiga no Asaas (Pix não pago, troca de forma de pagamento, atraso):
    // apaga a antiga para não gerar cobrança dupla.
    if (sub?.asaas_subscription_id && sub.status !== "canceled") {
      await deleteSubscription(sub.asaas_subscription_id).catch((e) => console.warn("[assinar] apagar pendente", e));
    }
    if (method === "CREDIT_CARD") {
      // Página de pagamento do Asaas: o cartão nunca passa pelo nosso servidor.
      const checkout = await createCheckout({
        billingTypes: ["CREDIT_CARD"],
        chargeTypes: ["RECURRENT"],
        minutesToExpire: 60,
        callback: { successUrl: `${SITE}/assinar/sucesso`, cancelUrl: `${SITE}/assinar`, expiredUrl: `${SITE}/assinar` },
        items: [{ name: `Plano ${planName}`, description, quantity: 1, value: price }],
        subscription: { cycle: "MONTHLY", nextDueDate: asaasDate(firstDue, true) },
        customerData: { name, cpfCnpj, email },
      });
      const { error } = await admin.from("subscriptions").upsert({
        owner_id: userId, plan, billing_type: "CREDIT_CARD", status: "pending",
        trial_ends_at: null, asaas_checkout_id: checkout.id, asaas_subscription_id: null, updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      target = checkout.link ?? checkoutUrl(checkout.id);
    } else {
      const customer = await createCustomer({ name, cpfCnpj, email, externalReference: userId });
      const created = await createSubscription({
        customer: customer.id, billingType: "PIX", value: price, cycle: "MONTHLY",
        nextDueDate: asaasDate(firstDue), description, externalReference: userId,
      });
      const { error } = await admin.from("subscriptions").upsert({
        owner_id: userId, plan, billing_type: "PIX", status: "pending", trial_ends_at: null,
        asaas_customer_id: customer.id, asaas_subscription_id: created.id, asaas_checkout_id: null, updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      target = "/assinar/sucesso";
    }
  } catch (e) {
    console.error("[assinar]", e);
    return { message: e instanceof AsaasError ? `Asaas: ${e.message}` : "Não foi possível iniciar a assinatura. Tente de novo." };
  }
  redirect(target);
}
