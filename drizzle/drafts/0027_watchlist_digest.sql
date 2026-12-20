-- DRAFT, NOT APPLIED. Needs Trippy's approval before it becomes a migration.
-- Daily watchlist email digest: opt-in per signed-in user, off by default.
create table if not exists public.watchlist_digest_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  -- Rotated to invalidate every old unsubscribe link.
  unsub_nonce uuid not null default gen_random_uuid(),
  last_sent_at timestamptz,
  -- watchlist-diff Snapshot taken when the last digest went out (server-written only).
  last_snapshot jsonb,
  updated_at timestamptz not null default now()
);

alter table public.watchlist_digest_prefs enable row level security;

-- Users read and toggle only their own row; snapshot, nonce and send time are server-only.
create policy "digest prefs: read own" on public.watchlist_digest_prefs
  for select to authenticated using (auth.uid() = user_id);
create policy "digest prefs: insert own" on public.watchlist_digest_prefs
  for insert to authenticated with check (auth.uid() = user_id);
create policy "digest prefs: update own" on public.watchlist_digest_prefs
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Column grants: table-wide UPDATE is never granted, so nonce, snapshot and send time stay server-only.
revoke all on public.watchlist_digest_prefs from anon, authenticated;
grant select on public.watchlist_digest_prefs to authenticated;
grant insert (user_id, enabled) on public.watchlist_digest_prefs to authenticated;
grant update (enabled, updated_at) on public.watchlist_digest_prefs to authenticated;
