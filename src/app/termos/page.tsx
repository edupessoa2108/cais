import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: { absolute: "Termos de Uso · cais" },
  description: "Regras de uso da plataforma cais para videomakers e fotógrafos.",
};

const CONTATO = "edupessoa1234@gmail.com";

export default function Termos() {
  return (
    <LegalPage title="Termos de Uso" updated="7 de dezembro de 2026">
      <section>
        <p>Ao criar uma conta ou usar a cais, você concorda com estes termos. Se não concordar, não use o serviço.</p>
      </section>

      <section>
        <h2>1. O serviço</h2>
        <p>
          A cais ajuda profissionais do audiovisual a organizar clientes, agenda, tarefas e entregas, e a compartilhar arquivos com seus clientes em um
          portal privado. Os arquivos ficam no Google Drive do próprio profissional.
        </p>
      </section>

      <section>
        <h2>2. Sua conta</h2>
        <ul>
          <li>Você é responsável pelas informações cadastradas e por manter sua senha em segurança.</li>
          <li>Você deve ter autorização para compartilhar os arquivos e dados de clientes que envia pela plataforma.</li>
          <li>Não é permitido usar a cais para conteúdo ilegal, que viole direitos de terceiros ou para enviar spam.</li>
        </ul>
      </section>

      <section>
        <h2>3. Planos e pagamento</h2>
        <ul>
          <li>A primeira mensalidade é cobrada na assinatura, e o acesso ao painel é liberado assim que o pagamento é confirmado.</li>
          <li>Garantia de 7 dias: se você desistir em até 7 dias da primeira cobrança, devolvemos 100% do valor pago, conforme o direito de arrependimento (art. 49 do Código de Defesa do Consumidor). Basta pedir pelo nosso contato.</li>
          <li>Os planos são mensais, cobrados pelo Asaas (cartão de crédito ou Pix), sem fidelidade, e podem ser cancelados a qualquer momento em Configurações. O acesso segue até o fim do período pago.</li>
          <li>Se a mensalidade não for paga, o acesso ao painel é suspenso até a regularização. Seus arquivos continuam no seu Google Drive.</li>
          <li>Os valores podem mudar com aviso prévio de 30 dias.</li>
        </ul>
      </section>

      <section>
        <h2>4. Seus conteúdos</h2>
        <p>
          Você continua dono de todos os arquivos e dados que envia. Você nos dá apenas a permissão necessária para armazenar as informações da entrega e
          exibi-las a você e aos clientes que você escolher. O uso de dados do Google segue a nossa{" "}
          <Link className="underline" href="/privacidade">Política de Privacidade</Link>.
        </p>
      </section>

      <section>
        <h2>5. Disponibilidade e responsabilidade</h2>
        <p>
          Trabalhamos para manter o serviço disponível e seguro, mas ele é oferecido no estado em que se encontra. Não nos responsabilizamos por perdas
          causadas por falhas de serviços de terceiros (como Google Drive) ou por uso indevido da conta. Recomendamos manter cópias dos seus arquivos.
        </p>
      </section>

      <section>
        <h2>6. Encerramento</h2>
        <p>
          Você pode excluir sua conta quando quiser. Podemos suspender contas que violem estes termos. Após o encerramento, seus arquivos continuam no seu
          Google Drive.
        </p>
      </section>

      <section>
        <h2>7. Lei aplicável e contato</h2>
        <p>
          Estes termos seguem as leis do Brasil. Dúvidas: <a className="underline" href={`mailto:${CONTATO}`}>{CONTATO}</a>.
        </p>
      </section>
    </LegalPage>
  );
}
