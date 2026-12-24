-- PR!NS TWEETS — execute uma vez no Supabase SQL Editor.
create table if not exists public.tweet_posts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 author_name text not null,
 body text not null default '' check (char_length(body) <= 5000),
 media_path text,
 media_type text,
 link_url text,
 created_at timestamptz not null default now(),
 demo_likes integer not null default 0 check (demo_likes >= 0),
 demo_comments integer not null default 0 check (demo_comments >= 0),
 demo_reposts integer not null default 0 check (demo_reposts >= 0),
 repost_of uuid references public.tweet_posts(id) on delete cascade
);
create table if not exists public.tweet_likes (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.tweet_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), unique(post_id,user_id)
);
create table if not exists public.tweet_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.tweet_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 author_name text not null,
 body text not null check (char_length(body) between 1 and 2000),
 reply_to uuid references public.tweet_comments(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.tweet_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete cascade,
 post_id uuid references public.tweet_posts(id) on delete cascade,
 comment_id uuid references public.tweet_comments(id) on delete cascade,
 kind text not null check (kind in ('like','comment','reply','repost')),
 created_at timestamptz not null default now(),
 read_at timestamptz
);

alter table public.tweet_posts enable row level security;
alter table public.tweet_likes enable row level security;
alter table public.tweet_comments enable row level security;
alter table public.tweet_notifications enable row level security;
grant select,insert,update,delete on public.tweet_posts,public.tweet_likes,public.tweet_comments,public.tweet_notifications to authenticated;

drop policy if exists "tweets_read_members" on public.tweet_posts;
create policy "tweets_read_members" on public.tweet_posts for select to authenticated using (true);
drop policy if exists "tweets_create_self" on public.tweet_posts;
create policy "tweets_create_self" on public.tweet_posts for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "tweets_update_self" on public.tweet_posts;
create policy "tweets_update_self" on public.tweet_posts for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists "tweets_delete_self_admin" on public.tweet_posts;
create policy "tweets_delete_self_admin" on public.tweet_posts for delete to authenticated using (user_id=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "tweet_likes_read" on public.tweet_likes;
create policy "tweet_likes_read" on public.tweet_likes for select to authenticated using (true);
drop policy if exists "tweet_likes_insert_self" on public.tweet_likes;
create policy "tweet_likes_insert_self" on public.tweet_likes for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "tweet_likes_delete_self" on public.tweet_likes;
create policy "tweet_likes_delete_self" on public.tweet_likes for delete to authenticated using (user_id=auth.uid());

drop policy if exists "tweet_comments_read" on public.tweet_comments;
create policy "tweet_comments_read" on public.tweet_comments for select to authenticated using (true);
drop policy if exists "tweet_comments_insert_self" on public.tweet_comments;
create policy "tweet_comments_insert_self" on public.tweet_comments for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "tweet_comments_delete_self_admin" on public.tweet_comments;
create policy "tweet_comments_delete_self_admin" on public.tweet_comments for delete to authenticated using (user_id=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "tweet_notifications_read_self" on public.tweet_notifications;
create policy "tweet_notifications_read_self" on public.tweet_notifications for select to authenticated using (recipient_id=auth.uid());
drop policy if exists "tweet_notifications_update_self" on public.tweet_notifications;
create policy "tweet_notifications_update_self" on public.tweet_notifications for update to authenticated using (recipient_id=auth.uid()) with check (recipient_id=auth.uid());
drop policy if exists "tweet_notifications_insert_actor" on public.tweet_notifications;
create policy "tweet_notifications_insert_actor" on public.tweet_notifications for insert to authenticated with check (actor_id=auth.uid());

create or replace function public.prins_tweet_notify() returns trigger language plpgsql security definer set search_path=public as $$
declare owner_id uuid; target_post uuid;
begin
 if tg_table_name='tweet_likes' then target_post:=new.post_id;
 elsif tg_table_name='tweet_comments' then target_post:=new.post_id;
 else target_post:=new.id; end if;
 select user_id into owner_id from public.tweet_posts where id=target_post;
 if owner_id is not null and owner_id<>new.user_id then
  insert into public.tweet_notifications(recipient_id,actor_id,post_id,comment_id,kind)
  values(owner_id,new.user_id,target_post,case when tg_table_name='tweet_comments' then new.id else null end,
   case when tg_table_name='tweet_likes' then 'like' when tg_table_name='tweet_comments' and new.reply_to is not null then 'reply' when tg_table_name='tweet_comments' then 'comment' else 'repost' end);
 end if;
 return new;
end $$;
drop trigger if exists prins_tweet_like_notify on public.tweet_likes;
create trigger prins_tweet_like_notify after insert on public.tweet_likes for each row execute function public.prins_tweet_notify();
drop trigger if exists prins_tweet_comment_notify on public.tweet_comments;
create trigger prins_tweet_comment_notify after insert on public.tweet_comments for each row execute function public.prins_tweet_notify();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('prins-tweets','prins-tweets',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "tweet_media_read_members" on storage.objects;
create policy "tweet_media_read_members" on storage.objects for select to authenticated using (bucket_id='prins-tweets');
drop policy if exists "tweet_media_upload_self" on storage.objects;
create policy "tweet_media_upload_self" on storage.objects for insert to authenticated with check (bucket_id='prins-tweets' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "tweet_media_delete_self" on storage.objects;
create policy "tweet_media_delete_self" on storage.objects for delete to authenticated using (bucket_id='prins-tweets' and (storage.foldername(name))[1]=auth.uid()::text);
-- Apenas a administradora pode publicar com a identidade PR!NS OFFICIAL.
drop policy if exists "tweets_create_self" on public.tweet_posts;
create policy "tweets_create_self" on public.tweet_posts for insert to authenticated with check (
 user_id=auth.uid() and (
  author_name=coalesce((select display_name from public.profiles where id=auth.uid()),'Integrante')
  or (author_name='PR!NS OFFICIAL' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'))
 )
);
drop policy if exists "tweet_notifications_insert_actor" on public.tweet_notifications;
create policy "tweet_notifications_insert_actor" on public.tweet_notifications for insert to authenticated with check (
 actor_id=auth.uid() and exists(select 1 from public.tweet_posts p where p.id=post_id and p.user_id=recipient_id)
);
