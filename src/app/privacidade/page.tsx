import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Política de Privacidade · cais.",
  description: "Como a cais coleta, usa e protege seus dados, incluindo os dados do Google Drive e da Google Agenda.",
};

const CONTATO = "edupessoa1234@gmail.com";

export default function Privacidade() {
  return (
    <LegalPage title="Política de Privacidade" updated="7 de dezembro de 2026">
      <section>
        <p>
          A cais é uma plataforma para videomakers e fotógrafos organizarem clientes, agenda, tarefas e entregas. Esta política explica quais dados
          coletamos, por que coletamos e como você controla esses dados. Ela segue a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).
        </p>
      </section>

      <section>
        <h2>1. Dados que coletamos</h2>
        <ul>
          <li>Dados da conta: nome, e-mail e senha (armazenada de forma criptografada).</li>
          <li>Dados de cobrança: nome ou razão social, CPF/CNPJ e situação da assinatura.</li>
          <li>Dados que você cadastra: clientes, contatos, projetos, tarefas, prazos, anotações e comentários.</li>
          <li>Dados de uso técnico: registros de acesso e erros, usados para segurança e para manter o serviço funcionando.</li>
          <li>Dados do Google, somente se você conectar sua conta Google (detalhes na seção 2).</li>
        </ul>
      </section>

      <section>
        <h2>2. Dados do Google e como usamos</h2>
        <p>Ao conectar sua conta Google, você autoriza a cais a usar estas permissões:</p>
        <ul>
          <li>
            <strong>E-mail da conta Google</strong> (<code>userinfo.email</code>): para identificar qual conta Google está conectada à sua conta cais.
          </li>
          <li>
            <strong>Google Drive, apenas arquivos criados ou abertos pela cais</strong> (<code>drive.file</code>): para criar as pastas de cada cliente,
            enviar os arquivos das entregas para o seu Drive e permitir que seus clientes assistam e baixem esses arquivos pelo portal. A cais não vê nem
            altera nenhum outro arquivo do seu Drive.
          </li>
          <li>
            <strong>Eventos da Google Agenda</strong> (<code>calendar.events</code>): para criar, atualizar e remover na sua agenda os eventos de
            captação que você agenda na cais, e para manter a agenda da cais sincronizada com as alterações que você fizer nesses eventos.
          </li>
        </ul>
        <p>
          Os arquivos originais continuam no seu Google Drive. A cais guarda apenas as informações necessárias para mostrar a entrega (como nome,
          identificador e miniatura do arquivo) e os dados dos eventos que ela mesma criou. Os tokens de acesso do Google são armazenados de forma
          criptografada e usados somente para executar as ações que você pediu.
        </p>
        <p>
          O uso e a transferência, pela cais, de informações recebidas das APIs do Google seguem a{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Política de Dados do Usuário dos Serviços de API do Google
          </a>
          , incluindo os requisitos de Uso Limitado. Não vendemos dados do Google, não os usamos para publicidade, não os usamos para treinar modelos de
          inteligência artificial e não permitimos que pessoas leiam esses dados, exceto com seu consentimento, para segurança ou quando a lei exigir.
        </p>
      </section>

      <section>
        <h2>3. Com quem compartilhamos</h2>
        <ul>
          <li>Seus clientes: veem apenas as entregas que você publica no portal deles.</li>
          <li>
            Fornecedores que operam o serviço em nosso nome: hospedagem (Vercel), banco de dados e autenticação (Supabase), envio de e-mails
            (Resend) e cobrança da assinatura (Asaas, que recebe nome, CPF/CNPJ, e-mail e os dados de pagamento; os dados do cartão são digitados
            direto na página do Asaas e nunca passam pela cais). Eles só processam dados para prestar o serviço.
          </li>
          <li>Autoridades, quando houver obrigação legal.</li>
        </ul>
      </section>

      <section>
        <h2>4. Seus direitos e controle</h2>
        <ul>
          <li>Você pode desconectar o Google a qualquer momento em Configurações, ou em myaccount.google.com/permissions.</li>
          <li>Você pode pedir acesso, correção, exportação ou exclusão dos seus dados pelo e-mail abaixo.</li>
          <li>Ao excluir sua conta, apagamos seus dados em até 30 dias. Os arquivos no seu Google Drive continuam com você.</li>
        </ul>
      </section>

      <section>
        <h2>5. Segurança e retenção</h2>
        <p>
          Usamos conexão criptografada (HTTPS), controle de acesso por usuário no banco de dados e tokens criptografados. Mantemos os dados enquanto sua
          conta estiver ativa ou pelo tempo exigido por lei.
        </p>
      </section>

      <section>
        <h2>6. Contato</h2>
        <p>
          Dúvidas ou pedidos sobre privacidade: <a className="underline" href={`mailto:${CONTATO}`}>{CONTATO}</a>.
        </p>
      </section>
    </LegalPage>
  );
}
