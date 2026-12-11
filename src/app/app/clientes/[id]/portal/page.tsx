import { Suspense } from "react";
import { getClient } from "@/lib/data";
import { regenerateLink, savePortalSettings, togglePortal } from "./actions";
import { PortalSettings } from "./portal-settings";
import { portalFontVars } from "@/app/portal-fonts";

async function Content({ params }: { params: PageProps<"/app/clientes/[id]/portal">["params"] }) {
  const { id } = await params;
  const { client, supabase } = await getClient(id);
  const { data } = await supabase
    .from("clients")
    .select("portal_password_hash, portal_template, portal_title, portal_show_feed, portal_show_stories, portal_show_reels, portal_bg, portal_font")
    .eq("id", id)
    .single();

  return (
    <PortalSettings
      key={[data?.portal_template, data?.portal_title, data?.portal_show_feed, data?.portal_show_stories, data?.portal_show_reels, client.portal_welcome, data?.portal_bg, data?.portal_font, client.accent_color].join("|")}
      appearance={{ bg: data?.portal_bg ?? null, font: data?.portal_font ?? "serif", accent: client.accent_color }}
      fontVars={portalFontVars}
      enabled={client.portal_enabled}
      slug={client.portal_slug}
      welcome={client.portal_welcome}
      hasPassword={Boolean(data?.portal_password_hash)}
      design={{
        template: data?.portal_template ?? "social",
        title: data?.portal_title ?? null,
        feed: data?.portal_show_feed ?? true,
        stories: data?.portal_show_stories ?? true,
        reels: data?.portal_show_reels ?? true,
      }}
      toggle={togglePortal.bind(null, id)}
      regenerate={regenerateLink.bind(null, id)}
      save={savePortalSettings.bind(null, id)}
    />
  );
}

export default function ClientPortalPage({ params }: PageProps<"/app/clientes/[id]/portal">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
      <Content params={params} />
    </Suspense>
  );
}
