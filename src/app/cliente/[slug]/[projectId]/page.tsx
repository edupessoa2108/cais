import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { after, connection } from "next/server";
import { Eye } from "lucide-react";
import { brandingUrl, formatDate } from "@/lib/format";
import { isPreview, mediaUrl } from "@/lib/portal";
import { driveThumb, syncProjectSharing } from "@/lib/google/share";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPortalChapters, getPortalClient, getPortalHistory, getPortalProjects, hasPortalAccess } from "@/lib/portal-data";
import { buildSections, buildSocial, pickProjectCover } from "@/lib/portal-media";
import { submitFeedback } from "../actions";
import { PortalShell } from "../portal-shell";
import { DeliveryView, type DeliveryItem, type DeliverySection } from "./delivery-view";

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

  const [chapters, { feedbacks, versions }] = await Promise.all([getPortalChapters([project.id]), getPortalHistory(project.id)]);
  const social = buildSocial([project], [], preview);
  const mediaById = new Map(social.all.map((m) => [m.id, m]));

  const items: DeliveryItem[] = project.files.map((f) => ({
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
  const byId = new Map(items.map((i) => [i.id, i]));

  // Capítulos organizam a galeria; sem capítulos, uma única galeria com tudo.
  const sections: DeliverySection[] =
    buildSections(social.all, chapters)?.map((s) => ({
      id: s.id,
      label: s.label,
      title: s.title,
      description: s.description,
      items: s.items.map((m) => byId.get(m.id)!),
    })) ?? [{ id: "todos", label: null, title: null, description: null, items }];

  // Capa escolhida, senão destaque/foto/capa do portal (direto do Google quando compartilhado).
  const picked = pickProjectCover(project, brandingUrl(client.cover_path));
  const coverFile = picked && "file" in picked ? picked.file : null;
  const cover = picked
    ? "url" in picked
      ? picked.url
      : picked.file.shared
        ? driveThumb(picked.file.cover_drive_id ?? picked.file.drive_file_id, 2000)
        : (mediaById.get(picked.file.id)?.thumb ?? null)
    : null;

  // Sem dimensões salvas, vídeo de celular tende a ser vertical: trata como vertical para não esticar a capa.
  // Capa com capa própria (cover_drive_id) ou foto escolhida: dimensões do vídeo não valem, mostra em tela cheia.
  const coverPortrait = coverFile && !coverFile.cover_drive_id
    ? coverFile.width && coverFile.height
      ? coverFile.height > coverFile.width * 1.1
      : coverFile.mime_type.startsWith("video/")
    : false;

  // Entrega publicada antes do modelo "direto do Google": cria os links do Drive em segundo plano.
  if (!preview && project.files.some((f) => !f.shared)) {
    after(() => syncProjectSharing(createAdminClient(), project.id).catch((e) => console.error("[portal share]", e instanceof Error ? e.message : e)));
  }

  const subtitle = [client.portal_title || client.name, project.delivery_date && formatDate(`${project.delivery_date}T12:00:00Z`)].filter(Boolean).join(" · ");

  return (
    <PortalShell client={client} hero="none">
      {preview && (
        <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2.5 text-center text-sm text-amber-950">
          <Eye className="size-4 shrink-0" />
          <span>
            <strong>Prévia:</strong> é assim que o cliente vai ver.{" "}
            {project.published ? "Esta entrega já está publicada." : "Ainda não publicada — o cliente ainda não vê."}
          </span>
        </div>
      )}
      <DeliveryView
        title={project.title}
        subtitle={subtitle}
        description={project.description}
        cover={cover}
        coverPortrait={coverPortrait}
        accent={client.accent_color}
        backHref={preview ? null : `/cliente/${slug}`}
        sections={sections}
      />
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
