"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, signIn, signUp, updatePassword, type AuthState } from "./actions";

type Mode = "entrar" | "cadastro" | "esqueci" | "redefinir";

const CONFIG: Record<Mode, { action: (s: AuthState, f: FormData) => Promise<AuthState>; submit: string; busy: string }> = {
  entrar: { action: signIn, submit: "Entrar", busy: "Entrando..." },
  cadastro: { action: signUp, submit: "Criar conta", busy: "Criando..." },
  esqueci: { action: requestPasswordReset, submit: "Enviar link", busy: "Enviando..." },
  redefinir: { action: updatePassword, submit: "Salvar nova senha", busy: "Salvando..." },
};

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={props.name}>{label}</Label>
      <Input id={props.name} className="h-11" required {...props} />
    </div>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const { action, submit, busy } = CONFIG[mode];
  const [state, formAction, pending] = useActionState(action, null);
  const done = state?.ok && (mode === "cadastro" || mode === "esqueci");

  return (
    <div className="space-y-6">
      {done ? (
        <p className="rounded-lg bg-success/10 p-4 text-sm text-success" role="status">
          {state.message}
        </p>
      ) : (
        <form action={formAction} className="space-y-4">
          {mode === "cadastro" && <Field label="Seu nome" name="name" autoComplete="name" maxLength={80} />}
          {mode !== "redefinir" && <Field label="E-mail" name="email" type="email" autoComplete="email" placeholder="voce@email.com" />}
          {mode !== "esqueci" && (
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="password">{mode === "redefinir" ? "Nova senha" : "Senha"}</Label>
                {mode === "entrar" && (
                  <Link href="/esqueci-senha" className="text-xs text-muted-foreground hover:text-foreground">
                    Esqueci minha senha
                  </Link>
                )}
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                className="h-11"
                required
                minLength={mode === "entrar" ? undefined : 8}
                maxLength={72}
                autoComplete={mode === "entrar" ? "current-password" : "new-password"}
              />
              {mode !== "entrar" && <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres.</p>}
            </div>
          )}
          {(mode === "cadastro" || mode === "redefinir") && (
            <Field label="Repita a senha" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} />
          )}
          {state && !state.ok && (
            <p className="text-sm text-destructive" role="alert">
              {state.message}
            </p>
          )}
          <Button type="submit" className="h-11 w-full bg-sunset text-white hover:bg-sunset/90" disabled={pending}>
            {pending ? busy : submit}
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground">
        {mode === "entrar" ? (
          <>
            Ainda não tem conta?{" "}
            <Link href="/cadastro" className="font-medium text-foreground underline-offset-4 hover:underline">
              Criar conta
            </Link>
          </>
        ) : (
          <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Voltar para entrar
          </Link>
        )}
      </p>
    </div>
  );
}
