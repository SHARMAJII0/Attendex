-- Attendex database schema for Supabase (Postgres)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe to re-run: uses if not exists / drop policy if exists.

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  code text check (code is null or char_length(code) <= 32),
  teacher text check (teacher is null or char_length(teacher) <= 120),
  room text check (room is null or char_length(room) <= 60),
  color text not null default '#FF9500' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id) -- enables composite owner-checking foreign keys
);

create table if not exists public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null,
  date date not null,
  status text not null check (status in ('present', 'late', 'absent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, subject_id, date), -- idempotent upsert key
  constraint entries_subject_owner_fk
    foreign key (subject_id, user_id) references public.subjects(id, user_id) on delete cascade
);

create table if not exists public.timetable (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null,
  day smallint not null check (day between 0 and 6), -- 0 = Monday, 6 = Sunday
  start_time time not null,
  end_time time not null,
  room text check (room is null or char_length(room) <= 60),
  teacher text check (teacher is null or char_length(teacher) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timetable_subject_owner_fk
    foreign key (subject_id, user_id) references public.subjects(id, user_id) on delete cascade
);

create index if not exists subjects_user_id_idx on public.subjects (user_id);
create index if not exists entries_user_id_date_idx on public.attendance_entries (user_id, date desc);
create index if not exists entries_user_id_subject_idx on public.attendance_entries (user_id, subject_id);
create index if not exists timetable_user_id_day_idx on public.timetable (user_id, day);

-- Automatic updated_at maintenance
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists subjects_updated_at on public.subjects;
create trigger subjects_updated_at before update on public.subjects
  for each row execute function public.set_updated_at();

drop trigger if exists entries_updated_at on public.attendance_entries;
create trigger entries_updated_at before update on public.attendance_entries
  for each row execute function public.set_updated_at();

drop trigger if exists timetable_updated_at on public.timetable;
create trigger timetable_updated_at before update on public.timetable
  for each row execute function public.set_updated_at();

-- Row Level Security: authenticated users may only access their own rows.
alter table public.subjects enable row level security;
alter table public.attendance_entries enable row level security;
alter table public.timetable enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['subjects', 'attendance_entries', 'timetable'] loop
    execute format('drop policy if exists "own_select" on public.%I', t);
    execute format('create policy "own_select" on public.%I for select to authenticated using (auth.uid() is not null and auth.uid() = user_id)', t);

    execute format('drop policy if exists "own_insert" on public.%I', t);
    execute format('create policy "own_insert" on public.%I for insert to authenticated with check (auth.uid() is not null and auth.uid() = user_id)', t);

    execute format('drop policy if exists "own_update" on public.%I', t);
    execute format('create policy "own_update" on public.%I for update to authenticated using (auth.uid() is not null and auth.uid() = user_id) with check (auth.uid() is not null and auth.uid() = user_id)', t);

    execute format('drop policy if exists "own_delete" on public.%I', t);
    execute format('create policy "own_delete" on public.%I for delete to authenticated using (auth.uid() is not null and auth.uid() = user_id)', t);
  end loop;
end $$;

-- Server-side aggregation for dashboard/analytics: one query, no N+1, no full history download.
create or replace function public.attendex_summary()
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with mine as (
    select e.subject_id, e.status
    from public.attendance_entries e
    where e.user_id = auth.uid()
  ),
  overall as (
    select
      count(*)::int as delivered,
      count(*) filter (where status in ('present', 'late'))::int as attended,
      count(*) filter (where status = 'present')::int as present,
      count(*) filter (where status = 'late')::int as late,
      count(*) filter (where status = 'absent')::int as absent
    from mine
  ),
  per_subject as (
    select
      subject_id::text as id,
      count(*)::int as delivered,
      count(*) filter (where status in ('present', 'late'))::int as attended,
      count(*) filter (where status = 'present')::int as present,
      count(*) filter (where status = 'late')::int as late,
      count(*) filter (where status = 'absent')::int as absent,
      case when count(*) = 0 then 100.0
           else round(100.0 * count(*) filter (where status in ('present', 'late')) / count(*), 1)
      end::numeric as percent
    from mine
    group by subject_id
  )
  select jsonb_build_object(
    'overall', (select jsonb_build_object(
      'delivered', delivered, 'attended', attended, 'present', present,
      'late', late, 'absent', absent,
      'percent', case when delivered = 0 then 100.0 else round(100.0 * attended / delivered, 1) end
    ) from overall),
    'bySubject', coalesce((select jsonb_object_agg(id, to_jsonb(per_subject) - 'id') from per_subject), '{}'::jsonb)
  );
$$;

revoke all on function public.attendex_summary() from public, anon;
grant execute on function public.attendex_summary() to authenticated;
