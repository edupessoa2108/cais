-- Arquivos servidos direto do Google Drive: ao publicar, a cais cria um link de leitura
-- ("qualquer pessoa com o link") e guarda o id da permissão para revogar ao despublicar/ocultar/remover.
alter table public.media_files
  add column share_permission_id text,
  -- Capa escolhida pelo profissional, guardada no Drive (não mais no armazenamento da cais).
  add column cover_drive_id text;
