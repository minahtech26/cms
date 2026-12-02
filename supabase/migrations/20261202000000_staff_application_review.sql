drop policy if exists sessions_select on public.attendance_sessions;
create policy sessions_select on public.attendance_sessions for select to authenticated
  using (
    public.is_admin()
    or public.is_hod_of(department_id)
    or staff_profile_id = auth.uid()
    or public.is_enrolled(public.current_student_id(), subject_id)
  );

create table public.staff_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 3 and 120),
  email text not null,
  phone text not null,
  employee_id text not null,
  requested_department text not null default '',
  designation text not null,
  qualification text not null,
  joining_date date not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  department_id uuid references public.departments (id) on delete set null,
  profile_id uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index staff_applications_pending_email_unique
  on public.staff_applications (lower(email)) where status = 'pending';
create unique index staff_applications_pending_employee_unique
  on public.staff_applications (lower(employee_id)) where status = 'pending';
create index staff_applications_status_created_idx
  on public.staff_applications (status, created_at desc);

alter table public.staff_applications enable row level security;
revoke all on public.staff_applications from anon, authenticated;
grant select on public.staff_applications to authenticated;
grant all on public.staff_applications to service_role;

create policy staff_applications_admin_read
  on public.staff_applications for select to authenticated
  using (public.is_admin());

create table public.staff_application_rate_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0
);
alter table public.staff_application_rate_limits enable row level security;
revoke all on public.staff_application_rate_limits from public, anon, authenticated;
grant all on public.staff_application_rate_limits to service_role;

create or replace function public.consume_staff_application_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_attempts integer;
begin
  if p_key_hash !~ '^[0-9a-f]{64}$' or p_limit < 1 or p_limit > 20
    or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'Invalid rate-limit parameters' using errcode = '22023';
  end if;

  insert into public.staff_application_rate_limits as current_limit
    (key_hash, window_started_at, attempt_count)
  values (p_key_hash, now(), 1)
  on conflict (key_hash) do update
  set window_started_at = case
        when current_limit.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
        else current_limit.window_started_at
      end,
      attempt_count = case
        when current_limit.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
        else current_limit.attempt_count + 1
      end
  returning attempt_count into current_attempts;

  return current_attempts <= p_limit;
end;
$$;

revoke all on function public.consume_staff_application_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_staff_application_rate_limit(text, integer, integer) to service_role;
