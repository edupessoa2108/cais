"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { ok: boolean; message: string } | null;

// Volta para o mesmo endereço em que a pessoa está (produção ou localhost).
// O Supabase só aceita retornos cadastrados em Authentication > URL Configuration.
async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL ?? "";
}

const email = z.string().trim().toLowerCase().email("Digite um e-mail válido.");
const password = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(72, "A senha pode ter no máximo 72 caracteres.");

function firstError(e: z.ZodError) {
  return e.issues[0]?.message ?? "Confira os dados.";
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "Digite sua senha.") }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { ok: false, message: "Confirme seu e-mail pelo link que enviamos antes de entrar." };
    if (error.status === 429) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    return { ok: false, message: "E-mail ou senha incorretos." };
  }
  redirect("/app");
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Digite seu nome.").max(80),
      email,
      password,
      confirm: z.string(),
    })
    .refine((d) => d.password === d.confirm, { message: "As senhas não são iguais." })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.name }, emailRedirectTo: `${await siteUrl()}/auth/callback` },
  });
  if (error) {
    if (error.code === "user_already_exists") return { ok: false, message: "Já existe uma conta com esse e-mail. Entre ou use “Esqueci minha senha”." };
    if (error.code === "weak_password") return { ok: false, message: "Escolha uma senha mais forte (misture letras e números)." };
    if (error.status === 429) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    return { ok: false, message: "Não foi possível criar a conta. Tente de novo." };
  }
  // Sem confirmação de e-mail o Supabase já devolve a sessão: entra direto no painel.
  if (data.session) redirect("/app");
  return { ok: false, message: "Conta criada, mas não foi possível entrar automaticamente. Use a tela Entrar." };
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = email.safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await siteUrl()}/auth/callback?next=/redefinir-senha`,
  });
  if (error?.status === 429) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
  return { ok: true, message: "Se houver uma conta com esse e-mail, enviamos um link para criar uma nova senha." };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = z
    .object({ password, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { message: "As senhas não são iguais." })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "O link expirou. Peça um novo em “Esqueci minha senha”." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { ok: false, message: "Escolha uma senha diferente da atual." };
    if (error.code === "weak_password") return { ok: false, message: "Escolha uma senha mais forte (misture letras e números)." };
    return { ok: false, message: "Não foi possível salvar a senha. Tente de novo." };
  }
  redirect("/app");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
