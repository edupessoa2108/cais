-- Fase 3: ficha completa do cliente, projetos/entregas, arquivos no Google Drive,
-- portal do cliente, feedbacks, notificações, conexão Google e agenda.
-- Rode inteiro no SQL Editor. Tudo roda numa transação: se algo falhar, nada é aplicado.

begin;

-- Utilitário: mantém updated_at em dia.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Clientes: ficha completa + portal
-- ---------------------------------------------------------------------------
alter table public.clients
  add column contact_name text check (char_length(contact_name) <= 120),
  add column whatsapp text check (char_length(whatsapp) <= 30),
  add column contract_type text not null default 'recurring'
    check (contract_type in ('recurring', 'project', 'single')),
  add column start_date date,
  add column contract_value numeric(12, 2) check (contract_value >= 0),
  add column payment_status text not null default 'pending'
    check (payment_status in ('paid', 'pending', 'overdue')),
  add column general_notes text check (char_length(general_notes) <= 5000),
  add column relationship_status text not null default 'active'
    check (relationship_status in ('lead', 'active', 'paused', 'ended')),
  add column drive_folder_id text,
  -- Portal: slug = nome legível + parte aleatória (gerado pelo app). Trocar o slug revoga o link antigo.
  add column portal_slug text unique check (portal_slug ~ '^[a-z0-9-]{8,80}$'),
  add column portal_enabled boolean not null default false,
  add column portal_password_hash text,
  add column portal_welcome text check (char_length(portal_welcome) <= 1000),
  add column updated_at timestamptz not null default now();

alter table public.clients drop constraint clients_delivery_mode_check;
alter table public.clients add constraint clients_delivery_mode_check
  check (delivery_mode in ('monthly', 'project', 'single'));

create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Projetos / entregas (mensal, por projeto ou projeto único)
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  kind text not null check (kind in ('monthly', 'project', 'single')),
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 5000),
  period_month date check (period_month is null or extract(day from period_month) = 1),
  delivery_date date,
  status text not null default 'planning'
    check (status in ('planning', 'production', 'review', 'delivered', 'approved')),
  published boolean not null default false,
  cover_path text,
  drive_folder_id text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Entrega mensal precisa do mês; os outros tipos não usam.
  check ((kind = 'monthly') = (period_month is not null)),
  -- Permite FK composta (projeto + cliente) nas tabelas filhas.
  unique (id, client_id)
);
create index projects_owner_idx on public.projects (owner_id);
create index projects_client_idx on public.projects (client_id, position);
-- Um único "Janeiro 2027" por cliente.
create unique index projects_client_month_uidx on public.projects (client_id, period_month)
  where kind = 'monthly';

create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Arquivos de mídia (o arquivo em si fica no Google Drive do profissional)
-- ---------------------------------------------------------------------------
create table public.media_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null,
  project_id uuid not null,
  drive_file_id text not null,
  name text not null check (char_length(name) between 1 and 255),
  mime_type text not null,
  size_bytes bigint check (size_bytes >= 0),
  category text not null check (category in ('video', 'photo', 'cover', 'story', 'other')),
  source text not null check (source in ('upload', 'picker')),
  thumbnail_path text,
  status text not null default 'active' check (status in ('active', 'missing')),
  visible boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, client_id) references public.projects (id, client_id) on delete cascade,
  unique (project_id, drive_file_id),
  unique (id, project_id, client_id)
);
create index media_files_owner_idx on public.media_files (owner_id);
create index media_files_client_idx on public.media_files (client_id);
create index media_files_project_idx on public.media_files (project_id, position);

create trigger media_files_updated_at before update on public.media_files
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Feedbacks do cliente (gravados pelo servidor após validar o acesso ao portal)
-- ---------------------------------------------------------------------------
create table public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid not null,
  project_id uuid not null,
  file_id uuid,
  kind text not null check (kind in ('comment', 'approved', 'changes_requested')),
  message text check (char_length(message) <= 5000),
  author_name text check (char_length(author_name) <= 120),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (project_id, client_id) references public.projects (id, client_id) on delete cascade,
  foreign key (file_id, project_id, client_id)
    references public.media_files (id, project_id, client_id) on delete cascade,
  check (kind <> 'comment' or message is not null)
);
create index feedbacks_owner_idx on public.feedbacks (owner_id, created_at desc);
create index feedbacks_client_idx on public.feedbacks (client_id, created_at desc);
create index feedbacks_project_idx on public.feedbacks (project_id);
create index feedbacks_file_idx on public.feedbacks (file_id);

-- ---------------------------------------------------------------------------
-- 5. Notificações do profissional
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('feedback', 'integration', 'system')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 2000),
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_owner_unread_idx on public.notifications (owner_id, created_at desc)
  where read_at is null;
create index notifications_owner_idx on public.notifications (owner_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 6. Conexão Google (tokens criptografados pelo app com AES-256-GCM)
-- ---------------------------------------------------------------------------
create table public.google_connections (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  google_email text not null,
  scopes text[] not null default '{}',
  refresh_token_enc text not null,
  access_token_enc text,
  access_token_expires_at timestamptz,
  root_folder_id text,
  calendar_id text not null default 'primary',
  calendar_sync_token text,
  calendar_channel_id text,
  calendar_channel_resource_id text,
  calendar_channel_expires_at timestamptz,
  status text not null default 'connected' check (status in ('connected', 'error', 'revoked')),
  last_error text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index google_connections_channel_uidx on public.google_connections (calendar_channel_id)
  where calendar_channel_id is not null;

create trigger google_connections_updated_at before update on public.google_connections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Agenda (espelho dos eventos do Google Agenda + vínculos da plataforma)
-- ---------------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  google_event_id text,
  kind text not null default 'other' check (kind in ('shoot', 'meeting', 'delivery', 'other')),
  title text not null check (char_length(title) between 1 and 300),
  description text,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  origin text not null check (origin in ('platform', 'google')),
  status text not null default 'confirmed' check (status in ('confirmed', 'tentative', 'cancelled')),
  google_etag text,
  google_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);
-- Impede evento duplicado na sincronização.
create unique index calendar_events_google_uidx on public.calendar_events (owner_id, google_event_id)
  where google_event_id is not null;
create index calendar_events_owner_start_idx on public.calendar_events (owner_id, starts_at);
create index calendar_events_client_idx on public.calendar_events (client_id);
create index calendar_events_project_idx on public.calendar_events (project_id);

create trigger calendar_events_updated_at before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Tarefas: descrição e vínculo com projeto
-- ---------------------------------------------------------------------------
alter table public.tasks
  add column description text check (char_length(description) <= 5000),
  add column project_id uuid references public.projects (id) on delete set null,
  add column completed_at timestamptz;
create index tasks_project_idx on public.tasks (project_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.media_files enable row level security;
alter table public.feedbacks enable row level security;
alter table public.notifications enable row level security;
alter table public.google_connections enable row level security;
alter table public.calendar_events enable row level security;

create policy "Dono gerencia projetos" on public.projects
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
  );

create policy "Dono gerencia arquivos" on public.media_files
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  );

-- Feedback é criado só pelo servidor (portal). O dono lê, marca como lido e apaga.
create policy "Dono lê feedbacks" on public.feedbacks
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Dono marca feedback" on public.feedbacks
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Dono apaga feedback" on public.feedbacks
  for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "Dono lê notificações" on public.notifications
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Dono marca notificação" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Dono apaga notificação" on public.notifications
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Conexão Google: o navegador só enxerga colunas não sensíveis; tokens só pelo servidor.
revoke all on public.google_connections from anon, authenticated;
grant select (owner_id, google_email, scopes, root_folder_id, status, last_error, connected_at, updated_at)
  on public.google_connections to authenticated;
create policy "Dono vê status da conexão" on public.google_connections
  for select to authenticated using ((select auth.uid()) = owner_id);

create policy "Dono gerencia agenda" on public.calendar_events
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and (client_id is null or exists (
      select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid())))
    and (project_id is null or exists (
      select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())))
  );

-- Tarefas: passa a validar também o projeto vinculado.
drop policy "Dono gerencia tarefas" on public.tasks;
create policy "Dono gerencia tarefas" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and (client_id is null or exists (
      select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid())))
    and (project_id is null or exists (
      select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())))
  );

-- ---------------------------------------------------------------------------
-- Storage: miniaturas geradas pelo servidor. Bucket privado, sem acesso direto;
-- o app entrega por URL assinada de curta duração.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('thumbnails', 'thumbnails', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

commit;
