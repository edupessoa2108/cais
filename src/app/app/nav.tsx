"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FolderOpen, Home, ListTodo, MessageSquare, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/app", label: "Início", icon: Home },
  { href: "/app/clientes", label: "Clientes", icon: Users },
  { href: "/app/entregas", label: "Entregas", icon: FolderOpen },
  { href: "/app/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/app/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/app/feedbacks", label: "Feedbacks", icon: MessageSquare },
  { href: "/app/configuracoes", label: "Configurações", icon: Settings },
];

export function Nav({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();

  return (
    <nav className="flex min-w-0 max-w-full gap-1 overflow-x-auto lg:flex-col">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/app" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-white/10 text-white"
                : "text-white/60 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="size-4" />
            {label}
            {href === "/app/feedbacks" && unread > 0 && (
              <span className="ml-auto rounded-full bg-sunset px-1.5 text-xs text-white">{unread > 99 ? "99+" : unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
