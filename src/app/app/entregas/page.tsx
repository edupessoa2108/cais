import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { PROJECT_STATUS_LABEL, REVIEW_LABEL, type ProjectStatus, type ReviewStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Entregas" };

type Row = {
  id: string;
  client_id: string;
  title: string;
  status: ProjectStatus;
  published: boolean;
  delivery_date: string | null;
  clients: { name: string } | null;
  media_files: { review_status: ReviewStatus }[];
};

// Todas as entregas de todos os clientes, com o resumo das aprovações.
async function Content() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("id, client_id, title, status, published, delivery_date, clients(name), media_files(review_status)")
    .order("delivery_date", { ascending: true, nullsFirst: false })
    .returns<Row[]>();
  if (!data?.length) return <p className="rounded-xl border border-dashed bg-white p-10 text-center text-muted-foreground">Nenhuma entrega criada ainda. Crie pela ficha de um cliente.</p>;

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {data.map((p) => {
        const counts = p.media_files.reduce<Partial<Record<ReviewStatus, number>>>((acc, f) => ({ ...acc, [f.review_status]: (acc[f.review_status] ?? 0) + 1 }), {});
        return (
          <li key={p.id}>
            <Link href={`/app/clientes/${p.client_id}/entregas/${p.id}`} className="block space-y-1 rounded-xl border bg-white p-4 hover:shadow-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate font-medium">{p.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{PROJECT_STATUS_LABEL[p.status]}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {p.clients?.name}
                {p.delivery_date && ` · entrega ${formatDate(`${p.delivery_date}T12:00:00Z`)}`}
                {` · ${p.published ? "no portal" : "oculta"}`}
              </p>
              {p.media_files.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {Object.entries(counts)
                    .map(([k, n]) => `${n} ${REVIEW_LABEL[k as ReviewStatus].toLowerCase()}`)
                    .join(" · ")}
                </p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function DeliveriesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-3xl font-semibold">Entregas</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <Content />
      </Suspense>
    </div>
  );
}
