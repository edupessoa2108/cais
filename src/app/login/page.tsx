import { Suspense } from "react";
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";

export const metadata: Metadata = { title: "Entrar" };

async function ErrorBanner({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { erro } = await searchParams;
  if (!erro) return null;
  return (
    <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
      Não foi possível entrar. Tente novamente.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-petroleo p-12 text-primary-foreground lg:flex">
        <Logo className="text-3xl" />
        <div className="space-y-4">
          <h1 className="text-5xl font-semibold leading-tight">
            Onde suas entregas chegam bonitas.
          </h1>
          <p className="max-w-md text-lg text-primary-foreground/70">
            Clientes, agenda e entrega de vídeos e fotos em um só lugar.
          </p>
        </div>
        <p className="text-sm text-primary-foreground/50">Feito para videomakers e fotógrafos.</p>
      </section>

      <section className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <Logo className="lg:hidden" />
            <h2 className="text-3xl font-semibold">Entrar</h2>
            <p className="text-muted-foreground">Acesse seu painel do Cais.</p>
          </div>

          <Suspense>
            <ErrorBanner searchParams={searchParams} />
          </Suspense>

          <form action={signInWithGoogle}>
            <Button type="submit" className="h-11 w-full bg-sunset text-white hover:bg-sunset/90">
              Continuar com Google
            </Button>
          </form>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" /> ou <Separator className="flex-1" />
          </div>

          <EmailForm />
        </div>
      </section>
    </main>
  );
}
