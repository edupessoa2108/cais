"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { uploadToDrive } from "@/lib/drive-upload";
import { CATEGORY_LABEL, type MediaCategory } from "@/lib/types";
import { DrivePicker } from "./drive-picker";

type Item = { name: string; progress: number; error?: string; done?: boolean };

export function Uploader({ projectId }: { projectId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<MediaCategory | "auto">("auto");
  const [items, setItems] = useState<Item[]>([]);
  const busy = items.some((i) => !i.done && !i.error);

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
        await uploadToDrive({ file, projectId, category: cat, onProgress: (p) => update({ progress: p }) });
        update({ done: true, progress: 1 });
      } catch (e) {
        update({ error: e instanceof Error ? e.message : "Falha no upload." });
      }
    }
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <section className="space-y-4 rounded-xl border bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm">
          Categoria{" "}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MediaCategory | "auto")}
            className="ml-1 h-9 rounded-lg border bg-white px-2 text-sm"
          >
            <option value="auto">Automática</option>
            {Object.entries(CATEGORY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="flex items-center gap-2 rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white hover:bg-sunset/90 disabled:opacity-50"
        >
          <Upload className="size-4" /> Enviar do computador ou celular
        </button>
        <DrivePicker projectId={projectId} disabled={busy} />
        <input
          ref={input}
          type="file"
          multiple
          accept="video/*,image/*"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="space-y-1 text-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate">{it.name}</span>
                <span className={it.error ? "text-destructive" : "text-muted-foreground"}>
                  {it.error ?? (it.done ? "Enviado" : `${Math.round(it.progress * 100)}%`)}
                </span>
              </div>
              {!it.error && (
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-sunset transition-all" style={{ width: `${it.progress * 100}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        Os arquivos vão direto para o seu Google Drive, na pasta desta entrega. Mantenha esta página aberta até terminar.
      </p>
    </section>
  );
}
