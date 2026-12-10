"use client";

import { useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { brandingUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

type Props = {
  name: "logo_path" | "cover_path";
  label: string;
  defaultPath: string | null;
  className?: string;
};

// A imagem vai para o Google Drive do profissional (pasta "Identidade visual"); o formulário guarda só a referência.
export function ImageField({ name, label, defaultPath, className }: Props) {
  const [path, setPath] = useState(defaultPath ?? "");
  const [uploading, setUploading] = useState(false);
  const url = brandingUrl(path || null);

  async function onFile(file: File) {
    if (!TYPES.includes(file.type)) return toast.error("Use PNG, JPG ou WEBP.");
    if (file.size > MAX_BYTES) return toast.error("A imagem deve ter até 5 MB.");

    setUploading(true);
    try {
      const res = await fetch(`/api/branding?kind=${name === "logo_path" ? "logo" : "capa"}`, {
        method: "POST",
        headers: { "content-type": file.type },
        body: file,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Falha no envio da imagem.");
      setPath(json.path);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no envio da imagem. Verifique a conexão com o Google em Configurações.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <input type="hidden" name={name} value={path} />
      <label
        className={cn(
          "relative flex cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed bg-white text-muted-foreground hover:border-primary",
          className,
        )}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia local do upload
          <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
        ) : uploading ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <ImagePlus className="size-5" />
        )}
        <input
          type="file"
          accept={TYPES.join(",")}
          className="sr-only"
          disabled={uploading}
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
        {url && (
          <button
            type="button"
            aria-label={`Remover ${label.toLowerCase()}`}
            onClick={(e) => {
              e.preventDefault();
              setPath("");
            }}
            className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
          >
            <X className="size-3" />
          </button>
        )}
      </label>
    </div>
  );
}
