-- Corrige o erro ao salvar photocard: falta a coluna actor_id nos avisos
alter table public.prins_notifications add column if not exists actor_id uuid references auth.users(id) on delete set null;
-- permite avisos de outros tipos (como photocard)
alter table public.prins_notifications drop constraint if exists prins_notifications_kind_check;
notify pgrst, 'reload schema';
