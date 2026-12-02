-- =====================================================================
-- Global Institute of Technology — reference seed data
-- Run AFTER the schema migration and AFTER trusted auth users exist.
--
-- Supabase Auth users must be created with the Admin API or dashboard so
-- passwords are hashed by GoTrue. Create the auth user first, then insert
-- the matching public.profiles row with the same UUID.
-- Example (run locally with the service role, never in the browser):
--
--   supabase auth admin create-user \
--     --email registrar@git.edu --password 'ChangeMe-Immediately!' \
--     --email-confirm true
--
-- The interactive preview repository seeds equivalent sample records in
-- src/lib/seed.ts so every workflow can be exercised before go-live.
-- =====================================================================

insert into public.departments (id, code, name, description, status, established) values
  ('11111111-1111-4111-8111-111111111101', 'CSE', 'Computer Science & Engineering', 'AI, systems, networking and software engineering programmes.', 'active', 2008),
  ('11111111-1111-4111-8111-111111111102', 'ECE', 'Electronics & Communication', 'VLSI, embedded systems, signal processing and communication engineering.', 'active', 2009),
  ('11111111-1111-4111-8111-111111111103', 'ME',  'Mechanical Engineering', 'Thermal engineering, robotics, design and advanced manufacturing.', 'active', 2010),
  ('11111111-1111-4111-8111-111111111104', 'CE',  'Civil Engineering', 'Structural, transportation, geotechnical and environmental engineering.', 'active', 2011),
  ('11111111-1111-4111-8111-111111111105', 'IT',  'Information Technology', 'Cloud computing, cyber security, data engineering and enterprise systems.', 'active', 2013),
  ('11111111-1111-4111-8111-111111111106', 'AI',  'Artificial Intelligence & Data Science', 'Machine learning, deep learning, NLP and applied data science.', 'active', 2021)
on conflict (code) do nothing;

insert into public.academic_years (label, start_date, end_date, status) values
  ('2023–24', '2023-08-01', '2024-05-31', 'completed'),
  ('2024–25', '2024-08-01', '2025-05-31', 'completed'),
  ('2025–26', '2025-08-01', '2026-05-31', 'current')
on conflict (label) do nothing;

insert into public.semesters (number, academic_year, starts_on, ends_on, is_current) values
  (5, '2025–26', '2025-08-01', '2025-12-20', true),
  (3, '2025–26', '2025-08-01', '2025-12-20', false)
on conflict (number, academic_year) do nothing;

-- Subject catalogue for the current term.
insert into public.subjects (code, name, type, department_id, semester, academic_year, credits, weekly_hours, description)
values
  ('CS501', 'Database Management Systems', 'Theory', '11111111-1111-4111-8111-111111111101', 5, '2025–26', 4, 4, 'Relational modelling, normalisation, transactions and query optimisation.'),
  ('CS502', 'Operating Systems', 'Theory', '11111111-1111-4111-8111-111111111101', 5, '2025–26', 4, 4, 'Processes, scheduling, memory management and file systems.'),
  ('CS503', 'Computer Networks', 'Theory', '11111111-1111-4111-8111-111111111101', 5, '2025–26', 3, 3, 'Layered network architectures, routing and transport protocols.'),
  ('CS504', 'Database Systems Laboratory', 'Practical', '11111111-1111-4111-8111-111111111101', 5, '2025–26', 2, 4, 'Applied SQL, schema design and query performance labs.')
on conflict (department_id, code, academic_year) do nothing;

-- After onboarding staff profiles, appoint the HOD:
-- update public.departments set hod_id = '<profile-uuid>' where code = 'CSE';
-- update public.profiles  set role = 'hod'          where id = '<profile-uuid>';
-- update public.staff_details set is_hod = true     where profile_id = '<profile-uuid>';

-- Student portal credential provisioning is performed by a trusted server
-- script/Edge Function. It stores ONLY a salted PBKDF2 hash of the DOB:
--
--   insert into public.student_credentials (student_id, dob_hash, salt)
--   values ('<student-uuid>', '<pbkdf2-hex>', '<random-salt>');
--
-- Never store or log the student's date of birth alongside its hash.
