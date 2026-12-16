"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { GUARANTEE_DAYS, PLANS, formatPrice, type PlanId } from "@/lib/billing/plans";
import { startSubscription } from "./actions";

const METHODS = [
  { id: "CREDIT_CARD", label: "Cartão de crédito", hint: "Renova sozinho todo mês. Acesso na hora." },
  { id: "PIX", label: "Pix", hint: "Acesso assim que o Pix cair. Novo Pix todo mês." },
] as const;

export function SubscribeForm() {
  const [state, action, pending] = useActionState(startSubscription, null);
  const [plan, setPlan] = useState<PlanId>("profissional");
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("CREDIT_CARD");

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="method" value={method} />

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Plano</legend>
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const p = PLANS[id];
          const on = plan === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setPlan(id)}
              aria-pressed={on}
              className={cn("rounded-2xl border-2 bg-white p-5 text-left transition", on ? "border-sunset shadow-md" : "border-transparent hover:border-petroleo/20")}
            >
              <p className="font-heading text-lg font-semibold">{p.name}</p>
              <p className="mt-1">
                <span className="font-heading text-3xl font-semibold">{formatPrice(p.price)}</span>
                <span className="text-sm text-muted-foreground"> /mês</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{p.pitch}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {p.items.map((i) => (
                  <li key={i}>✓ {i}</li>
                ))}
              </ul>
            </button>
          );
        })}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-2 font-medium">Forma de pagamento</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMethod(m.id)}
              aria-pressed={method === m.id}
              className={cn("rounded-xl border-2 bg-white p-4 text-left", method === m.id ? "border-sunset" : "border-transparent hover:border-petroleo/20")}
            >
              <p className="font-medium">{m.label}</p>
              <p className="text-xs text-muted-foreground">{m.hint}</p>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name">Nome completo ou razão social</Label>
          <Input id="name" name="name" className="h-11" required minLength={3} maxLength={100} autoComplete="name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="document">CPF ou CNPJ</Label>
          <Input id="document" name="document" className="h-11" required inputMode="numeric" maxLength={18} placeholder="000.000.000-00" />
        </div>
      </div>

      {state?.message && (
        <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {state.message}
        </p>
      )}

      <div className="space-y-2">
        <Button type="submit" size="lg" className="h-12 w-full bg-sunset text-base hover:bg-sunset/90" disabled={pending}>
          {pending ? "Preparando..." : `Assinar por ${formatPrice(PLANS[plan].price)}/mês`}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Garantia de {GUARANTEE_DAYS} dias: se não gostar, devolvemos 100%. Sem fidelidade, cancele quando quiser. {method === "CREDIT_CARD" ? "Você vai para a página segura do Asaas para cadastrar o cartão." : ""}
        </p>
      </div>
    </form>
  );
}
