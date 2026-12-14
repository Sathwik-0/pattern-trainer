-- Run in the Supabase SQL editor. Safe to re-run.
-- It does not alter tables that already exist with a different shape.

create table if not exists attempts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  problem_text text not null,
  correct_pattern text not null,
  guessed_pattern text,
  confidence integer,
  is_correct boolean,
  signals jsonb not null default '[]',
  explanation text,
  guess_explanation text,
  similar_problems jsonb not null default '[]',
  difficulty text,
  next_review_at timestamptz,
  review_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists attempts_review_idx on attempts (user_id, next_review_at);

create table if not exists pattern_stats (
  user_id text not null,
  pattern text not null,
  total_attempts integer not null default 0,
  correct_count integer not null default 0,
  mastery_level integer not null default 0,
  last_seen timestamptz not null default now(),
  unique (user_id, pattern)
);

create table if not exists pattern_confusion (
  user_id text not null,
  correct_pattern text not null,
  guessed_pattern text not null,
  count integer not null default 0,
  last_seen timestamptz not null default now(),
  unique (user_id, correct_pattern, guessed_pattern)
);

create table if not exists user_streaks (
  user_id text primary key,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_active_date date,
  updated_at timestamptz not null default now()
);

create table if not exists daily_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_date date not null unique,
  problem_text text not null,
  correct_pattern text not null
);

-- Access: the server writes with the service role key. The anon key can only
-- read, plus add the day's challenge. No browser code talks to Supabase.
alter table attempts enable row level security;
alter table pattern_stats enable row level security;
alter table pattern_confusion enable row level security;
alter table user_streaks enable row level security;
alter table daily_challenges enable row level security;

revoke all on attempts, pattern_stats, pattern_confusion, user_streaks, daily_challenges from anon, authenticated;
grant select on attempts, pattern_stats, pattern_confusion, user_streaks, daily_challenges to anon;
grant insert on daily_challenges to anon;
grant all on attempts, pattern_stats, pattern_confusion, user_streaks, daily_challenges to service_role;

drop policy if exists anon_read on attempts;
create policy anon_read on attempts for select to anon using (true);
drop policy if exists anon_read on pattern_stats;
create policy anon_read on pattern_stats for select to anon using (true);
drop policy if exists anon_read on pattern_confusion;
create policy anon_read on pattern_confusion for select to anon using (true);
drop policy if exists anon_read on user_streaks;
create policy anon_read on user_streaks for select to anon using (true);
drop policy if exists anon_read on daily_challenges;
create policy anon_read on daily_challenges for select to anon using (true);
drop policy if exists anon_insert on daily_challenges;
create policy anon_insert on daily_challenges for insert to anon with check (true);
