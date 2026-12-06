-- Deck Detective accounts: run this once in the Supabase SQL editor (Database > SQL editor > New query).
-- Safe to run again: it only creates what's missing and replaces the functions.

-- One row per player: their public name (optional) and a copy of their saved progress.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text check (name is null or name ~ '^[A-Za-z0-9_.-][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9_.-]$'),
  save jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_name_unique on public.profiles (lower(name));

alter table public.profiles enable row level security;
drop policy if exists "read own profile" on public.profiles;
drop policy if exists "create own profile" on public.profiles;
drop policy if exists "update own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "create own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Newer Supabase projects don't give the API access to new tables automatically, so grant it here.
-- Signed-in players can read, create and update rows; the policies above limit them to their own row.
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;

-- Daily results for the leaderboards. Players can't read or write this table directly;
-- results only go in through submit_daily, which accepts today's case only, once per player.
create table if not exists public.daily_results (
  user_id uuid not null references auth.users (id) on delete cascade,
  day int not null,
  clues smallint not null check (clues between 0 and 6), -- clues used to solve (0-5), or 6 for unsolved
  win boolean not null,
  at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_results enable row level security;
revoke all on public.daily_results from anon, authenticated;

-- Today's case number (day 0 = 1 December 2026), by the calendar in US Eastern time, like the game.
create or replace function public.dd_today() returns int
language sql stable set search_path = '' as $$
  select ((now() at time zone 'America/New_York')::date - date '2026-12-01')::int
$$;

create or replace function public.submit_daily(p_day int, p_clues int, p_win boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t int := public.dd_today();
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_clues is null or p_clues < 0 or p_clues > 6 then raise exception 'Bad clue count'; end if;
  -- today's case only, with 15 minutes' grace after midnight for a case finished just before it
  if not (p_day = t or (p_day = t - 1 and (now() at time zone 'America/New_York')::time < time '00:15')) then
    raise exception 'Only today''s case counts';
  end if;
  insert into public.daily_results (user_id, day, clues, win)
  values (auth.uid(), p_day, case when p_win then least(p_clues, 5) else 6 end, p_win)
  on conflict (user_id, day) do nothing;
end
$$;

-- Fastest solvers of one case: fewest clues first, then whoever solved it earliest. Only players with a name.
create or replace function public.leaderboard_day(p_day int)
returns table (rank bigint, name text, clues smallint, solved_at timestamptz, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select rank() over (order by r.clues, r.at), p.name, r.clues, r.at, r.user_id = auth.uid()
  from public.daily_results r join public.profiles p on p.id = r.user_id
  where r.day = p_day and r.win and p.name is not null and p_day <= public.dd_today()
  order by r.clues, r.at
  limit 100
$$;

-- Longest current daily streaks (cases solved on their own day while signed in), with each player's best.
create or replace function public.leaderboard_streaks()
returns table (rank bigint, name text, streak int, best int, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with w as (
    select user_id, day, day - row_number() over (partition by user_id order by day) as grp
    from public.daily_results where win
  ), runs as (
    select user_id, count(*)::int as len, max(day) as last from w group by user_id, grp
  ), s as (
    select user_id,
           coalesce(max(len) filter (where last >= public.dd_today() - 1), 0) as streak,
           max(len) as best
    from runs group by user_id
  )
  select rank() over (order by s.streak desc, s.best desc), p.name, s.streak, s.best, s.user_id = auth.uid()
  from s join public.profiles p on p.id = s.user_id
  where p.name is not null and s.streak > 0
  order by s.streak desc, s.best desc
  limit 100
$$;

-- Deletes the signed-in player's account. Their profile and results go with it (on delete cascade).
create or replace function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

revoke all on function public.submit_daily(int, int, boolean) from public, anon;
revoke all on function public.delete_account() from public, anon;
revoke all on function public.leaderboard_day(int) from public;
revoke all on function public.leaderboard_streaks() from public;
grant execute on function public.submit_daily(int, int, boolean) to authenticated;
grant execute on function public.delete_account() to authenticated;
grant execute on function public.leaderboard_day(int) to anon, authenticated;
grant execute on function public.leaderboard_streaks() to anon, authenticated;
grant execute on function public.dd_today() to anon, authenticated;
