import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { GUARANTEE_DAYS, hasAccess } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";
import { SubscribeForm } from "./subscribe-form";
import { TrialCodeForm } from "./trial-code-form";

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Recife", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const metadata: Metadata = { title: "Assinar" };

async function Gate({ searchParams }: { searchParams: Promise<{ trocar?: string; teste?: string }> }) {
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  const trial = sub?.billing_type === "TRIAL";
  if (hasAccess(sub) && !trial) redirect("/app");
  // Pix gerado e ainda não pago: volta para a tela do QR Code, a menos que a pessoa queira trocar.
  const params = await searchParams;
  if (sub?.status === "pending" && sub.billing_type === "PIX" && !params.trocar) redirect("/assinar/sucesso");
  // O código só aparece para quem nunca assinou nem testou.
  const canRedeem = !sub || (sub.status === "pending" && !sub.paid_until);
  return (
    <div className="space-y-8">
      {trial && sub.trial_ends_at && (
        <p className="rounded-xl border border-sunset/40 bg-sunset/10 p-4 text-sm">
          {hasAccess(sub)
            ? `Seu teste vai até ${formatDateTime(sub.trial_ends_at)}. Assine agora para continuar sem interrupção; seus clientes e entregas ficam como estão.`
            : params.teste === "repetido"
              ? "Esta conta Google já foi usada em outro teste da cais, então este teste terminou. Assine para continuar ou fale com a gente no direct."
              : "Seu teste terminou. Seus clientes e entregas continuam salvos: assine para voltar a usar."}
        </p>
      )}
      {canRedeem && <TrialCodeForm />}
      <SubscribeForm />
    </div>
  );
}

export default function SubscribePage({ searchParams }: { searchParams: Promise<{ trocar?: string; teste?: string }> }) {
  return (
    <div className="min-h-screen bg-[#f6f7f5] text-petroleo">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-6 sm:px-8">
        <Link href="/" aria-label="Página inicial">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-24 sm:px-8">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Escolha seu plano</h1>
        <p className="mt-2 text-lg text-petroleo/70">
          Acesso liberado assim que o pagamento cair. Garantia de {GUARANTEE_DAYS} dias: se não gostar, devolvemos 100%.
        </p>
        <div className="mt-10">
          <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
            <Gate searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
