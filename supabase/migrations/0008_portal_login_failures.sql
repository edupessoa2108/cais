-- Limite de tentativas de senha no portal (só o servidor acessa; sem políticas RLS de propósito).
create table public.portal_login_failures (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.clients (id) on delete cascade,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index portal_login_failures_lookup_idx on public.portal_login_failures (client_id, created_at desc);
alter table public.portal_login_failures enable row level security;
revoke all on public.portal_login_failures from anon, authenticated;
