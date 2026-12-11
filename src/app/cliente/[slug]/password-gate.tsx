"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";
import type { UnlockState } from "./actions";

export function PasswordGate({
  action,
  accent,
}: {
  action: (state: UnlockState, formData: FormData) => Promise<UnlockState>;
  accent: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="mx-auto max-w-sm space-y-4 rounded-2xl bg-cartao p-6 text-center shadow-sm">
      <Lock className="mx-auto size-6" style={{ color: accent }} />
      <p className="font-heading text-lg font-semibold">Área protegida</p>
      <p className="text-sm text-neutral-500">Digite a senha que você recebeu para ver seus materiais.</p>
      <input
        name="password"
        type="password"
        required
        autoComplete="current-password"
        aria-label="Senha"
        className="h-11 w-full rounded-xl border px-4"
      />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button
        disabled={pending}
        className="h-11 w-full rounded-xl font-medium text-white disabled:opacity-60"
        style={{ backgroundColor: accent }}
      >
        {pending ? "Verificando..." : "Entrar"}
      </button>
    </form>
  );
}
