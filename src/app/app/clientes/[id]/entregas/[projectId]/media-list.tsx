"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ExternalLink,
  FileVideo,
  GripVertical,
  History,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import { uploadToDrive } from "@/lib/drive-upload";
import {
  CATEGORY_LABEL,
  FEEDBACK_LABEL,
  REVIEW_LABEL,
  REVIEW_STYLE,
  type Chapter,
  type Feedback,
  type MediaCategory,
  type MediaFile,
  type MediaVersion,
  type StoryGroup,
} from "@/lib/types";
import { FORMAT_LABEL } from "@/lib/classify";
import { kindIndex } from "@/lib/portal-labels";
import { PresentationEditor } from "./presentation-editor";
import {
  createChapters,
  deleteChapter,
  deleteMedia,
  markInRevision,
  moveChapter,
  replyFeedback,
  setMediaChapter,
  updateChapter,
  updateMedia,
  type ActionResult,
} from "../actions";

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

type RowProps = {
  file: MediaFile;
  index: number;
  clientId: string;
  projectId: string;
  history: Feedback[];
  versions: MediaVersion[];
  groups: StoryGroup[];
  chapters: Chapter[];
  thumb?: string;
};

// Codecs que nem todo navegador toca: onde falha, o portal só consegue o player do Drive (360p).
const RISKY_CODEC: Record<string, string> = { hevc: "HEVC", prores: "ProRes", av1: "AV1" };

function orientationLabel(f: MediaFile) {
  if (!f.width || !f.height) return null;
  const r = f.width / f.height;
  return r < 0.9 ? "Vertical" : r > 1.1 ? "Horizontal" : "Quadrado";
}

function Row({ file, index, clientId, projectId, history, versions, groups, chapters, thumb }: RowProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const unread = history.filter((h) => !h.read_at).length;
  const [open, setOpen] = useState(unread > 0);
  const [thumbOk, setThumbOk] = useState(true);
  const replaceInput = useRef<HTMLInputElement>(null);
  const Icon = file.mime_type.startsWith("video/") ? FileVideo : ImageIcon;
  const label = `${file.mime_type.startsWith("video/") ? "Vídeo" : "Foto"} ${String(index + 1).padStart(2, "0")}`;
  const orientation = orientationLabel(file);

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
    <li
      // Com o editor aberto, arrastar atrapalharia a seleção de texto nos campos.
      draggable={!open}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/cais-file", file.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3 ${pending ? "opacity-60" : ""}`}
    >
      <GripVertical className="hidden size-4 shrink-0 cursor-grab text-muted-foreground sm:block" aria-hidden />
      <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        {thumb && thumbOk ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária
          <img src={thumb} alt="" loading="lazy" onError={() => setThumbOk(false)} className="size-full object-cover" />
        ) : (
          <Icon className="size-5 text-muted-foreground" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <span className="text-muted-foreground">{label} · </span>
          {file.title || file.name}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {orientation && <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground">{orientation}</span>}
          {file.title && <span className="truncate">{file.name}</span>}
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
          {file.video_codec && RISKY_CODEC[file.video_codec] && (
            <span
              className="flex items-center gap-1 text-amber-700"
              title="Esse formato não toca em todo navegador. Onde não tocar, o cliente vê o player do Google Drive em baixa resolução (360p). Exporte em H.264 (MP4) para o cliente assistir em qualidade máxima em qualquer aparelho."
            >
              <AlertTriangle className="size-3" /> {RISKY_CODEC[file.video_codec]}: exporte em H.264 para tocar em alta em todo aparelho
            </span>
          )}
          {msg && <span className="text-foreground">{msg}</span>}
        </p>
      </div>
      <select
        value={file.chapter_id ?? ""}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            const r = await setMediaChapter(clientId, file.id, e.target.value || null);
            if (r.error) setMsg(r.error);
          })
        }
        className="h-8 max-w-44 rounded-lg border bg-white px-2 text-xs"
        aria-label="Capítulo"
      >
        <option value="">Sem capítulo</option>
        {chapters.map((c, i) => (
          <option key={c.id} value={c.id}>
            Cap. {String(i + 1).padStart(2, "0")} — {c.title}
          </option>
        ))}
      </select>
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
          title="Título, legenda, ordem, capa e histórico"
          onClick={() => setOpen(!open)}
          className="relative flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs hover:bg-muted"
          aria-expanded={open}
        >
          <History className="size-4" /> <span className="hidden sm:inline">Editar</span>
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

type ListProps = {
  files: MediaFile[];
  clientId: string;
  projectId: string;
  feedbacks: Feedback[];
  versions: MediaVersion[];
  groups: StoryGroup[];
  chapters: Chapter[];
  thumbs: Record<string, string>;
};

function ChapterHeader({ chapter, index, total, clientId, projectId }: { chapter: Chapter; index: number; total: number; clientId: string; projectId: string }) {
  const [state, action, saving] = useActionState(updateChapter.bind(null, clientId, chapter.id), null);
  const [pending, start] = useTransition();
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-petroleo px-2.5 py-1 text-xs font-semibold text-white">Capítulo {String(index + 1).padStart(2, "0")}</span>
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={chapter.title}
          aria-label="Título do capítulo"
          className="h-9 min-w-0 flex-1 rounded-lg border bg-white px-3 text-sm font-medium"
        />
        <div className="flex items-center gap-1">
          <button type="button" disabled={pending || index === 0} title="Subir capítulo" onClick={() => start(() => moveChapter(clientId, projectId, chapter.id, -1))} className="rounded-lg border p-2 disabled:opacity-40">
            <ArrowUp className="size-3.5" />
          </button>
          <button type="button" disabled={pending || index === total - 1} title="Descer capítulo" onClick={() => start(() => moveChapter(clientId, projectId, chapter.id, 1))} className="rounded-lg border p-2 disabled:opacity-40">
            <ArrowDown className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={pending}
            title="Excluir capítulo (os materiais voltam para Sem capítulo)"
            onClick={() => start(async () => void (await deleteChapter(clientId, chapter.id)))}
            className="rounded-lg border p-2 text-destructive hover:bg-red-50"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="description"
          maxLength={2000}
          defaultValue={chapter.description ?? ""}
          placeholder="Descrição do capítulo (opcional)"
          aria-label="Descrição do capítulo"
          className="h-9 min-w-0 flex-1 rounded-lg border bg-white px-3 text-sm"
        />
        <button disabled={saving} className="h-9 rounded-lg bg-petroleo px-3 text-xs font-medium text-white disabled:opacity-60">
          {saving ? "Salvando..." : "Salvar"}
        </button>
        {state && <span className={`text-xs ${state.error ? "text-destructive" : "text-success"}`}>{state.error ?? state.ok}</span>}
      </div>
    </form>
  );
}

/** Área que recebe materiais arrastados (o seletor "Capítulo" de cada item faz o mesmo no celular). */
function DropZone({ clientId, chapterId, children, highlight }: { clientId: string; chapterId: string | null; children: React.ReactNode; highlight?: boolean }) {
  const [over, setOver] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("text/cais-file")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = e.dataTransfer.getData("text/cais-file");
        if (id) start(async () => void (await setMediaChapter(clientId, id, chapterId)));
      }}
      className={`space-y-3 rounded-2xl border p-3 transition sm:p-4 ${over ? "border-sunset bg-sunset/5" : highlight ? "border-dashed bg-muted/40" : "bg-muted/20"} ${pending ? "opacity-60" : ""}`}
    >
      {children}
    </div>
  );
}

const SUGGESTED = ["Introdução", "Desenvolvimento", "Resultado final"];

function NewChapter({ clientId, projectId, empty }: { clientId: string; projectId: string; empty: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<ActionResult | null>(null);
  const [title, setTitle] = useState("");
  const create = (titles: string[]) =>
    start(async () => {
      const r = await createChapters(clientId, projectId, titles);
      setMsg(r);
      if (!r.error) setTitle("");
    });
  return (
    <div className="space-y-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) create([title.trim()]);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="Nome do novo capítulo (ex: Bastidores)"
          aria-label="Nome do novo capítulo"
          className="h-10 min-w-0 flex-1 rounded-lg border bg-white px-3 text-sm"
        />
        <button disabled={pending || !title.trim()} className="flex items-center gap-1.5 rounded-lg bg-petroleo px-4 text-sm font-medium text-white disabled:opacity-50">
          <Plus className="size-4" /> Criar capítulo
        </button>
      </form>
      {empty && (
        <button type="button" disabled={pending} onClick={() => create(SUGGESTED)} className="text-sm text-primary underline-offset-4 hover:underline">
          Começar com a estrutura sugerida: {SUGGESTED.join(" · ")}
        </button>
      )}
      {msg && <p className={`text-xs ${msg.error ? "text-destructive" : "text-success"}`}>{msg.error ?? msg.ok}</p>}
    </div>
  );
}

export function MediaList({ files, clientId, projectId, feedbacks, versions, groups, chapters, thumbs }: ListProps) {
  const rows = (list: MediaFile[]) => (
    <ul className="space-y-2">
      {list.map((f, i) => (
        <Row
          key={f.id}
          file={f}
          index={kindIndex(
            list.map((x) => ({ kind: x.mime_type.split("/")[0] })),
            i,
          )}
          clientId={clientId}
          projectId={projectId}
          history={feedbacks.filter((h) => h.file_id === f.id)}
          versions={versions.filter((v) => v.file_id === f.id)}
          groups={groups}
          chapters={chapters}
          thumb={thumbs[f.id]}
        />
      ))}
    </ul>
  );
  const loose = files.filter((f) => !f.chapter_id || !chapters.some((c) => c.id === f.chapter_id));

  return (
    <div className="space-y-4">
      <NewChapter clientId={clientId} projectId={projectId} empty={!chapters.length} />
      {chapters.map((c, i) => {
        const list = files.filter((f) => f.chapter_id === c.id);
        return (
          <DropZone key={c.id} clientId={clientId} chapterId={c.id}>
            <ChapterHeader chapter={c} index={i} total={chapters.length} clientId={clientId} projectId={projectId} />
            {list.length ? (
              rows(list)
            ) : (
              <p className="rounded-xl border border-dashed bg-white p-4 text-center text-sm text-muted-foreground">
                Arraste materiais para cá ou escolha este capítulo no seletor de cada material.
              </p>
            )}
          </DropZone>
        );
      })}
      {(loose.length > 0 || !chapters.length) && (
        <DropZone clientId={clientId} chapterId={null} highlight={chapters.length > 0}>
          <p className="text-sm font-medium">
            {chapters.length ? "Sem capítulo" : "Materiais da entrega"}
            {chapters.length > 0 && <span className="font-normal text-muted-foreground"> — aparecem no fim, em “Outros materiais”</span>}
          </p>
          {loose.length ? rows(loose) : <p className="text-sm text-muted-foreground">Nenhum arquivo nesta entrega ainda. Adicione na etapa 2.</p>}
        </DropZone>
      )}
    </div>
  );
}
