/**
 * Descobre o codec de vídeo lendo só o cabeçalho do arquivo no Drive (sem baixar o vídeo).
 * MP4/MOV: o tipo da amostra fica na caixa "stsd" (no início ou no fim do arquivo).
 * WebM/MKV: o CodecID fica no começo. Retorna null quando não dá para saber.
 */
const MP4: Record<string, string> = {
  avc1: "h264", avc3: "h264", hvc1: "hevc", hev1: "hevc", dvh1: "hevc", dvhe: "hevc",
  av01: "av1", vp09: "vp9", vp08: "vp8", mp4v: "mpeg4",
  apch: "prores", apcn: "prores", apcs: "prores", apco: "prores", ap4h: "prores", ap4x: "prores",
};
const MKV: [string, string][] = [
  ["V_MPEGH/ISO/HEVC", "hevc"], ["V_MPEG4/ISO/AVC", "h264"], ["V_AV1", "av1"], ["V_VP9", "vp9"], ["V_VP8", "vp8"],
];

function find(buf: string) {
  for (let i = buf.indexOf("stsd"); i >= 0; i = buf.indexOf("stsd", i + 4)) {
    const codec = MP4[buf.slice(i + 16, i + 20)];
    if (codec) return codec;
  }
  return MKV.find(([id]) => buf.includes(id))?.[1] ?? null;
}

async function range(token: string, driveId: string, bytes: string) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}?alt=media`, {
    headers: { authorization: `Bearer ${token}`, range: `bytes=${bytes}` },
    cache: "no-store",
  });
  if (!res.ok) return "";
  return Buffer.from(await res.arrayBuffer()).toString("latin1");
}

export async function probeVideoCodec(token: string, driveId: string, size: number | null) {
  try {
    const head = await range(token, driveId, "0-262143");
    const fromHead = find(head);
    if (fromHead || !size || size <= 262144) return fromHead;
    return find(await range(token, driveId, `-${Math.min(size - 262144, 4_194_304)}`));
  } catch {
    return null;
  }
}
