"use client";

export default function PortalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-neutral-50 p-6 text-center">
      <p className="font-heading text-xl font-semibold">Seus materiais estão temporariamente indisponíveis</p>
      <p className="max-w-sm text-sm text-neutral-500">Tente novamente em alguns instantes. Se persistir, fale com o profissional responsável.</p>
      <button onClick={reset} className="rounded-xl bg-neutral-900 px-4 py-2 text-sm font-medium text-white">
        Tentar de novo
      </button>
    </main>
  );
}
