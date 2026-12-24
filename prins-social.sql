-- PR!NS SOCIAL + STORE: perfis personalizáveis, perfil oficial compartilhado e vitrine. Execute no Supabase do PR!NS.
-- Run once in the existing Supabase project. Safe to re-run.
create table if not exists public.tweet_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '', username text not null default '',
 avatar_path text, cover_path text,
 following_count integer not null default 0 check(following_count between 0 and 999999999),
 follower_count integer not null default 0 check(follower_count between 0 and 999999999),
 bio text not null default '' check(char_length(bio)<=160),
 location text not null default '' check(char_length(location)<=50),
 website text not null default '' check(char_length(website)<=100),
 birthday date, category text not null default '' check(char_length(category)<=50),
 official_badge text not null default 'none' check(official_badge in ('none','blue','gold','gray')),
 key_mark boolean not null default false,
 updated_at timestamptz not null default now()
);

-- Perfil oficial compartilhado: as sete contas autenticadas podem editar o mesmo perfil.
create table if not exists public.prins_official_profile (
 profile_key text primary key check(profile_key='official'),
 display_name text not null default 'PR!NS OFFICIAL',
 username text not null default 'prins_official',
 avatar_path text, cover_path text,
 following_count integer not null default 0 check(following_count between 0 and 999999999),
 follower_count integer not null default 0 check(follower_count between 0 and 999999999),
 bio text not null default '' check(char_length(bio)<=160),
 location text not null default '' check(char_length(location)<=50),
 website text not null default '' check(char_length(website)<=100),
 birthday date, category text not null default '' check(char_length(category)<=50),
 official_badge text not null default 'blue' check(official_badge='blue'),
 key_mark boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.prins_official_profile enable row level security;
grant select,insert,update on public.prins_official_profile to authenticated;
drop policy if exists "official_profile_read_members" on public.prins_official_profile;
create policy "official_profile_read_members" on public.prins_official_profile for select to authenticated using(true);
drop policy if exists "official_profile_insert_members" on public.prins_official_profile;
create policy "official_profile_insert_members" on public.prins_official_profile for insert to authenticated with check(profile_key='official');
drop policy if exists "official_profile_update_members" on public.prins_official_profile;
create policy "official_profile_update_members" on public.prins_official_profile for update to authenticated using(profile_key='official') with check(profile_key='official');
insert into public.prins_official_profile(profile_key) values('official') on conflict(profile_key) do nothing;

alter table public.tweet_posts add column if not exists note_title text;
alter table public.tweet_posts add column if not exists note_mood text;
alter table public.tweet_posts add column if not exists note_tag text;
alter table public.tweet_posts add column if not exists note_visibility text not null default 'all';
alter table public.tweet_posts add column if not exists note_device text not null default '';
alter table public.tweet_posts add column if not exists note_date timestamptz;
alter table public.tweet_posts add column if not exists demo_views integer not null default 0;
alter table public.tweet_posts add column if not exists demo_cited integer not null default 0;
alter table public.tweet_posts add column if not exists demo_renotes integer not null default 0;
create table if not exists public.tweet_media (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.tweet_posts(id) on delete cascade,
 storage_path text not null,
 media_type text not null,
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 unique(post_id,sort_order)
);
create table if not exists public.prins_store_products (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(title) between 1 and 100),
 description text not null default '' check(char_length(description)<=2000),
 price_label text not null default '',
 product_url text not null default '',
 image_path text,
 active boolean not null default true,
 sort_order integer not null default 0,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.tweet_profiles enable row level security;
alter table public.tweet_media enable row level security;
alter table public.prins_store_products enable row level security;
grant select,insert,update on public.tweet_profiles to authenticated;
grant select,insert,delete on public.tweet_media to authenticated;
grant select,insert,update,delete on public.prins_store_products to authenticated;
drop policy if exists "tweet_profiles_read_members" on public.tweet_profiles;
create policy "tweet_profiles_read_members" on public.tweet_profiles for select to authenticated using(true);
drop policy if exists "tweet_profiles_insert_self" on public.tweet_profiles;
create policy "tweet_profiles_insert_self" on public.tweet_profiles for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "tweet_profiles_update_self" on public.tweet_profiles;
create policy "tweet_profiles_update_self" on public.tweet_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "tweet_media_read_members" on public.tweet_media;
create policy "tweet_media_read_members" on public.tweet_media for select to authenticated using(true);
drop policy if exists "tweet_media_insert_owner" on public.tweet_media;
create policy "tweet_media_insert_owner" on public.tweet_media for insert to authenticated with check(exists(select 1 from public.tweet_posts p where p.id=post_id and p.user_id=auth.uid()));
drop policy if exists "tweet_media_delete_owner" on public.tweet_media;
create policy "tweet_media_delete_owner" on public.tweet_media for delete to authenticated using(exists(select 1 from public.tweet_posts p where p.id=post_id and p.user_id=auth.uid()));
drop policy if exists "store_read_members" on public.prins_store_products;
create policy "store_read_members" on public.prins_store_products for select to authenticated using(active or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "store_admin_insert" on public.prins_store_products;
create policy "store_admin_insert" on public.prins_store_products for insert to authenticated with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "store_admin_update" on public.prins_store_products;
create policy "store_admin_update" on public.prins_store_products for update to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "store_admin_delete" on public.prins_store_products;
create policy "store_admin_delete" on public.prins_store_products for delete to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('prins-social','prins-social',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('prins-store','prins-store',false,15728640,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "prins_social_read" on storage.objects;
create policy "prins_social_read" on storage.objects for select to authenticated using(bucket_id in ('prins-social','prins-store'));
drop policy if exists "prins_social_upload_self" on storage.objects;
create policy "prins_social_upload_self" on storage.objects for insert to authenticated with check(bucket_id='prins-social' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "prins_social_delete_self" on storage.objects;
create policy "prins_social_delete_self" on storage.objects for delete to authenticated using(bucket_id='prins-social' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "prins_store_admin_upload" on storage.objects;
create policy "prins_store_admin_upload" on storage.objects for insert to authenticated with check(bucket_id='prins-store' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "prins_store_admin_delete" on storage.objects;
create policy "prins_store_admin_delete" on storage.objects for delete to authenticated using(bucket_id='prins-store' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
create index if not exists tweet_media_post_order_idx on public.tweet_media(post_id,sort_order);
create index if not exists prins_store_products_active_order_idx on public.prins_store_products(active,sort_order);
notify pgrst,'reload schema';
-- As sete contas autenticadas podem publicar em seu próprio nome ou como PR!NS OFFICIAL.
drop policy if exists "tweets_create_self" on public.tweet_posts;
create policy "tweets_create_self" on public.tweet_posts for insert to authenticated with check (
 user_id=auth.uid()
);
notify pgrst,'reload schema';
create table if not exists public.prins_home_gallery (
 id uuid primary key default gen_random_uuid(),
 image_path text not null,
 alt_text text not null default 'Foto do universo PR!NS',
 sort_order integer not null default 0,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
alter table public.prins_home_gallery enable row level security;
grant select,insert,delete on public.prins_home_gallery to authenticated;
drop policy if exists "home_gallery_read_members" on public.prins_home_gallery;
create policy "home_gallery_read_members" on public.prins_home_gallery for select to authenticated using(true);
drop policy if exists "home_gallery_admin_insert" on public.prins_home_gallery;
create policy "home_gallery_admin_insert" on public.prins_home_gallery for insert to authenticated with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "home_gallery_admin_delete" on public.prins_home_gallery;
create policy "home_gallery_admin_delete" on public.prins_home_gallery for delete to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
create index if not exists prins_home_gallery_sort_idx on public.prins_home_gallery(sort_order);
notify pgrst,'reload schema';

-- Exclusão de publicações: próprias publicações e qualquer publicação feita como PR!NS OFFICIAL.
-- O projeto permite acesso apenas às sete contas convidadas; o perfil oficial é compartilhado entre elas.
grant delete on public.tweet_posts to authenticated;
drop policy if exists "tweets_delete_self_admin" on public.tweet_posts;
drop policy if exists "tweets_delete_owner_or_official_members" on public.tweet_posts;
create policy "tweets_delete_owner_or_official_members" on public.tweet_posts
for delete to authenticated
using (
 user_id = auth.uid()
 or (
   author_name = 'PR!NS OFFICIAL'
   and exists(select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','editor'))
 )
);
notify pgrst, 'reload schema';

-- Permite excluir arquivos de mídia anexados a publicações do perfil oficial compartilhado.
drop policy if exists "prins_social_delete_official_media_members" on storage.objects;
create policy "prins_social_delete_official_media_members" on storage.objects
for delete to authenticated
using (
 bucket_id = 'prins-social'
 and exists (
   select 1 from public.tweet_media tm
   join public.tweet_posts tp on tp.id = tm.post_id
   join public.profiles pr on pr.id = auth.uid()
   where tm.storage_path = name
     and tp.author_name = 'PR!NS OFFICIAL'
     and pr.role in ('admin','editor')
 )
);
notify pgrst, 'reload schema';
