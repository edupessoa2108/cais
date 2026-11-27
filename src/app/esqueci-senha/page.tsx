import type { Metadata } from "next";
import { AuthShell } from "../login/auth-shell";
import { AuthForm } from "../login/email-form";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Esqueci minha senha" subtitle="Enviamos um link para você criar uma senha nova.">
      <AuthForm mode="esqueci" />
    </AuthShell>
  );
}
