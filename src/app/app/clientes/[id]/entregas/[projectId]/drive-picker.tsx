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

export function DrivePicker({ projectId, disabled }: { projectId: string; disabled?: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);

  async function open() {
    setStatus("Abrindo o Drive...");
    try {
      const [picker, tokenRes] = await Promise.all([loadPicker(), fetch("/api/google/picker-token")]);
      const json = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(json.error ?? "Conecte o Google em Configurações.");

      const view = new picker.DocsView(picker.ViewId.DOCS);
      view.setIncludeFolders(true);
      view.setSelectFolderEnabled(false);

      const builder = new picker.PickerBuilder();
      builder.addView(view);
      builder.enableFeature(picker.Feature.MULTISELECT_ENABLED);
      builder.setOAuthToken(json.token);
      builder.setDeveloperKey(process.env.NEXT_PUBLIC_GOOGLE_API_KEY);
      builder.setAppId(process.env.NEXT_PUBLIC_GOOGLE_APP_ID);
      builder.setLocale("pt-BR");
      builder.setCallback(async (data: PickerData) => {
        if (data.action === picker.Action.CANCEL) return setStatus(null);
        if (data.action !== picker.Action.PICKED || !data.docs?.length) return;
        setStatus(`Adicionando ${data.docs.length} arquivo(s)...`);
        try {
          await registerPicked(projectId, data.docs.map((d) => d.id));
          setStatus(null);
          router.refresh();
        } catch (e) {
          setStatus(e instanceof Error ? e.message : "Falha ao adicionar.");
        }
      });
      (builder.build() as { setVisible(v: boolean): void }).setVisible(true);
      setStatus(null);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Falha ao abrir o Drive.");
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={open}
        className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
      >
        <FolderSearch className="size-4" /> Escolher do Google Drive
      </button>
      {status && <span className="text-sm text-muted-foreground">{status}</span>}
    </div>
  );
}
