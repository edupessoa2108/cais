import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventKind } from "@/lib/types";
import { CALENDAR_SCOPE, getAccessToken } from "./auth";

/** A pessoa autorizou a Agenda? (a conexão básica com o Google só tem o Drive) */
export async function calendarEnabled(ownerId: string) {
  const { data } = await createAdminClient().from("google_connections").select("scopes, status").eq("owner_id", ownerId).maybeSingle();
  return !!data && data.status !== "revoked" && (data.scopes as string[] | null)?.includes(CALENDAR_SCOPE) === true;
}

const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TZ = "America/Sao_Paulo";
const FULL_SYNC_DAYS = 60;

type GEvent = {
  id: string;
  status: "confirmed" | "tentative" | "cancelled";
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  updated?: string;
  etag?: string;
  htmlLink?: string;
  organizer?: { self?: boolean };
  extendedProperties?: { private?: Record<string, string> };
};

export class CalendarError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function gcal<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new CalendarError(body?.error?.message ?? `Google Agenda respondeu ${res.status}.`, res.status);
  }
  return (res.status === 204 ? null : await res.json()) as T;
}

// Dia inteiro no Google = data sem horário; guardamos meia-noite de Brasília.
const toIso = (t?: { dateTime?: string; date?: string }) =>
  t?.dateTime ? new Date(t.dateTime).toISOString() : t?.date ? new Date(`${t.date}T00:00:00-03:00`).toISOString() : null;

function toRow(ev: GEvent, ownerId: string) {
  const p = ev.extendedProperties?.private ?? {};
  const starts = toIso(ev.start);
  const ends = toIso(ev.end) ?? starts;
  return {
    owner_id: ownerId,
    google_event_id: ev.id,
    title: (ev.summary?.trim() || "(sem título)").slice(0, 300),
    description: ev.description ?? null,
    location: ev.location ?? null,
    starts_at: starts!,
    ends_at: ends!,
    all_day: Boolean(ev.start?.date),
    status: ev.status,
    google_etag: ev.etag ?? null,
    google_updated_at: ev.updated ?? null,
    html_link: ev.htmlLink ?? null,
    can_edit: ev.organizer?.self !== false,
    synced_at: new Date().toISOString(),
    // Vínculos gravados pela plataforma no próprio evento do Google.
    linked: {
      caisId: p.caisId,
      kind: p.caisKind as EventKind | undefined,
      client_id: p.caisClient || undefined,
      project_id: p.caisProject || undefined,
    },
  };
}

type SyncResult = { changed: number; removed: number; full: boolean };

/** Sincroniza Google → plataforma. Incremental pelo syncToken; refaz tudo se o Google invalidar o token. */
export async function syncCalendar(ownerId: string, { force = false } = {}): Promise<SyncResult | null> {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("google_connections")
    .select("calendar_sync_token, calendar_synced_at, status, scopes")
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (!conn || conn.status === "revoked" || !(conn.scopes as string[] | null)?.includes(CALENDAR_SCOPE)) return null;
  if (!force && conn.calendar_synced_at && Date.now() - new Date(conn.calendar_synced_at).getTime() < 60_000) return null;

  const token = await getAccessToken(ownerId);
  const startedAt = new Date().toISOString();
  let syncToken: string | null = conn.calendar_sync_token;
  let full = !syncToken;
  const timeMin = new Date(Date.now() - FULL_SYNC_DAYS * 86_400_000).toISOString();
  const items: GEvent[] = [];
  let nextSyncToken: string | undefined;

  for (let attempt = 0; attempt < 2; attempt++) {
    items.length = 0;
    let pageToken: string | undefined;
    try {
      do {
        const params = new URLSearchParams({ singleEvents: "true", maxResults: "250" });
        if (syncToken) params.set("syncToken", syncToken);
        else params.set("timeMin", timeMin);
        if (pageToken) params.set("pageToken", pageToken);
        const page = await gcal<{ items: GEvent[]; nextPageToken?: string; nextSyncToken?: string }>(token, `?${params}`);
        items.push(...page.items);
        pageToken = page.nextPageToken;
        nextSyncToken = page.nextSyncToken;
      } while (pageToken);
      break;
    } catch (e) {
      if (e instanceof CalendarError && e.status === 410 && syncToken) {
        syncToken = null; // token expirado: sincronização completa
        full = true;
        continue;
      }
      throw e;
    }
  }

  const ids = items.map((i) => i.id);
  const caisIds = items.map((i) => i.extendedProperties?.private?.caisId).filter(Boolean) as string[];
  const { data: existing } = ids.length
    ? await admin
        .from("calendar_events")
        .select("id, google_event_id, starts_at, title, kind, client_id, project_id")
        .eq("owner_id", ownerId)
        .or(`google_event_id.in.(${ids.map((i) => `"${i}"`).join(",")})${caisIds.length ? `,id.in.(${caisIds.join(",")})` : ""}`)
    : { data: [] };
  const byGoogle = new Map((existing ?? []).map((r) => [r.google_event_id, r]));
  const byId = new Map((existing ?? []).map((r) => [r.id, r]));

  let changed = 0;
  let removed = 0;
  const soon = Date.now() + 14 * 86_400_000;

  for (const ev of items) {
    const current = byGoogle.get(ev.id) ?? (ev.extendedProperties?.private?.caisId ? byId.get(ev.extendedProperties.private.caisId) : undefined);

    if (ev.status === "cancelled") {
      if (current) {
        await admin.from("calendar_events").delete().eq("id", current.id);
        removed++;
        if (new Date(current.starts_at).getTime() > Date.now() && new Date(current.starts_at).getTime() < soon) {
          await notifyOnce(ownerId, `event-cancelled:${ev.id}`, "Compromisso cancelado no Google Agenda", current.title, "/app/agenda");
        }
      }
      continue;
    }

    const { linked, ...row } = toRow(ev, ownerId);
    if (!row.starts_at) continue;
    const meta = {
      kind: linked.kind ?? current?.kind ?? "other",
      client_id: linked.client_id ?? current?.client_id ?? null,
      project_id: linked.project_id ?? current?.project_id ?? null,
    };

    if (current) {
      const moved = current.starts_at && new Date(current.starts_at).getTime() !== new Date(row.starts_at).getTime();
      await admin.from("calendar_events").update({ ...row, ...meta }).eq("id", current.id);
      // Só avisa em sincronização incremental (mudança real feita no Google).
      if (moved && !full && new Date(row.starts_at).getTime() > Date.now() && new Date(row.starts_at).getTime() < soon) {
        await notifyOnce(ownerId, `event-moved:${ev.id}:${row.starts_at}`, "Horário alterado no Google Agenda", row.title, `/app/agenda/evento?id=${current.id}`);
      }
    } else {
      await admin.from("calendar_events").insert({ ...row, ...meta, origin: linked.caisId ? "platform" : "google" });
    }
    changed++;
  }

  // Na sincronização completa, some o que não existe mais no Google.
  if (full) {
    const { data: stale } = await admin
      .from("calendar_events")
      .delete()
      .eq("owner_id", ownerId)
      .not("google_event_id", "is", null)
      .lt("synced_at", startedAt)
      .gte("starts_at", timeMin)
      .select("id");
    removed += stale?.length ?? 0;
  }

  await admin
    .from("google_connections")
    .update({ calendar_sync_token: nextSyncToken ?? null, calendar_synced_at: new Date().toISOString() })
    .eq("owner_id", ownerId);

  await ensureWatch(ownerId, token).catch((e) => console.error("[calendar watch]", e));
  return { changed, removed, full };
}

async function notifyOnce(ownerId: string, key: string, title: string, body: string, link: string) {
  // O índice único (owner_id, dedupe_key) descarta repetições.
  const { error } = await createAdminClient()
    .from("notifications")
    .upsert({ owner_id: ownerId, type: "calendar", title, body, link, dedupe_key: key }, { onConflict: "owner_id,dedupe_key", ignoreDuplicates: true });
  if (error) console.error("[calendar notify]", error.message);
}

// --- Escrita plataforma → Google ---

export type EventInput = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  kind: EventKind;
  client_id: string | null;
  project_id: string | null;
};

function toGoogle(e: EventInput) {
  const date = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
  const span = e.all_day
    ? {
        start: { date: date(e.starts_at) },
        // No Google o fim do dia inteiro é exclusivo.
        end: { date: date(new Date(new Date(e.ends_at).getTime() + 86_400_000).toISOString()) },
      }
    : { start: { dateTime: e.starts_at, timeZone: TZ }, end: { dateTime: e.ends_at, timeZone: TZ } };
  return {
    summary: e.title,
    description: e.description ?? "",
    location: e.location ?? "",
    ...span,
    extendedProperties: {
      private: { caisId: e.id, caisKind: e.kind, caisClient: e.client_id ?? "", caisProject: e.project_id ?? "" },
    },
  };
}

// Sem a Agenda autorizada, o compromisso fica só na cais (nada é enviado ao Google).
export async function upsertGoogleEvent(ownerId: string, e: EventInput, googleId: string | null) {
  if (!(await calendarEnabled(ownerId))) return {};
  const token = await getAccessToken(ownerId);
  const ev = googleId
    ? await gcal<GEvent>(token, `/${encodeURIComponent(googleId)}`, { method: "PATCH", body: JSON.stringify(toGoogle(e)) })
    : await gcal<GEvent>(token, "", { method: "POST", body: JSON.stringify(toGoogle(e)) });
  return { google_event_id: ev.id, google_etag: ev.etag ?? null, google_updated_at: ev.updated ?? null, html_link: ev.htmlLink ?? null, synced_at: new Date().toISOString() };
}

export async function deleteGoogleEvent(ownerId: string, googleId: string) {
  if (!(await calendarEnabled(ownerId))) return;
  const token = await getAccessToken(ownerId);
  try {
    await gcal(token, `/${encodeURIComponent(googleId)}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof CalendarError && (e.status === 404 || e.status === 410))) throw e;
  }
}

// --- Notificações push do Google (só funciona com o site publicado em HTTPS) ---

async function ensureWatch(ownerId: string, token: string) {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site?.startsWith("https://")) return;
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("google_connections")
    .select("calendar_channel_id, calendar_channel_resource_id, calendar_channel_expires_at")
    .eq("owner_id", ownerId)
    .single();
  if (conn?.calendar_channel_expires_at && new Date(conn.calendar_channel_expires_at).getTime() - Date.now() > 86_400_000) return;

  if (conn?.calendar_channel_id && conn.calendar_channel_resource_id) {
    await fetch("https://www.googleapis.com/calendar/v3/channels/stop", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ id: conn.calendar_channel_id, resourceId: conn.calendar_channel_resource_id }),
    }).catch(() => {});
  }
  const channelId = randomUUID();
  const watch = await gcal<{ resourceId: string; expiration: string }>(token, "/watch", {
    method: "POST",
    body: JSON.stringify({ id: channelId, type: "web_hook", address: `${site}/api/google/calendar/webhook` }),
  });
  await admin
    .from("google_connections")
    .update({
      calendar_channel_id: channelId,
      calendar_channel_resource_id: watch.resourceId,
      calendar_channel_expires_at: new Date(Number(watch.expiration)).toISOString(),
    })
    .eq("owner_id", ownerId);
}
