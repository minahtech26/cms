-- Atomic operations required by the live CMS client.
-- Functions use the caller's JWT and RLS policies; no service-role privilege.

grant select (user_id, gender) on public.students to authenticated;

create or replace function public.current_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'active';
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid() and status = 'active'), false);
$$;

create or replace function public.current_department() returns uuid
language sql stable security definer set search_path = public as $$
  select department_id from public.profiles where id = auth.uid() and status = 'active';
$$;

create or replace function public.current_student_id() returns uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.students s
  join public.profiles p on p.id = s.user_id and p.status = 'active' and p.role = 'student'
  where s.user_id = auth.uid() and s.status in ('Active', 'On Leave');
$$;

create or replace function public.teaches_subject(subj uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.staff_subject_assignments a
    join public.profiles p on p.id = a.staff_profile_id
    join public.subjects s on s.id = a.subject_id
    where a.subject_id = subj
      and a.active
      and a.staff_profile_id = auth.uid()
      and p.status = 'active'
      and p.department_id = a.department_id
      and s.department_id = a.department_id
      and s.semester = a.semester
      and s.academic_year = a.academic_year
  );
$$;

create or replace function public.is_enrolled(p_student uuid, subj uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.student_enrollments e
    join public.students st on st.id = e.student_id
    where e.student_id = p_student
      and e.subject_id = subj
      and e.status = 'active'
      and st.status in ('Active', 'On Leave')
  );
$$;

drop policy if exists students_select on public.students;
create policy students_select on public.students for select to authenticated
  using (public.is_admin() or user_id = auth.uid() or public.is_hod_of(department_id)
    or exists (
      select 1
      from public.student_enrollments e
      join public.staff_subject_assignments a on a.subject_id = e.subject_id and a.active
      where e.student_id = students.id
        and e.status = 'active'
        and a.staff_profile_id = auth.uid()
    ));

drop policy if exists subjects_select on public.subjects;
create policy subjects_select on public.subjects for select to authenticated
  using (
    public.is_admin()
    or public.is_hod_of(department_id)
    or public.teaches_subject(id)
    or public.is_enrolled(public.current_student_id(), id)
  );

drop policy if exists sessions_select on public.attendance_sessions;
create policy sessions_select on public.attendance_sessions for select to authenticated
  using (
    public.is_admin()
    or public.is_hod_of(department_id)
    or staff_profile_id = auth.uid()
    or public.is_enrolled(public.current_student_id(), subject_id)
  );

drop policy if exists submissions_student_insert on public.assignment_submissions;
drop policy if exists submissions_student_update on public.assignment_submissions;
create policy submissions_staff_update on public.assignment_submissions for update to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.assignments a where a.id = assignment_id and a.created_by = auth.uid())
    or exists (select 1 from public.assignments a where a.id = assignment_id and public.is_hod_of(a.department_id))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.assignments a where a.id = assignment_id and a.created_by = auth.uid())
    or exists (select 1 from public.assignments a where a.id = assignment_id and public.is_hod_of(a.department_id))
  );
revoke insert, update, delete on public.assignment_submissions from authenticated;

create or replace function public.submit_assignment(
  p_assignment_id uuid,
  p_note text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  student_id uuid;
  subject_id uuid;
  assignment_state public.assignment_status;
  due_on date;
begin
  student_id := public.current_student_id();
  if student_id is null then
    raise exception 'An active student account is required' using errcode = '42501';
  end if;
  select a.subject_id, a.status, a.due_date
    into subject_id, assignment_state, due_on
  from public.assignments a
  where a.id = p_assignment_id;
  if not found then
    raise exception 'Assignment not found' using errcode = 'P0002';
  end if;
  if assignment_state <> 'open' or due_on < current_date then
    raise exception 'This assignment is closed' using errcode = '23514';
  end if;
  if not public.is_enrolled(student_id, subject_id) then
    raise exception 'Student is not enrolled for this assignment' using errcode = '42501';
  end if;

  insert into public.assignment_submissions (assignment_id, student_id, submitted_at, status, note)
  values (p_assignment_id, student_id, now(), 'submitted', p_note)
  on conflict (assignment_id, student_id) do update
  set submitted_at = excluded.submitted_at,
      status = 'submitted',
      note = excluded.note;
end;
$$;

create or replace function public.validate_mark_value() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  maximum numeric;
  enrolled boolean;
begin
  select a.max_marks into maximum
  from public.assessments a
  where a.id = new.assessment_id and a.subject_id = new.subject_id;
  if maximum is null then
    raise exception 'Assessment and subject do not match' using errcode = '23514';
  end if;
  if new.marks is not null and new.marks > maximum then
    raise exception 'Marks exceed the assessment maximum of %', maximum using errcode = '23514';
  end if;
  select exists (
    select 1
    from public.student_enrollments e
    join public.students st on st.id = e.student_id
    where e.student_id = new.student_id
      and e.subject_id = new.subject_id
      and e.status = 'active'
      and st.status in ('Active', 'On Leave')
  ) into enrolled;
  if not enrolled then
    raise exception 'Student is not actively enrolled for this subject' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.appoint_department_hod(
  p_department_id uuid,
  p_profile_id uuid
) returns void
language plpgsql
set search_path = public
as $$
declare
  previous_hod uuid;
  target_department uuid;
begin
  if not public.is_admin() then
    raise exception 'Only administrators may appoint a department HOD' using errcode = '42501';
  end if;

  select hod_id into previous_hod
  from public.departments
  where id = p_department_id
  for update;
  if not found then
    raise exception 'Department not found' using errcode = 'P0002';
  end if;

  select department_id into target_department
  from public.profiles
  where id = p_profile_id and role in ('staff', 'hod') and status = 'active';
  if not found then
    raise exception 'Select an active staff profile' using errcode = '23514';
  end if;
  if target_department is not null and target_department <> p_department_id then
    raise exception 'The selected staff member belongs to another department' using errcode = '23514';
  end if;

  if previous_hod is not null and previous_hod <> p_profile_id then
    update public.profiles set role = 'staff' where id = previous_hod;
    update public.staff_details set is_hod = false where profile_id = previous_hod;
  end if;
  update public.profiles set role = 'hod', department_id = p_department_id where id = p_profile_id;
  update public.staff_details
    set is_hod = true, department_id = p_department_id, designation = 'Head of Department'
    where profile_id = p_profile_id;
  update public.departments set hod_id = p_profile_id where id = p_department_id;
end;
$$;

create or replace function public.save_staff_profile(
  p_profile_id uuid,
  p_full_name text,
  p_email text,
  p_phone text,
  p_department_id uuid,
  p_designation text,
  p_employee_id text,
  p_qualification text,
  p_joining_date date,
  p_role public.user_role,
  p_status public.account_status
) returns void
language plpgsql
set search_path = public
as $$
declare
  current_role public.user_role;
  current_department uuid;
begin
  if not public.is_admin() then
    raise exception 'Only administrators may edit staff profiles' using errcode = '42501';
  end if;
  if p_role not in ('staff', 'hod') then
    raise exception 'Staff role must be staff or hod' using errcode = '22023';
  end if;

  select role, department_id into current_role, current_department
  from public.profiles
  where id = p_profile_id
  for update;
  if not found or current_role not in ('staff', 'hod') then
    raise exception 'Staff profile not found' using errcode = 'P0002';
  end if;

  if current_role = 'hod' and (p_role <> 'hod' or current_department <> p_department_id) then
    update public.departments set hod_id = null where hod_id = p_profile_id;
    update public.staff_details set is_hod = false where profile_id = p_profile_id;
  end if;

  update public.staff_subject_assignments
  set active = false, unassigned_at = now()
  where staff_profile_id = p_profile_id and active and department_id <> p_department_id;

  update public.profiles
  set full_name = p_full_name,
      email = p_email,
      phone = p_phone,
      department_id = p_department_id,
      designation = p_designation,
      status = p_status,
      role = case when p_role = 'hod' then 'staff'::public.user_role else p_role end
  where id = p_profile_id;

  update public.staff_details
  set employee_id = p_employee_id,
      designation = p_designation,
      qualification = p_qualification,
      joining_date = p_joining_date,
      department_id = p_department_id,
      is_hod = false
  where profile_id = p_profile_id;
  if not found then
    raise exception 'Staff details not found' using errcode = 'P0002';
  end if;

  if p_role = 'hod' then
    perform public.appoint_department_hod(p_department_id, p_profile_id);
  end if;
end;
$$;

create or replace function public.deactivate_stale_subject_assignments() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.department_id is distinct from old.department_id
    or new.semester is distinct from old.semester
    or new.academic_year is distinct from old.academic_year then
    update public.staff_subject_assignments
    set active = false, unassigned_at = now()
    where subject_id = new.id and active
      and (department_id <> new.department_id or semester <> new.semester or academic_year <> new.academic_year);
  end if;
  return new;
end;
$$;

drop trigger if exists subject_assignment_scope_guard on public.subjects;
create trigger subject_assignment_scope_guard after update on public.subjects
  for each row execute function public.deactivate_stale_subject_assignments();

create or replace function public.assign_staff_subject(
  p_staff_profile_id uuid,
  p_subject_id uuid,
  p_semester smallint,
  p_academic_year text
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  subject_department uuid;
  assignment_id uuid;
begin
  select department_id into subject_department
  from public.subjects
  where id = p_subject_id and semester = p_semester and academic_year = p_academic_year;
  if not found then
    raise exception 'Subject or academic period not found' using errcode = 'P0002';
  end if;

  update public.staff_subject_assignments
  set active = false, unassigned_at = now()
  where subject_id = p_subject_id and active;

  insert into public.staff_subject_assignments
    (staff_profile_id, subject_id, department_id, semester, academic_year, assigned_by)
  values
    (p_staff_profile_id, p_subject_id, subject_department, p_semester, p_academic_year, auth.uid())
  returning id into assignment_id;

  return assignment_id;
end;
$$;

create or replace function public.submit_attendance(
  p_subject_id uuid,
  p_attendance_date date,
  p_hour smallint,
  p_academic_year text,
  p_records jsonb
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  subject_department uuid;
  subject_semester smallint;
  subject_year text;
  new_session uuid;
begin
  if jsonb_typeof(p_records) <> 'array' or jsonb_array_length(p_records) = 0 then
    raise exception 'Attendance records are required' using errcode = '22023';
  end if;

  select department_id, semester, academic_year into subject_department, subject_semester, subject_year
  from public.subjects where id = p_subject_id;
  if not found then
    raise exception 'Subject not found' using errcode = 'P0002';
  end if;
  if p_academic_year <> subject_year then
    raise exception 'Academic year does not match the selected subject' using errcode = '23514';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_records) as item
    left join public.students s on s.id = (item->>'studentId')::uuid
    left join public.student_enrollments e
      on e.student_id = s.id and e.subject_id = p_subject_id
      and e.academic_year = p_academic_year and e.status = 'active'
    where s.id is null or s.department_id <> subject_department or s.semester <> subject_semester
      or s.status not in ('Active', 'On Leave') or e.id is null
  ) then
    raise exception 'Attendance contains a student outside the enrolled subject roster' using errcode = '23514';
  end if;

  insert into public.attendance_sessions
    (subject_id, staff_profile_id, department_id, attendance_date, hour, semester, academic_year)
  values
    (p_subject_id, auth.uid(), subject_department, p_attendance_date, p_hour, subject_semester, p_academic_year)
  returning id into new_session;

  insert into public.attendance_records (session_id, student_id, subject_id, status, marked_by)
  select new_session, (item->>'studentId')::uuid, p_subject_id, (item->>'status')::public.attendance_status, auth.uid()
  from jsonb_array_elements(p_records) as item;

  return new_session;
end;
$$;

create or replace function public.correct_attendance(
  p_session_id uuid,
  p_records jsonb
) returns void
language plpgsql
set search_path = public
as $$
declare
  updated_count integer;
begin
  if jsonb_typeof(p_records) <> 'array' or jsonb_array_length(p_records) = 0 then
    raise exception 'Attendance corrections are required' using errcode = '22023';
  end if;

  update public.attendance_sessions
  set corrected_at = now(), corrected_by = auth.uid()
  where id = p_session_id;
  if not found then
    raise exception 'Attendance session not found' using errcode = 'P0002';
  end if;

  update public.attendance_records record
  set status = (item->>'status')::public.attendance_status, marked_by = auth.uid()
  from jsonb_array_elements(p_records) as item
  where record.session_id = p_session_id
    and record.student_id = (item->>'studentId')::uuid;
  get diagnostics updated_count = row_count;

  if updated_count <> jsonb_array_length(p_records) then
    raise exception 'One or more attendance records were not found or are not editable' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.set_current_academic_year(p_year_id uuid) returns void
language plpgsql
set search_path = public
as $$
declare
  selected_label text;
begin
  if not public.is_admin() then
    raise exception 'Only administrators may change the current academic year' using errcode = '42501';
  end if;
  select label into selected_label from public.academic_years where id = p_year_id for update;
  if not found then
    raise exception 'Academic year not found' using errcode = 'P0002';
  end if;
  update public.academic_years
  set status = 'completed'
  where status = 'current' and id <> p_year_id;
  update public.academic_years set status = 'current' where id = p_year_id;
  update public.institution_settings
  set current_academic_year = selected_label, updated_by = auth.uid(), updated_at = now()
  where id = true;
  if not found then
    raise exception 'Institution settings are not configured' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.set_student_enrollments(
  p_student_id uuid,
  p_subject_ids uuid[]
) returns void
language plpgsql
set search_path = public
as $$
declare
  student_department uuid;
  student_semester smallint;
  student_status public.student_status;
  current_year text;
  requested_count integer;
begin
  select department_id, semester, status
    into student_department, student_semester, student_status
  from public.students
  where id = p_student_id
  for update;
  if not found then
    raise exception 'Student not found' using errcode = 'P0002';
  end if;
  if not (public.is_admin() or public.is_hod_of(student_department)) then
    raise exception 'You cannot manage enrollment for this student' using errcode = '42501';
  end if;
  if student_status not in ('Active', 'On Leave') then
    raise exception 'Only active or on-leave students can be enrolled' using errcode = '23514';
  end if;
  select current_academic_year into current_year from public.institution_settings where id = true;
  if current_year is null then
    raise exception 'Current academic year is not configured' using errcode = 'P0002';
  end if;
  if p_subject_ids is null or cardinality(p_subject_ids) = 0 then
    raise exception 'Select at least one subject' using errcode = '22023';
  end if;
  select count(distinct requested.subject_id) into requested_count
  from unnest(p_subject_ids) as requested(subject_id);
  if requested_count <> cardinality(p_subject_ids) then
    raise exception 'Duplicate subjects were selected' using errcode = '22023';
  end if;
  if exists (
    select 1
    from unnest(p_subject_ids) as requested(subject_id)
    left join public.subjects s on s.id = requested.subject_id
    where s.id is null or s.department_id <> student_department
      or s.semester <> student_semester or s.academic_year <> current_year
      or s.status <> 'active'
  ) then
    raise exception 'Every selected subject must be active in the student department, semester and current year' using errcode = '23514';
  end if;

  update public.student_enrollments e
  set status = case when e.subject_id = any(p_subject_ids) then 'active'::public.account_status else 'inactive'::public.account_status end
  where e.student_id = p_student_id and e.academic_year = current_year;

  insert into public.student_enrollments (student_id, subject_id, department_id, semester, academic_year)
  select p_student_id, s.id, s.department_id, s.semester, current_year
  from public.subjects s
  where s.id = any(p_subject_ids)
    and not exists (
      select 1 from public.student_enrollments e
      where e.student_id = p_student_id and e.subject_id = s.id and e.academic_year = current_year
    );
end;
$$;

alter table public.notifications drop constraint if exists notification_target;
alter table public.notifications add constraint notification_target
  check (audience_role is not null or user_id is not null or department_id is not null or type = 'announcement');

drop policy if exists "assignment_attachment_write" on storage.objects;
create policy "assignment_attachment_write" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'assignment-attachments'
    and public.teaches_subject(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "assignment_attachment_delete" on storage.objects;
create policy "assignment_attachment_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'assignment-attachments'
    and (
      public.is_admin()
      or public.is_hod_of((select department_id from public.subjects where id = ((storage.foldername(name))[2])::uuid))
      or public.teaches_subject(((storage.foldername(name))[2])::uuid)
      or exists (
        select 1 from public.assignments a
        where a.attachment_path = name
          and (a.created_by = auth.uid() or public.is_admin() or public.is_hod_of(a.department_id))
      )
    )
  );

drop policy if exists "student_photo_delete_scoped" on storage.objects;
create policy "student_photo_delete_scoped" on storage.objects for delete to authenticated
  using (
    bucket_id = 'student-photos'
    and exists (
      select 1 from public.students s
      where s.id = (storage.foldername(name))[1]::uuid
        and (public.is_admin() or public.is_hod_of(s.department_id))
    )
  );

drop policy if exists "material_delete_uploader" on storage.objects;
create policy "material_delete_uploader" on storage.objects for delete to authenticated
  using (
    bucket_id = 'study-materials'
    and (
      public.is_admin()
      or public.is_hod_of((select department_id from public.subjects where id = ((storage.foldername(name))[2])::uuid))
      or public.teaches_subject(((storage.foldername(name))[2])::uuid)
      or exists (
        select 1 from public.study_materials m
        where m.storage_path = name
          and (m.uploaded_by = auth.uid() or public.is_admin() or public.is_hod_of(m.department_id))
      )
    )
  );

create or replace function public.notify_class_content() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  content_title text;
  content_due date;
  content_department uuid;
  creator uuid;
  content_type public.notification_type;
  destination text;
begin
  if tg_table_name = 'study_materials' then
    content_title := new.title;
    content_department := new.department_id;
    creator := new.uploaded_by;
    content_type := 'material';
    destination := '/student/materials';
  else
    content_title := new.title;
    content_department := new.department_id;
    creator := new.created_by;
    content_due := new.due_date;
    content_type := 'assignment';
    destination := '/student/assignments';
  end if;

  insert into public.notifications (title, message, type, audience_role, department_id, href, created_by)
  values (
    case when content_type = 'material' then 'New study material uploaded' else 'New assignment posted' end,
    case when content_type = 'material' then content_title || ' is now available.'
      else content_title || ' — due ' || content_due::text || '.' end,
    content_type, 'student', content_department, destination, creator
  );
  return new;
end;
$$;

drop trigger if exists material_class_notification on public.study_materials;
create trigger material_class_notification after insert on public.study_materials
  for each row execute function public.notify_class_content();
drop trigger if exists assignment_class_notification on public.assignments;
create trigger assignment_class_notification after insert on public.assignments
  for each row execute function public.notify_class_content();

revoke all on function public.appoint_department_hod(uuid, uuid) from public, anon;
revoke all on function public.save_staff_profile(uuid, text, text, text, uuid, text, text, text, date, public.user_role, public.account_status) from public, anon;
revoke all on function public.assign_staff_subject(uuid, uuid, smallint, text) from public, anon;
revoke all on function public.submit_attendance(uuid, date, smallint, text, jsonb) from public, anon;
revoke all on function public.correct_attendance(uuid, jsonb) from public, anon;
revoke all on function public.set_current_academic_year(uuid) from public, anon;
revoke all on function public.submit_assignment(uuid, text) from public, anon;
grant execute on function public.appoint_department_hod(uuid, uuid) to authenticated;
grant execute on function public.save_staff_profile(uuid, text, text, text, uuid, text, text, text, date, public.user_role, public.account_status) to authenticated;
grant execute on function public.assign_staff_subject(uuid, uuid, smallint, text) to authenticated;
grant execute on function public.submit_attendance(uuid, date, smallint, text, jsonb) to authenticated;
grant execute on function public.correct_attendance(uuid, jsonb) to authenticated;
grant execute on function public.set_current_academic_year(uuid) to authenticated;
revoke all on function public.set_student_enrollments(uuid, uuid[]) from public, anon;
grant execute on function public.set_student_enrollments(uuid, uuid[]) to authenticated;
grant execute on function public.submit_assignment(uuid, text) to authenticated;
revoke all on function public.notify_class_content() from public, anon, authenticated;
revoke all on function public.deactivate_stale_subject_assignments() from public, anon, authenticated;
