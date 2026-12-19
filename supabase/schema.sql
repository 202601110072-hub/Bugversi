-- BugVersity optional Supabase schema (run inside Supabase SQL Editor)
-- The app works fully offline via localStorage when these env vars are omitted.

create table if not exists public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('attendance', 'wifi', 'lift', 'mess')),
  label text not null,
  severity integer not null check (severity between 1 and 10),
  complaint text default '',
  college text not null default 'BugVersity',
  votes integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  college text not null,
  energy integer not null default 0,
  levels integer not null default 0,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.bug_reports enable row level security;
alter table public.leaderboard enable row level security;

create policy "Anyone can read bug reports"
  on public.bug_reports for select using (true);

create policy "Anyone can submit bug reports"
  on public.bug_reports for insert with check (true);

create policy "Anyone can upvote bug reports"
  on public.bug_reports for update using (true) with check (true);

create policy "Anyone can read leaderboard"
  on public.leaderboard for select using (true);

create policy "Anyone can submit leaderboard score"
  on public.leaderboard for insert with check (true);
