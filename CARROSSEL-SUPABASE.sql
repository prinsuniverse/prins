-- Várias fotos por publicação no Social (estilo carrossel)
alter table public.social_posts add column if not exists extra_paths text[] not null default '{}';
notify pgrst, 'reload schema';
