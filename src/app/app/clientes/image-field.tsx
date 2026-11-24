"use client";

import { useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { brandingUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

type Props = {
  name: "logo_path" | "cover_path";
  label: string;
  defaultPath: string | null;
  className?: string;
};

// Envia a imagem direto do navegador para o Supabase Storage e guarda só o caminho no formulário.
export function ImageField({ name, label, defaultPath, className }: Props) {
  const [path, setPath] = useState(defaultPath ?? "");
  const [uploading, setUploading] = useState(false);
  const url = brandingUrl(path || null);

  async function onFile(file: File) {
    if (!TYPES.includes(file.type)) return toast.error("Use PNG, JPG, WEBP ou SVG.");
    if (file.size > MAX_BYTES) return toast.error("A imagem deve ter até 5 MB.");

    setUploading(true);
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const uid = auth?.claims?.sub;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
    const newPath = `${uid}/${crypto.randomUUID()}.${ext}`;

    const { error } = await supabase.storage.from("branding").upload(newPath, file, {
      contentType: file.type,
      cacheControl: "31536000",
    });
    setUploading(false);
    if (error || !uid) return toast.error("Falha no envio da imagem.");
    setPath(newPath);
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
