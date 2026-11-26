-- Fase 8: Portal Social (Feed, Stories, Reels) e modelo Álbum/Evento.
-- Os arquivos continuam no Google Drive; aqui só metadados e escolhas de apresentação.

-- Metadados lidos do Drive + classificação automática e ajustes manuais.
alter table public.media_files
  add column width int check (width > 0),
  add column height int check (height > 0),
  add column duration_ms int check (duration_ms >= 0),
  add column drive_created_at timestamptz,
  add column source_folder text,
  add column auto_format text not null default 'feed'
    check (auto_format in ('feed', 'story', 'reel', 'highlight', 'other')),
  add column auto_confident boolean not null default false,
  add column manual_format text
    check (manual_format in ('feed', 'story', 'reel', 'highlight', 'other')),
  add column title text check (char_length(title) <= 200),
  add column caption text check (char_length(caption) <= 2000),
  add column cover_path text,
  add column featured boolean not null default false,
  add column story_group_id uuid;

-- Grupos de Stories (criados automaticamente por entrega; editáveis).
create table public.story_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  cover_file_id uuid references public.media_files (id) on delete set null,
  position int not null default 0,
  auto boolean not null default true,
  created_at timestamptz not null default now()
);
create index story_groups_project_idx on public.story_groups (project_id, position);
create index story_groups_owner_idx on public.story_groups (owner_id);
create index story_groups_cover_idx on public.story_groups (cover_file_id);

alter table public.media_files
  add constraint media_files_story_group_fk foreign key (story_group_id)
  references public.story_groups (id) on delete set null;
create index media_files_story_group_idx on public.media_files (story_group_id);

alter table public.story_groups enable row level security;
create policy "Dono gerencia grupos de stories" on public.story_groups
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  );

-- Modelo de apresentação do portal e de cada entrega (null = herda do portal).
alter table public.clients
  add column portal_template text not null default 'social'
    check (portal_template in ('social', 'album', 'files')),
  add column portal_title text check (char_length(portal_title) <= 80),
  add column portal_show_feed boolean not null default true,
  add column portal_show_stories boolean not null default true,
  add column portal_show_reels boolean not null default true;

alter table public.projects
  add column presentation text check (presentation in ('social', 'album', 'files'));
