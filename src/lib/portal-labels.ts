// Seguro para o navegador (sem node:crypto): usado pelos componentes do portal.

export const naturalCompare = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

/** Posição do item entre os do mesmo tipo (fotos e vídeos são numerados separadamente). */
export function kindIndex<T extends { kind: string }>(list: T[], i: number) {
  return list.slice(0, i).filter((x) => x.kind === list[i].kind).length;
}

/** Nome amigável quando o profissional não definiu título: "Vídeo 01", "Foto 02"... */
export function itemLabel(item: { kind: "image" | "video" | "other" }, index: number) {
  const n = String(index + 1).padStart(2, "0");
  return item.kind === "video" ? `Vídeo ${n}` : item.kind === "image" ? `Foto ${n}` : `Arquivo ${n}`;
}
