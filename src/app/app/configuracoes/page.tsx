import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { getGoogleConnection } from "@/lib/google/connection";
import { disconnectGoogle } from "./actions";

export const metadata: Metadata = { title: "Configurações" };

const MESSAGES: Record<string, { ok: boolean; text: string }> = {
  ok: { ok: true, text: "Conta Google conectada. A pasta CLIENTES foi criada no seu Drive." },
  desconectado: { ok: true, text: "Conta Google desconectada. Seus arquivos continuam no Drive." },
  negado: { ok: false, text: "Você cancelou a autorização no Google." },
  permissoes: {
    ok: false,
    text: "Faltaram permissões. Na tela do Google, marque o acesso ao Drive e à Agenda e tente de novo.",
  },
  invalido: { ok: false, text: "A autorização expirou ou veio de outra sessão. Tente conectar de novo." },
  erro: { ok: false, text: "Não foi possível concluir a conexão com o Google. Tente de novo." },
};

async function Flash({ searchParams }: { searchParams: PageProps<"/app/configuracoes">["searchParams"] }) {
  const { google } = await searchParams;
  const msg = typeof google === "string" ? MESSAGES[google] : undefined;
  if (!msg) return null;
  return (
    <p
      className={`rounded-xl border p-4 text-sm ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}
    >
      {msg.text}
    </p>
  );
}

async function GoogleCard() {
  const conn = await getGoogleConnection();
  const healthy = conn?.status === "connected";

  return (
    <section className="space-y-4 rounded-xl border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg font-semibold">Google Drive e Agenda</h2>
          <p className="text-sm text-muted-foreground">
            Seus vídeos e fotos ficam no seu próprio Drive. A plataforma só acessa as pastas e arquivos que ela criar
            ou que você escolher.
          </p>
        </div>
        {conn && (
          <span
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${healthy ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
          >
            {healthy ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            {healthy ? "Conectado" : conn.status === "revoked" ? "Desconectado" : "Com problema"}
          </span>
        )}
      </div>

      {conn ? (
        <div className="space-y-3 text-sm">
          <p>
            Conta: <strong>{conn.google_email}</strong>
          </p>
          {!healthy && conn.last_error && <p className="text-red-700">{conn.last_error}</p>}
          {conn.root_folder_id && (
            <a
              href={`https://drive.google.com/drive/folders/${conn.root_folder_id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-primary hover:underline"
            >
              Abrir pasta CLIENTES no Drive <ExternalLink className="size-3.5" />
            </a>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <a
              href={`/api/google/connect?email=${encodeURIComponent(conn.google_email)}`}
              className="rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white hover:bg-sunset/90"
            >
              {healthy ? "Reconectar" : "Reconectar agora"}
            </a>
            <form action={disconnectGoogle}>
              <button className="rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted">Desconectar</button>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <a
            href="/api/google/connect"
            className="inline-flex rounded-xl bg-sunset px-4 py-2.5 text-sm font-medium text-white hover:bg-sunset/90"
          >
            Conectar conta Google
          </a>
          <p className="max-w-lg text-xs leading-relaxed text-muted-foreground">
            Se o Google mostrar &ldquo;O Google não verificou este app&rdquo;, clique em <strong>Avançado</strong> e depois em{" "}
            <strong>Acessar cais</strong>. Nossa verificação está em análise pelo Google. Marque as caixas do Drive e da Agenda na tela seguinte.
          </p>
        </div>
      )}
    </section>
  );
}

export default function SettingsPage(props: PageProps<"/app/configuracoes">) {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-3xl font-semibold">Configurações</h1>
      <Suspense>
        <Flash searchParams={props.searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Carregando...</p>}>
        <GoogleCard />
      </Suspense>
    </div>
  );
}
