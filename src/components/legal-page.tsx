import Link from "next/link";
import { Logo } from "@/components/logo";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f6f7f5] text-petroleo">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-6 sm:px-8">
        <Link href="/" aria-label="Página inicial">
          <Logo />
        </Link>
        <nav className="flex gap-5 text-sm text-petroleo/70">
          <Link href="/privacidade" className="hover:text-petroleo">Privacidade</Link>
          <Link href="/termos" className="hover:text-petroleo">Termos</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-24 sm:px-8">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-petroleo/60">Última atualização: {updated}</p>
        <div className="mt-10 space-y-8 leading-relaxed text-petroleo/85 [&_h2]:mb-3 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-petroleo [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </main>
    </div>
  );
}
