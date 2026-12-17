# Auditoria da cais — 16/12/2026

Escopo: só leitura. **Nada foi alterado** no código, no banco, na cobrança ou em produção.

Legenda:
- **[OBS]** observado no código, no banco ou em teste
- **[DOC]** documentação oficial, consultada em 16/12/2026
- **[BENCH]** referência de mercado
- **[EST]** estimativa (premissas declaradas)
- **[NÃO TESTADO]** sem evidência suficiente

---

## RELATÓRIO 1 — ESTADO REAL DA CAIS

### Tecnologia [OBS]
| Item | Valor |
|---|---|
| Framework | Next.js 16.4.6 (App Router, `proxy.ts`), React 19.3, TypeScript 5, Tailwind 4, shadcn/base-ui |
| Banco e autenticação | Supabase (projeto `cais`, us-east-2, Postgres 17), **plano Free**. RLS ativo em todas as 18 tabelas. |
| Hospedagem | Vercel, **plano Hobby**, deploy automático a cada push. 1 cron diário (`/api/cron/reminders`). |
| Pagamentos | Asaas v3 (assinatura com cartão e Pix), webhook com token |
| Google | OAuth próprio (token criptografado no banco), Drive API, Picker, Calendar API com webhook |
| Arquivos | **Nenhum arquivo do usuário fica na cais.** Tudo está no Drive do profissional. |
| Monitoramento | Nenhum. Só `console.error`, visível nos logs da Vercel. |
| Testes automatizados | Nenhum. `tsc` e `eslint` passam sem erros [OBS]. |
| Ambiente de staging | Não existe. Só produção e a máquina local. |

### Dados reais (16/12) [OBS]
- 4 usuários, 6 clientes, 5 entregas, 16 arquivos (todos compartilhados no Drive).
- **0 assinantes pagantes.** 2 contas são cortesia (Edu e Joab).
- O banco ocupa menos de 2 MB.

### Funcionalidades: o que existe [OBS no código]
| Funcionalidade | Estado |
|---|---|
| Clientes, notas, checklist, prazos | Existe |
| Tarefas | Existe |
| Agenda com sincronização Google | Existe; é opcional desde 16/12 (escopo sensível, falta a verificação do Google) |
| Entregas por projeto, capítulos, grupos de stories, capas | Existe |
| Portais Social, Álbum e Entregas, com aparência por cliente | Existe |
| Senha do portal, com limite de 8 tentativas por IP e 40 no total em 15 min | Existe. Hoje nenhum portal usa senha. |
| Versões de arquivo, feedback e aprovação | Existe |
| Player nativo (Drive direto, com reserva via servidor) | Existe; o problema de 360p em HEVC é conhecido |
| Notificações e lembretes por cron | Existe |
| Assinatura no Asaas (cartão e Pix), garantia de 7 dias | Existe; testado de ponta a ponta em 16/12 com R$ 5 |
| **Download em ZIP** | **NÃO EXISTE no código, mas aparece na lista do plano Profissional** (`src/lib/billing/plans.ts:12`) |
| Limite de 20 clientes do Profissional | Existe: aplicado pelo trigger `clients_plan_limit` no banco (corrigido na revisão) |

---

## RELATÓRIO 2 — PROBLEMAS QUE IMPEDEM O CRESCIMENTO

| # | Área | Estado atual | Problema | Prioridade |
|---|---|---|---|---|
| 1 | Hospedagem | Vercel Hobby | Os termos restringem o Hobby a uso pessoal ou não comercial. A cais cobra assinatura, então **viola os termos** [DOC]. Se passar dos limites, a Vercel pode pausar o projeto por até 30 dias [DOC]. | **Crítico** |
| 2 | Banco de dados | Supabase Free | **Sem backup automático**, sem PITR. O projeto pausa após 1 semana sem atividade [DOC]. Perder o banco significa perder clientes, entregas e assinaturas. | **Crítico** |
| 3 | Segurança / Drive | Arquivos publicados ficam "qualquer pessoa com o link" no Drive | **Excluir um cliente não revoga os links do Drive** (`clientes/actions.ts:93`). O cascade apaga as linhas no banco, mas os arquivos seguem abertos no Drive para sempre, e a cais perde o registro para revogar depois. Excluir a entrega e excluir o arquivo revogam corretamente. | **Alto** |
| 4 | Comercial | Lista de recursos do plano | Promete **ZIP**, que não existe. Risco de reclamação e reembolso (CDC). | **Alto** |
| 5 | Comercial | Planos | ~~O limite de 20 clientes não é aplicado~~ **Corrigido na revisão:** o limite é aplicado pelo trigger `clients_plan_limit` no banco [OBS]. Não há problema. | — |
| 6 | Medição | Página e app | **Nenhum rastreamento** (sem GA4, Pixel ou GTM) [OBS no HTML]. Hoje não dá para saber em que etapa o visitante desiste. | **Alto** |
| 7 | Segurança | Portal com senha | Com senha, a página fica protegida, mas os arquivos compartilhados abrem para quem tiver o link do Drive. Isso é uma escolha de arquitetura (vídeo direto do Google), não um bug. Precisa estar escrito nos termos. | Médio |
| 8 | Segurança | Supabase Auth | Proteção contra senhas vazadas desligada [OBS no Supabase Advisor] | Médio |
| 9 | Dependências | `shadcn` em `dependencies` | Traz `cross-spawn` (crítico) e `minimatch` (moderado). É uma ferramenta de terminal, não roda em produção, mas deveria estar em `devDependencies`. | Baixo |
| 10 | Monitoramento | Só logs da Vercel (retenção curta no Hobby) | Erros no webhook do Asaas ou no Drive passam despercebidos | Médio |
| 11 | Google Agenda | Escopo sensível sem verificação | Quem ativa a Agenda vê o aviso de "app não verificado". O limite é de 100 usuários até a verificação. | Médio |
| 12 | Portal | `syncProjectSharing` roda ao abrir o portal, um arquivo por vez | Entregas com muitos arquivos ainda não compartilhados deixam a primeira abertura lenta [NÃO TESTADO em volume] | Baixo |
| 13 | Vídeo | HEVC cai no iframe do Drive em 360p | Conhecido e documentado; a orientação é exportar em H.264. Sem teste em vários aparelhos [NÃO TESTADO]. | Médio |
| 14 | SEO | Página inicial | Sem `og:image` (o link compartilhado no WhatsApp aparece sem imagem), sem `sitemap.xml` [OBS] | Médio |
| 15 | Processo | Sem staging e sem testes automatizados | Toda mudança vai direto para produção | Médio |
| 16 | Performance | Banco | 7 índices nunca usados [OBS no Advisor]; irrelevante com o volume atual | Baixo |

**Pontos sólidos [OBS]:**
- RLS em todas as tabelas.
- Tokens do Google criptografados, com chave separada da assinatura dos links.
- Links de mídia assinados com HMAC e validade de 6 h.
- Senha do portal com scrypt e limite de tentativas.
- Webhook do Asaas idempotente (`asaas_events`).
- Upload direto do navegador para o Drive.
- Downloads de arquivos compartilhados vão direto do Google, sem passar pela Vercel.

---

## RELATÓRIO 3 — CAPACIDADE REAL DA INFRAESTRUTURA

### O que foi medido [OBS]
Foram 10 requisições seguidas, uma por vez, a partir de Recife, sem simultaneidade. **Não é teste de carga.**

| URL | p50 | mín. | máx. | Cache Vercel |
|---|---|---|---|---|
| Página inicial (`/`) | 142 ms | 114 ms | 1.023 ms (1ª, a frio) | HIT |
| `/login` | 308 ms | 252 ms | 1.992 ms (1ª, a frio) | HIT |

### Capacidade por cenário
Não executei testes de carga: a regra é não fazer isso em produção, e não existe staging.

| Cenário | Resultado | Gargalo provável [EST] | Risco |
|---|---|---|---|
| 10 simultâneos | NÃO TESTADO | Nenhum esperado | Baixo |
| 50 simultâneos | NÃO TESTADO | Nenhum esperado nas páginas; o portal depende do Google | Baixo |
| 100 simultâneos | NÃO TESTADO | Cotas da Drive API (miniaturas e stream com chave de API) | Médio |
| 250 simultâneos | NÃO TESTADO | Cota de download de arquivos públicos do Drive (o Google bloqueia temporariamente arquivos muito baixados) e CPU ativa do Hobby (4 h/mês) | Médio |
| 500 simultâneos | NÃO TESTADO | Os mesmos, mais a computação do Supabase Free (instância nano) | Alto |
| 1.000 simultâneos | NÃO TESTADO | Os mesmos, mais o tráfego da Vercel se o player cair na reserva via servidor | Alto |

**Por que essa leitura:**
- **Banco** [OBS/DOC]: o app acessa o Supabase via HTTP (PostgREST), que já usa pool de conexões. O limite de 60 conexões diretas não é o gargalo. As consultas usam índices e trazem poucas linhas (os maiores `limit` são 20 e 200).
- **Páginas**: são funções serverless que escalam sozinhas. O limite do Hobby está no **volume mensal** (100 GB Fast Data Transfer, 10 GB Fast Origin Transfer, 1 milhão de invocações, 4 h de CPU ativa) [DOC], não em simultaneidade.
- **Vídeo**: o caminho normal vai do navegador direto ao Google (service worker com `alt=media`), então não consome a Vercel. **A reserva** (`/api/portal/media`) e os arquivos ainda não compartilhados **passam pela função da Vercel** e consomem Fast Origin Transfer. Um filme de 1 GB assistido 10 vezes pela reserva gasta o limite mensal inteiro do Hobby (10 GB) [EST].

### Plano de teste de carga (para depois da aprovação)
1. **Ambiente**: deploy de preview na Vercel com um projeto Supabase de teste, dados falsos e uma conta Google de teste. Nunca em produção.
2. **Ferramenta**: k6 rodando na máquina local. Cenários de 10 → 50 → 100 → 250 usuários, subindo em degraus de 2 minutos. Para tudo se o p95 passar de 2 s ou os erros passarem de 1%.
3. **Operações**: login, painel, clientes, agenda, abrir entrega, abrir portal, miniaturas. **Vídeo e download não entram**, porque testariam a cota do Google, não a cais.
4. **Métricas**: p50, p95, p99, requisições por segundo, % de erros, CPU e memória (painel da Vercel), conexões e CPU (painel do Supabase).
5. 500 e 1.000 simultâneos só se 250 passar sem degradação.

### Custo de infraestrutura por número de clientes pagantes [EST]
**Premissas:**
- 80% no Profissional e 20% no Estúdio → ticket médio de **R$ 151**.
- US$ 1 = R$ 5,50.
- Vercel Pro (US$ 20) + Supabase Pro (US$ 25) = **R$ 248 fixos**.
- Asaas ≈ R$ 5 por cobrança (cartão 2,99% + R$ 0,49).
- Imposto de 6% (Simples, Anexo III com Fator R). **Se cair no Anexo V, passa de 15%: confirmar com o contador.**
- O Drive não entra no custo: é do profissional.

| Pagantes | Receita (MRR) | Fixo de infraestrutura | Variável (Asaas + imposto) | Infraestrutura por cliente | Margem estimada |
|---|---|---|---|---|---|
| 10 | R$ 1.510 | R$ 248 | R$ 141 | R$ 24,80 | R$ 1.121 (74%) |
| 50 | R$ 7.550 | R$ 248 | R$ 703 | R$ 4,96 | R$ 6.599 (87%) |
| 100 | R$ 15.100 | ~R$ 275 | R$ 1.406 | R$ 2,75 | R$ 13.419 (89%) |
| 250 | R$ 37.750 | ~R$ 330 | R$ 3.515 | R$ 1,32 | R$ 33.905 (90%) |
| 500 | R$ 75.500 | ~R$ 600 (computação maior no Supabase) | R$ 7.030 | R$ 1,20 | R$ 67.870 (90%) |
| 1.000 | R$ 151.000 | ~R$ 1.200 (computação + excedente da Vercel) | R$ 14.060 | R$ 1,20 | R$ 135.740 (90%) |

**Quando mudar de plano ou arquitetura:**
- **Já, antes do 1º pagante:** Vercel Pro (termos comerciais) e Supabase Pro (backup diário, sem pausa).
- **Entre 250 e 500:** aumentar a computação do Supabase, se a CPU passar de 70%. Ligar o monitoramento antes disso.
- **Se o vídeo pela reserva crescer:** limitar a reserva ou redirecionar o navegador ao Google, em vez de repassar o arquivo pelo servidor.

A margem não inclui marketing, contador, domínio nem o seu tempo.

---

## RELATÓRIO 4 — NOVA ESTRUTURA DA PÁGINA DE VENDAS

### Diagnóstico da página atual [OBS]
- **Bom:**
  - Visual próprio (petróleo e sunset), não parece template.
  - Seções de portais, fluxo, "seus arquivos no seu Drive", uso da conta Google, planos e FAQ.
  - Garantia de 7 dias correta.
  - Carrega rápido (114 a 142 ms com cache).
- **Falta:**
  1. A promessa do hero fala de emoção ("do jeito que ele merece"), não do problema. Em 5 segundos não fica claro que é um sistema de gestão.
  2. Não tem imagem real do produto. `PortalPreview` é uma ilustração.
  3. Não tem seção "o problema hoje" (WhatsApp, link do Drive, WeTransfer, planilha).
  4. Não tem comparação entre o jeito improvisado e a cais.
  5. Não tem demonstração em vídeo nem opção de "agendar demonstração".
  6. Sem `og:image`, sem `sitemap.xml`, sem rastreamento.
  7. O plano lista "ZIP", que não existe.

### Nova estrutura (wireframe em texto)
1. **Hero**
   - Título: "Clientes, agenda e entregas num só lugar."
   - Subtítulo: "A cais organiza o seu trabalho e entrega vídeos e fotos num portal privado com a sua marca. Os arquivos continuam no seu Google Drive."
   - Botões: [Criar minha conta] e [Ver a cais em 2 minutos] (vídeo).
   - Linha de garantia.
   - À direita, **captura real** do portal no celular.
2. **O problema**, em três cartões:
   - "Arquivos espalhados entre Drive, WeTransfer e WhatsApp."
   - "Aprovação perdida no meio da conversa."
   - "Prazo e reunião anotados em lugares diferentes."
3. **Como a cais resolve**, em 4 passos com capturas reais: cadastre o cliente → agende e organize → suba do Drive → o cliente assiste, comenta e aprova.
4. **O portal do cliente**, com os 3 modelos (Social, Álbum, Entregas) usando capturas reais.
5. **Comparação "Hoje × Com a cais"**: link solto do Drive × portal com a sua marca; "me manda o ok no zap" × aprovação registrada por arquivo; planilha × agenda e prazos ligados ao cliente.
6. **Seus arquivos no seu Drive** (manter a seção atual).
7. **Planos**, com a lista corrigida (sem ZIP), "até 20 clientes" aplicado e garantia de 7 dias.
8. **FAQ**:
   - Preciso de Drive pago?
   - O cliente precisa criar conta?
   - Funciona no celular?
   - Posso cancelar?
   - Como funciona a garantia?
   - O vídeo perde qualidade? (orientar H.264)
9. **CTA final**: "Organize o próximo cliente já na cais." [Criar minha conta] e [Falar no WhatsApp].

**Regras:** sem depoimentos até existirem clientes reais (com autorização), sem número de clientes e sem "economize X horas".

### Métricas da página
- Visitas.
- Clique no botão principal (%).
- Cadastro / visita.
- Pagamento / cadastro.
- Tempo até o primeiro pagamento.
- Origem do tráfego (UTM).

---

## RELATÓRIO 5 — FUNIL COMERCIAL

| Fase | Objetivo | Canal | Oferta e CTA | Destino | Evento | Meta inicial [EST] |
|---|---|---|---|---|---|---|
| Descoberta | Ser visto por videomakers | Reels, contato direto, SEO | Conteúdo útil | Perfil / página | Visita | — |
| Interesse | Entender o que é | Carrossel e página | "Veja como funciona" | `/` | `cta_click` | 5% ou mais das visitas |
| Consideração | Confiar | FAQ, vídeo, portal de exemplo | "Veja um portal real de exemplo" | `/#planos` | `view_pricing` | — |
| Demonstração | Ver no próprio caso | Direct / WhatsApp | Demo de 15 min | Agenda | `demo_booked` | 20% dos contatos |
| Conversão | Pagar | Checkout Asaas | Garantia de 7 dias | `/assinar` | `checkout_start` → `payment_confirmed` (webhook) | 30% dos cadastros [hipótese] |
| Ativação | Usar de verdade | Onboarding no app | — | `/app` | `google_connected`, `first_client`, `first_delivery_published` | 70% em 7 dias |
| Retenção | Renovar | E-mail e notificações | — | — | `renewal` / `cancel` | 70% ou mais no 2º mês |

**Medição em duas camadas:**
1. **Primeira camada, custo zero, já possível:**
   - Quase todos os eventos já existem no banco: `profiles` (cadastro), `google_connections`, `clients`, `projects.published`, `subscriptions` e `asaas_events`.
   - Uma consulta SQL ou uma página `/app/admin/funil` mostra o funil real sem cookie nenhum.
   - Falta só gravar a origem (UTM) no cadastro.
2. **GA4 + Meta Pixel**, só na página pública, com **banner de consentimento (LGPD)**:
   - Na página pública, só os eventos `page_view`, `cta_click` e `sign_up`.
   - O pagamento vem do webhook pela Meta Conversions API (servidor), evitando contagem duplicada.
   - GTM é dispensável neste tamanho.

---

## RELATÓRIO 6 — ESTRATÉGIA DE INSTAGRAM (conta da cais, não o perfil de barbeiro)

**Perfil:**
- **Nome:** "cais · gestão para videomakers". A palavra-chave fica no campo de nome, que é pesquisável.
- **Bio:** "Clientes, agenda e entregas num só lugar. Portal privado com a sua marca. Arquivos no seu Google Drive. Garantia de 7 dias ↓"
- **Destaques:** Como funciona · Portal do cliente · Planos · Dúvidas · Bastidores.
- **Remover** de vez o "Teste grátis" da bio e dos posts antigos.

**Frequência sustentável:** 3 Reels, 2 carrosséis e Stories em 4 dias por semana.

**Esqueleto dos 30 dias:** 12 Reels e 8 carrosséis. Roteiros, slides e legendas completos ficam para a Fase 3, depois da aprovação.

| Semana | Foco (etapa do funil) | Peças |
|---|---|---|
| 1 | Problema (descoberta) | Reel "Ainda entrega vídeo por link do Drive no WhatsApp?" · Carrossel "5 jeitos de perder uma aprovação" · Reel com tela real do portal |
| 2 | Solução (interesse) | Reel do tour da cais (já existe) · Carrossel "Hoje × Com a cais" · Reel "Seus arquivos não saem do seu Drive" |
| 3 | Prova e objeções (consideração) | Carrossel "Preciso de Drive pago?" · Reel "Como o cliente aprova um vídeo" · Bastidores do desenvolvimento |
| 4 | Conversão | Reel com a garantia de 7 dias e convite para demo · Carrossel de planos · Stories com caixa de pergunta e convite para demo |

**Regras:**
- Só capturas reais do app.
- Nenhuma interface falsa.
- Nada publicado sem a sua aprovação.
- Métrica principal: compartilhamentos e salvamentos no topo do funil; cliques no link e DMs "demo" no fundo.

---

## RELATÓRIO 7 — PLANO DE EXECUÇÃO E CUSTOS

### Fase 1 — Correções críticas
| Tarefa | Prioridade | Tempo | Custo | Dependência | Quem | Concluída quando |
|---|---|---|---|---|---|---|
| Vercel Pro | Crítica | 15 min | US$ 20/mês | Sua aprovação e cartão | Você | Time no plano Pro |
| Supabase Pro + backup diário | Crítica | 15 min | US$ 25/mês | Sua aprovação | Você | Backup listado no painel |
| Revogar links do Drive ao excluir cliente (e conferir os já excluídos) | Alta | 1 h | 0 | — | Claude | Teste: excluir cliente de teste → link do Drive dá 404 |
| Tirar "ZIP" da lista **ou** implementar | Alta | 10 min (tirar) / 1 dia (fazer) | 0 | Sua escolha | Claude | Lista bate com o código |
| Aplicar o limite de 20 clientes | Média | 1 h | 0 | — | Claude | O 21º cliente mostra convite para o Estúdio |
| Proteção contra senha vazada (Supabase Auth) | Média | 5 min | 0 (pode exigir Pro) | Supabase Pro | Você | Advisor limpo |
| Mover `shadcn` para devDependencies | Baixa | 5 min | 0 | — | Claude | `npm audit --omit=dev` limpo |
| Alerta de erro (Sentry free ou e-mail no webhook) | Média | 2 h | 0 | — | Claude | Erro de teste chega por e-mail |

### Fase 2 — Produto e conversão
| Tarefa | Prioridade | Tempo | Custo |
|---|---|---|---|
| Painel de funil via SQL e UTM no cadastro | Alta | 3 h | 0 |
| Nova página de vendas com capturas reais, `og:image` e sitemap | Alta | 1–2 dias | 0 |
| GA4 + Pixel com consentimento | Média | 3 h | 0 |
| Onboarding em 3 passos (Drive → cliente → 1ª entrega) | Média | 1 dia | 0 |

### Fase 3 — Marketing
| Tarefa | Prioridade | Tempo | Custo |
|---|---|---|---|
| Bio, destaques e limpeza dos posts "grátis" | Alta | 1 h | 0 |
| Calendário de 30 dias completo | Média | 1 dia | 0 |
| 50 contatos diretos e roteiro de demo | **Alta** | 1 semana | 0 |
| SEO com 4 páginas: entrega de vídeo, aprovação, alternativa a galeria, portal do cliente | Média | 2 dias | 0 |

### Fase 4 — Crescimento
| Tarefa | Prioridade | Tempo | Custo |
|---|---|---|---|
| Teste no Meta (R$ 200, 10 dias), só depois de 2 pagantes vindos de contato direto | Média | 10 dias | R$ 200 |
| Staging e teste de carga | Média | 1 dia | 0 (preview Vercel) |
| Verificação da Agenda no Google (vídeo de demonstração) | Média | 2 h + espera | 0 |

### Unit economics (premissas do estudo de 16/12, ainda não validadas)
- **Hoje:** MRR R$ 0, ARR R$ 0, CAC indefinido, churn indefinido [OBS].
- **LTV:** margem de contribuição de ~R$ 130/mês (ticket de R$ 151 menos Asaas, imposto e infraestrutura) × meses de permanência. Com 6 meses dá R$ 780; com 12 meses, R$ 1.560 [EST].
- **CAC inicial:** teto de R$ 100–150 até medir a retenção. Mantido como hipótese, não como regra.
- **Payback:** CAC ÷ R$ 130. Com CAC de R$ 150, o retorno vem em 1,2 mês [EST].

---

## Fontes (consultadas em 16/12/2026)
- [Vercel — Fair Use Guidelines](https://vercel.com/docs/limits/fair-use-guidelines)
- [Vercel — Terms of Service](https://vercel.com/legal/terms)
- [Vercel — Hobby Plan](https://vercel.com/docs/plans/hobby)
- [Vercel — Limits](https://vercel.com/docs/limits)
- [Supabase — Pricing](https://supabase.com/pricing)
- [Supabase — Production Checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
- [Supabase — Billing](https://supabase.com/docs/guides/platform/billing-on-supabase)
- Supabase Advisors (segurança e performance) do projeto `cais`, em 17/12 01:49 UTC
