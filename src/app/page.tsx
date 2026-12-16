import type { Metadata } from "next";
import Link from "next/link";
import { Check, Download, FolderLock, MessageSquareText, Play } from "lucide-react";
import { Logo } from "@/components/logo";
import { PLANS as BILLING_PLANS, GUARANTEE_DAYS, formatPrice } from "@/lib/billing/plans";

export const metadata: Metadata = {
  title: { absolute: "cais · Gestão de clientes e entrega de vídeos e fotos para videomakers e fotógrafos" },
  description:
    "cais é um aplicativo web para videomakers e fotógrafos: organiza clientes, agenda e tarefas e entrega vídeos e fotos num portal privado. Os arquivos continuam no Google Drive do profissional.",
};

const PLANS = (["profissional", "estudio"] as const).map((id) => ({ ...BILLING_PLANS[id], featured: id === "profissional" }));

const FLOW = [
  ["Agende", "A captação entra na sua Google Agenda, com cliente e projeto já ligados."],
  ["Organize", "Tarefas com checklist e prazos para cada entrega, sem planilha paralela."],
  ["Envie", "Os arquivos sobem direto para o seu Google Drive, na pasta do cliente."],
  ["Entregue", "O cliente recebe um link privado e vê tudo como num perfil de rede social."],
  ["Aprove", "Ele comenta, pede ajuste ou aprova cada arquivo. Você recebe o aviso na hora."],
];

const FAQ = [
  ["Meus vídeos ficam guardados na cais?", "Não. Os arquivos ficam no seu Google Drive, em pastas criadas pela plataforma, e o cliente assiste e baixa direto do Google. A cais só guarda as informações da entrega (títulos, capítulos e comentários)."],
  ["O cliente precisa ter conta ou Google?", "Não. Ele abre um link privado, com senha opcional, e assiste, comenta e baixa sem cadastro."],
  ["O vídeo perde qualidade?", "Não. O download entrega o arquivo original, idêntico ao que você enviou."],
  ["Posso cancelar quando quiser?", "Sim. Sem fidelidade. Seus arquivos continuam no seu Drive mesmo depois do cancelamento."],
];

export default function Home() {
  return (
    <div className="bg-[#f6f7f5] text-petroleo">
      {/* Abertura: a promessa e o produto lado a lado */}
      <header className="bg-petroleo text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 sm:px-8">
          <Logo />
          <div className="flex items-center gap-5 text-sm">
            <a href="#planos" className="text-white/75 hover:text-white">Planos</a>
            <Link href="/login" className="text-white/75 hover:text-white">Entrar</Link>
          </div>
        </nav>
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-8 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28">
          <div className="space-y-7">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-sunset">cais · gestão e entrega para videomakers e fotógrafos</p>
            <h1 className="font-heading text-[2.6rem] font-semibold leading-[1.04] tracking-tight sm:text-6xl">
              O trabalho chega ao cliente do jeito que ele merece.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-white/75">
              A cais é um aplicativo web para profissionais do audiovisual. Ela organiza clientes, agenda, tarefas e entregas num só lugar, e o seu
              cliente assiste, aprova e baixa os vídeos e fotos num portal privado. Os arquivos continuam no seu Google Drive.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/cadastro" className="rounded-xl bg-sunset px-6 py-3.5 font-medium text-white transition hover:bg-sunset/90">
                Criar minha conta
              </Link>
              <span className="text-sm text-white/60">Garantia de {GUARANTEE_DAYS} dias ou seu dinheiro de volta.</span>
            </div>
          </div>
          <PortalPreview />
        </section>
      </header>

      {/* Três jeitos de entregar = três perfis de cliente */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-28">
        <h2 className="max-w-2xl font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Um portal para cada tipo de trabalho.</h2>
        <p className="mt-3 max-w-2xl text-lg text-petroleo/70">Você escolhe o modelo por cliente ou por entrega. A plataforma organiza sozinha pelo formato de cada arquivo.</p>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          <Model
            title="Social"
            who="Social media e agências"
            text="Stories no topo, Feed e Reels. O cliente revê a campanha do mês como se fosse o próprio perfil e aprova cada peça."
            art={<SocialArt />}
          />
          <Model
            title="Álbum / Evento"
            who="Casamentos e eventos"
            text="Capa grande, capítulos, filmes em destaque e fotos em mosaico. Uma leitura calma, feita para emocionar."
            art={<AlbumArt />}
          />
          <Model
            title="Entregas"
            who="Videomakers e fotógrafos"
            text="Lista direta de arquivos para avaliar, comentar, aprovar e baixar, com histórico de versões."
            art={<FilesArt />}
          />
        </div>
      </section>

      {/* Fluxo real, em sequência */}
      <section className="border-y border-petroleo/10 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-24">
          <h2 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Da captação à aprovação.</h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {FLOW.map(([t, d], n) => (
              <li key={t} className="space-y-2 border-t-2 border-sunset pt-4">
                <p className="font-heading text-sm text-sunset">{n + 1}</p>
                <p className="font-heading text-xl font-semibold">{t}</p>
                <p className="text-sm leading-relaxed text-petroleo/70">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Privacidade: o diferencial técnico */}
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-2">
        <div className="space-y-4">
          <h2 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Seus arquivos não saem do seu Drive.</h2>
          <p className="text-lg leading-relaxed text-petroleo/70">
            A cais não guarda nenhum arquivo: vídeos e fotos ficam no seu Google Drive e o cliente assiste e baixa direto do Google. A cais só
            organiza a apresentação. Ao publicar uma entrega, os arquivos dela ganham um link de leitura no Drive; ao despublicar, o link é desligado.
          </p>
        </div>
        <ul className="grid gap-5 sm:grid-cols-2">
          <Fact icon={<FolderLock className="size-5" />} title="Só o que você publica" text="O link de cada arquivo só fica ativo enquanto a entrega estiver publicada." />
          <Fact icon={<Play className="size-5" />} title="Direto do Google" text="O vídeo toca no player do Google Drive, sem passar pelos servidores da cais." />
          <Fact icon={<Download className="size-5" />} title="Original intacto" text="O download sai do Drive, idêntico ao arquivo que você enviou." />
          <Fact icon={<MessageSquareText className="size-5" />} title="Feedback por arquivo" text="Comentários, ajustes e aprovações num só histórico." />
        </ul>
      </section>

      {/* Uso da conta Google: transparência exigida pela verificação OAuth e útil para quem conecta */}
      <section id="google" className="scroll-mt-6 border-t border-petroleo/10">
        <div className="mx-auto max-w-6xl space-y-8 px-4 py-20 sm:px-8">
          <div className="max-w-3xl space-y-3">
            <h2 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Como a cais usa a sua conta Google</h2>
            <p className="text-lg leading-relaxed text-petroleo/70">
              Conectar o Google é opcional e serve só para estas funções da cais. Você pode desconectar quando quiser em Configurações; o acesso é
              revogado e os tokens são apagados.
            </p>
          </div>
          <ul className="grid gap-5 md:grid-cols-3">
            {[
              ["Google Drive (só arquivos da cais)", "Criar a pasta de cada cliente, enviar os arquivos das entregas, abrir os arquivos que você escolher no seletor do Drive e ativar o link de leitura deles quando você publica, para o seu cliente assistir e baixar direto do Google. A cais não vê nenhum outro arquivo do seu Drive."],
              ["Google Agenda (eventos)", "Mostrar os eventos da sua agenda principal dentro da cais e criar, atualizar e remover as captações e entregas que você agenda nela, mantendo as duas agendas sincronizadas."],
              ["E-mail da conta Google", "Mostrar qual conta Google está conectada à sua conta cais."],
            ].map(([t, d]) => (
              <li key={t} className="space-y-2 rounded-2xl bg-white p-6">
                <p className="font-heading font-semibold">{t}</p>
                <p className="text-sm leading-relaxed text-petroleo/70">{d}</p>
              </li>
            ))}
          </ul>
          <p className="max-w-3xl text-sm leading-relaxed text-petroleo/70">
            A cais não vende dados do Google, não os usa para publicidade nem para treinar inteligência artificial, e não gera nem altera imagens com IA:
            ela apenas organiza e entrega os arquivos produzidos pelo próprio profissional. Detalhes na{" "}
            <Link href="/privacidade" className="underline">
              Política de Privacidade
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="scroll-mt-6 bg-petroleo text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-24">
          <h2 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Planos simples.</h2>
          <p className="mt-3 text-white/70">Garantia de {GUARANTEE_DAYS} dias: se não gostar, devolvemos 100%. Sem fidelidade, cancele quando quiser.</p>
          <div className="mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
            {PLANS.map((p) => (
              <div key={p.name} className={`flex flex-col rounded-2xl p-7 ${p.featured ? "bg-white text-petroleo" : "border border-white/15"}`}>
                <p className="font-heading text-lg font-semibold">{p.name}</p>
                <p className="mt-4">
                  <span className="font-heading text-5xl font-semibold tracking-tight">{formatPrice(p.price)}</span>{" "}
                  <span className={p.featured ? "text-petroleo/60" : "text-white/60"}>por mês</span>
                </p>
                <p className={`mt-3 text-sm ${p.featured ? "text-petroleo/70" : "text-white/70"}`}>{p.pitch}</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {p.items.map((i) => (
                    <li key={i} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-sunset" /> {i}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/cadastro"
                  className={`mt-8 rounded-xl px-5 py-3 text-center font-medium transition ${
                    p.featured ? "bg-sunset text-white hover:bg-sunset/90" : "bg-white/10 hover:bg-white/20"
                  }`}
                >
                  Assinar o {p.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Perguntas */}
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-8 sm:py-24">
        <h2 className="font-heading text-3xl font-semibold tracking-tight">Perguntas frequentes</h2>
        <div className="mt-8 divide-y divide-petroleo/10 border-y border-petroleo/10">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {q}
                <span className="text-xl text-sunset transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-petroleo/70">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-sunset p-8 text-white sm:flex-row sm:items-center sm:p-12">
          <p className="max-w-xl font-heading text-2xl font-semibold leading-snug sm:text-3xl">Sua próxima entrega pode chegar no portal.</p>
          <Link href="/cadastro" className="shrink-0 rounded-xl bg-white px-6 py-3.5 font-medium text-petroleo hover:bg-white/90">
            Criar conta e testar
          </Link>
        </div>
      </section>

      <footer className="border-t border-petroleo/10 py-8 text-center text-sm text-petroleo/60">
        <Logo className="text-lg text-petroleo" /> · Feito para profissionais do audiovisual
        <nav className="mt-3 flex justify-center gap-5">
          <Link href="/privacidade" className="hover:text-petroleo">Política de Privacidade</Link>
          <Link href="/termos" className="hover:text-petroleo">Termos de Uso</Link>
        </nav>
      </footer>
    </div>
  );
}

function Model({ title, who, text, art }: { title: string; who: string; text: string; art: React.ReactNode }) {
  return (
    <article className="space-y-4">
      <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-petroleo/[0.06] p-5">{art}</div>
      <p className="text-sm text-sunset">{who}</p>
      <h3 className="font-heading text-2xl font-semibold">{title}</h3>
      <p className="leading-relaxed text-petroleo/70">{text}</p>
    </article>
  );
}

function Fact({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <li className="space-y-2">
      <span className="flex size-10 items-center justify-center rounded-full bg-sunset/15 text-sunset">{icon}</span>
      <p className="font-heading font-semibold">{title}</p>
      <p className="text-sm leading-relaxed text-petroleo/70">{text}</p>
    </li>
  );
}

// Miniatura do portal do cliente desenhada em CSS (sem imagens de terceiros).
function PortalPreview() {
  const tones = ["from-amber-300 to-rose-400", "from-sky-300 to-indigo-400", "from-emerald-300 to-teal-500", "from-fuchsia-300 to-orange-300"];
  return (
    <div className="mx-auto w-full max-w-[300px] rounded-[2.4rem] border-[6px] border-white/15 bg-[#eceef1] p-3 text-petroleo shadow-2xl shadow-black/30" aria-hidden>
      <div className="h-16 rounded-t-[1.6rem] bg-sunset" />
      <div className="-mt-6 ml-3 size-12 rounded-full border-4 border-[#eceef1] bg-petroleo" />
      <p className="ml-3 mt-1 font-heading text-sm font-semibold">Ana & Pedro</p>
      <div className="mt-3 flex gap-2.5 px-2">
        {tones.map((t) => (
          <span key={t} className="rounded-full bg-gradient-to-tr from-sunset to-amber-300 p-[2px]">
            <span className={`block size-11 rounded-full border-2 border-[#eceef1] bg-gradient-to-br ${t}`} />
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-4 border-b border-petroleo/10 px-2 text-[11px]">
        <span className="border-b-2 border-sunset pb-1 font-semibold">Feed</span>
        <span className="text-petroleo/50">Reels</span>
        <span className="text-petroleo/50">Entregas</span>
      </div>
      <div className="mt-3 overflow-hidden rounded-xl bg-white">
        <div className="relative aspect-[4/5] bg-gradient-to-br from-petroleo via-[#1f5d6e] to-sunset/80">
          <span className="absolute inset-0 m-auto flex size-12 items-center justify-center rounded-full bg-white/90">
            <Play className="ml-0.5 size-5 fill-petroleo" />
          </span>
          <span className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 text-[10px] text-white">2:14</span>
        </div>
        <div className="flex items-center justify-between p-2.5 text-[11px]">
          <span className="font-semibold">Filme do casamento</span>
          <span className="rounded-full border border-sunset px-2 py-0.5 text-sunset">Baixar</span>
        </div>
      </div>
    </div>
  );
}

function SocialArt() {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="size-9 rounded-full bg-gradient-to-tr from-sunset to-amber-300 p-[2px]">
            <span className="block size-full rounded-full border-2 border-[#eef0ee] bg-petroleo/25" />
          </span>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-3 gap-1.5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`rounded-md ${i % 3 === 1 ? "bg-sunset/70" : "bg-petroleo/20"}`} />
        ))}
      </div>
    </div>
  );
}

function AlbumArt() {
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-1 items-end rounded-lg bg-petroleo p-3">
        <span className="font-serif text-lg italic text-white">Ana & Pedro</span>
      </div>
      <div className="grid h-1/3 grid-cols-[2fr_1fr_1fr] gap-1.5">
        <span className="rounded-md bg-sunset/60" />
        <span className="rounded-md bg-petroleo/20" />
        <span className="rounded-md bg-petroleo/30" />
      </div>
    </div>
  );
}

function FilesArt() {
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      {["Aprovado", "Ajustes", "Aguardando"].map((s, i) => (
        <div key={s} className="flex items-center gap-3 rounded-lg bg-white p-2.5">
          <span className={`size-8 rounded ${i === 1 ? "bg-sunset/60" : "bg-petroleo/25"}`} />
          <span className="h-2 flex-1 rounded bg-petroleo/15" />
          <span className={`rounded-full px-2 py-0.5 text-[10px] ${i === 0 ? "bg-emerald-100 text-emerald-800" : i === 1 ? "bg-amber-100 text-amber-800" : "bg-petroleo/10"}`}>{s}</span>
        </div>
      ))}
    </div>
  );
}
