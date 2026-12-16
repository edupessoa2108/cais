import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { pendingPayment } from "@/lib/billing/asaas";
import { formatPrice, hasAccess } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";

export const metadata: Metadata = { title: "Assinatura" };

// O Asaas confirma o pagamento por webhook; esta tela recarrega até a confirmação chegar.
async function Status() {
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  if (hasAccess(sub)) redirect("/app?assinatura=ok");
  if (!sub) redirect("/assinar");

  const pay = sub.billing_type === "PIX" && sub.asaas_subscription_id ? await pendingPayment(sub.asaas_subscription_id).catch(() => null) : null;

  return (
    <>
      <meta httpEquiv="refresh" content="5" />
      {pay ? (
        <>
          <p className="text-lg text-petroleo/70">
            Pague o Pix de {formatPrice(pay.value)} para liberar sua conta. Assim que o pagamento cair, esta tela abre o painel sozinha.
          </p>
          <a
            href={pay.invoiceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-sunset px-6 text-base font-medium text-white hover:bg-sunset/90"
          >
            Abrir QR Code do Pix
          </a>
        </>
      ) : (
        <p className="text-lg text-petroleo/70">Estamos confirmando seu pagamento com o Asaas. Isso leva alguns segundos.</p>
      )}
      <p className="text-sm text-petroleo/60">
        Garantia de 7 dias: se não gostar, devolvemos 100%. Quer outra forma de pagamento?{" "}
        <Link href="/assinar?trocar=1" className="underline">
          Voltar e escolher
        </Link>
        .
      </p>
    </>
  );
}

export default function SuccessPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-16 text-petroleo">
      <Logo />
      <h1 className="font-heading text-3xl font-semibold">Quase lá ✨</h1>
      <Suspense fallback={<p className="text-petroleo/70">Verificando...</p>}>
        <Status />
      </Suspense>
    </main>
  );
}
