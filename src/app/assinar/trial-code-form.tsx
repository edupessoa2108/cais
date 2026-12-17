"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { redeemTrialCode } from "./actions";

export function TrialCodeForm() {
  const [state, action, pending] = useActionState(redeemTrialCode, null);
  return (
    <form action={action} className="rounded-2xl border border-dashed border-petroleo/25 bg-white p-5">
      <label htmlFor="code" className="font-medium">
        Recebeu um código de teste?
      </label>
      <p className="mt-1 text-sm text-muted-foreground">Digite aqui para usar a cais sem cartão durante o teste. Cada código vale uma vez.</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input id="code" name="code" required maxLength={32} autoComplete="off" autoCapitalize="characters" placeholder="EX.: CAIS-ABC123" className="h-11 uppercase" />
        <Button type="submit" className="h-11 bg-petroleo hover:bg-petroleo/90" disabled={pending}>
          {pending ? "Ativando..." : "Ativar teste"}
        </Button>
      </div>
      {state?.message && (
        <p className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
