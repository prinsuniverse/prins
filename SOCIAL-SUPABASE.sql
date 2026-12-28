-- Várias fotos por publicação no Social (estilo carrossel)
alter table public.social_posts add column if not exists extra_paths text[] not null default '{}';
notify pgrst, 'reload schema';
-- Selo de conta verificada no Social (cada pessoa marca nas contas que controla)
alter table public.social_accounts add column if not exists verified boolean not null default false;
notify pgrst, 'reload schema';
