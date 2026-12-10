// Seguro para o navegador (sem node:crypto): usado pelos componentes do portal.

export const naturalCompare = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

/** Nome amigável quando o profissional não definiu título: "Vídeo 01", "Foto 02"... */
export function itemLabel(item: { kind: "image" | "video" | "other" }, index: number) {
  const n = String(index + 1).padStart(2, "0");
  return item.kind === "video" ? `Vídeo ${n}` : item.kind === "image" ? `Foto ${n}` : `Arquivo ${n}`;
}
