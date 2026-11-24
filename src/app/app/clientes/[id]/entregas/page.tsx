import { FolderOpen } from "lucide-react";

export default function ClientDeliveriesPage() {
  return (
    <div className="rounded-xl border border-dashed bg-white p-12 text-center">
      <FolderOpen className="mx-auto mb-3 size-8 text-muted-foreground" />
      <p className="font-heading text-lg font-semibold">Entregas chegam na Fase 3</p>
      <p className="text-sm text-muted-foreground">Pastas, upload de vídeos e o portal do cliente.</p>
    </div>
  );
}
