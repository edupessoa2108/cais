import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { TRIAL_DAYS, hasAccess } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";
import { SubscribeForm } from "./subscribe-form";

export const metadata: Metadata = { title: "Assinar" };

async function Gate() {
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  if (hasAccess(sub)) redirect("/app");
  return <SubscribeForm />;
}

export default function SubscribePage() {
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
          Use tudo por {TRIAL_DAYS} dias. A primeira mensalidade só vence depois do teste.
        </p>
        <div className="mt-10">
          <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
            <Gate />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
