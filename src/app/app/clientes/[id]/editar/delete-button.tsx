"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// Pede um segundo clique para confirmar, sem usar o confirm() do navegador.
export function DeleteClientButton({ action }: { action: () => Promise<void> }) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <Button type="button" variant="outline" className="text-destructive" onClick={() => setArmed(true)}>
        Excluir cliente
      </Button>
    );
  }

  return (
    <form action={action} className="flex gap-2">
      <Button type="submit" variant="destructive">Sim, excluir</Button>
      <Button type="button" variant="ghost" onClick={() => setArmed(false)}>Cancelar</Button>
    </form>
  );
}
