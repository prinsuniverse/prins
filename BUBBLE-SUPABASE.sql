create table if not exists public.bubble_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  name text not null, status text default '', avatar_path text, cover_path text,
  created_at timestamptz not null default now());
create table if not exists public.bubble_messages (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.bubble_profiles(id) on delete cascade,
  fan_id uuid references auth.users(id) on delete cascade,  -- vazio = mensagem do integrante
  fan_name text, body text default '' check (char_length(body) <= 1000), image_path text,
  created_at timestamptz not null default now());
create or replace function public.bubble_admin() returns boolean language sql stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role::text = 'admin') $$;
create or replace function public.bubble_owns(p uuid) returns boolean language sql stable as $$
  select public.bubble_admin() or exists (select 1 from public.bubble_profiles where id = p and owner_id = auth.uid()) $$;
create or replace function public.bubble_fan_name() returns trigger language plpgsql as $$
begin
  if new.fan_id is null then new.fan_name := null;
  else select coalesce(display_name,'Fã') into new.fan_name from public.profiles where id = auth.uid(); end if;
  return new;
end $$;
drop trigger if exists bubble_fan_name on public.bubble_messages;
create trigger bubble_fan_name before insert on public.bubble_messages for each row execute function public.bubble_fan_name();
alter table public.bubble_profiles enable row level security;
alter table public.bubble_messages enable row level security;
grant select, insert, update, delete on public.bubble_profiles to authenticated;
grant select, insert, delete on public.bubble_messages to authenticated;
drop policy if exists ver on public.bubble_profiles;
create policy ver on public.bubble_profiles for select to authenticated using (true);
drop policy if exists criar on public.bubble_profiles;
create policy criar on public.bubble_profiles for insert to authenticated with check (owner_id = auth.uid()
  and exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','editor')));
drop policy if exists mudar on public.bubble_profiles;
create policy mudar on public.bubble_profiles for update to authenticated using (owner_id = auth.uid() or public.bubble_admin());
drop policy if exists apagar on public.bubble_profiles;
create policy apagar on public.bubble_profiles for delete to authenticated using (owner_id = auth.uid() or public.bubble_admin());
drop policy if exists ver on public.bubble_messages;
create policy ver on public.bubble_messages for select to authenticated
  using (fan_id is null or fan_id = auth.uid() or public.bubble_owns(profile_id));
drop policy if exists enviar on public.bubble_messages;
create policy enviar on public.bubble_messages for insert to authenticated
  with check (fan_id = auth.uid() or (fan_id is null and public.bubble_owns(profile_id)));
drop policy if exists apagar on public.bubble_messages;
create policy apagar on public.bubble_messages for delete to authenticated
  using (fan_id = auth.uid() or (fan_id is null and public.bubble_owns(profile_id)));
drop policy if exists bubble_fotos_ver on storage.objects;
create policy bubble_fotos_ver on storage.objects for select to authenticated using (bucket_id = 'prins-images' and name like 'bubble/%');
drop policy if exists bubble_fotos_enviar on storage.objects;
create policy bubble_fotos_enviar on storage.objects for insert to authenticated with check (bucket_id = 'prins-images' and name like 'bubble/%'
  and exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','editor')));
notify pgrst, 'reload schema';
