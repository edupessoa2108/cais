"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Trash2 } from "lucide-react";
import { uploadCover } from "@/lib/drive-upload";

/** Foto de capa da entrega (fundo do topo no portal). Vai para a pasta da entrega no Google Drive. */
export function ProjectCover({ projectId, cover }: { projectId: string; cover: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const run = (task: () => Promise<void>, done: string) =>
    start(async () => {
      try {
        await task();
        setMsg(done);
        router.refresh();
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Falha ao salvar a capa.");
      }
    });
  const remove = async () => {
    const res = await fetch(`/api/projects/${projectId}/cover`, { method: "DELETE" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Falha ao remover a capa.");
  };

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-white p-3">
      <div className="flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-center text-xs text-muted-foreground">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem direto do Google Drive */}
        {cover ? <img src={cover} alt="Capa da entrega" className="size-full object-cover" /> : "Automática"}
      </div>
      <div className="min-w-0 flex-1 space-y-2 text-sm">
        <p className="font-medium">Capa da entrega</p>
        <p className="text-xs text-muted-foreground">
          Foto no topo da entrega, no portal. Sem uma escolhida, o portal usa o destaque, a primeira foto ou a capa do portal do cliente.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button type="button" disabled={pending} onClick={() => input.current?.click()} className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 hover:bg-muted disabled:opacity-60">
            <ImageUp className="size-3.5" /> {cover ? "Trocar capa" : "Escolher capa"}
          </button>
          {cover && (
            <button type="button" disabled={pending} onClick={() => run(remove, "Capa removida.")} className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 hover:bg-muted disabled:opacity-60">
              <Trash2 className="size-3.5" /> Usar automática
            </button>
          )}
          {pending && <span className="text-muted-foreground">Salvando…</span>}
          {!pending && msg && <span className="text-muted-foreground">{msg}</span>}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const img = e.target.files?.[0];
            e.target.value = "";
            if (img) run(() => uploadCover({ projectId }, img), "Capa atualizada.");
          }}
        />
      </div>
    </div>
  );
}
