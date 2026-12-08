// Só no servidor: usa ASAAS_API_KEY. Cliente mínimo da API do Asaas (v3). Base: produção https://api.asaas.com/v3, sandbox https://api-sandbox.asaas.com/v3.
const BASE = process.env.ASAAS_BASE_URL ?? "https://api.asaas.com/v3";

export class AsaasError extends Error {}

async function asaas<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const key = process.env.ASAAS_API_KEY;
  if (!key) throw new AsaasError("ASAAS_API_KEY não configurada.");
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", "User-Agent": "cais", access_token: key },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { errors?: { description?: string }[] }).errors?.[0]?.description ?? `Erro ${res.status} no Asaas.`;
    console.error("[asaas]", init.method ?? "GET", path, res.status, msg);
    throw new AsaasError(msg);
  }
  return data as T;
}

export function checkoutUrl(id: string) {
  const host = BASE.includes("sandbox") ? "https://sandbox.asaas.com" : "https://asaas.com";
  return `${host}/checkoutSession/show?id=${encodeURIComponent(id)}`;
}

// "YYYY-MM-DD" (e "HH:mm:ss" opcional) no fuso de São Paulo, como o Asaas espera.
export function asaasDate(d: Date, withTime = false) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false } : {}),
  }).format(d);
  return parts.replace("T", " ");
}

export type AsaasSubscription = { id: string; customer: string; status: string; nextDueDate: string; checkoutSession?: string | null; externalReference?: string | null };
type AsaasPayment = { id: string; status: string; dueDate: string; invoiceUrl: string; value: number };

export const createCustomer = (body: { name: string; cpfCnpj: string; email: string; externalReference: string }) =>
  asaas<{ id: string }>("/customers", { method: "POST", body });

export const createSubscription = (body: Record<string, unknown>) => asaas<AsaasSubscription>("/subscriptions", { method: "POST", body });

export const getSubscription = (id: string) => asaas<AsaasSubscription>(`/subscriptions/${encodeURIComponent(id)}`);

export const updateSubscription = (id: string, body: Record<string, unknown>) =>
  asaas<AsaasSubscription>(`/subscriptions/${encodeURIComponent(id)}`, { method: "POST", body });

export const deleteSubscription = (id: string) => asaas<{ deleted: boolean }>(`/subscriptions/${encodeURIComponent(id)}`, { method: "DELETE" });

export async function pendingPayment(subscriptionId: string): Promise<AsaasPayment | null> {
  const { data } = await asaas<{ data: AsaasPayment[] }>(`/subscriptions/${encodeURIComponent(subscriptionId)}/payments?status=PENDING`);
  const overdue = await asaas<{ data: AsaasPayment[] }>(`/subscriptions/${encodeURIComponent(subscriptionId)}/payments?status=OVERDUE`);
  return [...overdue.data, ...data][0] ?? null;
}

export const createCheckout = (body: Record<string, unknown>) => asaas<{ id: string; link?: string }>("/checkouts", { method: "POST", body });
