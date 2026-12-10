import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { brandingUrl } from "@/lib/format";
import { DELIVERY_MODE_LABEL, RELATIONSHIP_LABEL, type Client } from "@/lib/types";

export const metadata: Metadata = { title: "Clientes" };

async function ClientList() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("clients")
    .select("*")
    .order("name")
    .returns<Client[]>();

  if (!data?.length) {
    return (
      <div className="rounded-xl border border-dashed bg-white p-12 text-center">
        <p className="font-heading text-lg font-semibold">Nenhum cliente ainda</p>
        <p className="text-sm text-muted-foreground">Cadastre o primeiro para começar a organizar as entregas.</p>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((c) => {
        const cover = brandingUrl(c.cover_path);
        const logo = brandingUrl(c.logo_path);
        return (
          <li key={c.id}>
            <Link
              href={`/app/clientes/${c.id}`}
              className="group block overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-md"
            >
              <div className="relative h-28" style={{ backgroundColor: c.accent_color }}>
                {cover && <Image unoptimized src={cover} alt="" fill sizes="400px" className="object-cover" />}
              </div>
              <div className="flex items-center gap-3 p-4">
                <div
                  className="relative -mt-10 size-14 shrink-0 overflow-hidden rounded-xl border-2 border-white bg-white"
                  style={{ backgroundColor: logo ? undefined : c.accent_color }}
                >
                  {logo && <Image unoptimized src={logo} alt="" fill sizes="56px" className="object-cover" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {DELIVERY_MODE_LABEL[c.delivery_mode]} · {RELATIONSHIP_LABEL[c.relationship_status]}
                  </p>
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function ClientsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Clientes</h1>
        <Link
          href="/app/clientes/novo"
          className="flex items-center gap-2 rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white hover:bg-sunset/90"
        >
          <Plus className="size-4" /> Novo cliente
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <ClientList />
      </Suspense>
    </div>
  );
}
