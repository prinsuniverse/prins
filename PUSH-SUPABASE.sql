create table if not exists public.push_aparelhos (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  dados jsonb not null);
alter table public.push_aparelhos enable row level security;
revoke all on public.push_aparelhos from anon, authenticated;
create or replace function public.salvar_aparelho(p_dados jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  insert into push_aparelhos(endpoint, user_id, dados) values (p_dados->>'endpoint', auth.uid(), p_dados)
  on conflict (endpoint) do update set user_id = excluded.user_id, dados = excluded.dados;
end $$;
revoke execute on function public.salvar_aparelho(jsonb) from public, anon;
grant execute on function public.salvar_aparelho(jsonb) to authenticated;
grant select, delete on public.push_aparelhos to service_role;
notify pgrst, 'reload schema';
