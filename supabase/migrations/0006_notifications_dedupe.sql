-- O upsert (ON CONFLICT) não usa índice parcial: troca por restrição única.
-- Linhas sem dedupe_key (NULL) continuam permitidas em quantidade.
drop index public.notifications_dedupe_uidx;
alter table public.notifications add constraint notifications_owner_dedupe_key unique (owner_id, dedupe_key);
