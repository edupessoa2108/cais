-- Fase 6: agenda sincronizada com o Google, tarefas completas e lembretes sem duplicidade.

-- Agenda: tipo "pessoal", controle de sincronização e permissão de edição.
alter table public.calendar_events drop constraint calendar_events_kind_check;
alter table public.calendar_events add constraint calendar_events_kind_check
  check (kind in ('shoot', 'meeting', 'delivery', 'personal', 'other'));
alter table public.calendar_events
  add column synced_at timestamptz,
  add column can_edit boolean not null default true,
  add column html_link text;

alter table public.google_connections add column calendar_synced_at timestamptz;

-- Tarefas: status, checklist e vínculo com compromisso.
alter table public.tasks
  add column status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  add column checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  add column event_id uuid references public.calendar_events (id) on delete set null;
update public.tasks set status = case when done then 'done' else 'todo' end;
create index tasks_event_idx on public.tasks (event_id);

-- Mantém done/status/completed_at coerentes (telas antigas ainda usam "done").
create or replace function public.tasks_sync_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.done is distinct from old.done and new.status is not distinct from old.status then
    new.status := case when new.done then 'done' else 'todo' end;
  elsif tg_op = 'INSERT' and new.done and new.status = 'todo' then
    new.status := 'done';
  end if;
  new.done := new.status = 'done';
  new.completed_at := case when new.done then coalesce(new.completed_at, now()) else null end;
  return new;
end;
$$;
create trigger tasks_sync_status before insert or update on public.tasks
  for each row execute function public.tasks_sync_status();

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
    and (event_id is null or exists (
      select 1 from public.calendar_events e where e.id = event_id and e.owner_id = (select auth.uid())))
  );

-- Lembretes: a chave impede notificar duas vezes o mesmo fato.
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('feedback', 'integration', 'system', 'reminder', 'calendar'));
alter table public.notifications add column dedupe_key text;
create unique index notifications_dedupe_uidx on public.notifications (owner_id, dedupe_key)
  where dedupe_key is not null;
