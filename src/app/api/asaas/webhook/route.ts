import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSubscription } from "@/lib/billing/asaas";

type AsaasSub = { id: string; customer?: string; checkoutSession?: string | null; externalReference?: string | null };
type AsaasPay = { subscription?: string | null; dueDate?: string };
type Payload = { id?: string; event?: string; subscription?: AsaasSub; payment?: AsaasPay };

const PAID = new Set(["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED"]);
const FAILED = new Set([
  "PAYMENT_OVERDUE",
  "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED",
  "PAYMENT_REPROVED_BY_RISK_ANALYSIS",
  "PAYMENT_CHARGEBACK_REQUESTED",
  "PAYMENT_REFUNDED",
]);
const UUID = /^[0-9a-f-]{36}$/i;

function sameToken(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Acha o dono da assinatura: id do Asaas, sessão do checkout (cartão) ou referência externa (Pix).
async function findOwner(admin: SupabaseClient, s: AsaasSub) {
  const byId = await admin.from("subscriptions").select("owner_id, status").eq("asaas_subscription_id", s.id).maybeSingle();
  if (byId.data) return byId.data;
  let session = s.checkoutSession;
  if (!session && !s.externalReference) session = (await getSubscription(s.id)).checkoutSession ?? null;
  if (session) {
    const r = await admin.from("subscriptions").select("owner_id, status").eq("asaas_checkout_id", session).maybeSingle();
    if (r.data) return r.data;
  }
  if (s.externalReference && UUID.test(s.externalReference)) {
    const r = await admin.from("subscriptions").select("owner_id, status").eq("owner_id", s.externalReference).maybeSingle();
    if (r.data) return r.data;
  }
  return null;
}

async function handle(admin: SupabaseClient, body: Payload) {
  const now = new Date().toISOString();
  const event = body.event!;

  if (event.startsWith("SUBSCRIPTION_") && body.subscription?.id) {
    const s = body.subscription;
    const row = await findOwner(admin, s);
    if (!row) return console.warn("[asaas/webhook] assinatura sem dono", s.id);
    const patch: Record<string, unknown> = { asaas_subscription_id: s.id, updated_at: now };
    if (s.customer) patch.asaas_customer_id = s.customer;
    // Sem teste grátis: a assinatura criada continua "pending" até o pagamento confirmar (PAYMENT_*).
    if (event === "SUBSCRIPTION_INACTIVATED" || event === "SUBSCRIPTION_DELETED") patch.status = "canceled";
    const { error } = await admin.from("subscriptions").update(patch).eq("owner_id", row.owner_id);
    if (error) throw error;
    return;
  }

  const p = body.payment;
  if (!p?.subscription || !(PAID.has(event) || FAILED.has(event))) return;
  const { data: row, error: selErr } = await admin
    .from("subscriptions")
    .select("owner_id, status, paid_until")
    .eq("asaas_subscription_id", p.subscription)
    .maybeSingle();
  if (selErr) throw selErr;
  if (!row) return console.warn("[asaas/webhook] pagamento sem assinatura conhecida", p.subscription);

  let patch: Record<string, unknown>;
  if (PAID.has(event)) {
    const due = p.dueDate ? Date.parse(`${p.dueDate}T12:00:00-03:00`) : Date.now();
    const until = new Date(due + 32 * 24 * 60 * 60 * 1000);
    const keep = row.paid_until && Date.parse(row.paid_until) > until.getTime();
    patch = { status: row.status === "canceled" ? "canceled" : "active", paid_until: keep ? row.paid_until : until.toISOString(), updated_at: now };
  } else {
    if (row.status === "canceled") return;
    patch = { status: "past_due", updated_at: now };
  }
  const { error } = await admin.from("subscriptions").update(patch).eq("owner_id", row.owner_id);
  if (error) throw error;
}

export async function POST(request: Request) {
  const token = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!token || !sameToken(request.headers.get("asaas-access-token") ?? "", token)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Payload | null;
  if (!body?.id || !body.event) return Response.json({ error: "payload inválido" }, { status: 400 });

  const admin = createAdminClient();
  const { error: dup } = await admin.from("asaas_events").insert({ id: body.id, event: body.event });
  if (dup) {
    if (dup.code === "23505") return Response.json({ ok: true, duplicate: true });
    console.error("[asaas/webhook] registro do evento", dup);
    return Response.json({ error: "erro interno" }, { status: 500 });
  }

  try {
    await handle(admin, body);
  } catch (e) {
    console.error("[asaas/webhook]", body.event, e);
    await admin.from("asaas_events").delete().eq("id", body.id); // deixa o Asaas reenviar
    return Response.json({ error: "erro interno" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
