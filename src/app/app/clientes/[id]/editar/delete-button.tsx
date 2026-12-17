"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";

// Pede um segundo clique para confirmar, sem usar o confirm() do navegador.
export function DeleteClientButton({ action }: { action: () => Promise<{ error: string } | null> }) {
  const [armed, setArmed] = useState(false);
  const [state, formAction, pending] = useActionState(action, null);

  if (!armed) {
    return (
      <Button type="button" variant="outline" className="text-destructive" onClick={() => setArmed(true)}>
        Excluir cliente
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <form action={formAction} className="flex gap-2">
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Excluindo..." : "Sim, excluir"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setArmed(false)}>Cancelar</Button>
      </form>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
    </div>
  );
}
