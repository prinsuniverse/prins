-- PR!NS Store: permite até 10 imagens por produto.
-- Execute uma única vez no Supabase SQL Editor.
alter table public.prins_store_products
add column if not exists gallery_paths jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
