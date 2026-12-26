-- Attendex database schema for Supabase (Postgres)
-- Run this in Supabase Dashboard -> SQL Editor -> New query -> Run

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code text,
  teacher text,
  room text,
  color text default '#FF9500',
  created_at timestamptz not null default now()
);

create table if not exists public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  date date not null,
  status text not null check (status in ('present', 'late', 'absent')),
  created_at timestamptz not null default now(),
  unique (user_id, subject_id, date)
);

create table if not exists public.timetable (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  day smallint not null check (day between 0 and 6), -- 0 = Monday, 6 = Sunday
  start_time time not null,
  end_time time not null,
  room text,
  teacher text,
  created_at timestamptz not null default now()
);

create index if not exists subjects_user_id_idx on public.subjects (user_id);
create index if not exists entries_user_id_date_idx on public.attendance_entries (user_id, date desc);
create index if not exists timetable_user_id_day_idx on public.timetable (user_id, day);

-- Row Level Security: every user can only see and change their own rows
alter table public.subjects enable row level security;
alter table public.attendance_entries enable row level security;
alter table public.timetable enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['subjects', 'attendance_entries', 'timetable'] loop
    execute format('drop policy if exists "own_select" on public.%I', t);
    execute format('create policy "own_select" on public.%I for select to authenticated using (auth.uid() = user_id)', t);

    execute format('drop policy if exists "own_insert" on public.%I', t);
    execute format('create policy "own_insert" on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);

    execute format('drop policy if exists "own_update" on public.%I', t);
    execute format('create policy "own_update" on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);

    execute format('drop policy if exists "own_delete" on public.%I', t);
    execute format('create policy "own_delete" on public.%I for delete to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;
