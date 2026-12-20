-- F-Mind initial Neon PostgreSQL schema & Row Level Security (RLS)
-- Apply this script in the Neon SQL editor or via the Neon HTTP SQL API.

create table if not exists public.fmind_user_data (
  user_id uuid primary key default auth.uid() references neon_auth."user" (id) on delete cascade,
  schema_version integer not null default 2,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Trigger to keep updated_at current on every update
create or replace function public.fmind_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_fmind_user_data_updated_at on public.fmind_user_data;
create trigger trg_fmind_user_data_updated_at
  before update on public.fmind_user_data
  for each row execute function public.fmind_set_updated_at();

-- Enable strict Row Level Security
alter table public.fmind_user_data enable row level security;

revoke all on table public.fmind_user_data from public, anonymous;
grant select, insert, update, delete on table public.fmind_user_data to authenticated;

drop policy if exists "Users can read own F-Mind data" on public.fmind_user_data;
create policy "Users can read own F-Mind data"
  on public.fmind_user_data
  for select
  to authenticated
  using (auth.user_id() = user_id::text);

drop policy if exists "Users can insert own F-Mind data" on public.fmind_user_data;
create policy "Users can insert own F-Mind data"
  on public.fmind_user_data
  for insert
  to authenticated
  with check (auth.user_id() = user_id::text);

drop policy if exists "Users can update own F-Mind data" on public.fmind_user_data;
create policy "Users can update own F-Mind data"
  on public.fmind_user_data
  for update
  to authenticated
  using (auth.user_id() = user_id::text)
  with check (auth.user_id() = user_id::text);

drop policy if exists "Users can delete own F-Mind data" on public.fmind_user_data;
create policy "Users can delete own F-Mind data"
  on public.fmind_user_data
  for delete
  to authenticated
  using (auth.user_id() = user_id::text);

-- RPC allowing an authenticated user to permanently delete their own account (GDPR / Google Play compliance)
create or replace function public.delete_user_account()
returns void
language plpgsql
security definer
set search_path = public, auth, neon_auth
as $$
declare
  target_user_id uuid := auth.uid();
begin
  if target_user_id is null then
    raise exception 'Authentication required';
  end if;
  delete from public.fmind_user_data where user_id = target_user_id;
  delete from neon_auth."user" where id = target_user_id;
end;
$$;

revoke all on function public.delete_user_account() from public, anonymous;
grant execute on function public.delete_user_account() to authenticated;
