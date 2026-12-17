import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, LogOut } from "lucide-react";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
import { getGoogleConnection } from "@/lib/google/connection";
import { hasAccess } from "@/lib/billing/plans";
import { getMySubscription } from "@/lib/billing/subscription";
import { signOut } from "@/app/login/actions";
import { Nav } from "./nav";

async function UserBox() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const email = typeof data.claims.email === "string" ? data.claims.email : "";

  return (
    <>
      <p className="truncate text-xs text-white/50">{email}</p>
      <form action={signOut}>
        <button className="flex items-center gap-2 text-sm text-white/70 hover:text-white">
          <LogOut className="size-4" /> Sair
        </button>
      </form>
    </>
  );
}

async function NavWithBadge() {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return <Nav unread={count ?? 0} />;
}

// Aviso em todas as telas quando a integração com o Google para de funcionar.
async function GoogleAlert() {
  const conn = await getGoogleConnection();
  if (!conn || conn.status === "connected") return null;
  return (
    <Link
      href="/app/configuracoes"
      className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900"
    >
      <AlertTriangle className="size-4 shrink-0" />
      A conexão com o Google está com problema. Clique para reconectar.
    </Link>
  );
}

// Sem assinatura válida (teste, ativa ou período pago), o painel manda para /assinar.
async function SubscriptionGate({ children }: { children: React.ReactNode }) {
  const { userId, sub } = await getMySubscription();
  if (!userId) redirect("/login");
  if (!hasAccess(sub)) redirect("/assinar");
  if (sub?.billing_type !== "TRIAL" || !sub.trial_ends_at) return children;
  const ends = new Date(sub.trial_ends_at).toLocaleString("pt-BR", { timeZone: "America/Recife", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <Link href="/assinar" className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sunset/40 bg-sunset/10 p-3 text-sm">
        <span>Você está no teste da cais até {ends}. Tudo o que você montar continua salvo quando assinar.</span>
        <span className="font-medium text-sunset">Assinar agora →</span>
      </Link>
      {children}
    </>
  );
}

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="flex min-w-0 flex-col gap-4 bg-petroleo p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:gap-8 lg:p-6">
        <Logo />
        <Suspense fallback={<div className="h-9 lg:h-72" />}>
          <NavWithBadge />
        </Suspense>
        <div className="flex items-center justify-between gap-2 lg:mt-auto lg:block lg:space-y-2">
          <Suspense>
            <UserBox />
          </Suspense>
        </div>
      </aside>
      <main className="flex-1 px-4 py-8 lg:px-12 lg:py-12">
        <Suspense>
          <GoogleAlert />
        </Suspense>
        <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
          <SubscriptionGate>{children}</SubscriptionGate>
        </Suspense>
      </main>
    </div>
  );
}
