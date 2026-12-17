-- Códigos de teste (ex.: 2 dias, uso único, enviados no direct). Só o servidor (chave secreta) acessa.
alter table public.subscriptions drop constraint subscriptions_billing_type_check;
alter table public.subscriptions add constraint subscriptions_billing_type_check
  check (billing_type in ('CREDIT_CARD', 'PIX', 'COMP', 'TRIAL'));

create table public.trial_codes (
  code text primary key check (code = upper(code) and length(code) between 6 and 32),
  days int not null default 2 check (days between 1 and 14),
  label text, -- para quem foi enviado (ex.: @perfil)
  max_uses int not null default 1 check (max_uses >= 1),
  uses int not null default 0,
  active boolean not null default true,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Quem já usou teste. Fica guardado mesmo se a conta for apagada, para ninguém repetir com outra conta.
create table public.trial_redemptions (
  id bigint generated always as identity primary key,
  code text not null references public.trial_codes (code),
  owner_id uuid references auth.users (id) on delete set null,
  email_norm text not null,
  ip_hash text,
  google_email text,
  created_at timestamptz not null default now()
);
create unique index trial_redemptions_owner_idx on public.trial_redemptions (owner_id) where owner_id is not null;
create index trial_redemptions_email_idx on public.trial_redemptions (email_norm);
create index trial_redemptions_ip_idx on public.trial_redemptions (ip_hash, created_at);
create index trial_redemptions_google_idx on public.trial_redemptions (google_email);
create index trial_redemptions_code_idx on public.trial_redemptions (code);

alter table public.trial_codes enable row level security;
alter table public.trial_redemptions enable row level security;
-- Sem policies: só a chave secreta acessa.

-- Libera o teste numa transação só: trava o código, confere todas as regras e cria a assinatura de teste.
create function public.redeem_trial_code(p_code text, p_owner uuid, p_email_norm text, p_ip_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.trial_codes;
  s public.subscriptions;
begin
  select * into c from public.trial_codes where code = upper(trim(p_code)) for update;
  if not found or not c.active or c.expires_at < now() or c.uses >= c.max_uses then
    return 'invalido';
  end if;

  select * into s from public.subscriptions where owner_id = p_owner;
  if found and not (s.status = 'pending' and s.paid_until is null) then
    return 'ja_assinante';
  end if;

  if exists (select 1 from public.trial_redemptions where owner_id = p_owner or email_norm = p_email_norm) then
    return 'ja_usou';
  end if;
  if p_ip_hash is not null and exists (
    select 1 from public.trial_redemptions where ip_hash = p_ip_hash and created_at > now() - interval '30 days'
  ) then
    return 'ja_usou';
  end if;

  insert into public.trial_redemptions (code, owner_id, email_norm, ip_hash) values (c.code, p_owner, p_email_norm, p_ip_hash);
  update public.trial_codes set uses = uses + 1 where code = c.code;
  insert into public.subscriptions (owner_id, plan, billing_type, status, trial_ends_at, asaas_subscription_id, asaas_checkout_id)
  values (p_owner, 'profissional', 'TRIAL', 'trialing', now() + make_interval(days => c.days), null, null)
  on conflict (owner_id) do update set
    plan = 'profissional', billing_type = 'TRIAL', status = 'trialing', trial_ends_at = excluded.trial_ends_at,
    asaas_subscription_id = null, asaas_checkout_id = null, updated_at = now();
  return 'ok';
end;
$$;

revoke execute on function public.redeem_trial_code(text, uuid, text, text) from public, anon, authenticated;
