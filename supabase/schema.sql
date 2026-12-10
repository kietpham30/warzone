-- ============================================================
-- WARZONE ARENA — Supabase schema
-- Chạy toàn bộ file này trong Supabase SQL Editor.
-- Sau đó bật: Authentication → Providers → Anonymous sign-ins = ON
-- ============================================================

create table if not exists public.matches (
  id bigserial primary key,
  mode text not null default 'solo',
  duration_sec integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.match_players (
  id bigserial primary key,
  match_id bigint references public.matches(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  kills integer not null default 0,
  deaths integer not null default 0,
  score integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists match_players_name_idx on public.match_players (display_name);
create index if not exists match_players_user_idx on public.match_players (user_id);

alter table public.matches enable row level security;
alter table public.match_players enable row level security;

drop policy if exists "matches insert for authenticated" on public.matches;
drop policy if exists "matches read all" on public.matches;
drop policy if exists "match_players insert own" on public.match_players;
drop policy if exists "match_players read all" on public.match_players;

create policy "matches insert for authenticated"
  on public.matches for insert
  with check (auth.role() = 'authenticated');

create policy "matches read all"
  on public.matches for select
  using (true);

create policy "match_players insert own"
  on public.match_players for insert
  with check (auth.uid() = user_id);

create policy "match_players read all"
  on public.match_players for select
  using (true);

-- Bảng xếp hạng tổng hợp theo tên hiển thị.
-- SECURITY DEFINER để client ẩn danh không cần quyền đọc toàn bảng.
create or replace function public.top_players(lim integer default 20)
returns table (
  display_name text,
  kills bigint,
  deaths bigint,
  matches bigint,
  score bigint
)
language sql
security definer
set search_path = public
as $$
  select
    mp.display_name,
    sum(mp.kills)::bigint as kills,
    sum(mp.deaths)::bigint as deaths,
    count(*)::bigint as matches,
    sum(mp.score)::bigint as score
  from public.match_players mp
  group by mp.display_name
  order by kills desc, deaths asc
  limit greatest(1, least(coalesce(lim, 20), 100));
$$;

grant execute on function public.top_players(integer) to anon, authenticated;

-- ============================================================
-- (Tùy chọn) Xóa dữ liệu test:
-- truncate table public.match_players;
-- truncate table public.matches;
-- ============================================================
