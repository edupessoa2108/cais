import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { getGoogleConnection } from "@/lib/google/connection";
import { CALENDAR_SCOPE } from "@/lib/google/auth";
import { pendingPayment } from "@/lib/billing/asaas";
import { PLANS, STATUS_LABEL, formatPrice, type PlanId } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";
import { formatDate } from "@/lib/format";
import { disconnectGoogle } from "./actions";
import { cancelSubscription, changePlan } from "./billing-actions";

export const metadata: Metadata = { title: "Configurações" };

const MESSAGES: Record<string, { ok: boolean; text: string }> = {
  ok: { ok: true, text: "Conta Google conectada. A pasta CLIENTES foi criada no seu Drive." },
  desconectado: { ok: true, text: "Conta Google desconectada. Seus arquivos continuam no Drive." },
  negado: { ok: false, text: "Você cancelou a autorização no Google." },
  permissoes: {
    ok: false,
    text: "Faltaram permissões. Na tela do Google, marque o acesso ao Drive e tente de novo.",
  },
  invalido: { ok: false, text: "A autorização expirou ou veio de outra sessão. Tente conectar de novo." },
  erro: { ok: false, text: "Não foi possível concluir a conexão com o Google. Tente de novo." },};

const BILLING_MESSAGES: Record<string, { ok: boolean; text: string }> = {
  cancelada: { ok: true, text: "Assinatura cancelada. Seu acesso continua até o fim do período já pago." },
  plano: { ok: true, text: "Plano alterado. O novo valor vale a partir da próxima mensalidade." },
  erro: { ok: false, text: "Não foi possível alterar a assinatura agora. Tente de novo ou fale com o suporte." },
};

async function Flash({ searchParams }: { searchParams: PageProps<"/app/configuracoes">["searchParams"] }) {
  const { google, assinatura } = await searchParams;
  const msg =
    typeof google === "string" ? MESSAGES[google] : typeof assinatura === "string" ? BILLING_MESSAGES[assinatura] : undefined;
  if (!msg) return null;
  return (
    <p
      className={`rounded-xl border p-4 text-sm ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}
    >
      {msg.text}
    </p>
  );
}

async function BillingCard() {
  const { sub } = await getMySubscription();
  if (!sub) return null;
  const plan = PLANS[sub.plan];
  const comp = sub.billing_type === "COMP";
  let pay: Awaited<ReturnType<typeof pendingPayment>> = null;
  if (sub.asaas_subscription_id && sub.billing_type === "PIX" && sub.status !== "canceled") {
    pay = await pendingPayment(sub.asaas_subscription_id).catch(() => null);
  }
  const other = (Object.keys(PLANS) as PlanId[]).find((p) => p !== sub.plan)!;

  return (
    <section className="space-y-4 rounded-xl border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold">Assinatura</h2>
          <p className="text-sm text-muted-foreground">
            Plano {plan.name}
            {comp
              ? " · cortesia"
              : sub.billing_type === "TRIAL"
                ? " · teste por código"
                : ` · ${formatPrice(plan.price)}/mês · ${sub.billing_type === "PIX" ? "Pix" : "Cartão"}`}
          </p>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{STATUS_LABEL[sub.status]}</span>
      </div>

      {sub.status === "trialing" && sub.trial_ends_at && (
        sub.billing_type === "TRIAL" ? (
          <p className="text-sm">
            Teste até {formatDate(sub.trial_ends_at)}.{" "}
            <a href="/assinar" className="font-medium text-sunset hover:underline">
              Assinar agora
            </a>
          </p>
        ) : (
          <p className="text-sm">Teste grátis até {formatDate(sub.trial_ends_at)}. A primeira mensalidade vence nessa data.</p>
        )
      )}
      {sub.status === "canceled" && sub.paid_until && <p className="text-sm">Acesso liberado até {formatDate(sub.paid_until)}.</p>}

      {pay && (
        <a
          href={pay.invoiceUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between gap-3 rounded-xl border border-sunset/40 bg-sunset/10 p-4 text-sm"
        >
          <span>
            Mensalidade de {formatPrice(pay.value)} {pay.status === "OVERDUE" ? "vencida" : "vence"} em {formatDate(`${pay.dueDate}T12:00:00-03:00`)}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-sunset">
            Pagar com Pix <ExternalLink className="size-4" />
          </span>
        </a>
      )}

      {!comp && sub.asaas_subscription_id && sub.status !== "canceled" && (
        <div className="flex flex-wrap gap-2 pt-2">
          <form action={changePlan}>
            <input type="hidden" name="plan" value={other} />
            <button className="rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted">
              Mudar para {PLANS[other].name} ({formatPrice(PLANS[other].price)}/mês)
            </button>
          </form>
          <form action={cancelSubscription}>
            <button className="rounded-xl px-4 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10">Cancelar assinatura</button>
          </form>
        </div>
      )}
    </section>
  );
}

async function GoogleCard() {
  const conn = await getGoogleConnection();
  const healthy = conn?.status === "connected";

  return (
    <section className="space-y-4 rounded-xl border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg font-semibold">Google Drive e Agenda</h2>
          <p className="text-sm text-muted-foreground">
            Seus vídeos e fotos ficam no seu próprio Drive. A plataforma só acessa as pastas e arquivos que ela criar
            ou que você escolher.
          </p>
        </div>
        {conn && (
          <span
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${healthy ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
          >
            {healthy ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            {healthy ? "Conectado" : conn.status === "revoked" ? "Desconectado" : "Com problema"}
          </span>
        )}
      </div>

      {conn ? (
        <div className="space-y-3 text-sm">
          <p>
            Conta: <strong>{conn.google_email}</strong>
          </p>
          {!healthy && conn.last_error && <p className="text-red-700">{conn.last_error}</p>}
          {conn.root_folder_id && (
            <a
              href={`https://drive.google.com/drive/folders/${conn.root_folder_id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-primary hover:underline"
            >
              Abrir pasta CLIENTES no Drive <ExternalLink className="size-3.5" />
            </a>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <a
              /* Quem já sincroniza a Agenda reconecta pedindo a Agenda junto, para não perdê-la. */
              href={`/api/google/connect?email=${encodeURIComponent(conn.google_email)}${conn.scopes?.includes(CALENDAR_SCOPE) ? "&agenda=1" : ""}`}
              className="rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white hover:bg-sunset/90"
            >
              {healthy ? "Reconectar" : "Reconectar agora"}
            </a>
            <form action={disconnectGoogle}>
              <button className="rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted">Desconectar</button>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <a
            href="/api/google/connect"
            className="inline-flex rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white hover:bg-sunset/90"
          >
            Conectar conta Google
          </a>
          <p className="max-w-lg text-xs leading-relaxed text-muted-foreground">
            Na tela do Google, marque a caixa do Drive. A sincronização com a Google Agenda é opcional e pode ser ativada depois, na tela de Agenda.
          </p>
        </div>
      )}
    </section>
  );
}

export default function SettingsPage(props: PageProps<"/app/configuracoes">) {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-3xl font-semibold">Configurações</h1>
      <Suspense>
        <Flash searchParams={props.searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <BillingCard />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <GoogleCard />
      </Suspense>
    </div>
  );
}
