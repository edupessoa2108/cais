import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: { absolute: "Política de Privacidade · cais" },
  description: "Como a cais coleta, usa e protege seus dados, incluindo os dados do Google Drive e da Google Agenda.",
};

const CONTATO = "edupessoa1234@gmail.com";

export default function Privacidade() {
  return (
    <LegalPage title="Política de Privacidade" updated="10 de dezembro de 2026">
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
            <strong>Eventos da Google Agenda</strong> (<code>calendar.events</code>): para mostrar os eventos da sua agenda principal na cais, criar,
            atualizar e remover na sua agenda os eventos de captação que você agenda na cais, e manter as duas agendas sincronizadas.
          </li>
        </ul>
        <h3>2.1 Quais dados do Google acessamos e guardamos</h3>
        <ul>
          <li>
            <strong>Google Drive:</strong> dos arquivos que você envia pela cais ou escolhe no seletor do Google Drive, lemos nome, identificador,
            tipo, tamanho, data de criação, largura, altura e duração. Guardamos no nosso banco apenas esses metadados; nenhum arquivo, miniatura ou
            capa fica armazenado na cais. Quando você publica uma entrega, a cais ativa no Drive um link somente leitura (&quot;qualquer pessoa com o
            link&quot;, fora das buscas do Google) nos arquivos dessa entrega, para o seu cliente assistir e baixar direto do Google Drive. Ao
            despublicar a entrega, ocultar ou remover um arquivo, a cais desativa esse link. As capas que você escolhe também são salvas na pasta da
            entrega no seu Drive, e o logo e a imagem de capa do portal de cada cliente ficam na pasta &quot;CLIENTES/Identidade visual&quot;, com
            link de leitura para aparecerem no portal.
          </li>
          <li>
            <strong>Google Agenda:</strong> lemos os eventos da sua agenda principal (título, descrição, local, data, hora e identificador) para
            mostrá-los na agenda da cais junto com suas captações e evitar conflitos de horário, e criamos, atualizamos e removemos os eventos que você
            agenda pela cais. Guardamos esses dados para manter as duas agendas sincronizadas. Não acessamos outras agendas.
          </li>
          <li>
            <strong>E-mail da conta Google:</strong> guardamos para mostrar qual conta está conectada.
          </li>
          <li>
            <strong>Tokens de acesso:</strong> guardados criptografados (AES-256) e usados somente pelo nosso servidor para executar as ações que você
            pediu. Eles nunca são enviados ao navegador do seu cliente.
          </li>
        </ul>

        <h3>2.2 Para que usamos</h3>
        <p>
          Somente para oferecer e melhorar as funções visíveis da cais descritas acima: organizar e entregar seus arquivos e sincronizar a agenda. Não usamos dados do Google para publicidade, para criar perfis de usuários, para treinar ou melhorar modelos de
          inteligência artificial ou de aprendizado de máquina, nem para gerar ou alterar imagens com IA. A cais não cria conteúdo: ela apenas organiza e
          entrega os arquivos produzidos pelo próprio profissional.
        </p>

        <h3>2.3 Compartilhamento</h3>
        <p>
          Os arquivos só ficam acessíveis pelo link das entregas que você publicou, enquanto estiverem publicadas; quem tiver esse link consegue
          abrir o arquivo no Google Drive. Não vendemos nem transferimos
          dados do Google a terceiros, exceto aos fornecedores de infraestrutura listados na seção 3, na medida necessária para operar o serviço, ou
          quando a lei exigir.
        </p>

        <h3>2.4 Retenção e exclusão</h3>
        <p>
          Ao desconectar o Google em Configurações, revogamos o acesso junto ao Google e apagamos os tokens imediatamente. Ao excluir uma entrega,
          os links do Drive dela são desativados antes. Os metadados das entregas são apagados quando você exclui a entrega, o cliente ou a sua conta (em até 30 dias após a exclusão da conta). Os arquivos
          originais permanecem no seu Google Drive, sob seu controle. Você também pode revogar o acesso em{" "}
          <a className="underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            myaccount.google.com/permissions
          </a>
          .
        </p>
        <p>
          O uso e a transferência, pela cais, de informações recebidas das APIs do Google seguem a{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Política de Dados do Usuário dos Serviços de API do Google
          </a>
          , incluindo os requisitos de Uso Limitado. Não permitimos que pessoas leiam esses dados, exceto com seu consentimento, para segurança ou
          quando a lei exigir.
        </p>
        <p lang="en">
          cais&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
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
