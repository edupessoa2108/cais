import Link from "next/link";
import { formatDate } from "@/lib/format";
import { FEEDBACK_LABEL, type FeedbackKind } from "@/lib/types";

export type HistoryRow = {
  id: string;
  kind: FeedbackKind;
  message: string | null;
  author_name: string | null;
  author_role: "client" | "owner";
  version: number;
  created_at: string;
  read_at: string | null;
  client_id: string;
  project_id: string;
  projects: { title: string; clients: { name: string } | null } | null;
  media_files: { name: string } | null;
};

export const HISTORY_SELECT =
  "id, kind, message, author_name, author_role, version, created_at, read_at, client_id, project_id, projects(title, clients(name)), media_files(name)";

const KIND_STYLE: Record<FeedbackKind, string> = {
  approved: "bg-emerald-50 text-emerald-700",
  changes_requested: "bg-amber-50 text-amber-800",
  comment: "bg-neutral-100 text-neutral-700",
  in_revision: "bg-sky-50 text-sky-700",
  new_version: "bg-violet-50 text-violet-700",
};

export function FeedbackHistory({ rows, showClient = false, showProject = true }: { rows: HistoryRow[]; showClient?: boolean; showProject?: boolean }) {
  if (!rows.length) return <p className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">Nenhuma interação ainda.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id}>
          <Link
            href={`/app/clientes/${r.client_id}/entregas/${r.project_id}`}
            className={`block space-y-1 rounded-xl border bg-white p-3 text-sm hover:shadow-sm ${!r.read_at ? "border-sunset" : ""}`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className={`rounded-full px-2 py-0.5 font-medium ${KIND_STYLE[r.kind]}`}>{FEEDBACK_LABEL[r.kind]}</span>
              <strong className="text-foreground">{r.author_role === "owner" ? "Você" : r.author_name || "Cliente"}</strong>
              {showClient && r.projects?.clients && <span>· {r.projects.clients.name}</span>}
              {showProject && r.projects && <span>· {r.projects.title}</span>}
              {r.media_files && <span>· {r.media_files.name}</span>}
              <span>· v{r.version}</span>
              <span>· {formatDate(r.created_at, true)}</span>
            </div>
            {r.message && <p className="whitespace-pre-line">{r.message}</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
