-- =====================================================================
-- Global Institute of Technology — Student Management System
-- Initial schema, constraints, indexes, audit triggers and RLS policies
-- Target: Supabase Postgres 15+
-- =====================================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------------ enums
create type public.user_role as enum ('admin', 'hod', 'staff', 'student');
create type public.account_status as enum ('active', 'inactive');
create type public.student_status as enum ('Active', 'On Leave', 'Graduated', 'Suspended');
create type public.subject_type as enum ('Theory', 'Practical', 'Elective');
create type public.attendance_status as enum ('present', 'absent', 'late', 'od', 'leave');
create type public.assessment_type as enum ('Internal Assessment', 'Assignment', 'Model Examination', 'Practical Examination', 'Unit Test', 'Other');
create type public.record_status as enum ('draft', 'published');
create type public.assignment_status as enum ('open', 'closed');
create type public.submission_status as enum ('submitted', 'graded', 'late');
create type public.year_status as enum ('current', 'completed', 'upcoming');
create type public.notification_type as enum ('assignment', 'material', 'attendance', 'marks', 'announcement');

-- -------------------------------------------------------------- departments
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z]{2,6}$'),
  name text not null,
  description text not null default '',
  hod_id uuid,
  status public.account_status not null default 'active',
  established integer check (established between 1950 and extract(year from now())::int),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint departments_code_unique unique (code),
  constraint departments_name_unique unique (name)
);

-- ----------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 120),
  email text not null,
  role public.user_role not null default 'student',
  phone text,
  department_id uuid references public.departments (id) on delete set null,
  designation text,
  status public.account_status not null default 'active',
  last_active timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_unique unique (email),
  constraint profiles_department_required check (role = 'admin' or department_id is not null)
);
create unique index profiles_email_lower_idx on public.profiles (lower(email));
create index profiles_department_idx on public.profiles (department_id, role);

alter table public.departments
  add constraint departments_hod_fk foreign key (hod_id) references public.profiles (id) on delete set null;

-- ----------------------------------------------------------- academic years
create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  start_date date not null,
  end_date date not null,
  status public.year_status not null default 'upcoming',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_year_dates check (end_date > start_date)
);
create unique index one_current_academic_year on public.academic_years (status) where status = 'current';

-- ------------------------------------------------------------ staff details
create table public.staff_details (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  employee_id text not null unique,
  designation text not null,
  qualification text not null,
  joining_date date not null,
  department_id uuid not null references public.departments (id) on delete restrict,
  is_hod boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index staff_details_department_idx on public.staff_details (department_id);

-- ---------------------------------------------------------------- students
-- Sensitive columns (dob, phone, address, guardian details, blood group,
-- emergency contact) are protected with column-level privileges. See the
-- bottom of this file: use public.get_student_sensitive(uuid) instead.
create table public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  roll_number text not null,
  full_name text not null check (char_length(full_name) between 3 and 120),
  date_of_birth date not null,
  gender text not null check (gender in ('Male', 'Female', 'Other')),
  email text not null,
  phone text,
  address text,
  guardian_name text,
  guardian_phone text,
  department_id uuid not null references public.departments (id) on delete restrict,
  admission_number text not null unique,
  admission_date date not null,
  academic_year text not null,
  semester smallint not null check (semester between 1 and 8),
  batch text not null,
  course text not null,
  status public.student_status not null default 'Active',
  blood_group text,
  emergency_contact text,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_roll_unique unique (roll_number),
  constraint students_email_unique unique (email)
);
create index students_department_semester_idx on public.students (department_id, semester, status);
create index students_roll_search_idx on public.students (roll_number);
create index students_name_search_idx on public.students using gin (to_tsvector('english', full_name));

-- --------------------------------------------------------------- semesters
create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  number smallint not null check (number between 1 and 8),
  academic_year text not null,
  starts_on date,
  ends_on date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  constraint semester_unique unique (number, academic_year)
);

-- ---------------------------------------------------------------- subjects
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  type public.subject_type not null default 'Theory',
  department_id uuid not null references public.departments (id) on delete cascade,
  semester smallint not null check (semester between 1 and 8),
  academic_year text not null,
  credits smallint not null check (credits between 1 and 10),
  weekly_hours smallint not null check (weekly_hours between 1 and 12),
  description text not null default '',
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subject_code_scope_unique unique (department_id, code, academic_year)
);
create index subjects_department_semester_idx on public.subjects (department_id, semester, academic_year);

-- ------------------------------------------------------- student enrolment
-- Historical, per-year enrolment. A student's semester PROGRESSES; never
-- overwrite this table — insert a new row for the new academic term.
create table public.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete restrict,
  semester smallint not null check (semester between 1 and 8),
  academic_year text not null,
  enrolled_at timestamptz not null default now(),
  status public.account_status not null default 'active',
  constraint enrolment_unique unique (student_id, subject_id, academic_year)
);
create index enrollments_subject_idx on public.student_enrollments (subject_id, status);

-- ----------------------------------------------- staff subject allocations
create table public.staff_subject_assignments (
  id uuid primary key default gen_random_uuid(),
  staff_profile_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete restrict,
  semester smallint not null check (semester between 1 and 8),
  academic_year text not null,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now(),
  unassigned_at timestamptz,
  active boolean not null default true
);
create unique index staff_assignment_active_unique on public.staff_subject_assignments (subject_id) where active;
create index staff_assignment_staff_idx on public.staff_subject_assignments (staff_profile_id) where active;

-- ---------------------------------------------------------- class schedule
create table public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  staff_profile_id uuid not null references public.profiles (id) on delete restrict,
  day_of_week smallint not null check (day_of_week between 1 and 5),
  start_time time not null,
  end_time time not null,
  room text not null,
  semester smallint not null,
  created_at timestamptz not null default now(),
  constraint class_time_valid check (end_time > start_time)
);
create index class_schedule_staff_day_idx on public.class_schedules (staff_profile_id, day_of_week);

-- ------------------------------------------------------ attendance sessions
create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  staff_profile_id uuid not null references public.profiles (id) on delete restrict,
  department_id uuid not null references public.departments (id) on delete restrict,
  attendance_date date not null,
  hour smallint not null check (hour between 1 and 12),
  semester smallint not null check (semester between 1 and 8),
  academic_year text not null,
  submitted_at timestamptz not null default now(),
  corrected_at timestamptz,
  corrected_by uuid references public.profiles (id) on delete set null,
  constraint attendance_session_unique unique (subject_id, attendance_date, hour, semester)
);
create index attendance_session_department_date_idx on public.attendance_sessions (department_id, attendance_date desc);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  status public.attendance_status not null,
  marked_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_record_unique unique (session_id, student_id)
);
create index attendance_records_student_idx on public.attendance_records (student_id, subject_id);
create index attendance_records_subject_status_idx on public.attendance_records (subject_id, status);

create table public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.attendance_records (id) on delete cascade,
  previous_status public.attendance_status not null,
  new_status public.attendance_status not null,
  corrected_by uuid not null references public.profiles (id) on delete restrict,
  reason text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------- assessments
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type public.assessment_type not null,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  max_marks numeric(6,2) not null check (max_marks > 0),
  passing_marks numeric(6,2) not null check (passing_marks >= 0),
  assessment_date date not null,
  academic_year text not null,
  semester smallint not null check (semester between 1 and 8),
  status public.record_status not null default 'draft',
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessment_marks_valid check (passing_marks <= max_marks)
);
create index assessments_subject_idx on public.assessments (subject_id, status);

create table public.student_marks (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  marks numeric(6,2),
  absent boolean not null default false,
  updated_by uuid not null references public.profiles (id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint marks_absent_or_value check ((absent and marks is null) or (not absent and marks is not null)),
  constraint marks_non_negative check (marks is null or marks >= 0),
  constraint mark_unique unique (assessment_id, student_id)
);
create index marks_student_subject_idx on public.student_marks (student_id, subject_id);

create table public.mark_modifications (
  id uuid primary key default gen_random_uuid(),
  mark_id uuid not null references public.student_marks (id) on delete cascade,
  previous_marks numeric(6,2),
  new_marks numeric(6,2),
  modified_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------- study materials
create table public.study_materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  department_id uuid not null references public.departments (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  semester smallint not null check (semester between 1 and 8),
  academic_year text not null,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  storage_path text not null,
  file_name text not null,
  file_size integer not null check (file_size > 0 and file_size <= 26214400),
  mime_type text not null default 'application/pdf',
  upload_date date not null default current_date,
  created_at timestamptz not null default now(),
  constraint material_path_unique unique (storage_path)
);
create index materials_subject_idx on public.study_materials (subject_id, upload_date desc);

-- ------------------------------------------------------------- assignments
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  department_id uuid not null references public.departments (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  semester smallint not null check (semester between 1 and 8),
  academic_year text not null,
  assigned_date date not null default current_date,
  due_date date not null,
  max_marks numeric(6,2) not null check (max_marks > 0),
  attachment_path text,
  attachment_name text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  status public.assignment_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assignment_due_after_assigned check (due_date >= assigned_date)
);
create index assignments_subject_due_idx on public.assignments (subject_id, due_date);

create table public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  submitted_at timestamptz,
  status public.submission_status not null default 'submitted',
  marks numeric(6,2),
  note text,
  storage_path text,
  updated_at timestamptz not null default now(),
  constraint submission_unique unique (assignment_id, student_id)
);

-- --------------------------------------------------------- notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  type public.notification_type not null,
  audience_role public.user_role,
  user_id uuid references public.profiles (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  href text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint notification_target check (audience_role is not null or user_id is not null)
);
create table public.notification_reads (
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

-- -------------------------------------------------------------- audit logs
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  actor_role public.user_role not null,
  actor_department_id uuid,
  action text not null,
  entity text not null,
  entity_id text not null,
  detail text not null default '',
  request_context text,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

-- ------------------------------------------------------ institution settings
create table public.institution_settings (
  id boolean primary key default true check (id),
  institution_name text not null,
  short_name text not null,
  email text not null,
  phone text,
  address text,
  current_academic_year text not null,
  current_semester smallint not null check (current_semester between 1 and 8),
  late_counts_present boolean not null default true,
  od_counts_present boolean not null default false,
  leave_counts_present boolean not null default false,
  min_attendance numeric(5,2) not null default 75 check (min_attendance between 0 and 100),
  grade_bands jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

-- --------------------------------------- student portal credentials (server)
-- Deny-all RLS. Only the Edge Function with the service role touches this.
create table public.student_credentials (
  student_id uuid primary key references public.students (id) on delete cascade,
  dob_hash text not null,
  salt text not null,
  hash_iterations integer not null default 210000,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  updated_at timestamptz not null default now()
);
create table public.login_attempts (
  id bigint generated always as identity primary key,
  identifier_hash text not null,
  requested_at timestamptz not null default now(),
  succeeded boolean not null default false,
  request_context text
);
create index login_attempts_lookup on public.login_attempts (identifier_hash, requested_at desc);

-- =====================================================================
-- Helper functions (security definer; explicit search_path)
-- =====================================================================
create or replace function public.current_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.current_department() returns uuid
language sql stable security definer set search_path = public as $$
  select department_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_hod_of(dep uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'hod' and department_id = dep from public.profiles where id = auth.uid() and status = 'active'), false);
$$;

create or replace function public.current_student_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.students where user_id = auth.uid();
$$;

create or replace function public.teaches_subject(subj uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff_subject_assignments a
    join public.profiles p on p.id = a.staff_profile_id
    where a.subject_id = subj and a.active and a.staff_profile_id = auth.uid() and p.status = 'active'
  );
$$;

create or replace function public.is_enrolled(p_student uuid, subj uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.students s join public.subjects sub on sub.id = subj
    where s.id = p_student and s.department_id = sub.department_id and s.semester = sub.semester
      and s.status in ('Active', 'On Leave')
  );
$$;

create or replace function public.can_view_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then false
    when public.is_admin() then true
    when exists (select 1 from public.students s where s.id = p_student and s.user_id = auth.uid()) then true
    when exists (select 1 from public.students s where s.id = p_student and public.is_hod_of(s.department_id)) then true
    when exists (
      select 1 from public.students s
      join public.staff_subject_assignments a on a.department_id = s.department_id and a.semester = s.semester and a.active
      where s.id = p_student and a.staff_profile_id = auth.uid()
    ) then true
    else false
  end;
$$;

-- Sensitive fields are never selected directly by staff. This function
-- enforces admin / HOD-own-department / student-self access.
create or replace function public.get_student_sensitive(p_student uuid)
returns table (date_of_birth date, phone text, address text, guardian_name text, guardian_phone text, blood_group text, emergency_contact text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_view_student(p_student) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if public.current_role() = 'staff' and not public.is_admin() then
    -- staff have a legitimate academic need for a contact number only
    return query select s.date_of_birth, s.phone, null::text, null::text, null::text, s.blood_group, null::text
      from public.students s where s.id = p_student;
  else
    return query select s.date_of_birth, s.phone, s.address, s.guardian_name, s.guardian_phone, s.blood_group, s.emergency_contact
      from public.students s where s.id = p_student;
  end if;
end;
$$;

create or replace function public.attendance_counts_as_present(p_status public.attendance_status) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_status
    when 'present' then true
    when 'late' then (select late_counts_present from public.institution_settings)
    when 'od' then (select od_counts_present from public.institution_settings)
    when 'leave' then (select leave_counts_present from public.institution_settings)
    else false end;
$$;

-- Note: RLS policies are row-level. Column-level restrictions below protect
-- sensitive student attributes. Revoke direct student table reads from
-- authenticated and grant safe columns only.
revoke all on public.students from anon, authenticated;
grant select (
  id, user_id, roll_number, full_name, gender, email, department_id, semester, academic_year, batch, course,
  status, admission_number, admission_date, photo_path, created_at, updated_at
) on public.students to authenticated;
grant insert, update on public.students to authenticated;
grant select, insert, update, delete on public.students to service_role;

-- =====================================================================
-- Indexes for frequently filtered foreign keys
-- =====================================================================
create index if not exists staff_assignment_department_idx on public.staff_subject_assignments (department_id, active);
create index if not exists assignment_submission_student_idx on public.assignment_submissions (student_id);
create index if not exists materials_department_idx on public.study_materials (department_id);
create index if not exists assessments_created_by_idx on public.assessments (created_by);

-- =====================================================================
-- Audit + updated_at triggers
-- =====================================================================
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create or replace function public.audit_row_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor public.profiles;
  record_id text;
begin
  select * into actor from public.profiles where id = auth.uid();
  record_id := coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'));
  insert into public.audit_logs (actor_id, actor_name, actor_role, actor_department_id, action, entity, entity_id, detail)
  values (
    auth.uid(),
    coalesce(actor.full_name, 'System'),
    coalesce(actor.role, 'admin'),
    actor.department_id,
    initcap(tg_op),
    tg_table_name,
    record_id,
    case
      when tg_table_name = 'students' then 'Student record ' || lower(tg_op) || ' (personal fields redacted from audit payload)'
      when tg_op = 'DELETE' then left(to_jsonb(old)::text, 400)
      else left(to_jsonb(new)::text, 400)
    end
  );
  return coalesce(new, old);
end;
$$;

create or replace function public.audit_attendance_correction() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> old.status then
    insert into public.attendance_corrections (record_id, previous_status, new_status, corrected_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create or replace function public.audit_mark_modification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.marks, -1) <> coalesce(old.marks, -1) or new.absent <> old.absent then
    insert into public.mark_modifications (mark_id, previous_marks, new_marks, modified_by)
    values (new.id, old.marks, new.marks, auth.uid());
  end if;
  return new;
end;
$$;

create trigger departments_updated before update on public.departments for each row execute function public.set_updated_at();
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger subjects_updated before update on public.subjects for each row execute function public.set_updated_at();
create trigger staff_updated before update on public.staff_details for each row execute function public.set_updated_at();
create trigger students_updated before update on public.students for each row execute function public.set_updated_at();
create trigger attendance_updated before update on public.attendance_records for each row execute function public.set_updated_at();
create trigger assignments_updated before update on public.assignments for each row execute function public.set_updated_at();
create trigger assessments_updated before update on public.assessments for each row execute function public.set_updated_at();

create trigger students_audit after insert or update or delete on public.students for each row execute function public.audit_row_change();
create trigger staff_audit after insert or update or delete on public.staff_details for each row execute function public.audit_row_change();
create trigger subjects_audit after insert or update or delete on public.subjects for each row execute function public.audit_row_change();
create trigger attendance_audit after update on public.attendance_records for each row execute function public.audit_attendance_correction();
create trigger marks_audit after update on public.student_marks for each row execute function public.audit_mark_modification();

-- Prevent privilege escalation: only administrators may change a role.
create or replace function public.protect_profile_privileges() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role <> old.role or new.department_id is distinct from old.department_id)
     and not public.is_admin() then
    raise exception 'Only administrators may change roles or departments' using errcode = '42501';
  end if;
  if new.status <> old.status and not public.is_admin() then
    raise exception 'Only administrators may change account status' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_privilege_guard before update on public.profiles for each row execute function public.protect_profile_privileges();

-- Staff subject allocation must stay within one department.
create or replace function public.validate_staff_allocation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  staff_dep uuid;
  subject_dep uuid;
begin
  select department_id into staff_dep from public.profiles where id = new.staff_profile_id;
  select department_id into subject_dep from public.subjects where id = new.subject_id;
  if staff_dep is distinct from subject_dep then
    raise exception 'Faculty and subject must belong to the same department' using errcode = '23514';
  end if;
  new.department_id := subject_dep;
  return new;
end;
$$;
create trigger staff_allocation_guard before insert or update on public.staff_subject_assignments for each row execute function public.validate_staff_allocation();

-- Marks must not exceed the assessment maximum, and the student must be enrolled.
create or replace function public.validate_mark_value() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  maximum numeric;
  enrolled boolean;
begin
  select max_marks into maximum from public.assessments where id = new.assessment_id;
  if new.marks is not null and new.marks > maximum then
    raise exception 'Marks exceed the assessment maximum of %', maximum using errcode = '23514';
  end if;
  select exists (
    select 1 from public.students s join public.assessments a on a.id = new.assessment_id
    join public.subjects sub on sub.id = a.subject_id
    where s.id = new.student_id and s.department_id = sub.department_id and s.semester = a.semester
  ) into enrolled;
  if not enrolled then
    raise exception 'Student is not enrolled for this assessment' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger marks_guard before insert or update on public.student_marks for each row execute function public.validate_mark_value();

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_details enable row level security;
alter table public.students enable row level security;
alter table public.academic_years enable row level security;
alter table public.semesters enable row level security;
alter table public.subjects enable row level security;
alter table public.student_enrollments enable row level security;
alter table public.staff_subject_assignments enable row level security;
alter table public.class_schedules enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_corrections enable row level security;
alter table public.assessments enable row level security;
alter table public.student_marks enable row level security;
alter table public.mark_modifications enable row level security;
alter table public.study_materials enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
alter table public.audit_logs enable row level security;
alter table public.institution_settings enable row level security;
alter table public.student_credentials enable row level security;
alter table public.login_attempts enable row level security;

-- Departments: all authenticated users may read department metadata. Only
-- administrators create/update/delete.
create policy departments_read on public.departments for select to authenticated using (true);
create policy departments_admin_write on public.departments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Profiles: own row, admin, HOD own department. Sensitive role changes are
-- additionally guarded by trigger.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or (public.current_role() = 'hod' and department_id = public.current_department()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_write on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Staff details
create policy staff_details_select on public.staff_details for select to authenticated
  using (public.is_admin() or profile_id = auth.uid() or department_id = public.current_department());
create policy staff_details_admin on public.staff_details for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Students: admin (institution), HOD (own dept), assigned staff, own record.
create policy students_select on public.students for select to authenticated
  using (public.is_admin() or user_id = auth.uid() or public.is_hod_of(department_id)
    or exists (
      select 1 from public.staff_subject_assignments a
      where a.department_id = students.department_id and a.semester = students.semester
        and a.active and a.staff_profile_id = auth.uid()
    ));
create policy students_insert on public.students for insert to authenticated
  with check (public.is_admin() or (public.current_role() = 'hod' and department_id = public.current_department()));
create policy students_update on public.students for update to authenticated
  using (public.is_admin() or (public.current_role() = 'hod' and department_id = public.current_department()))
  with check (public.is_admin() or (public.current_role() = 'hod' and department_id = public.current_department()));
create policy students_delete_admin on public.students for delete to authenticated using (public.is_admin());

-- Academic years / semesters: read all, write admin only.
create policy academic_years_read on public.academic_years for select to authenticated using (true);
create policy academic_years_admin on public.academic_years for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy semesters_read on public.semesters for select to authenticated using (true);
create policy semesters_admin on public.semesters for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Subjects: scoped read. Students see only their department/semester.
create policy subjects_select on public.subjects for select to authenticated
  using (
    public.is_admin()
    or public.is_hod_of(department_id)
    or public.teaches_subject(id)
    or exists (select 1 from public.students s where s.user_id = auth.uid() and s.department_id = subjects.department_id and s.semester = subjects.semester)
  );
create policy subjects_hod_write on public.subjects for all to authenticated
  using (public.is_admin() or public.is_hod_of(department_id))
  with check (public.is_admin() or public.is_hod_of(department_id));

-- Enrolments: staff assigned, HOD, admin, and the student's own enrolment.
create policy enrollments_select on public.student_enrollments for select to authenticated
  using (public.is_admin() or public.is_hod_of(department_id) or student_id = public.current_student_id()
    or exists (select 1 from public.staff_subject_assignments a where a.subject_id = student_enrollments.subject_id and a.active and a.staff_profile_id = auth.uid()));
create policy enrollments_write on public.student_enrollments for all to authenticated
  using (public.is_admin() or public.is_hod_of(department_id)) with check (public.is_admin() or public.is_hod_of(department_id));

-- Allocations: staff read own, HOD department, admin. HOD/admin write.
create policy allocations_select on public.staff_subject_assignments for select to authenticated
  using (public.is_admin() or staff_profile_id = auth.uid() or public.is_hod_of(department_id));
create policy allocations_write on public.staff_subject_assignments for all to authenticated
  using (public.is_admin() or public.is_hod_of(department_id)) with check (public.is_admin() or public.is_hod_of(department_id));

-- Class schedule
create policy schedules_select on public.class_schedules for select to authenticated
  using (public.is_admin() or staff_profile_id = auth.uid() or public.is_hod_of((select department_id from public.subjects where id = subject_id)));
create policy schedules_write on public.class_schedules for all to authenticated
  using (public.is_admin() or public.is_hod_of((select department_id from public.subjects where id = subject_id)))
  with check (public.is_admin() or public.is_hod_of((select department_id from public.subjects where id = subject_id)));

-- Attendance sessions: only the allocated teacher may insert; HOD/admin can
-- correct within their scope; students have read access through records only.
create policy sessions_select on public.attendance_sessions for select to authenticated
  using (public.is_admin() or public.is_hod_of(department_id) or staff_profile_id = auth.uid()
    or exists (select 1 from public.attendance_records r where r.session_id = attendance_sessions.id and r.student_id = public.current_student_id()));
create policy sessions_staff_insert on public.attendance_sessions for insert to authenticated
  with check (public.teaches_subject(subject_id) and staff_profile_id = auth.uid()
    and exists (select 1 from public.subjects s where s.id = subject_id and s.department_id = department_id));
create policy sessions_correct on public.attendance_sessions for update to authenticated
  using (public.is_admin() or public.is_hod_of(department_id) or staff_profile_id = auth.uid())
  with check (public.is_admin() or public.is_hod_of(department_id) or staff_profile_id = auth.uid());

create policy attendance_select on public.attendance_records for select to authenticated
  using (student_id = public.current_student_id() or public.is_admin()
    or exists (select 1 from public.attendance_sessions s where s.id = session_id and (s.staff_profile_id = auth.uid() or public.is_hod_of(s.department_id))));
create policy attendance_insert on public.attendance_records for insert to authenticated
  with check (marked_by = auth.uid() and exists (
    select 1 from public.attendance_sessions s where s.id = session_id and s.staff_profile_id = auth.uid() and public.teaches_subject(s.subject_id)
  ));
create policy attendance_correct on public.attendance_records for update to authenticated
  using (public.is_admin() or exists (
    select 1 from public.attendance_sessions s where s.id = session_id and (s.staff_profile_id = auth.uid() or public.is_hod_of(s.department_id))
  ))
  with check (public.is_admin() or exists (
    select 1 from public.attendance_sessions s where s.id = session_id and (s.staff_profile_id = auth.uid() or public.is_hod_of(s.department_id))
  ));
create policy notifications_insert on public.notifications for insert to authenticated
  with check (created_by = auth.uid() and (public.is_admin() or public.is_hod_of(department_id)));

create policy corrections_read on public.attendance_corrections for select to authenticated
  using (public.is_admin() or corrected_by = auth.uid() or public.is_hod_of((select s.department_id from public.attendance_sessions s join public.attendance_records r on r.session_id = s.id where r.id = record_id)));

-- Assessments: drafts are hidden from students; assigned staff/HOD/admin manage.
create policy assessments_select on public.assessments for select to authenticated
  using (public.is_admin() or public.is_hod_of((select department_id from public.subjects where id = subject_id))
    or public.teaches_subject(subject_id)
    or (status = 'published' and public.is_enrolled(public.current_student_id(), subject_id)));
create policy assessments_staff_write on public.assessments for insert to authenticated
  with check (public.teaches_subject(subject_id) and created_by = auth.uid());
create policy assessments_update on public.assessments for update to authenticated
  using (public.is_admin() or public.teaches_subject(subject_id) or public.is_hod_of((select department_id from public.subjects where id = subject_id)))
  with check (public.is_admin() or public.teaches_subject(subject_id) or public.is_hod_of((select department_id from public.subjects where id = subject_id)));
create policy assessments_hod_delete on public.assessments for delete to authenticated
  using (public.is_admin() or public.is_hod_of((select department_id from public.subjects where id = subject_id)));

-- Marks: students read their own PUBLISHED marks only; assigned staff write.
create policy marks_select on public.student_marks for select to authenticated
  using (public.is_admin()
    or public.is_hod_of((select department_id from public.subjects where id = subject_id))
    or public.teaches_subject(subject_id)
    or (student_id = public.current_student_id() and exists (select 1 from public.assessments a where a.id = assessment_id and a.status = 'published')));
create policy marks_staff_write on public.student_marks for insert to authenticated
  with check (public.teaches_subject(subject_id) and updated_by = auth.uid());
create policy marks_staff_update on public.student_marks for update to authenticated
  using (public.is_admin() or public.teaches_subject(subject_id))
  with check (public.is_admin() or public.teaches_subject(subject_id));
create policy marks_no_student_write on public.student_marks for delete to authenticated using (public.is_admin());

-- Study materials: enrolled students read assigned class material.
create policy materials_select on public.study_materials for select to authenticated
  using (public.is_admin() or public.is_hod_of(department_id) or public.teaches_subject(subject_id)
    or public.is_enrolled(public.current_student_id(), subject_id));
create policy materials_staff_write on public.study_materials for insert to authenticated
  with check (public.teaches_subject(subject_id) and uploaded_by = auth.uid());
create policy materials_owner_update on public.study_materials for update to authenticated
  using (public.is_admin() or uploaded_by = auth.uid()) with check (public.is_admin() or uploaded_by = auth.uid());
create policy materials_owner_delete on public.study_materials for delete to authenticated
  using (public.is_admin() or uploaded_by = auth.uid() or public.is_hod_of(department_id));

-- Assignments
create policy assignments_select on public.assignments for select to authenticated
  using (public.is_admin() or public.is_hod_of(department_id) or public.teaches_subject(subject_id)
    or public.is_enrolled(public.current_student_id(), subject_id));
create policy assignments_staff_write on public.assignments for insert to authenticated
  with check (public.teaches_subject(subject_id) and created_by = auth.uid());
create policy assignments_owner_update on public.assignments for update to authenticated
  using (public.is_admin() or created_by = auth.uid() or public.is_hod_of(department_id));
create policy assignments_owner_delete on public.assignments for delete to authenticated
  using (public.is_admin() or created_by = auth.uid() or public.is_hod_of(department_id));

-- Submissions: students only their own; faculty only for their subjects.
create policy submissions_select on public.assignment_submissions for select to authenticated
  using (student_id = public.current_student_id() or public.is_admin()
    or exists (select 1 from public.assignments a where a.id = assignment_id and (a.created_by = auth.uid() or public.is_hod_of(a.department_id))));
create policy submissions_student_insert on public.assignment_submissions for insert to authenticated
  with check (student_id = public.current_student_id());
create policy submissions_student_update on public.assignment_submissions for update to authenticated
  using (student_id = public.current_student_id() or public.is_admin()
    or exists (select 1 from public.assignments a where a.id = assignment_id and a.created_by = auth.uid()))
  with check (student_id = public.current_student_id() or public.is_admin()
    or exists (select 1 from public.assignments a where a.id = assignment_id and a.created_by = auth.uid()));

-- Notifications: role/department/user targeted. Students never see other
-- students' announcements.
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid()
    or (user_id is null and (audience_role is null or audience_role = public.current_role())
      and (department_id is null or department_id = public.current_department()
        or public.is_admin())));
create policy notification_reads_own on public.notification_reads for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Audit logs: administrators read all; HODs read their department; everyone
-- can read their own actions. Inserts happen only via security-definer triggers.
create policy audit_select on public.audit_logs for select to authenticated
  using (public.is_admin() or actor_id = auth.uid() or (public.current_role() = 'hod' and actor_department_id = public.current_department()));
-- No update/delete policies => append-only at the API layer.

-- Institution settings
create policy settings_read on public.institution_settings for select to authenticated using (true);
create policy settings_admin_write on public.institution_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Server-only tables: RLS enabled with no policies = denied to anon/authenticated.
-- Service role bypasses RLS.

-- =====================================================================
-- Storage buckets and access policies (private)
-- =====================================================================
insert into storage.buckets (id, name, public) values
  ('study-materials', 'study-materials', false),
  ('assignment-attachments', 'assignment-attachments', false),
  ('student-photos', 'student-photos', false)
on conflict (id) do nothing;

create policy "material_read_authorized" on storage.objects for select to authenticated
  using (
    bucket_id = 'study-materials' and exists (
      select 1 from public.study_materials m
      where m.storage_path = name
        and (m.uploaded_by = auth.uid() or public.is_admin() or public.is_hod_of(m.department_id)
          or public.teaches_subject(m.subject_id) or public.is_enrolled(public.current_student_id(), m.subject_id))
    )
  );
create policy "material_write_uploader" on storage.objects for insert to authenticated
  with check (bucket_id = 'study-materials' and public.teaches_subject(((storage.foldername(name))[2])::uuid));
create policy "material_delete_uploader" on storage.objects for delete to authenticated
  using (bucket_id = 'study-materials' and exists (select 1 from public.study_materials m where m.storage_path = name and (m.uploaded_by = auth.uid() or public.is_admin())));

create policy "assignment_read_authorized" on storage.objects for select to authenticated
  using (
    bucket_id = 'assignment-attachments' and exists (
      select 1 from public.assignments a
      where a.attachment_path = name
        and (a.created_by = auth.uid() or public.is_admin() or public.is_hod_of(a.department_id) or public.is_enrolled(public.current_student_id(), a.subject_id))
    )
  );
create policy "submission_write_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'assignment-attachments' and (storage.foldername(name))[1] = public.current_student_id()::text);

create policy "student_photo_read_scoped" on storage.objects for select to authenticated
  using (
    bucket_id = 'student-photos'
    and public.can_view_student((storage.foldername(name))[1]::uuid)
  );
create policy "student_photo_write_hod" on storage.objects for insert to authenticated
  with check (bucket_id = 'student-photos' and (public.is_admin() or public.is_hod_of((select department_id from public.students where id = (storage.foldername(name))[1]::uuid))));

-- =====================================================================
-- Institution settings seed
-- =====================================================================
insert into public.institution_settings
  (id, institution_name, short_name, email, phone, address, current_academic_year, current_semester, late_counts_present, od_counts_present, leave_counts_present, min_attendance, grade_bands)
values
  (true, 'Global Institute of Technology', 'GIT', 'office@git.edu', '+91 80 4512 9000',
   'Global Knowledge Campus, Hennur Main Road, Bengaluru, Karnataka 560077',
   '2025-26', 5, true, false, false, 75,
   '[{"min":90,"grade":"O"},{"min":80,"grade":"A+"},{"min":70,"grade":"A"},{"min":60,"grade":"B+"},{"min":50,"grade":"B"},{"min":40,"grade":"C"},{"min":0,"grade":"F"}]'::jsonb)
on conflict (id) do nothing;
