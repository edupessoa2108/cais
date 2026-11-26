import { Suspense } from "react";
import { getClient } from "@/lib/data";
import { FeedbackHistory, HISTORY_SELECT, type HistoryRow } from "@/components/feedback-history";

// Histórico do cliente organizado por projeto/entrega.
async function Content({ params }: { params: PageProps<"/app/clientes/[id]/feedbacks">["params"] }) {
  const { id } = await params;
  const { supabase } = await getClient(id);
  const { data } = await supabase
    .from("feedbacks")
    .select(HISTORY_SELECT)
    .eq("client_id", id)
    .order("created_at", { ascending: false })
    .returns<HistoryRow[]>();

  const groups = new Map<string, HistoryRow[]>();
  for (const r of data ?? []) groups.set(r.project_id, [...(groups.get(r.project_id) ?? []), r]);
  if (!groups.size) return <FeedbackHistory rows={[]} />;

  return (
    <div className="space-y-8">
      {[...groups.values()].map((rows) => (
        <section key={rows[0].project_id} className="space-y-3">
          <h2 className="font-heading text-lg font-semibold">{rows[0].projects?.title}</h2>
          <FeedbackHistory rows={rows} showProject={false} />
        </section>
      ))}
    </div>
  );
}

export default function ClientFeedbacksPage({ params }: PageProps<"/app/clientes/[id]/feedbacks">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
      <Content params={params} />
    </Suspense>
  );
}
