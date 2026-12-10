import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Mail, Pencil, Phone } from "lucide-react";
import { brandingUrl } from "@/lib/format";
import { getClient } from "@/lib/data";
import { after } from "next/server";
import { migrateClientBranding } from "@/lib/google/images";
import { ClientTabs } from "./tabs";

async function Header({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client } = await getClient(id);
  // Imagens ainda no armazenamento antigo da cais: move para o Drive em segundo plano.
  if ([client.logo_path, client.cover_path].some((p) => p && !p.startsWith("drive:"))) {
    after(() => migrateClientBranding(id).catch((e) => console.error("[branding migrate]", e instanceof Error ? e.message : e)));
  }
  const cover = brandingUrl(client.cover_path);
  const logo = brandingUrl(client.logo_path);

  return (
    <header className="overflow-hidden rounded-xl border bg-white">
      <div className="relative h-36 sm:h-48" style={{ backgroundColor: client.accent_color }}>
        {cover && <Image unoptimized src={cover} alt="" fill priority sizes="1024px" className="object-cover" />}
      </div>
      <div className="flex flex-wrap items-end gap-4 px-4 pb-4 sm:px-6">
        <div
          className="relative -mt-10 size-20 shrink-0 overflow-hidden rounded-xl border-4 border-white bg-white"
          style={{ backgroundColor: logo ? undefined : client.accent_color }}
        >
          {logo && <Image unoptimized src={logo} alt="" fill sizes="80px" className="object-cover" />}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="truncate text-2xl font-semibold">{client.name}</h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {client.email && (
              <a href={`mailto:${client.email}`} className="flex items-center gap-1.5 hover:text-foreground">
                <Mail className="size-3.5" /> {client.email}
              </a>
            )}
            {client.whatsapp && (
              <a
                href={`https://wa.me/${client.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 hover:text-foreground"
              >
                WhatsApp
              </a>
            )}
            {client.phone && (
              <a href={`tel:${client.phone}`} className="flex items-center gap-1.5 hover:text-foreground">
                <Phone className="size-3.5" /> {client.phone}
              </a>
            )}
          </div>
        </div>
        <Link
          href={`/app/clientes/${id}/editar`}
          className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"
        >
          <Pencil className="size-3.5" /> Editar
        </Link>
      </div>
    </header>
  );
}

async function Tabs({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ClientTabs id={id} />;
}

export default function ClientLayout({ children, params }: LayoutProps<"/app/clientes/[id]">) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-muted" />}>
        <Header params={params} />
      </Suspense>
      <Suspense>
        <Tabs params={params} />
      </Suspense>
      {children}
    </div>
  );
}
