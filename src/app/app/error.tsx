"use client";

import { AlertTriangle } from "lucide-react";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md space-y-3 rounded-xl border bg-white p-8 text-center">
      <AlertTriangle className="mx-auto size-8 text-sunset" />
      <p className="font-heading text-lg font-semibold">Algo não saiu como esperado</p>
      <p className="text-sm text-muted-foreground">
        Não conseguimos carregar esta tela. Se envolve o Google, confira a conexão em Configurações.
      </p>
      <div className="flex justify-center gap-2">
        <button onClick={reset} className="rounded-xl bg-sunset px-4 py-2 text-sm font-medium text-white">
          Tentar de novo
        </button>
        <a href="/app/configuracoes" className="rounded-xl border px-4 py-2 text-sm">
          Configurações
        </a>
      </div>
    </div>
  );
}
