"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ImageUp, Star } from "lucide-react";
import { FORMAT_LABEL } from "@/lib/classify";
import { uploadCover } from "@/lib/drive-upload";
import type { MediaFile, PresentationFormat, StoryGroup } from "@/lib/types";
import { moveMedia, setGroupCover, updatePresentation } from "../actions";

/** Ajustes de apresentação de um arquivo no portal (sobre a sugestão automática). */
export function PresentationEditor({ file, clientId, projectId, groups }: { file: MediaFile; clientId: string; projectId: string; groups: StoryGroup[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const effective = file.manual_format ?? file.auto_format;
  const save = (patch: Parameters<typeof updatePresentation>[2]) =>
    start(async () => {
      const r = await updatePresentation(clientId, file.id, patch);
      setMsg(r.error ?? "Salvo.");
    });

  return (
    <div className="space-y-3 rounded-lg border bg-white p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          <span className="font-medium">Formato no portal</span>
          <select
            value={file.manual_format ?? ""}
            disabled={pending}
            onChange={(e) => save({ manual_format: (e.target.value || null) as PresentationFormat | null })}
            className="h-8 rounded-lg border bg-white px-2 text-xs"
          >
            <option value="">Automático: {FORMAT_LABEL[file.auto_format]}</option>
            {(Object.keys(FORMAT_LABEL) as PresentationFormat[]).map((f) => (
              <option key={f} value={f}>
                {FORMAT_LABEL[f]}
              </option>
            ))}
          </select>
        </label>
        {!file.manual_format && !file.auto_confident && <span className="text-xs text-amber-700">Sugestão incerta: confira</span>}
        {file.width && file.height && (
          <span className="text-xs text-muted-foreground">
            {file.width}×{file.height}
            {file.duration_ms ? ` · ${Math.round(file.duration_ms / 1000)} s` : ""}
          </span>
        )}
      </div>

      <form
        action={(fd) => save({ title: String(fd.get("title") ?? ""), caption: String(fd.get("caption") ?? "") })}
        className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]"
      >
        <input name="title" maxLength={200} defaultValue={file.title ?? ""} placeholder="Título (opcional)" className="h-8 rounded-lg border px-2 text-xs" />
        <input name="caption" maxLength={2000} defaultValue={file.caption ?? ""} placeholder="Legenda (opcional)" className="h-8 rounded-lg border px-2 text-xs" />
        <button disabled={pending} className="h-8 rounded-lg bg-petroleo px-3 text-xs font-medium text-white disabled:opacity-60">
          Salvar texto
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button type="button" onClick={() => save({ featured: !file.featured })} className={`flex items-center gap-1 rounded-lg border px-2 py-1 ${file.featured ? "border-amber-300 bg-amber-50 text-amber-800" : ""}`}>
          <Star className={`size-3.5 ${file.featured ? "fill-amber-500 text-amber-500" : ""}`} /> {file.featured ? "Em destaque" : "Destacar"}
        </button>
        <button type="button" onClick={() => coverInput.current?.click()} className="flex items-center gap-1 rounded-lg border px-2 py-1">
          <ImageUp className="size-3.5" /> {file.cover_drive_id ? "Trocar capa" : "Escolher capa"}
        </button>
        <input
          ref={coverInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const img = e.target.files?.[0];
            if (img) start(async () => setMsg(await uploadCover({ fileId: file.id }, img).then(() => "Capa atualizada.", (err: Error) => err.message)));
          }}
        />
        <button type="button" title="Subir na ordem" onClick={() => start(() => moveMedia(clientId, projectId, file.id, -1))} className="rounded-lg border p-1">
          <ArrowUp className="size-3.5" />
        </button>
        <button type="button" title="Descer na ordem" onClick={() => start(() => moveMedia(clientId, projectId, file.id, 1))} className="rounded-lg border p-1">
          <ArrowDown className="size-3.5" />
        </button>
        {effective === "story" && groups.length > 0 && (
          <>
            <select
              value={file.story_group_id ?? ""}
              onChange={(e) => save({ story_group_id: e.target.value || null })}
              className="h-7 rounded-lg border bg-white px-2"
              aria-label="Grupo de Stories"
            >
              <option value="">Sem grupo</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  Stories: {g.title}
                </option>
              ))}
            </select>
            {file.story_group_id && (
              <button type="button" onClick={() => start(() => setGroupCover(clientId, file.story_group_id!, file.id))} className="rounded-lg border px-2 py-1">
                Usar como capa do grupo
              </button>
            )}
          </>
        )}
        {msg && <span className="text-muted-foreground">{msg}</span>}
      </div>
    </div>
  );
}
