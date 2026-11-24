# cais.

SaaS para videomakers e fotógrafos gerenciarem clientes, agenda e entregas.
Stack: Next.js 16 · Supabase · Tailwind + shadcn/ui · Cloudflare R2 · Resend · Vercel.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha as chaves
npm run dev                  # http://localhost:3000
```

## 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. **Project Settings > API Keys**: copie a URL e a *publishable key* para o `.env.local`.
3. **SQL Editor**: cole e rode cada arquivo de `supabase/migrations/` em ordem.
4. **Authentication > URL Configuration**:
   - *Site URL*: `http://localhost:3000` (depois troque pela URL da Vercel)
   - *Redirect URLs*: adicione `http://localhost:3000/auth/callback` e
     `https://SEU-PROJETO.vercel.app/auth/callback`

## 2. Login com Google

1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto.
2. **APIs e serviços > Tela de consentimento OAuth**: configure como "Externo".
3. **Credenciais > Criar credenciais > ID do cliente OAuth** (Aplicativo da Web).
   - *URI de redirecionamento autorizado*: `https://xxxx.supabase.co/auth/v1/callback`
     (a URL aparece no Supabase em **Authentication > Providers > Google**).
4. Cole o Client ID e o Secret no Supabase, em **Authentication > Providers > Google**, e ative.

O login por e-mail (link mágico) já funciona sem configuração extra.

## 3. Deploy na Vercel

1. **Add New > Project** e escolha o repositório `cais`.
2. Em **Environment Variables**, cole as variáveis do `.env.local`
   (com `NEXT_PUBLIC_SITE_URL` = URL da Vercel).
3. Deploy. Cada `git push` gera um deploy novo.

## Fases

- [x] 1. Setup, auth, layout, identidade visual
- [x] 2. Clientes + checklist + anotações
- [ ] 3. Entregas + upload R2 + portal público + download
- [ ] 4. Feedbacks + e-mail
- [ ] 5. Agenda + tarefas + Google Calendar
- [ ] 6. Dashboard, polimento, responsividade
