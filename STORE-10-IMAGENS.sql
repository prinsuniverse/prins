-- PR!NS Store: permite ate 10 imagens por produto.
alter table public.prins_store_products
add column if not exists gallery_paths jsonb not null default '[]'::jsonb;
notify pgrst, 'reload schema';
