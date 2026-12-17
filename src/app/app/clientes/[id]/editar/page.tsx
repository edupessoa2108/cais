import { Suspense } from "react";
import { getClient } from "@/lib/data";
import { deleteClientAction, updateClientAction } from "../../actions";
import { ClientForm } from "../../client-form";
import { DeleteClientButton } from "./delete-button";

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client } = await getClient(id);

  return (
    <div className="mx-auto max-w-2xl space-y-10 rounded-xl border bg-white p-4 sm:p-8">
      <ClientForm action={updateClientAction.bind(null, id)} client={client} />
      <div className="space-y-2 border-t pt-6">
        <h2 className="text-sm font-semibold text-destructive">Zona de perigo</h2>
        <p className="text-sm text-muted-foreground">
          Excluir o cliente apaga checklist, anotações, prazos e entregas da cais e fecha os links dos arquivos. Os arquivos continuam no seu
          Drive. Não dá para desfazer.
        </p>
        <DeleteClientButton action={deleteClientAction.bind(null, id)} />
      </div>
    </div>
  );
}

export default function EditClientPage({ params }: PageProps<"/app/clientes/[id]/editar">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <Edit params={params} />
    </Suspense>
  );
}
