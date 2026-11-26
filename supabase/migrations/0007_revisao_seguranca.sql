-- Revisão final de segurança e desempenho.

-- Histórico imutável: o profissional só pode marcar feedback como lido, nunca alterar o conteúdo.
revoke update on public.feedbacks from authenticated;
grant update (read_at) on public.feedbacks to authenticated;

-- Índices das chaves estrangeiras compostas (apontados pelo Supabase Advisor).
create index if not exists feedbacks_file_project_client_idx on public.feedbacks (file_id, project_id, client_id);
create index if not exists feedbacks_project_client_idx on public.feedbacks (project_id, client_id);
create index if not exists media_files_project_client_idx on public.media_files (project_id, client_id);
