import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { hasAccess } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";

export const metadata: Metadata = { title: "Assinatura" };

// O Asaas confirma a assinatura por webhook; esta tela recarrega até a confirmação chegar.
async function Status() {
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  if (hasAccess(sub)) redirect("/app?assinatura=ok");
  return (
    <>
      <meta httpEquiv="refresh" content="4" />
      <p className="text-lg text-petroleo/70">Estamos confirmando seu cadastro com o Asaas. Isso leva alguns segundos.</p>
      <p className="text-sm text-petroleo/60">
        Se demorar mais de um minuto, <Link href="/app/configuracoes" className="underline">confira sua assinatura</Link> ou fale com a gente.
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
