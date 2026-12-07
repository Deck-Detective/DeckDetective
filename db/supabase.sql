-- Deck Detective accounts (profile name + synced progress): run this once in the Supabase SQL editor (Database > SQL editor > New query).
-- Safe to run again: it only creates what's missing and replaces the functions.

-- One row per player: their profile name (optional, only shown to them) and a copy of their saved progress.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text check (name is null or name ~ '^[A-Za-z0-9_.-][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9_.-]$'),
  save jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
-- Names are private now, so they don't need to be unique (earlier versions required that).
drop index if exists public.profiles_name_unique;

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

-- Leaderboard pieces from earlier versions of the game (removed December 2026). Safe to run even if they never existed.
drop function if exists public.leaderboard_day(int);
drop function if exists public.leaderboard_streaks();
drop function if exists public.submit_daily(int, int, boolean);
drop function if exists public.dd_today();
drop table if exists public.daily_results;

-- Deletes the signed-in player's account. Their profile row goes with it (on delete cascade).
create or replace function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Safeguard for "Ways to sign in" (manual identity linking, December 2026).
-- Refuses to attach an extra sign-in to an existing account when the provider hasn't verified that
-- sign-in's email and it differs from the account's email. Discord can hand over unverified emails;
-- without this, someone could attach a Discord login carrying another person's address to their own
-- account, and that person's later Google sign-in would be linked into it.
-- Brand-new accounts (no identities yet) are not affected.
create or replace function public.guard_identity_link() returns trigger
language plpgsql security definer set search_path = '' as $$
declare acct_email text;
begin
  if exists (select 1 from auth.identities where user_id = new.user_id) then
    select email into acct_email from auth.users where id = new.user_id;
    if coalesce((new.identity_data->>'email_verified')::boolean, false) = false
       and lower(coalesce(new.identity_data->>'email', '')) is distinct from lower(coalesce(acct_email, '')) then
      raise exception 'unverified email: this sign-in can''t be added to an existing account';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_identity_link on auth.identities;
create trigger guard_identity_link before insert on auth.identities
  for each row execute function public.guard_identity_link();
