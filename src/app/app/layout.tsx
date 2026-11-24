import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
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

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="flex flex-col gap-4 bg-petroleo p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:gap-8 lg:p-6">
        <Logo />
        <Suspense fallback={<div className="h-9 lg:h-52" />}>
          <Nav />
        </Suspense>
        <div className="flex items-center justify-between gap-2 lg:mt-auto lg:block lg:space-y-2">
          <Suspense>
            <UserBox />
          </Suspense>
        </div>
      </aside>
      <main className="flex-1 px-4 py-8 lg:px-12 lg:py-12">{children}</main>
    </div>
  );
}
