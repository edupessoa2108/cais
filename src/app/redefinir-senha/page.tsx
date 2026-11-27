import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "../login/auth-shell";
import { AuthForm } from "../login/email-form";

export const metadata: Metadata = { title: "Nova senha" };

// Só abre com a sessão criada pelo link do e-mail de recuperação.
async function Content() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return (
      <p className="text-sm text-muted-foreground">
        Este link expirou ou já foi usado.{" "}
        <Link href="/esqueci-senha" className="font-medium text-foreground underline">
          Peça um novo
        </Link>
        .
      </p>
    );
  }
  return <AuthForm mode="redefinir" />;
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Criar nova senha" subtitle="Escolha a senha que você vai usar para entrar.">
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Content />
      </Suspense>
    </AuthShell>
  );
}
