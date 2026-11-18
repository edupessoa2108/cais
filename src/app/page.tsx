import Link from "next/link";
import { Logo } from "@/components/logo";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-petroleo px-4 text-white sm:px-8">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-6">
        <Logo />
        <Link href="/login" className="text-sm text-white/80 hover:text-white">
          Entrar
        </Link>
      </header>
      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 pb-24">
        <h1 className="max-w-3xl text-5xl font-semibold leading-tight sm:text-6xl">
          Seus clientes, sua agenda e suas entregas. Num só cais.
        </h1>
        <p className="max-w-xl text-lg text-white/70">
          Entregue vídeos e fotos num portal bonito, com a cara de cada cliente.
        </p>
        <Link
          href="/login"
          className="w-fit rounded-xl bg-sunset px-6 py-3 font-medium text-white hover:bg-sunset/90"
        >
          Começar agora
        </Link>
      </section>
    </main>
  );
}
