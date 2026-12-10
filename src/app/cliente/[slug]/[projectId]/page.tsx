import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CalendarDays, Eye, FolderDown, Layers } from "lucide-react";
import { formatDate } from "@/lib/format";
import { isPreview, mediaUrl, zipUrl } from "@/lib/portal";
import { getPortalChapters, getPortalClient, getPortalHistory, getPortalProjects, getPortalStoryGroups, hasPortalAccess } from "@/lib/portal-data";
import { buildSections, buildSocial } from "@/lib/portal-media";
import { submitFeedback } from "../actions";
import { Album } from "../album";
import { Social } from "../social";
import { PortalShell } from "../portal-shell";
import { MediaGrid, type GridSection, type PortalMedia } from "./media-grid";

export const metadata: Metadata = { robots: { index: false, follow: false } };

async function Content({ params, searchParams }: PageProps<"/cliente/[slug]/[projectId]">) {
  await connection();
  const { slug, projectId } = await params;
  const token = (await searchParams).preview;
  const client = await getPortalClient(slug);
  if (!client) notFound();
  // Prévia ("Ver como o cliente"): link assinado gerado no painel do dono, vale 2 h, inclui entrega não publicada.
  const preview = isPreview(typeof token === "string" ? token : null, projectId);
  if (!preview && !(await hasPortalAccess(client))) redirect(`/cliente/${slug}`);

  const project = (await getPortalProjects(client.id, preview ? projectId : undefined)).find((p) => p.id === projectId);
  if (!project) notFound();

  const presentation = project.presentation ?? client.portal_template;
  const [groups, chapters, { feedbacks, versions }] = await Promise.all([
    getPortalStoryGroups([project.id]),
    getPortalChapters([project.id]),
    getPortalHistory(project.id),
  ]);
  const social = buildSocial([project], groups, preview);
  const sections = buildSections(social.all, chapters);
  const mediaById = new Map(social.all.map((m) => [m.id, m]));

  const items: PortalMedia[] = project.files.map((f) => ({
    id: f.id,
    category: f.category,
    media: mediaById.get(f.id)!,
    status: f.review_status,
    version: f.version,
    history: feedbacks
      .filter((h) => h.file_id === f.id)
      .map((h) => ({
        id: h.id,
        kind: h.kind,
        message: h.message,
        author: h.author_role === "owner" ? "Profissional" : h.author_name || client.name,
        role: h.author_role,
        version: h.version,
        at: h.created_at,
      })),
    versions: versions
      .filter((v) => v.file_id === f.id)
      .map((v) => ({ id: v.id, version: v.version, name: v.name, at: v.created_at, download: mediaUrl(f.id, { download: true, versionId: v.id, preview }) })),
    feedback: submitFeedback.bind(null, slug, f.id),
  }));
  const gridSections: GridSection[] | null = sections?.map(({ items: list, ...s }) => ({ ...s, ids: list.map((i) => i.id) })) ?? null;
  const zippable = !preview && items.some((i) => ["photo", "cover", "story"].includes(i.category));
  const videos = items.filter((i) => i.media.kind === "video").length;
  const photos = items.filter((i) => i.media.kind === "image").length;

  return (
    <PortalShell client={client}>
      <div className="space-y-10">
        {preview && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <Eye className="size-4 shrink-0" />
            <span>
              <strong>Prévia:</strong> é assim que o cliente vai ver esta entrega.{" "}
              {project.published ? "Ela já está publicada." : "Ela ainda não foi publicada — o cliente ainda não vê."}
            </span>
          </div>
        )}
        {!preview && (
          <Link href={`/cliente/${slug}`} className="flex items-center gap-1.5 text-sm text-nevoa hover:text-grafite">
            <ArrowLeft className="size-4" /> Todas as entregas
          </Link>
        )}

        <header className="space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: client.accent_color }}>
            Entrega
          </p>
          <h2 className="font-editorial text-4xl leading-[1.05] sm:text-5xl">{project.title}</h2>
          {project.description && <p className="max-w-2xl whitespace-pre-line text-lg leading-relaxed text-grafite/80">{project.description}</p>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-nevoa">
            {project.delivery_date && (
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4" /> Entregue em {formatDate(`${project.delivery_date}T12:00:00Z`)}
              </span>
            )}
            {sections && (
              <span className="flex items-center gap-1.5">
                <Layers className="size-4" /> {sections.length} {sections.length === 1 ? "capítulo" : "capítulos"}
              </span>
            )}
            <span>
              {[videos && `${videos} ${videos === 1 ? "vídeo" : "vídeos"}`, photos && `${photos} ${photos === 1 ? "foto" : "fotos"}`].filter(Boolean).join(" · ")}
            </span>
            {zippable && (
              <a href={zipUrl(project.id)} className="flex items-center gap-2 rounded-full border border-grafite/15 bg-white px-4 py-2 font-medium text-grafite hover:bg-mesa">
                <FolderDown className="size-4" /> Baixar fotos, capas e stories (ZIP)
              </a>
            )}
          </div>
        </header>

        {!items.length ? (
          <p className="rounded-[22px] bg-white p-10 text-center text-nevoa">Os arquivos desta entrega aparecem aqui assim que forem publicados.</p>
        ) : sections ? (
          // Com capítulos: uma única apresentação organizada, com avaliação em cada material.
          <MediaGrid items={items} sections={gridSections} accent={client.accent_color} />
        ) : (
          <>
            {presentation === "social" && (
              <Social slug={slug} accent={client.accent_color} stories={social.stories} feed={social.feed} reels={social.reels} projects={[]} show={{ feed: true, stories: true, reels: true }} />
            )}
            {presentation === "album" && (
              <Album slug={slug} accent={client.accent_color} linkChapters={false} chapters={[{ id: project.id, title: "", description: null, date: null, items: social.all }]} />
            )}
            <section className="space-y-6">
              {presentation !== "files" && (
                <div className="space-y-1 border-t border-grafite/10 pt-10">
                  <h2 className="font-editorial text-3xl">Avaliar e baixar</h2>
                  <p className="text-sm text-nevoa">Aprove, peça ajustes ou comente cada arquivo. As versões anteriores ficam no histórico.</p>
                </div>
              )}
              <MediaGrid items={items} sections={null} accent={client.accent_color} />
            </section>
          </>
        )}
      </div>
    </PortalShell>
  );
}

export default function PortalProjectPage(props: PageProps<"/cliente/[slug]/[projectId]">) {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-mesa" />}>
      <Content {...props} />
    </Suspense>
  );
}
