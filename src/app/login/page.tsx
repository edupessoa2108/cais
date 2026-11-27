import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "./auth-shell";
import { AuthForm } from "./email-form";

export const metadata: Metadata = { title: "Entrar" };

async function Notice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { erro, confirmado } = await searchParams;
  if (confirmado) return <p className="rounded-lg bg-success/10 p-3 text-sm text-success">E-mail confirmado. Entre com sua senha.</p>;
  if (!erro) return null;
  return <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">O link expirou ou já foi usado. Entre com sua senha ou peça um novo link.</p>;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell title="Entrar" subtitle="Acesse seu painel do cais.">
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <AuthForm mode="entrar" />
    </AuthShell>
  );
}
