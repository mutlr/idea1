-- Accounts are Supabase Auth users. This adds the paid plan, the AI search limit and the shared library.

create table public.memberships (
  user_id uuid primary key references auth.users on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'plus')),
  ends_at timestamptz,              -- null: no end date
  editor boolean not null default false, -- may add recipes to the shared library
  updated_at timestamptz not null default now()
);
create table public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  searches int not null default 0,
  primary key (user_id, day)
);
create table public.library_recipes (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null check (jsonb_typeof(data) = 'object' and data ? 'title' and pg_column_size(data) < 60000),
  published boolean not null default true,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index library_newest on public.library_recipes (created_at desc) where published;

alter table public.memberships enable row level security;
alter table public.ai_usage enable row level security;
alter table public.library_recipes enable row level security;
revoke all on public.memberships, public.ai_usage, public.library_recipes from anon, authenticated;
grant all on public.memberships, public.ai_usage, public.library_recipes to service_role;

-- People can read their own plan. Nobody can change a plan from the app: payments will do that on the server.
grant select on public.memberships to authenticated;
create policy "read own membership" on public.memberships for select to authenticated using (user_id = (select auth.uid()));

grant select on public.library_recipes to anon, authenticated;
grant insert, update, delete on public.library_recipes to authenticated;
create policy "anyone reads the library" on public.library_recipes for select to anon, authenticated using (published);
create function public.is_editor() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.memberships where user_id = auth.uid() and editor) $$;
create policy "editors read all" on public.library_recipes for select to authenticated using ((select public.is_editor()));
create policy "editors add" on public.library_recipes for insert to authenticated with check ((select public.is_editor()));
create policy "editors change" on public.library_recipes for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "editors remove" on public.library_recipes for delete to authenticated using ((select public.is_editor()));

-- Checks the plan and counts one search, in one step so that parallel requests can't pass the limit.
create function public.use_ai_search(p_user uuid, p_limit int) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.memberships where user_id = p_user and plan = 'plus' and (ends_at is null or ends_at > now())) then
    return 'plan';
  end if;
  insert into public.ai_usage as u (user_id, day, searches) values (p_user, current_date, 1)
    on conflict (user_id, day) do update set searches = u.searches + 1 where u.searches < p_limit;
  return case when found then 'ok' else 'limit' end;
end $$;

create function public.delete_my_account() returns void language sql security definer set search_path = '' as
  $$ delete from auth.users where id = auth.uid() $$;

revoke all on function public.use_ai_search(uuid, int), public.delete_my_account(), public.is_editor() from public, anon, authenticated;
grant execute on function public.use_ai_search(uuid, int) to service_role;
grant execute on function public.delete_my_account(), public.is_editor() to authenticated;
