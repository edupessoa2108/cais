import { createAdminClient } from "@/lib/supabase/admin";
import { syncCalendar } from "@/lib/google/calendar";

// O Google avisa que algo mudou na agenda; buscamos as mudanças pelo syncToken.
export async function POST(request: Request) {
  const channelId = request.headers.get("x-goog-channel-id");
  const resourceId = request.headers.get("x-goog-resource-id");
  if (!channelId || !resourceId) return new Response(null, { status: 400 });

  const { data: conn } = await createAdminClient()
    .from("google_connections")
    .select("owner_id, calendar_channel_resource_id")
    .eq("calendar_channel_id", channelId)
    .maybeSingle();
  // Canal desconhecido ou de outro recurso: ignora (o Google para de enviar com o tempo).
  if (!conn || conn.calendar_channel_resource_id !== resourceId) return new Response(null, { status: 200 });

  if (request.headers.get("x-goog-resource-state") !== "sync") {
    await syncCalendar(conn.owner_id, { force: true }).catch((e) => console.error("[calendar webhook]", e));
  }
  return new Response(null, { status: 200 });
}
