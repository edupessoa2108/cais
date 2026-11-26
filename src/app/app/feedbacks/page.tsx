import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { FeedbackHistory, HISTORY_SELECT, type HistoryRow } from "@/components/feedback-history";
import { markAllRead } from "./actions";

export const metadata: Metadata = { title: "Feedbacks" };

async function Content() {
  const supabase = await createClient();
  const [{ data: notifications }, { data: rows }] = await Promise.all([
    supabase.from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(30),
    supabase
      .from("feedbacks")
      .select(HISTORY_SELECT)
      .eq("author_role", "client")
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<HistoryRow[]>(),
  ]);
  const unread = (notifications ?? []).filter((n) => !n.read_at).length;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold">Feedbacks dos clientes</h2>
        <FeedbackHistory rows={rows ?? []} showClient />
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
            <Bell className="size-4" /> Notificações {unread > 0 && <span className="rounded-full bg-sunset px-2 text-xs text-white">{unread}</span>}
          </h2>
          {unread > 0 && (
            <form action={markAllRead}>
              <button className="text-xs text-primary hover:underline">Marcar como lidas</button>
            </form>
          )}
        </div>
        <ul className="space-y-2">
          {(notifications ?? []).map((n) => (
            <li key={n.id}>
              <Link href={n.link ?? "/app/feedbacks"} className={`block rounded-xl border bg-white p-3 text-sm ${!n.read_at ? "border-sunset" : ""}`}>
                <p className="font-medium">{n.title}</p>
                {n.body && <p className="line-clamp-2 text-muted-foreground">{n.body}</p>}
                <p className="text-xs text-muted-foreground">{formatDate(n.created_at, true)}</p>
              </Link>
            </li>
          ))}
          {!notifications?.length && <p className="text-sm text-muted-foreground">Nenhuma notificação.</p>}
        </ul>
      </section>
    </div>
  );
}

export default function FeedbacksPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <h1 className="text-3xl font-semibold">Feedbacks</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Content />
      </Suspense>
    </div>
  );
}
