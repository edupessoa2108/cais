"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Upload } from "lucide-react";
import { uploadToDrive } from "@/lib/drive-upload";
import { CATEGORY_LABEL, type Chapter, type MediaCategory } from "@/lib/types";
import { DrivePicker } from "./drive-picker";

type Item = { name: string; progress: number; error?: string; done?: boolean };

export function Uploader({ projectId, chapters }: { projectId: string; chapters: Chapter[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<MediaCategory | "auto">("auto");
  const [chapterId, setChapterId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const busy = items.some((i) => !i.done && !i.error);
  const finished = items.length > 0 && !busy;
  const okCount = items.filter((i) => i.done).length;

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files);
    setItems(list.map((f) => ({ name: f.name, progress: 0 })));

    // Um por vez: evita saturar a conexão do celular.
    for (const [i, file] of list.entries()) {
      const update = (patch: Partial<Item>) =>
        setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
      try {
        const cat: MediaCategory =
          category !== "auto" ? category : file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "photo" : "other";
        await uploadToDrive({ file, projectId, category: cat, chapterId: chapterId || null, onProgress: (p) => update({ progress: p }) });
        update({ done: true, progress: 1 });
      } catch (e) {
        update({ error: e instanceof Error ? e.message : "Falha no upload." });
      }
    }
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Adicionar no capítulo</span>
          <select value={chapterId} onChange={(e) => setChapterId(e.target.value)} className="h-10 w-full rounded-lg border bg-white px-3">
            <option value="">Sem capítulo (organizo depois)</option>
            {chapters.map((c, i) => (
              <option key={c.id} value={c.id}>
                Capítulo {String(i + 1).padStart(2, "0")} — {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Tipo de material</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as MediaCategory | "auto")} className="h-10 w-full rounded-lg border bg-white px-3">
            <option value="auto">Detectar automaticamente</option>
            {Object.entries(CATEGORY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="flex flex-col items-start gap-1 rounded-xl bg-sunset p-4 text-left text-white transition hover:bg-sunset/90 disabled:opacity-50"
        >
          <span className="flex items-center gap-2 font-medium">
            <Upload className="size-4" /> Enviar do computador ou celular
          </span>
          <span className="text-xs text-white/85">Vídeos e fotos. Vários de uma vez. Eles vão para a pasta desta entrega no seu Drive.</span>
        </button>
        <DrivePicker projectId={projectId} chapterId={chapterId || null} disabled={busy} />
        <input ref={input} type="file" multiple accept="video/*,image/*" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {items.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {items.map((it, i) => (
            <li key={i} className="space-y-1 text-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate">{it.name}</span>
                <span className={it.error ? "text-destructive" : it.done ? "text-success" : "text-muted-foreground"}>
                  {it.error ?? (it.done ? "Enviado" : `${Math.round(it.progress * 100)}%`)}
                </span>
              </div>
              {!it.error && (
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full transition-all ${it.done ? "bg-success" : "bg-sunset"}`} style={{ width: `${it.progress * 100}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {finished && okCount > 0 && (
        <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="size-4" /> {okCount} arquivo(s) adicionados. Organize-os na etapa 3.
        </p>
      )}
      <p className="text-xs text-muted-foreground">Mantenha esta página aberta até o envio terminar.</p>
    </div>
  );
}
