import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-neutral-50 p-6 text-center">
      <p className="font-heading text-2xl font-semibold">Página não encontrada</p>
      <p className="max-w-sm text-sm text-neutral-500">
        O link pode ter expirado, sido trocado por um novo ou digitado errado. Se você recebeu este link de um profissional, peça o endereço atualizado.
      </p>
      <Link href="/" className="text-sm text-primary underline">
        Voltar ao início
      </Link>
    </main>
  );
}
