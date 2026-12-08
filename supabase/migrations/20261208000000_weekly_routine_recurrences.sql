create table if not exists public.routine_recurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null,
  category_color text,
  weekdays integer[] not null,
  planned_start text not null,
  planned_minutes integer not null default 30,
  execution_mode text not null default 'focused',
  notes text not null default '',
  starts_on date not null,
  ends_on date,
  generated_through date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint routine_recurrences_weekdays_valid
    check (
      cardinality(weekdays) > 0
      and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::integer[]
    ),
  constraint routine_recurrences_minutes_valid
    check (planned_minutes > 0),
  constraint routine_recurrences_start_time_valid
    check (planned_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  constraint routine_recurrences_date_range_valid
    check (ends_on is null or ends_on >= starts_on)
);

alter table public.routine_blocks
  add column if not exists recurrence_id uuid
  references public.routine_recurrences(id) on delete set null;

create index if not exists routine_recurrences_user_active_idx
  on public.routine_recurrences (user_id, active);

create index if not exists routine_blocks_recurrence_date_idx
  on public.routine_blocks (recurrence_id, date);

alter table public.routine_recurrences enable row level security;

drop policy if exists "Users manage their own routine recurrences"
  on public.routine_recurrences;
create policy "Users manage their own routine recurrences"
  on public.routine_recurrences
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
