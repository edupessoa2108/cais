// Datas no fuso de Brasília (sem horário de verão desde 2019: UTC-3 fixo).
const TZ = "America/Sao_Paulo";

/** "AAAA-MM-DD" do instante, no fuso de Brasília. */
export const dayKey = (d: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));
export const todayKey = () => dayKey(new Date());

export const daysAgoIso = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export const startOfDayIso =(key: string) => new Date(`${key}T00:00:00-03:00`).toISOString();

export function addDays(key: string, n: number) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo. */
export const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay();

export function monthGrid(key: string) {
  const first = `${key.slice(0, 7)}-01`;
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const dayLabel = (key: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...opts }).format(new Date(`${key}T12:00:00Z`));

/** Valor para <input type="time"> em Brasília. */
export const timeInput = (iso: string) => timeLabel(iso);

/** Combina "AAAA-MM-DD" + "HH:MM" (Brasília) em ISO. */
export const combine = (key: string, time: string) => new Date(`${key}T${time}:00-03:00`).toISOString();
