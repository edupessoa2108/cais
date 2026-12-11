-- Aparência do portal do cliente escolhida pelo profissional.
-- null = visual atual (fundo claro), para não mudar portais já entregues.
alter table public.clients
  add column portal_bg text check (portal_bg ~ '^#[0-9a-fA-F]{6}$'),
  add column portal_font text not null default 'serif' check (portal_font in ('serif', 'sans'));
