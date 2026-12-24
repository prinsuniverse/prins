-- PR!NS TWITTER / CADERNO COMPARTILHADO
-- Execute este arquivo no SQL Editor do projeto Supabase usado pelo site.

-- Campos extras para notas em formato de diário (mantém as publicações existentes).
alter table public.tweet_posts add column if not exists note_title text;
alter table public.tweet_posts add column if not exists note_mood text;
alter table public.tweet_posts add column if not exists note_tag text;

-- Corrige a tabela ausente usada pelos comentários nos capítulos da História.
create table if not exists public.chapter_comments (
  id uuid primary key default gen_random_uuid(),
  chapter_id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null,
  paragraph integer not null default -1,
  quote text not null default '',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.chapter_comments enable row level security;
grant select, insert, delete on public.chapter_comments to authenticated;

drop policy if exists "ler comentarios" on public.chapter_comments;
create policy "ler comentarios" on public.chapter_comments
  for select to authenticated using (true);

drop policy if exists "comentar" on public.chapter_comments;
create policy "comentar" on public.chapter_comments
  for insert to authenticated with check (
    user_id = auth.uid()
    and author_name = coalesce(
      (select display_name from public.profiles where id = auth.uid()),
      'Leitor'
    )
  );

drop policy if exists "excluir comentario" on public.chapter_comments;
create policy "excluir comentario" on public.chapter_comments
  for delete to authenticated using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create index if not exists chapter_comments_chapter_created_idx
  on public.chapter_comments(chapter_id, created_at);

-- Atualiza a cache da API para reconhecer a tabela e as novas colunas.
notify pgrst, 'reload schema';
