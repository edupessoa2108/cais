-- Capítulos de uma entrega: organizam os materiais no portal do cliente.
-- Incremental e opcional: entregas sem capítulos continuam exibidas como antes.

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 2000),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index chapters_project_idx on public.chapters (project_id, position);
create index chapters_owner_idx on public.chapters (owner_id);

alter table public.chapters enable row level security;
create policy "Dono gerencia capítulos" on public.chapters
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  );

alter table public.media_files
  add column chapter_id uuid references public.chapters (id) on delete set null;
create index media_files_chapter_idx on public.media_files (chapter_id);
