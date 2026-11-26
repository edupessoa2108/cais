"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Eye, EyeOff, ExternalLink, FileVideo, History, Image as ImageIcon, Trash2, Upload, Wrench } from "lucide-react";
import { uploadToDrive } from "@/lib/drive-upload";
import {
  CATEGORY_LABEL,
  FEEDBACK_LABEL,
  REVIEW_LABEL,
  REVIEW_STYLE,
  type Feedback,
  type MediaCategory,
  type MediaFile,
  type MediaVersion,
  type StoryGroup,
} from "@/lib/types";
import { FORMAT_LABEL } from "@/lib/classify";
import { PresentationEditor } from "./presentation-editor";
import { deleteMedia, markInRevision, replyFeedback, updateMedia } from "../actions";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

function HistoryPanel({ clientId, file, history, versions }: { clientId: string; file: MediaFile; history: Feedback[]; versions: MediaVersion[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="w-full space-y-3 rounded-lg bg-muted/50 p-3 text-sm">
      {history.length ? (
        <ol className="space-y-2">
          {history.map((h) => (
            <li key={h.id} className={`rounded-lg p-2 ${h.author_role === "owner" ? "bg-sky-50" : "bg-white"} ${!h.read_at ? "ring-1 ring-sunset" : ""}`}>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{h.author_role === "owner" ? "Você" : h.author_name || "Cliente"}</strong> ·{" "}
                {FEEDBACK_LABEL[h.kind]} · v{h.version} · {fmt(h.created_at)}
              </p>
              {h.message && <p className="mt-1 whitespace-pre-line">{h.message}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">Nenhuma interação ainda.</p>
      )}
      {versions.length > 0 && (
        <ul className="space-y-1 text-xs">
          {versions.map((v) => (
            <li key={v.id} className="text-muted-foreground">
              Versão {v.version}: {v.name} ({fmt(v.created_at)}) — continua no seu Drive
            </li>
          ))}
        </ul>
      )}
      <form
        action={(fd) =>
          start(async () => {
            const r = await replyFeedback(clientId, file.id, fd);
            setError(r.error ?? null);
          })
        }
        className="flex gap-2"
      >
        <input name="message" required maxLength={5000} placeholder="Responder ao cliente..." className="h-9 min-w-0 flex-1 rounded-lg border bg-white px-3" />
        <button disabled={pending} className="rounded-lg bg-petroleo px-3 text-xs font-medium text-white disabled:opacity-60">
          Responder
        </button>
      </form>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v.toFixed(u ? 1 : 0)} ${units[u]}`;
}

type RowProps = { file: MediaFile; clientId: string; projectId: string; history: Feedback[]; versions: MediaVersion[]; groups: StoryGroup[] };

function Row({ file, clientId, projectId, history, versions, groups }: RowProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const unread = history.filter((h) => !h.read_at).length;
  const [open, setOpen] = useState(unread > 0);
  const replaceInput = useRef<HTMLInputElement>(null);
  const Icon = file.mime_type.startsWith("video/") ? FileVideo : ImageIcon;

  async function replace(f: File | undefined) {
    if (!f) return;
    try {
      await uploadToDrive({
        file: f,
        projectId,
        category: file.category,
        versionOf: file.id,
        onProgress: (p) => setMsg(`Enviando nova versão... ${Math.round(p * 100)}%`),
      });
      setMsg(null);
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Falha ao enviar a nova versão.");
    }
  }

  return (
    <li className={`flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3 ${pending ? "opacity-60" : ""}`}>
      <Icon className="size-5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{file.name}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className={`rounded-full px-2 py-0.5 font-medium ${REVIEW_STYLE[file.review_status]}`}>{REVIEW_LABEL[file.review_status]}</span>
          <span className="rounded-full bg-muted px-2 py-0.5">
            {FORMAT_LABEL[file.manual_format ?? file.auto_format]}
            {file.featured ? " ★" : ""}
          </span>
          {file.version > 1 && <span>v{file.version}</span>}
          <span>{formatSize(file.size_bytes)}</span>
          <span>{file.source === "upload" ? "Enviado pela plataforma" : "Escolhido do Drive"}</span>
          {file.status === "missing" && (
            <span className="flex items-center gap-1 text-red-700">
              <AlertTriangle className="size-3" /> Não encontrado no Drive
            </span>
          )}
          {msg && <span className="text-foreground">{msg}</span>}
        </p>
      </div>
      <select
        value={file.category}
        disabled={pending}
        onChange={(e) => start(() => updateMedia(clientId, file.id, { category: e.target.value as MediaCategory }))}
        className="h-8 rounded-lg border bg-white px-2 text-xs"
        aria-label="Categoria"
      >
        {Object.entries(CATEGORY_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-1">
        <button
          type="button"
          title={file.visible ? "Ocultar do portal" : "Mostrar no portal"}
          onClick={() => start(() => updateMedia(clientId, file.id, { visible: !file.visible }))}
          className="rounded-lg p-2 hover:bg-muted"
        >
          {file.visible ? <Eye className="size-4" /> : <EyeOff className="size-4 text-muted-foreground" />}
        </button>
        <a
          href={`https://drive.google.com/file/d/${file.drive_file_id}/view`}
          target="_blank"
          rel="noreferrer"
          title="Abrir no Drive"
          className="rounded-lg p-2 hover:bg-muted"
        >
          <ExternalLink className="size-4" />
        </a>
        <button
          type="button"
          title={`Histórico${unread ? ` (${unread} novo)` : ""}`}
          onClick={() => setOpen(!open)}
          className="relative rounded-lg p-2 hover:bg-muted"
        >
          <History className="size-4" />
          {unread > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-sunset" />}
        </button>
        {file.review_status === "changes_requested" && (
          <button type="button" title="Marcar como em revisão" onClick={() => start(() => markInRevision(clientId, file.id))} className="rounded-lg p-2 hover:bg-muted">
            <Wrench className="size-4" />
          </button>
        )}
        <button type="button" title="Enviar nova versão (a anterior fica no Drive)" onClick={() => replaceInput.current?.click()} className="rounded-lg p-2 hover:bg-muted">
          <Upload className="size-4" />
        </button>
        <input ref={replaceInput} type="file" accept="video/*,image/*" className="hidden" onChange={(e) => replace(e.target.files?.[0])} />
        <button
          type="button"
          title={file.source === "upload" ? "Remover (vai para a lixeira do Drive)" : "Remover da entrega (fica no seu Drive)"}
          onClick={() =>
            start(async () => {
              const r = await deleteMedia(clientId, file.id);
              if (r.error) setMsg(r.error);
            })
          }
          className="rounded-lg p-2 text-destructive hover:bg-red-50"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {open && (
        <div className="w-full space-y-2">
          <PresentationEditor file={file} clientId={clientId} projectId={projectId} groups={groups} />
          <HistoryPanel clientId={clientId} file={file} history={history} versions={versions} />
        </div>
      )}
    </li>
  );
}

export function MediaList({
  files,
  clientId,
  projectId,
  feedbacks,
  versions,
  groups,
}: {
  files: MediaFile[];
  clientId: string;
  projectId: string;
  feedbacks: Feedback[];
  versions: MediaVersion[];
  groups: StoryGroup[];
}) {
  if (!files.length) {
    return <p className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">Nenhum arquivo nesta entrega ainda.</p>;
  }
  return (
    <ul className="space-y-2">
      {files.map((f) => (
        <Row
          key={f.id}
          file={f}
          clientId={clientId}
          projectId={projectId}
          history={feedbacks.filter((h) => h.file_id === f.id)}
          versions={versions.filter((v) => v.file_id === f.id)}
          groups={groups}
        />
      ))}
    </ul>
  );
}
