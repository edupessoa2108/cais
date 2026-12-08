-- Assinaturas via Asaas. Só o servidor (chave secreta) escreve; o dono só lê a própria.
create type public.plan_id as enum ('profissional', 'estudio');
create type public.subscription_status as enum ('pending', 'trialing', 'active', 'past_due', 'canceled');

create table public.subscriptions (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  plan public.plan_id not null,
  -- COMP = cortesia (contas criadas antes da cobrança existir).
  billing_type text not null check (billing_type in ('CREDIT_CARD', 'PIX', 'COMP')),
  status public.subscription_status not null default 'pending',
  trial_ends_at timestamptz,
  paid_until timestamptz,
  asaas_customer_id text,
  asaas_subscription_id text unique,
  asaas_checkout_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "Dono lê a própria assinatura"
  on public.subscriptions for select to authenticated
  using ((select auth.uid()) = owner_id);

-- Idempotência dos webhooks do Asaas (o mesmo evento pode chegar mais de uma vez).
create table public.asaas_events (
  id text primary key,
  event text not null,
  received_at timestamptz not null default now()
);

alter table public.asaas_events enable row level security;
-- Sem policies: só a chave secreta acessa.

-- Contas que já existiam continuam com acesso total, como cortesia.
insert into public.subscriptions (owner_id, plan, billing_type, status)
select id, 'estudio', 'COMP', 'active' from auth.users
on conflict (owner_id) do nothing;

-- Limite de clientes por plano, garantido no banco (não depende da interface).
create function public.enforce_client_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_plan public.plan_id;
  total int;
begin
  select plan into current_plan from public.subscriptions where owner_id = new.owner_id;
  if current_plan = 'profissional' then
    select count(*) into total from public.clients where owner_id = new.owner_id;
    if total >= 20 then
      raise exception 'O plano Profissional permite até 20 clientes. Mude para o Estúdio para cadastrar mais.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_client_limit() from public, anon, authenticated;

create trigger clients_plan_limit
  before insert on public.clients
  for each row execute function public.enforce_client_limit();
