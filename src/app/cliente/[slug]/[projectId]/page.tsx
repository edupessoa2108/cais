import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CalendarDays, FolderDown } from "lucide-react";
import { formatDate } from "@/lib/format";
import { mediaUrl, thumbUrl, zipUrl } from "@/lib/portal";
import { getPortalClient, getPortalHistory, getPortalProjects, getPortalStoryGroups, hasPortalAccess } from "@/lib/portal-data";
import { buildSocial } from "@/lib/portal-media";
import { submitFeedback } from "../actions";
import { Album } from "../album";
import { Social } from "../social";
import { PortalShell } from "../portal-shell";
import { MediaGrid, type PortalMedia } from "./media-grid";

export const metadata: Metadata = { robots: { index: false, follow: false } };

async function Content({ params }: { params: PageProps<"/cliente/[slug]/[projectId]">["params"] }) {
  await connection();
  const { slug, projectId } = await params;
  const client = await getPortalClient(slug);
  if (!client) notFound();
  if (!(await hasPortalAccess(client))) redirect(`/cliente/${slug}`);

  const project = (await getPortalProjects(client.id)).find((p) => p.id === projectId);
  if (!project) notFound();

  const presentation = project.presentation ?? client.portal_template;
  const social = presentation === "files" ? null : buildSocial([project], await getPortalStoryGroups([project.id]));
  const { feedbacks, versions } = await getPortalHistory(project.id);
  const items: PortalMedia[] = project.files.map((f) => ({
    id: f.id,
    name: f.name,
    mime: f.mime_type,
    category: f.category,
    size: f.size_bytes,
    src: mediaUrl(f.id),
    download: mediaUrl(f.id, { download: true }),
    thumb: `${thumbUrl(f.id)}&v=${f.version}`,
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
      .map((v) => ({ id: v.id, version: v.version, name: v.name, at: v.created_at, download: mediaUrl(f.id, { download: true, versionId: v.id }) })),
    feedback: submitFeedback.bind(null, slug, f.id),
  }));
  const zippable = items.some((i) => ["photo", "cover", "story"].includes(i.category));

  return (
    <PortalShell client={client}>
      <div className="space-y-8">
        <Link href={`/cliente/${slug}`} className="flex items-center gap-1.5 text-sm text-nevoa hover:text-grafite">
          <ArrowLeft className="size-4" /> Início
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="font-editorial text-4xl leading-tight">{project.title}</h2>
            {project.delivery_date && (
              <p className="flex items-center gap-1.5 text-sm text-nevoa">
                <CalendarDays className="size-4" /> Entregue em {formatDate(`${project.delivery_date}T12:00:00Z`)}
              </p>
            )}
            {project.description && <p className="max-w-2xl whitespace-pre-line text-grafite/80">{project.description}</p>}
          </div>
          {zippable && (
            <a href={zipUrl(project.id)} className="flex items-center gap-2 rounded-full border border-grafite/15 bg-white px-4 py-2.5 text-sm font-medium hover:bg-mesa">
              <FolderDown className="size-4" /> Baixar fotos, capas e stories (ZIP)
            </a>
          )}
        </div>

        {presentation === "social" && social && (
          <Social slug={slug} accent={client.accent_color} stories={social.stories} feed={social.feed} reels={social.reels} projects={[]} show={{ feed: true, stories: true, reels: true }} />
        )}
        {presentation === "album" && social && (
          <Album slug={slug} accent={client.accent_color} linkChapters={false} chapters={[{ id: project.id, title: "", description: null, date: null, items: social.all }]} />
        )}

        {items.length ? (
          <section className="space-y-6">
            {presentation !== "files" && (
              <div className="space-y-1 border-t border-grafite/10 pt-10">
                <h2 className="font-editorial text-3xl">Avaliar e baixar</h2>
                <p className="text-sm text-nevoa">Aprove, peça ajustes ou comente cada arquivo. As versões anteriores ficam no histórico.</p>
              </div>
            )}
            <MediaGrid items={items} accent={client.accent_color} />
          </section>
        ) : (
          <p className="rounded-[22px] bg-white p-10 text-center text-nevoa">Os arquivos desta entrega aparecem aqui assim que forem publicados.</p>
        )}
      </div>
    </PortalShell>
  );
}

export default function PortalProjectPage({ params }: PageProps<"/cliente/[slug]/[projectId]">) {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-mesa" />}>
      <Content params={params} />
    </Suspense>
  );
}
