-- Codec do vídeo (lido do cabeçalho no Drive): avisa o profissional quando o formato não toca em todo navegador.
alter table public.media_files add column if not exists video_codec text;
