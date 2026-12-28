-- Backup and sync, and one shopping list for a household.
-- A space holds one person's things ('personal') or a household's list ('household'). Every change gets the space's
-- next number, so a phone asks only for what is newer than the last number it saw.

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('personal', 'household')),
  seq bigint not null default 0,
  code text unique,                 -- invites to a household, until code_until
  code_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_space_of_a_kind on public.spaces (owner, kind);
create table public.household_members (
  user_id uuid primary key references auth.users on delete cascade, -- one household per person
  space uuid not null references public.spaces on delete cascade,
  name text not null check (length(name) between 1 and 40),
  joined_at timestamptz not null default now()
);
create index household_members_space on public.household_members (space);
create table public.sync_rows (
  space uuid not null references public.spaces on delete cascade,
  kind text not null check (kind ~ '^[a-z]{1,20}$'),
  id text not null check (length(id) between 1 and 100),
  data jsonb check (data is null or (jsonb_typeof(data) = 'object' and length(data::text) < 200000)), -- null: deleted
  seq bigint not null,
  primary key (space, kind, id)
);
create index sync_rows_newest on public.sync_rows (space, seq);
create table public.join_tries (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  tries int not null default 0,
  primary key (user_id, day)
);

alter table public.spaces enable row level security;
alter table public.household_members enable row level security;
alter table public.sync_rows enable row level security;
alter table public.join_tries enable row level security;
revoke all on public.spaces, public.household_members, public.sync_rows, public.join_tries from anon, authenticated;
grant all on public.spaces, public.household_members, public.sync_rows, public.join_tries to service_role;

create function public.has_plus(p_user uuid) returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.memberships where user_id = p_user and plan = 'plus' and (ends_at is null or ends_at > now())) $$;
create function public.my_space_ids() returns setof uuid language sql stable security definer set search_path = '' as
  $$ select id from public.spaces where owner = auth.uid() and kind = 'personal' union all select space from public.household_members where user_id = auth.uid() $$;

-- Reading needs no plan, so someone whose Plus has ended still gets their backup. All writing goes through sync_push.
grant select on public.sync_rows to authenticated;
create policy "read own spaces" on public.sync_rows for select to authenticated using (space in (select public.my_space_ids()));

create function public.sync_start() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); plus boolean := public.has_plus(me); h public.spaces;
begin
  if me is null then return jsonb_build_object('error', 'signin'); end if;
  if plus then insert into public.spaces (owner, kind) values (me, 'personal') on conflict (owner, kind) do nothing; end if;
  select s.* into h from public.household_members m join public.spaces s on s.id = m.space where m.user_id = me;
  return jsonb_build_object('user', me, 'plus', plus,
    'personal', (select jsonb_build_object('id', id, 'seq', seq) from public.spaces where owner = me and kind = 'personal'),
    'household', case when h.id is not null then jsonb_build_object('id', h.id, 'seq', h.seq, 'owner', h.owner = me, 'active', public.has_plus(h.owner),
      'code', case when h.owner = me and h.code_until > now() then h.code end, 'code_until', case when h.owner = me and h.code_until > now() then h.code_until end,
      'members', (select jsonb_agg(jsonb_build_object('id', user_id, 'name', name, 'me', user_id = me, 'owner', user_id = h.owner) order by joined_at, user_id) from public.household_members where space = h.id)) end);
end $$;

-- p_since is the last number the phone saw. If someone else changed the space meanwhile, the phone has to read that first.
create function public.sync_push(p_space uuid, p_since bigint, p_rows jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.spaces; n int := jsonb_array_length(p_rows);
begin
  if n > 500 then raise exception 'too many rows'; end if;
  select * into s from public.spaces where id = p_space and id in (select public.my_space_ids()) for update;
  if s.id is null then return jsonb_build_object('error', 'gone'); end if;
  if not public.has_plus(s.owner) then return jsonb_build_object('error', 'plan'); end if;
  if s.seq <> p_since then return jsonb_build_object('error', 'stale'); end if;
  if s.kind = 'household' and exists (select 1 from jsonb_array_elements(p_rows) r where r ->> 'kind' is distinct from 'item') then raise exception 'wrong kind'; end if;
  insert into public.sync_rows as t (space, kind, id, data, seq)
    select s.id, r ->> 'kind', r ->> 'id', nullif(r -> 'data', 'null'::jsonb), s.seq + o from jsonb_array_elements(p_rows) with ordinality as x (r, o)
    on conflict (space, kind, id) do update set data = excluded.data, seq = excluded.seq;
  if (select count(*) from public.sync_rows where space = s.id and data is not null) > (case s.kind when 'household' then 1000 else 10000 end) then raise exception 'full'; end if;
  update public.spaces set seq = s.seq + n where id = s.id;
  return jsonb_build_object('seq', s.seq + n);
end $$;

-- Eight letters and digits, without the ones that look alike. Bytes 6 and 8 of a random UUID aren't random, so they are skipped.
create function public.new_invite_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b, i) % 32 + 1, 1), '')
  from (select uuid_send(gen_random_uuid()) as b) r, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i $$;

create function public.household_create(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid; name text := btrim(p_name);
begin
  if not public.has_plus(me) then return jsonb_build_object('error', 'plan'); end if;
  if coalesce(length(name), 0) not between 1 and 40 then return jsonb_build_object('error', 'name'); end if;
  if exists (select 1 from public.household_members where user_id = me) then return jsonb_build_object('error', 'already'); end if;
  insert into public.spaces (owner, kind, code, code_until) values (me, 'household', public.new_invite_code(), now() + interval '7 days') returning id into v;
  insert into public.household_members (user_id, space, name) values (me, v, name);
  return public.sync_start();
end $$;

create function public.household_invite() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.spaces set code = public.new_invite_code(), code_until = now() + interval '7 days' where owner = auth.uid() and kind = 'household';
  return public.sync_start();
end $$;

-- Wrong codes are counted, so that nobody can guess their way in. Errors are returned, not raised: raising would undo the count.
create function public.household_join(p_code text, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); h public.spaces; n int; name text := btrim(p_name);
begin
  if me is null then return jsonb_build_object('error', 'signin'); end if;
  if coalesce(length(name), 0) not between 1 and 40 then return jsonb_build_object('error', 'name'); end if;
  if exists (select 1 from public.household_members where user_id = me) then return jsonb_build_object('error', 'already'); end if;
  insert into public.join_tries as j (user_id, tries) values (me, 1) on conflict (user_id, day) do update set tries = j.tries + 1 returning tries into n;
  if n > 20 then return jsonb_build_object('error', 'tries'); end if;
  select * into h from public.spaces where kind = 'household' and code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) and code_until > now() for update;
  if h.id is null then return jsonb_build_object('error', 'invite'); end if;
  if not public.has_plus(h.owner) then return jsonb_build_object('error', 'paused'); end if;
  if (select count(*) from public.household_members where space = h.id) >= 6 then return jsonb_build_object('error', 'house_full'); end if;
  insert into public.household_members (user_id, space, name) values (me, h.id, name);
  return public.sync_start();
end $$;

-- When the owner leaves, the shared list ends for everyone. Each phone keeps its own copy.
create function public.household_leave() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  delete from public.spaces where owner = auth.uid() and kind = 'household';
  delete from public.household_members where user_id = auth.uid();
  return public.sync_start();
end $$;

-- Removing someone also ends the current code, so that they can't come back with it.
create function public.household_remove(p_user uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from public.spaces where owner = auth.uid() and kind = 'household';
  if v is not null and p_user is distinct from auth.uid() then
    delete from public.household_members where space = v and user_id = p_user;
    update public.spaces set code = null, code_until = null where id = v;
  end if;
  return public.sync_start();
end $$;

revoke all on function public.has_plus(uuid), public.my_space_ids(), public.new_invite_code(), public.sync_start(), public.sync_push(uuid, bigint, jsonb),
  public.household_create(text), public.household_invite(), public.household_join(text, text), public.household_leave(), public.household_remove(uuid) from public, anon, authenticated;
grant execute on function public.my_space_ids(), public.sync_start(), public.sync_push(uuid, bigint, jsonb),
  public.household_create(text), public.household_invite(), public.household_join(text, text), public.household_leave(), public.household_remove(uuid) to authenticated;
