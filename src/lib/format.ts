const TZ = "America/Sao_Paulo";

export function brandingUrl(path: string | null) {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/branding/${path}`;
}

export function formatDate(iso: string, withTime = false) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit" }),
  }).format(new Date(iso));
}

export function isOverdue(iso: string | null, done: boolean) {
  return !done && !!iso && new Date(iso).getTime() < Date.now();
}

/** Converte o valor de um <input type="datetime-local"> (horário de Brasília) para ISO. */
export function localInputToIso(value: string) {
  return value ? new Date(`${value}:00-03:00`).toISOString() : null;
}
