-- Fase 2: clientes, checklist, anotações e prazos.
-- Toda tabela tem owner_id preenchido automaticamente com o usuário logado.

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email text,
  phone text,
  accent_color text not null default '#FF6B3D' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_path text,
  cover_path text,
  delivery_mode text not null default 'monthly' check (delivery_mode in ('monthly', 'project')),
  created_at timestamptz not null default now()
);
create index clients_owner_idx on public.clients (owner_id);

create table public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  items text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index checklist_templates_owner_idx on public.checklist_templates (owner_id);

create table public.client_checklist_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 200),
  done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index client_checklist_items_client_idx on public.client_checklist_items (client_id);
create index client_checklist_items_owner_idx on public.client_checklist_items (owner_id);

create table public.client_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index client_notes_client_idx on public.client_notes (client_id);
create index client_notes_owner_idx on public.client_notes (owner_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_at timestamptz,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index tasks_owner_due_idx on public.tasks (owner_id, due_at);
create index tasks_client_idx on public.tasks (client_id);

-- RLS: cada dono só enxerga e altera o que é dele.
alter table public.clients enable row level security;
alter table public.checklist_templates enable row level security;
alter table public.client_checklist_items enable row level security;
alter table public.client_notes enable row level security;
alter table public.tasks enable row level security;

create policy "Dono gerencia seus clientes" on public.clients
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Dono gerencia seus modelos" on public.checklist_templates
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- Nas tabelas filhas, além de ser dono da linha, o cliente vinculado também precisa ser dele.
create policy "Dono gerencia checklist" on public.client_checklist_items
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
  );

create policy "Dono gerencia anotações" on public.client_notes
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
  );

create policy "Dono gerencia tarefas" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and (client_id is null or exists (
      select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid())
    ))
  );

-- Logo e capa dos clientes: bucket público (as imagens aparecem no portal),
-- mas cada dono só envia/apaga arquivos dentro da pasta com o próprio id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

create policy "Dono envia branding" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'branding' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Dono apaga branding" on storage.objects
  for delete to authenticated
  using (bucket_id = 'branding' and (storage.foldername(name))[1] = (select auth.uid())::text);
