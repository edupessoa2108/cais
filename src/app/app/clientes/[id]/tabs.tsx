"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { slug: "", label: "Visão geral" },
  { slug: "/checklist", label: "Checklist" },
  { slug: "/notas", label: "Anotações" },
  { slug: "/prazos", label: "Agenda e tarefas" },
  { slug: "/entregas", label: "Projetos e entregas" },
  { slug: "/feedbacks", label: "Feedbacks" },
  { slug: "/portal", label: "Portal do cliente" },
];

export function ClientTabs({ id }: { id: string }) {
  const pathname = usePathname();
  const base = `/app/clientes/${id}`;

  return (
    <nav className="flex gap-1 overflow-x-auto border-b">
      {tabs.map(({ slug, label }) => {
        const href = base + slug;
        const active = slug ? pathname.startsWith(href) : pathname === href;
        return (
          <Link
            key={slug}
            href={href}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "border-sunset text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
