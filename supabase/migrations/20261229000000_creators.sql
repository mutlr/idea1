-- Creators send in their own recipes, with a record of what they agreed to. An editor checks each one before it reaches the library.
-- Closed until someone (1) approves a permission text and (2) invites a creator's email address. Neither can be done from the app.

create table public.permission_texts (
  version int primary key,
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  approved boolean not null default false, -- true once the wording has been checked; the newest approved text is used
  created_at timestamptz not null default now()
);
create table public.creator_invites (
  email text primary key check (email = lower(btrim(email))),
  created_at timestamptz not null default now()
);
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  recipe jsonb not null check (jsonb_typeof(recipe) = 'object' and pg_column_size(recipe) < 60000),
  video text not null check (length(video) <= 500),
  platform text not null check (platform in ('youtube', 'tiktok', 'instagram')),
  account text not null check (length(account) between 2 and 60),
  permission int not null references public.permission_texts, -- the wording that was on screen
  agreed_at timestamptz not null default now(),
  status text not null default 'waiting' check (status in ('waiting', 'added', 'declined', 'withdrawn')),
  note text not null default '',
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  library_id uuid references public.library_recipes on delete set null
);
create index submissions_user on public.submissions (user_id);
create index submissions_waiting on public.submissions (agreed_at) where status = 'waiting';

alter table public.permission_texts enable row level security;
alter table public.creator_invites enable row level security;
alter table public.submissions enable row level security;
revoke all on public.permission_texts, public.creator_invites, public.submissions from anon, authenticated;
grant all on public.permission_texts, public.creator_invites, public.submissions to service_role;

-- A text that someone agreed to must stay as it was. New wording gets a new version.
create function public.keep_agreed_text() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.lines is distinct from old.lines and exists (select 1 from public.submissions where permission = old.version) then raise exception 'someone agreed to this text: add a new version'; end if;
  return new;
end $$;
create trigger keep_agreed_text before update on public.permission_texts for each row execute function public.keep_agreed_text();

-- When a submission goes, for example with its creator's account, the recipe leaves the library too.
create function public.drop_library_copy() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.library_recipes where id = old.library_id; return old; end $$;
create trigger drop_library_copy after delete on public.submissions for each row execute function public.drop_library_copy();

insert into public.permission_texts (version, lines) values (1, '[
  "The recipe is mine, or I have the right to share it.",
  "Munchlore may show, translate and reformat the recipe, and include it in free and paid search.",
  "Munchlore may show my name and link to or embed the video.",
  "I can withdraw permission at any time, and the recipe will be removed."
]');

create function public.creator_start() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); invited boolean; p public.permission_texts;
begin
  if me is null then return jsonb_build_object('error', 'signin'); end if;
  select exists (select 1 from auth.users u join public.creator_invites i on i.email = lower(u.email) where u.id = me and u.email_confirmed_at is not null) into invited;
  select * into p from public.permission_texts where approved order by version desc limit 1;
  return jsonb_build_object('invited', invited, 'permission', case when invited and p.version is not null then jsonb_build_object('version', p.version, 'lines', p.lines) end,
    'submissions', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', recipe ->> 'title', 'video', video, 'platform', platform, 'status', status, 'note', note, 'at', agreed_at) order by agreed_at desc), '[]') from public.submissions where user_id = me));
end $$;

create function public.creator_submit(p_recipe jsonb, p_video text, p_account text, p_permission int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s jsonb := public.creator_start(); v text := btrim(p_video); host text; kind text;
begin
  if s ? 'error' then return s; end if;
  if not (s ->> 'invited')::boolean then return jsonb_build_object('error', 'invite'); end if;
  -- The agreement is to the text that was on screen, so an older or unapproved one isn't accepted.
  if p_permission is null or (s -> 'permission' ->> 'version')::int is distinct from p_permission then return jsonb_build_object('error', 'permission'); end if;
  if v ~ '\s' or v !~ '^https://[A-Za-z0-9.-]+/.' then return jsonb_build_object('error', 'video'); end if;
  host := lower(substring(v from '^https://([^/]+)'));
  kind := case when host ~ '(^|\.)(youtube\.com|youtu\.be)$' then 'youtube' when host ~ '(^|\.)tiktok\.com$' then 'tiktok' when host ~ '(^|\.)instagram\.com$' then 'instagram' end;
  if kind is null then return jsonb_build_object('error', 'video'); end if;
  if coalesce(length(btrim(p_account)), 0) not between 2 and 60 then return jsonb_build_object('error', 'account'); end if;
  if jsonb_typeof(p_recipe) is distinct from 'object' or coalesce(btrim(p_recipe ->> 'title'), '') = '' or jsonb_typeof(p_recipe -> 'ingredients') is distinct from 'array' or jsonb_array_length(p_recipe -> 'ingredients') = 0
    or jsonb_typeof(p_recipe -> 'steps') is distinct from 'array' or jsonb_array_length(p_recipe -> 'steps') = 0 then return jsonb_build_object('error', 'recipe'); end if;
  perform pg_advisory_xact_lock(hashtext(me::text)); -- two taps at once must not both pass the checks below
  if exists (select 1 from public.submissions where user_id = me and video = v and status in ('waiting', 'added')) then return jsonb_build_object('error', 'twice'); end if;
  if (select count(*) from public.submissions where user_id = me and agreed_at > now() - interval '1 day') >= 30 then return jsonb_build_object('error', 'many'); end if;
  insert into public.submissions (user_id, recipe, video, platform, account, permission) values (me, p_recipe, v, kind, btrim(p_account), p_permission);
  return public.creator_start();
end $$;

-- Withdrawing takes the recipe out of the library at once. The record stays, to show what was agreed and when it ended.
create function public.creator_withdraw(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare gone uuid;
begin
  select library_id into gone from public.submissions where id = p_id and user_id = auth.uid() for update;
  update public.submissions set status = 'withdrawn' where id = p_id and user_id = auth.uid() and status in ('waiting', 'added');
  if found then delete from public.library_recipes where id = gone; end if;
  return public.creator_start();
end $$;

create function public.review_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_editor() then return jsonb_build_object('error', 'editor'); end if;
  return jsonb_build_object('waiting', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'recipe', s.recipe, 'video', s.video, 'platform', s.platform, 'account', s.account, 'email', u.email, 'permission', s.permission, 'at', s.agreed_at) order by s.agreed_at), '[]')
    from public.submissions s join auth.users u on u.id = s.user_id where s.status = 'waiting'));
end $$;

-- p_checked: the editor made sure that this person controls the account, for example with a message sent from it.
create function public.review_submission(p_id uuid, p_add boolean, p_checked boolean default false, p_note text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.submissions; v uuid;
begin
  if not public.is_editor() then return jsonb_build_object('error', 'editor'); end if;
  select * into s from public.submissions where id = p_id and status = 'waiting' for update;
  if s.id is null then return public.review_list(); end if;
  if p_add then
    if p_checked is not true then return jsonb_build_object('error', 'account'); end if;
    insert into public.library_recipes (data, created_by) values ((s.recipe - 'id' - 'savedAt') || jsonb_build_object('creator', jsonb_build_object('name', s.account, 'handle', case when s.account like '@%' then s.account else '' end),
      'source', jsonb_build_object('type', 'creator', 'platform', s.platform, 'url', s.video, 'demo', false)), auth.uid()) returning id into v;
  end if;
  update public.submissions set status = case when p_add then 'added' else 'declined' end, note = left(btrim(coalesce(p_note, '')), 300), reviewed_by = auth.uid(), reviewed_at = now(), library_id = v where id = s.id;
  return public.review_list();
end $$;

revoke all on function public.keep_agreed_text(), public.drop_library_copy(), public.creator_start(), public.creator_submit(jsonb, text, text, int), public.creator_withdraw(uuid), public.review_list(), public.review_submission(uuid, boolean, boolean, text) from public, anon, authenticated;
grant execute on function public.creator_start(), public.creator_submit(jsonb, text, text, int), public.creator_withdraw(uuid), public.review_list(), public.review_submission(uuid, boolean, boolean, text) to authenticated;
