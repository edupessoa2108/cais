import type { Metadata } from "next";
import { AuthShell } from "../login/auth-shell";
import { AuthForm } from "../login/email-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <AuthShell title="Criar conta" subtitle="Comece a organizar seus clientes e entregas.">
      <AuthForm mode="cadastro" />
    </AuthShell>
  );
}
