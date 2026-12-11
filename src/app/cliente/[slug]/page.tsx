import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after, connection } from "next/server";
import { driveThumb, syncProjectSharing } from "@/lib/google/share";
import { migrateClientBranding } from "@/lib/google/images";
import { createAdminClient } from "@/lib/supabase/admin";
import { CalendarDays, Images } from "lucide-react";
import { brandingUrl, formatDate } from "@/lib/format";
import { thumbUrl } from "@/lib/portal";
import { getPortalChapters, getPortalClient, getPortalProjects, getPortalStoryGroups, hasPortalAccess, type PortalProject } from "@/lib/portal-data";
import { buildSections, buildSocial, pickProjectCover } from "@/lib/portal-media";
import { unlockPortal } from "./actions";
import { Album } from "./album";
import { PasswordGate } from "./password-gate";
import { PortalShell } from "./portal-shell";
import { Social } from "./social";

export async function generateMetadata({ params }: PageProps<"/cliente/[slug]">): Promise<Metadata> {
  const client = await getPortalClient((await params).slug);
  return { title: client ? client.portal_title || `${client.name} · Materiais` : "Portal", robots: { index: false, follow: false } };
}

const SECTIONS: { kind: PortalProject["kind"]; title: string }[] = [
  { kind: "monthly", title: "Entregas mensais" },
  { kind: "project", title: "Projetos" },
  { kind: "single", title: "Trabalhos" },
];

// Miniatura direto do Google quando o arquivo já tem link; senão, o link assinado da cais.
const fileThumb = (f: PortalProject["files"][number]) =>
  f.shared ? driveThumb(f.cover_drive_id ?? f.drive_file_id) : `${thumbUrl(f.id)}&v=${f.version}`;

const projectCoverUrl = (p: PortalProject, portalCover: string | null) => {
  const c = pickProjectCover(p, portalCover);
  return c ? ("url" in c ? c.url : fileThumb(c.file)) : null;
};

function ProjectCard({ slug, project, accent, portalCover }: { slug: string; project: PortalProject; accent: string; portalCover: string | null }) {
  const cover = projectCoverUrl(project, portalCover);
  return (
    <Link href={`/cliente/${slug}/${project.id}`} className="group block overflow-hidden rounded-[22px] bg-cartao transition hover:-translate-y-0.5">
      <div className="relative aspect-video bg-grafite/10" style={{ backgroundColor: cover ? undefined : `${accent}22` }}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária
          <img src={cover} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <Images className="absolute inset-0 m-auto size-8 text-nevoa" />
        )}
      </div>
      <div className="space-y-1 p-5">
        <p className="font-editorial text-xl">{project.title}</p>
        <p className="flex flex-wrap gap-x-3 text-sm text-nevoa">
          <span>{project.files.length} arquivo(s)</span>
          {project.delivery_date && (
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" /> {formatDate(`${project.delivery_date}T12:00:00Z`)}
            </span>
          )}
        </p>
      </div>
    </Link>
  );
}

async function Content({ params }: { params: PageProps<"/cliente/[slug]">["params"] }) {
  await connection(); // links assinados dependem da hora atual
  const { slug } = await params;
  const client = await getPortalClient(slug);
  if (!client) notFound();

  if (!(await hasPortalAccess(client))) {
    return (
      <PortalShell client={client}>
        <PasswordGate action={unlockPortal.bind(null, slug)} accent={client.accent_color} />
      </PortalShell>
    );
  }

  if ([client.logo_path, client.cover_path].some((p) => p && !p.startsWith("drive:"))) {
    after(() => migrateClientBranding(client.id).catch((e) => console.error("[branding migrate]", e instanceof Error ? e.message : e)));
  }
  const projects = await getPortalProjects(client.id);
  // Entregas publicadas antes do modelo "direto do Google": cria os links do Drive em segundo plano.
  const unshared = projects.filter((p) => p.files.some((f) => !f.shared)).map((p) => p.id);
  if (unshared.length) {
    after(async () => {
      for (const id of unshared) await syncProjectSharing(createAdminClient(), id).catch((e) => console.error("[portal share]", e instanceof Error ? e.message : e));
    });
  }
  const welcome = client.portal_welcome ?? "Seus conteúdos, organizados para assistir, rever e baixar quando quiser.";
  const template = client.portal_template;
  const empty = <p className="rounded-[22px] bg-cartao p-10 text-center text-nevoa">Os conteúdos aparecem aqui assim que forem publicados.</p>;

  if (template === "album") {
    const allChapters = await getPortalChapters(projects.map((p) => p.id));
    const chapters = projects
      .slice()
      .reverse()
      .map((p) => {
        const items = buildSocial([p], []).all;
        return {
          id: p.id,
          title: p.title,
          description: p.description,
          date: p.delivery_date ? `${p.delivery_date}T12:00:00Z` : null,
          items,
          sections: buildSections(items, allChapters.filter((c) => c.project_id === p.id)),
        };
      });
    return (
      <PortalShell client={client} hero="full">
        <div className="space-y-16">
          <p className="mx-auto max-w-xl whitespace-pre-line text-center font-editorial text-xl italic leading-relaxed text-grafite/80">{welcome}</p>
          {projects.length ? <Album slug={slug} chapters={chapters} accent={client.accent_color} linkChapters /> : empty}
        </div>
      </PortalShell>
    );
  }

  if (template === "social") {
    const groups = await getPortalStoryGroups(projects.map((p) => p.id));
    const social = buildSocial(projects, groups);
    return (
      <PortalShell client={client}>
        <div className="space-y-8">
          <p className="max-w-xl whitespace-pre-line text-[15px] leading-relaxed text-grafite/80">{welcome}</p>
          {projects.length ? (
            <Social
              slug={slug}
              accent={client.accent_color}
              stories={social.stories}
              feed={social.feed}
              reels={social.reels}
              show={{ feed: client.portal_show_feed, stories: client.portal_show_stories, reels: client.portal_show_reels }}
              projects={projects.map((p) => ({
                id: p.id,
                title: p.title,
                count: p.files.length,
                date: p.delivery_date ? `${p.delivery_date}T12:00:00Z` : null,
                cover: projectCoverUrl(p, brandingUrl(client.cover_path)),
              }))}
            />
          ) : (
            empty
          )}
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell client={client}>
      <div className="space-y-10">
        <p className="max-w-2xl whitespace-pre-line text-grafite/80">{welcome}</p>
        {!projects.length && empty}
        {SECTIONS.map(({ kind, title }) => {
          const list = projects.filter((p) => p.kind === kind);
          if (!list.length) return null;
          return (
            <section key={kind} className="space-y-4">
              <h2 className="font-editorial text-2xl">{title}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((p) => (
                  <ProjectCard key={p.id} slug={slug} project={p} accent={client.accent_color} portalCover={brandingUrl(client.cover_path)} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </PortalShell>
  );
}

function Skeleton() {
  return (
    <div className="min-h-screen bg-mesa">
      <div className="h-40 animate-pulse bg-grafite/15 sm:h-56" />
      <div className="mx-auto max-w-5xl space-y-6 px-5 py-10">
        <div className="flex gap-4">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="size-[70px] animate-pulse rounded-full bg-grafite/15" />
          ))}
        </div>
        <div className="mx-auto h-96 max-w-[620px] animate-pulse rounded-[22px] bg-grafite/10" />
      </div>
    </div>
  );
}

export default function PortalPage({ params }: PageProps<"/cliente/[slug]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
