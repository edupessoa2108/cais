"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderSearch } from "lucide-react";
import { registerPicked } from "@/lib/drive-upload";

// Tipos mínimos do Google Picker (carregado por script).
type PickerDoc = { id: string };
type PickerData = { action: string; docs?: PickerDoc[] };
type PickerApi = {
  DocsView: new (viewId?: string) => { setIncludeFolders(v: boolean): unknown; setSelectFolderEnabled(v: boolean): unknown };
  PickerBuilder: new () => Record<string, (...a: unknown[]) => unknown>;
  ViewId: { DOCS: string };
  Feature: { MULTISELECT_ENABLED: string };
  Action: { PICKED: string; CANCEL: string };
};
declare global {
  interface Window {
    gapi?: { load(name: string, cb: () => void): void };
    google?: { picker: PickerApi };
  }
}

let loading: Promise<PickerApi> | null = null;
function loadPicker() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://apis.google.com/js/api.js";
    s.onload = () => window.gapi!.load("picker", () => resolve(window.google!.picker));
    s.onerror = () => {
      loading = null;
      reject(new Error("Não foi possível carregar o Google Picker."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

type Status = { kind: "info" | "error" | "ok"; text: string } | null;

/**
 * Escolher arquivos do Google Drive sem baixar e reenviar.
 * Escopo mínimo (drive.file): o app só acessa os arquivos que a pessoa escolhe aqui.
 */
export function DrivePicker({ projectId, chapterId, disabled }: { projectId: string; chapterId?: string | null; disabled?: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(null);

  async function open() {
    setStatus({ kind: "info", text: "Abrindo o Google Drive..." });
    try {
      const [picker, tokenRes] = await Promise.all([loadPicker(), fetch("/api/google/picker-token")]);
      const json = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok) throw new Error(json.error ?? "Conecte sua conta Google em Configurações.");

      const view = new picker.DocsView(picker.ViewId.DOCS);
      view.setIncludeFolders(true);
      view.setSelectFolderEnabled(false);

      const builder = new picker.PickerBuilder();
      builder.addView(view);
      builder.enableFeature(picker.Feature.MULTISELECT_ENABLED);
      builder.setOAuthToken(json.token);
      if (process.env.NEXT_PUBLIC_GOOGLE_API_KEY) builder.setDeveloperKey(process.env.NEXT_PUBLIC_GOOGLE_API_KEY);
      builder.setAppId(process.env.NEXT_PUBLIC_GOOGLE_APP_ID);
      // Origem explícita: a chave é validada pelo domínio do site.
      builder.setOrigin(window.location.origin);
      builder.setLocale("pt-BR");
      builder.setTitle("Escolha os vídeos e fotos desta entrega");
      builder.setCallback(async (data: PickerData) => {
        if (data.action === picker.Action.CANCEL) return setStatus(null);
        if (data.action !== picker.Action.PICKED || !data.docs?.length) return;
        setStatus({ kind: "info", text: `Adicionando ${data.docs.length} arquivo(s)...` });
        try {
          await registerPicked(projectId, data.docs.map((d) => d.id), chapterId);
          setStatus({ kind: "ok", text: `${data.docs.length} arquivo(s) adicionados do Drive.` });
          router.refresh();
        } catch (e) {
          setStatus({ kind: "error", text: e instanceof Error ? e.message : "Falha ao adicionar." });
        }
      });
      (builder.build() as { setVisible(v: boolean): void }).setVisible(true);
      setStatus(null);
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : "Falha ao abrir o Google Drive." });
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled}
        onClick={open}
        className="flex w-full flex-col items-start gap-1 rounded-xl border p-4 text-left transition hover:bg-muted disabled:opacity-50"
      >
        <span className="flex items-center gap-2 font-medium">
          <FolderSearch className="size-4" /> Escolher do Google Drive
        </span>
        <span className="text-xs text-muted-foreground">Arquivos que já estão no seu Drive. Nada é copiado: o cliente assiste direto do original.</span>
      </button>
      {status && (
        <p role="status" className={`text-sm ${status.kind === "error" ? "text-destructive" : status.kind === "ok" ? "text-success" : "text-muted-foreground"}`}>
          {status.text}
        </p>
      )}
    </div>
  );
}
