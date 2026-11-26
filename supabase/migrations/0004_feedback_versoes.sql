-- Fase 5: aprovação por arquivo, histórico de interações e versões.
-- Os arquivos continuam no Google Drive; aqui ficam só IDs e metadados.

-- Status de avaliação e versão atual de cada arquivo.
alter table public.media_files
  add column review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'changes_requested', 'in_revision', 'revision_done')),
  add column version int not null default 1 check (version >= 1);

-- Versões anteriores (a atual fica em media_files). Nada é apagado do Drive.
create table public.media_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_id uuid not null references public.media_files (id) on delete cascade,
  version int not null check (version >= 1),
  drive_file_id text not null,
  name text not null,
  mime_type text not null,
  size_bytes bigint,
  created_at timestamptz not null default now(),
  unique (file_id, version)
);
create index media_versions_owner_idx on public.media_versions (owner_id);

alter table public.media_versions enable row level security;
create policy "Dono gerencia versões" on public.media_versions
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.media_files m where m.id = file_id and m.owner_id = (select auth.uid()))
  );

-- Histórico: cada interação é uma linha nova (nunca sobrescreve).
alter table public.feedbacks drop constraint feedbacks_kind_check;
alter table public.feedbacks add constraint feedbacks_kind_check
  check (kind in ('comment', 'approved', 'changes_requested', 'in_revision', 'new_version'));
alter table public.feedbacks
  add column author_role text not null default 'client' check (author_role in ('client', 'owner')),
  add column version int not null default 1,
  add column reply_to uuid references public.feedbacks (id) on delete cascade;
create index feedbacks_reply_idx on public.feedbacks (reply_to);

-- O profissional registra respostas e mudanças de status pelo próprio login.
create policy "Dono responde feedback" on public.feedbacks
  for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and author_role = 'owner'
    and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  );
