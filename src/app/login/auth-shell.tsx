import Link from "next/link";
import { Logo } from "@/components/logo";

// Moldura comum das telas de acesso (entrar, cadastro, senha).
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-petroleo p-12 text-primary-foreground lg:flex">
        <Link href="/" aria-label="Página inicial">
          <Logo className="text-3xl" />
        </Link>
        <div className="space-y-4">
          <p className="text-5xl font-semibold leading-tight">Onde suas entregas chegam bonitas.</p>
          <p className="max-w-md text-lg text-primary-foreground/70">Clientes, agenda e entrega de vídeos e fotos em um só lugar.</p>
        </div>
        <p className="text-sm text-primary-foreground/50">Feito para videomakers e fotógrafos.</p>
      </section>

      <section className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <Link href="/" className="lg:hidden" aria-label="Página inicial">
              <Logo />
            </Link>
            <h1 className="text-3xl font-semibold">{title}</h1>
            <p className="text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
