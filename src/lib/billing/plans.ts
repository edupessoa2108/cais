export type PlanId = "profissional" | "estudio";
export type SubscriptionStatus = "pending" | "trialing" | "active" | "past_due" | "canceled";

/** Sem teste grátis: paga na hora e tem 7 dias para pedir o dinheiro de volta (direito de arrependimento, CDC art. 49). */
export const GUARANTEE_DAYS = 7;

export const PLANS: Record<PlanId, { name: string; price: number; pitch: string; items: string[]; clientLimit: number | null }> = {
  profissional: {
    name: "Profissional",
    price: 127,
    pitch: "Para quem vive de audiovisual e atende uma carteira fixa.",
    items: ["Até 20 clientes", "Portais Social, Álbum e Entregas", "Google Drive e Agenda", "Portais com senha e histórico de versões", "Download na qualidade original", "Feedback e aprovação"],
    clientLimit: 20,
  },
  estudio: {
    name: "Estúdio",
    price: 247,
    pitch: "Para produtoras e agências com muitos clientes.",
    items: ["Clientes ilimitados", "Tudo do Profissional", "Equipe com vários acessos (em breve)", "Suporte prioritário"],
    clientLimit: null,
  },
};

export const isPlanId = (v: unknown): v is PlanId => v === "profissional" || v === "estudio";

export const formatPrice = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 });

export type SubscriptionRow = {
  plan: PlanId;
  billing_type: "CREDIT_CARD" | "PIX" | "COMP" | "TRIAL";
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  paid_until: string | null;
  asaas_subscription_id: string | null;
};

const GRACE_MS = 2 * 24 * 60 * 60 * 1000;

/** Libera o painel durante o teste, com assinatura em dia ou cancelada até o fim do período pago. */
export function hasAccess(sub: SubscriptionRow | null, now = Date.now()) {
  if (!sub) return false;
  if (sub.status === "active") return true;
  // Teste por código (TRIAL) acaba na hora marcada; o teste antigo tinha 2 dias de tolerância.
  if (sub.status === "trialing") {
    if (!sub.trial_ends_at) return sub.billing_type !== "TRIAL";
    return Date.parse(sub.trial_ends_at) + (sub.billing_type === "TRIAL" ? 0 : GRACE_MS) > now;
  }
  if (sub.status === "canceled" || sub.status === "past_due") return !!sub.paid_until && Date.parse(sub.paid_until) > now;
  return false;
}

export const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  pending: "Aguardando pagamento",
  trialing: "Em teste",
  active: "Ativa",
  past_due: "Pagamento pendente",
  canceled: "Cancelada",
};
