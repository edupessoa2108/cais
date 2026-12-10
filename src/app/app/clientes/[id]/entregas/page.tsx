import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, FolderOpen } from "lucide-react";
import { getClient } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { PROJECT_STATUS_LABEL, type Project } from "@/lib/types";
import { createProject } from "./actions";
import { NewProjectForm } from "./new-project-form";

const KIND_LABEL = { monthly: "Mensal", project: "Projeto", single: "Projeto único" } as const;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client, supabase } = await getClient(id);
  const { data: projects } = await supabase
    .from("projects")
    .select("id, kind, title, period_month, delivery_date, status, published, media_files(count)")
    .eq("client_id", id)
    .order("period_month", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .returns<(Project & { media_files: { count: number }[] })[]>();

  return (
    <div className="space-y-6">
      <NewProjectForm action={createProject.bind(null, id)} defaultKind={client.delivery_mode} />

      {!projects?.length ? (
        <div className="rounded-xl border border-dashed bg-white p-12 text-center">
          <FolderOpen className="mx-auto mb-3 size-8 text-muted-foreground" />
          <p className="font-heading text-lg font-semibold">Nenhuma entrega ainda</p>
          <p className="text-sm text-muted-foreground">Crie a primeira acima para começar a enviar arquivos.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/app/clientes/${id}/entregas/${p.id}`}
                className="block space-y-2 rounded-xl border bg-white p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{p.title}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{KIND_LABEL[p.kind]}</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{PROJECT_STATUS_LABEL[p.status]}</span>
                  <span>{p.media_files[0]?.count ?? 0} arquivo(s)</span>
                  <span className={p.published ? "font-medium text-success" : ""}>{p.published ? "Publicada no portal" : "Rascunho (cliente não vê)"}</span>
                  {p.delivery_date && (
                    <span className="flex items-center gap-1">
                      <CalendarDays className="size-3" /> {formatDate(`${p.delivery_date}T12:00:00Z`)}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ClientDeliveriesPage({ params }: PageProps<"/app/clientes/[id]/entregas">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
      <Content params={params} />
    </Suspense>
  );
}
