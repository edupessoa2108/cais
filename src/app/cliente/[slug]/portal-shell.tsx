import Image from "next/image";
import Link from "next/link";
import { brandingUrl } from "@/lib/format";
import type { PortalClient } from "@/lib/portal-data";
import { portalTheme } from "@/lib/portal-theme";

// Cabeçalho do portal: a capa do cliente é a protagonista; o resto fica discreto.
// As cores e a fonte seguem a aparência escolhida pelo profissional para este cliente.
// hero="none": a página desenha o próprio topo (página da entrega).
export function PortalShell({ client, children, hero = "compact" }: { client: PortalClient; children: React.ReactNode; hero?: "compact" | "full" | "none" }) {
  const cover = brandingUrl(client.cover_path);
  const logo = brandingUrl(client.logo_path);
  const title = client.portal_title || client.name;
  const theme = portalTheme(client.portal_bg, client.portal_font);
  if (hero === "none") {
    return (
      <div className="min-h-screen bg-mesa text-grafite" style={theme}>
        {children}
        <footer className="pb-10 pt-6 text-center text-xs text-nevoa">Conteúdo privado, compartilhado só com você.</footer>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-mesa text-grafite" style={theme}>
      <header className="relative">
        <div
          className={hero === "full" ? "relative h-[62vh] min-h-80" : "relative h-52 sm:h-[40vh] sm:min-h-72 sm:max-h-[440px]"}
          style={{ backgroundColor: client.accent_color }}
        >
          {cover && <Image unoptimized src={cover} alt="" fill priority sizes="100vw" className="object-cover" />}
          <div className={`absolute inset-0 bg-gradient-to-t ${hero === "full" ? "from-black/55 via-black/10" : "from-black/25 via-transparent"} to-transparent`} />
          {hero === "full" && (
            <div className="absolute inset-x-0 bottom-0 mx-auto max-w-5xl px-5 pb-16 text-white sm:pb-20">
              <h1 className="font-editorial text-5xl leading-[1.05] sm:text-7xl">{title}</h1>
            </div>
          )}
        </div>
        {/* Abaixo da capa, sem sobrepor: muitas capas já trazem o nome escrito na foto. */}
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-5 pt-6">
          {logo && (
            <Link
              href={`/cliente/${client.portal_slug}`}
              className="relative size-14 shrink-0 overflow-hidden rounded-full bg-cartao ring-1 ring-black/10 sm:size-16"
              aria-label={`Início de ${client.name}`}
            >
              <Image unoptimized src={logo} alt={client.name} fill sizes="64px" className="object-cover" />
            </Link>
          )}
          {hero !== "full" && (
            <Link href={`/cliente/${client.portal_slug}`} className="min-w-0">
              <h1 className="truncate font-editorial text-3xl leading-tight sm:text-4xl">{title}</h1>
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-5">{children}</main>
      <footer className="pb-10 text-center text-xs text-nevoa">Conteúdo privado, compartilhado só com você.</footer>
    </div>
  );
}
