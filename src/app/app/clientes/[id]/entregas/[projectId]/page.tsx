import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { getClient } from "@/lib/data";
import { getGoogleConnection } from "@/lib/google/connection";
import { PROJECT_STATUS_LABEL, type Feedback, type MediaFile, type MediaVersion, type Project, type StoryGroup } from "@/lib/types";
import { FORMAT_LABEL } from "@/lib/classify";
import { createStoryGroup, deleteProject, deleteStoryGroup, reanalyzeProject, renameStoryGroup, updateProject } from "../actions";
import { TaskPanel } from "@/components/task-panel";
import { MediaList } from "./media-list";
import { Uploader } from "./uploader";

async function Content({ params }: { params: PageProps<"/app/clientes/[id]/entregas/[projectId]">["params"] }) {
  const { id, projectId } = await params;
  if (!z.uuid().safeParse(projectId).success) notFound();
  const { supabase } = await getClient(id);

  const [{ data: project }, { data: files }, conn, { data: feedbacks }, { data: versions }, { data: groups }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", projectId).eq("client_id", id).maybeSingle<Project>(),
    supabase
      .from("media_files")
      .select("*")
      .eq("project_id", projectId)
      .order("position")
      .order("created_at")
      .returns<MediaFile[]>(),
    getGoogleConnection(),
    supabase.from("feedbacks").select("*").eq("project_id", projectId).order("created_at").returns<Feedback[]>(),
    supabase
      .from("media_versions")
      .select("id, file_id, version, name, mime_type, size_bytes, created_at, media_files!inner(project_id)")
      .eq("media_files.project_id", projectId)
      .order("version", { ascending: false })
      .returns<MediaVersion[]>(),
    supabase.from("story_groups").select("id, title, cover_file_id, auto, position").eq("project_id", projectId).order("position").returns<StoryGroup[]>(),
  ]);
  if (!project) notFound();
  const pendingAnalysis = (files ?? []).filter((f) => !f.width || (f.mime_type.startsWith("video/") && !f.duration_ms)).length;

  return (
    <div className="space-y-6">
      <Link href={`/app/clientes/${id}/entregas`} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Entregas
      </Link>

      <form
        key={[project.status, project.published, project.delivery_date, project.description, project.presentation].join("|")}
        action={updateProject.bind(null, id, projectId)}
        className="space-y-4 rounded-xl border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{project.title}</h2>
          {project.drive_folder_id && (
            <a
              href={`https://drive.google.com/drive/folders/${project.drive_folder_id}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-sm text-primary hover:underline"
            >
              Pasta no Drive <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Status</span>
            <select name="status" defaultValue={project.status} className="h-10 w-full rounded-lg border bg-white px-3">
              {Object.entries(PROJECT_STATUS_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Data de entrega</span>
            <input name="delivery_date" type="date" defaultValue={project.delivery_date ?? ""} className="h-10 w-full rounded-lg border px-3" />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input name="published" type="checkbox" defaultChecked={project.published} className="size-4 accent-sunset" />
            Mostrar no portal do cliente
          </label>
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Apresentação desta entrega no portal</span>
          <select name="presentation" defaultValue={project.presentation ?? ""} className="h-10 w-full rounded-lg border bg-white px-3 sm:w-80">
            <option value="">Igual ao portal do cliente</option>
            <option value="social">Social (Stories, Feed e Reels)</option>
            <option value="album">Álbum / Evento</option>
            <option value="files">Só arquivos para avaliar e baixar</option>
          </select>
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Descrição (aparece no portal)</span>
          <textarea name="description" rows={2} maxLength={5000} defaultValue={project.description ?? ""} className="w-full rounded-lg border p-3" />
        </label>
        <div className="flex flex-wrap justify-between gap-2">
          <button className="rounded-xl bg-petroleo px-4 py-2 text-sm font-medium text-white">Salvar</button>
          <button
            formAction={deleteProject.bind(null, id, projectId)}
            className="rounded-xl px-4 py-2 text-sm text-destructive hover:bg-red-50"
          >
            Excluir entrega (os arquivos continuam no Drive)
          </button>
        </div>
      </form>

      {conn?.status === "connected" ? (
        <Uploader projectId={projectId} />
      ) : (
        <Link href="/app/configuracoes" className="block rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {conn ? "Reconecte sua conta Google" : "Conecte sua conta Google"} em Configurações para enviar arquivos.
        </Link>
      )}

      {(files ?? []).length > 0 && (
        <section className="space-y-3 rounded-xl border bg-white p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <span className="font-medium">Organização automática:</span>{" "}
              {(["feed", "story", "reel", "highlight", "other"] as const)
                .map((f) => [f, (files ?? []).filter((x) => (x.manual_format ?? x.auto_format) === f).length] as const)
                .filter(([, n]) => n)
                .map(([f, n]) => `${n} ${FORMAT_LABEL[f]}`)
                .join(", ")}
            </p>
            {pendingAnalysis > 0 && (
              <form action={reanalyzeProject.bind(null, id, projectId)}>
                <button className="rounded-lg border px-3 py-1.5 text-xs hover:bg-muted" title="O Drive leva alguns minutos para processar vídeos">
                  Reanalisar {pendingAnalysis} arquivo(s) no Drive
                </button>
              </form>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Grupos de Stories:</span>
            {(groups ?? []).map((g) => (
              <form key={g.id} action={renameStoryGroup.bind(null, id, g.id)} className="flex items-center gap-1 rounded-lg border px-1">
                <input name="title" defaultValue={g.title} maxLength={60} className="h-7 w-32 bg-transparent px-1 text-xs" aria-label="Nome do grupo" />
                <button className="text-xs text-primary">Salvar</button>
                <button formAction={deleteStoryGroup.bind(null, id, g.id)} className="px-1 text-xs text-destructive" aria-label={`Excluir grupo ${g.title}`}>
                  ×
                </button>
              </form>
            ))}
            <form action={createStoryGroup.bind(null, id, projectId)} className="flex items-center gap-1">
              <input name="title" required maxLength={60} placeholder="Novo grupo (ex: Bastidores)" className="h-7 rounded-lg border px-2 text-xs" />
              <button className="rounded-lg border px-2 py-1 text-xs hover:bg-muted">Criar</button>
            </form>
          </div>
          <p className="text-xs text-muted-foreground">Clique no ícone de histórico de um arquivo para mudar formato, capa, título, destaque, ordem ou grupo.</p>
        </section>
      )}

      <MediaList files={files ?? []} clientId={id} projectId={projectId} feedbacks={feedbacks ?? []} versions={versions ?? []} groups={groups ?? []} />

      <div className="flex flex-wrap gap-2">
        <Link href={`/app/agenda/evento?cliente=${id}&projeto=${projectId}`} className="rounded-lg border bg-white px-3 py-1.5 text-sm hover:bg-muted">
          Agendar captação deste projeto
        </Link>
        <Link href={`/app/agenda/evento?cliente=${id}&projeto=${projectId}&tipo=delivery`} className="rounded-lg border bg-white px-3 py-1.5 text-sm hover:bg-muted">
          Marcar data de entrega na agenda
        </Link>
      </div>
      <TaskPanel filter={{ client_id: id, project_id: projectId }} title="Tarefas do projeto" showLinks={false} />
    </div>
  );
}

export default function ProjectPage({ params }: PageProps<"/app/clientes/[id]/entregas/[projectId]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
      <Content params={params} />
    </Suspense>
  );
}
