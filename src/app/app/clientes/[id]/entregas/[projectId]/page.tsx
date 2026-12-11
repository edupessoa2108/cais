import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { getClient } from "@/lib/data";
import { getOwner } from "@/lib/auth";
import { getGoogleConnection } from "@/lib/google/connection";
import { getAccessToken } from "@/lib/google/auth";
import { reanalyzePending } from "@/lib/google/analyze";
import { createAdminClient } from "@/lib/supabase/admin";
import { previewToken, thumbUrl } from "@/lib/portal";
import { naturalCompare } from "@/lib/portal-labels";
import { driveThumb } from "@/lib/google/share";
import type { Chapter, Feedback, MediaFile, MediaVersion, Project, StoryGroup } from "@/lib/types";
import { FORMAT_LABEL } from "@/lib/classify";
import { createStoryGroup, deleteProject, deleteStoryGroup, reanalyzeProject, renameStoryGroup } from "../actions";
import { TaskPanel } from "@/components/task-panel";
import { MediaList } from "./media-list";
import { Uploader } from "./uploader";
import { InfoForm, PublishPanel, Step, StepNav } from "./steps";
import { ProjectCover } from "./project-cover";
import { brandingUrl } from "@/lib/format";

async function Content({ params }: { params: PageProps<"/app/clientes/[id]/entregas/[projectId]">["params"] }) {
  const { id, projectId } = await params;
  if (!z.uuid().safeParse(projectId).success) notFound();
  const { client, supabase } = await getClient(id);

  const [{ data: project }, { data: files }, conn, { data: feedbacks }, { data: versions }, { data: groups }, { data: chapters }, owner] = await Promise.all([
    supabase.from("projects").select("*").eq("id", projectId).eq("client_id", id).maybeSingle<Project>(),
    supabase.from("media_files").select("*").eq("project_id", projectId).order("position").order("created_at").returns<MediaFile[]>(),
    getGoogleConnection(),
    supabase.from("feedbacks").select("*").eq("project_id", projectId).order("created_at").returns<Feedback[]>(),
    supabase
      .from("media_versions")
      .select("id, file_id, version, name, mime_type, size_bytes, created_at, media_files!inner(project_id)")
      .eq("media_files.project_id", projectId)
      .order("version", { ascending: false })
      .returns<MediaVersion[]>(),
    supabase.from("story_groups").select("id, title, cover_file_id, auto, position").eq("project_id", projectId).order("position").returns<StoryGroup[]>(),
    supabase.from("chapters").select("id, title, description, position").eq("project_id", projectId).order("position").order("created_at").returns<Chapter[]>(),
    getOwner(),
  ]);
  if (!project) notFound();
  const list = (files ?? []).sort((a, b) => a.position - b.position || naturalCompare(a.name, b.name));
  const pendingAnalysis = list.filter((f) => !f.width || (f.mime_type.startsWith("video/") && !f.duration_ms)).length;

  // Vídeos recém-enviados: o Drive informa dimensões/duração minutos depois. Relê em segundo plano
  // (cliente admin, porque cookies não podem ser lidos dentro de `after`); a próxima visita já mostra.
  const noCodec = list.some((f) => f.mime_type.startsWith("video/") && !f.video_codec);
  if ((pendingAnalysis || noCodec) && conn?.status === "connected" && owner) {
    const userId = owner.userId;
    after(async () => {
      try {
        await reanalyzePending(createAdminClient(), await getAccessToken(userId), projectId, 15);
      } catch (e) {
        console.error("[reanalyze:auto]", e instanceof Error ? e.message : "erro");
      }
    });
  }

  // Com link no Drive a miniatura vem do Google; senão, pelo atalho assinado (só o dono vê).
  const thumbs = Object.fromEntries(
    list.map((f) => [f.id, f.share_permission_id ? driveThumb(f.cover_drive_id ?? f.drive_file_id, 300) : `${thumbUrl(f.id, true)}&v=${f.version}`]),
  );
  const portalReady = client.portal_enabled && !!client.portal_slug;
  const previewUrl = portalReady ? `/cliente/${client.portal_slug}/${projectId}?preview=${encodeURIComponent(previewToken(projectId))}` : null;
  const chapterList = chapters ?? [];
  const organized = list.length > 0 && (chapterList.length === 0 || list.every((f) => f.chapter_id));
  const visibleCount = list.filter((f) => f.visible).length;

  return (
    <div className="space-y-6">
      <Link href={`/app/clientes/${id}/entregas`} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Entregas
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold">{project.title}</h2>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${project.published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
              {project.published ? "Publicada no portal" : "Rascunho — o cliente ainda não vê"}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">Siga as etapas abaixo. Tudo é salvo na hora; o cliente só vê depois de publicar.</p>
        </div>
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

      <StepNav
        steps={[
          { id: "etapa-info", label: "Informações", done: !!project.title },
          { id: "etapa-materiais", label: "Materiais", done: list.length > 0 },
          { id: "etapa-capitulos", label: "Capítulos", done: organized && chapterList.length > 0 },
          { id: "etapa-publicar", label: "Publicar", done: project.published },
        ]}
      />

      <Step n={1} id="etapa-info" title="Informações da entrega" hint="Título e descrição aparecem no topo da entrega, no portal do cliente." done={!!project.description}>
        <div className="space-y-4">
          <InfoForm key={[project.title, project.description, project.status, project.delivery_date, project.presentation].join("|")} clientId={id} project={project} />
          {conn?.status === "connected" && <ProjectCover projectId={projectId} cover={brandingUrl(project.cover_path)} />}
        </div>
      </Step>

      <Step
        n={2}
        id="etapa-materiais"
        title="Adicionar materiais"
        hint="Envie do computador/celular ou escolha arquivos que já estão no seu Google Drive."
        done={list.length > 0}
      >
        {conn?.status === "connected" ? (
          <Uploader projectId={projectId} chapters={chapterList} />
        ) : (
          <Link href="/app/configuracoes" className="block rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {conn ? "A conexão com o Google expirou. Reconecte" : "Conecte sua conta Google"} em Configurações para enviar ou escolher arquivos do Drive.
          </Link>
        )}
      </Step>

      <Step
        n={3}
        id="etapa-capitulos"
        title="Organizar em capítulos"
        hint="Opcional, mas recomendado: crie capítulos (ex: Introdução, Desenvolvimento, Resultado final) e coloque cada material no seu. Arraste ou use o seletor “Capítulo”. A ordem aqui é a ordem no portal."
        done={organized && chapterList.length > 0}
      >
        <div className="space-y-4">
          {pendingAnalysis > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 p-3 text-sm">
              <span>
                {pendingAnalysis} arquivo(s) ainda sem formato/duração confirmados pelo Drive. O portal já mede a proporção sozinho; a
                atualização acontece automaticamente.
              </span>
              <form action={reanalyzeProject.bind(null, id, projectId)}>
                <button className="rounded-lg border bg-white px-3 py-1.5 text-xs hover:bg-muted">Atualizar agora</button>
              </form>
            </div>
          )}
          <MediaList
            files={list}
            clientId={id}
            projectId={projectId}
            feedbacks={feedbacks ?? []}
            versions={versions ?? []}
            groups={groups ?? []}
            chapters={chapterList}
            thumbs={thumbs}
          />
          {list.length > 0 && (groups ?? []).length > 0 && (
            <details className="rounded-xl border p-3 text-sm">
              <summary className="cursor-pointer font-medium">Avançado: grupos de Stories (modelo Social)</summary>
              <div className="mt-3 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Organização automática:{" "}
                  {(["feed", "story", "reel", "highlight", "other"] as const)
                    .map((f) => [f, list.filter((x) => (x.manual_format ?? x.auto_format) === f).length] as const)
                    .filter(([, n]) => n)
                    .map(([f, n]) => `${n} ${FORMAT_LABEL[f]}`)
                    .join(", ")}
                </p>
                <div className="flex flex-wrap items-center gap-2">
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
                    <input name="title" required maxLength={60} placeholder="Novo grupo" className="h-7 rounded-lg border px-2 text-xs" />
                    <button className="rounded-lg border px-2 py-1 text-xs hover:bg-muted">Criar</button>
                  </form>
                </div>
              </div>
            </details>
          )}
        </div>
      </Step>

      <Step n={4} id="etapa-publicar" title="Revisar e publicar" hint="Confira como o cliente vai ver e publique quando estiver tudo certo." done={project.published}>
        <PublishPanel
          clientId={id}
          projectId={projectId}
          published={project.published}
          previewUrl={previewUrl}
          checks={[
            { label: "Título da entrega definido", ok: !!project.title },
            { label: `Materiais adicionados (${visibleCount} visível(is) no portal)`, ok: visibleCount > 0 },
            { label: chapterList.length ? "Todos os materiais estão em capítulos" : "Materiais organizados em capítulos", ok: organized && chapterList.length > 0, optional: true },
            { label: portalReady ? "Portal do cliente ativo" : "Portal do cliente ativo — ative na aba “Portal do cliente”", ok: portalReady },
          ]}
        />
      </Step>

      <div className="flex flex-wrap gap-2">
        <Link href={`/app/agenda/evento?cliente=${id}&projeto=${projectId}`} className="rounded-lg border bg-white px-3 py-1.5 text-sm hover:bg-muted">
          Agendar captação deste projeto
        </Link>
        <Link href={`/app/agenda/evento?cliente=${id}&projeto=${projectId}&tipo=delivery`} className="rounded-lg border bg-white px-3 py-1.5 text-sm hover:bg-muted">
          Marcar data de entrega na agenda
        </Link>
      </div>
      <TaskPanel filter={{ client_id: id, project_id: projectId }} title="Tarefas do projeto" showLinks={false} />

      <form action={deleteProject.bind(null, id, projectId)} className="border-t pt-4">
        <button className="rounded-xl px-4 py-2 text-sm text-destructive hover:bg-red-50">Excluir entrega (os arquivos continuam no Drive)</button>
      </form>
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
