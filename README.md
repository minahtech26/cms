# Global Institute of Technology — Student Management System

A production-oriented, role-based college ERP covering admissions, departments, faculty,
subjects, allocations, attendance, assessments, marks, study materials, assignments,
reports, notifications and audit history.

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS 4 · Framer Motion · Lucide ·
React Hook Form · Zod · Recharts · Supabase (Postgres + Auth + RLS + Storage).
Data tables are implemented as a reusable, typed, accessible component with search, sorting,
pagination and empty states (`src/components/ui.tsx`).

---

## 1. Current implementation status (read this first)

This repository contains **two complementary layers**:

| Layer | Status | Location |
| --- | --- | --- |
| Application UI + all academic workflows (CRUD, validation, permissions, audit) | **Implemented and build-verified** | `src/` |
| Typed demo repository (browser-persisted, only when Supabase is not configured) | **Implemented** | `src/lib/seed.ts`, `src/lib/store.tsx` |
| PostgreSQL schema, constraints, triggers, RLS and Storage policies | **Base applied; apply the live-workflow and staff-application migrations** | `supabase/migrations/` |
| Staff applications, approval/invitations and student portal identity provisioning | **Server-side Edge Functions** | `supabase/functions/` |
| Student roll-number + DOB sign-in (PBKDF2, throttling, one-time Auth token) | **Server-side Edge Function, wired to login** | `supabase/functions/student-portal-sign-in/` |
| Staff/admin/student Supabase Auth and RLS-scoped data workflows | **Integrated; requires migrations, Edge Functions, env vars and real accounts** | `src/lib/`, `src/pages/` |

> **Before production:** the app's Supabase workflows are implemented, but this code workspace cannot
> apply migrations, deploy Edge Functions, configure Auth redirects, or verify your project's RLS.
> Complete §6 and test with staging accounts for each role before relying on it for institutional
> records. Live mode never seeds or falls back to browser demo data.

When Supabase is not configured, the sign-in screen offers demonstration accounts. Never use
demonstration credentials for a real deployment.

| Role | Credentials | Scope |
| --- | --- | --- |
| Administrator | `admin@git.edu` / `Admin@123` | Institution-wide |
| HOD — CSE | `cse@git.edu` / `Hod@12345` | Computer Science department only |
| Teaching staff | `nikhil@git.edu` / `Staff@1234` | Actively allocated CSE subjects |
| Student | `GIT2023CSE001` / DOB `2004-03-14` | Own enrolment only |

Other HOD accounts: `ece@git.edu`, `me@git.edu`, `ce@git.edu`, `it@git.edu`, `ai@git.edu`.
Faculty accounts: `sneha@`, `vikram@`, `priya@`, `aditya@`, `ritu@`, `joseph@`, `anjali@git.edu`.

---

## 2. Quick start

```bash
npm install
npm run dev       # local development
npm run build     # production build (dist/index.html)
npm run preview   # preview the production build
```

Requirements: Node.js 20+ (Node 22 recommended), npm 10+.

Optional environment configuration for a hosted backend:

```bash
cp .env.example .env.local
# set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
```

With these values set, staff/admin sign-in authenticates through Supabase Auth; students use the
server-side roll-number + DOB flow. Application pages load RLS-scoped Postgres data and write through
Supabase or the transaction RPCs. Supabase errors are surfaced in the UI rather than replaced with
demo data.

The demo repository can be reset from **Administrator → Institution settings → Workspace data**.

---

## 3. Roles and enforced boundaries

| Capability | Admin | HOD | Staff | Student |
| --- | --- | --- | --- | --- |
| Institutional dashboards & analytics | ✓ | dept | assigned | own |
| Departments create / activate / appoint HOD | ✓ | – | – | – |
| Staff applications, approval, department assignment & deactivation | ✓ | – | – | – |
| Student directory / profile | read all | own dept (write) | academic need only | own only |
| Subjects | oversight | own dept CRUD | read allocated | read enrolled |
| Staff–subject allocation | oversight | own dept | – | – |
| Attendance | oversight | dept corrections | own subjects only | own view |
| Assessments / marks | oversight | dept review | own subjects only | published, read-only |
| Materials / assignments | oversight | dept | own subjects | enrolled class |
| Institution settings / academic years | ✓ | – | – | – |
| Audit logs | all | own department | own actions | own actions |

Route-level guards redirect a wrong-role URL to `/unauthorized`; database operations re-check the
actor's department, assignment ownership and role. React routing is **never** the only control —
the delivered SQL enforces the same boundaries with RLS.

Student portal sign-in intentionally returns one generic message for unknown roll numbers, wrong
dates of birth and inaccessible accounts. Five failures within 60 seconds produce a 429 response.

---

## 4. Feature inventory

**Administrator**
- Live institutional dashboard (departments, students, staff, HODs, attendance, performance).
- Department CRUD, unique-code enforcement, HOD appointment/demotion, activation.
- Staff provisioning, editing, department/role assignment, deactivation, filters, CSV.
- Review of public staff applications; approval assigns an active department and sends a secure
  Auth invitation before the new staff member can access the portal.
- Separate staff application and invitation password setup pages (`/staff-signup`, `/set-password`).
- Institution-wide student directory with department/semester/year/status filters and CSV.
- Full student profile: academic snapshot, sensitive-field gating, attendance & marks history.
- Academic year lifecycle (exactly one current session), institution identity, attendance policy,
  announcement publishing, audit log with filters/export.
- Reports: student, department, attendance, academic performance; printable and CSV.

**HOD**
- Department-scoped dashboard with subject-wise attendance, allocations and outcomes.
- Student admission/edit form with full Zod validation and unique roll numbers.
- Subject catalogue with code uniqueness per department/year, activation and safe deletion rules.
- Staff–subject allocation within one department only, with assignment history.
- Faculty directory and department reports.

**Teaching staff**
- Assigned subjects/classes, today's timetable, pending academic actions.
- Attendance workflow with date/hour, roster, P/A/L/OD/Leave marking, duplicate prevention,
  explicit confirmation, configurable counting rules and audited corrections.
- Assessment creation (six types), marks entry with max validation/absent support, publication,
  marksheet export and print.
- Study materials with file metadata, private-download semantics, delete-own controls.
- Assignments, attachments, deadlines, submission monitoring and student notifications.
- Subject attendance and results reports.

**Student**
- Friendly dashboard with attendance ring, subject attendance, recent marks & documents.
- Read-only attendance with daily/monthly history, subject split, OD/leave visibility.
- Read-only marks, grades and per-subject performance.
- Assignment briefs, statuses, own submissions and notes; downloads for enrolled subjects only.
- Profile, notification centre, dark/light theme, fully responsive layout.

**Cross-cutting:** collapsible sidebar, mobile drawer, breadcrumbs, ⌘K global search scoped to role,
notification centre, skeleton/empty/error states, confirmation dialogs, toast feedback, CSV + print,
theme persistence, Zod validation on every form, audit entries on sensitive writes.

---

## 5. Project structure

```
src/
  components/
    ui.tsx            Design system: buttons, cards, modals, tables, badges, toasts, rings
    charts.tsx        Recharts wrappers
    shared.tsx        Dashboard hero, activity feed, exports, attendance legend
    providers.tsx     Theme + toast providers
    layout/AppShell.tsx  Sidebar, topbar, command palette, notification centre
  pages/
    auth/             Login, student portal, password reset, 401/404
    admin/            Dashboard, departments, staff, students, governance
    hod/              Dashboard, students, subjects/allocations/faculty
    staff/            Dashboard, teaching, attendance, marks, materials, assignments
    student/          Dashboard, attendance, marks, assignments, materials, profile
    shared/           Student profile, reports
  lib/
    store.tsx         Session, permissions, all mutations, audit logging
    selectors.ts      Attendance rules, performance, aggregation (single source of truth)
    seed.ts           Deterministic institutional dataset
    schemas/ utils/ form helpers
  types/              Domain interfaces
supabase/
  migrations/         Complete schema, constraints, triggers, RLS, storage policies
  functions/          Secure student portal sign-in Edge Function
  seed.sql            Department/year/subject reference data
```

---

## 6. Supabase setup

1. Create a project at [database.new](https://database.new).
2. Apply the migration:
   ```bash
   supabase link --project-ref <ref>
   supabase db push
   # or: psql "$DATABASE_URL" -f supabase/migrations/20260101000000_git_sms_schema.sql
   ```
3. Create trusted staff/admin users via the Admin API or dashboard, then insert matching
   `public.profiles` rows with the auth UUID and a database-backed role. Never insert user rows
   from the browser.
4. Insert reference data and appoint HODs using `supabase/seed.sql`.
5. Apply `20261201000000_live_workflow_rpcs.sql` after the base schema. Since the base migration is
   already applied in your project, apply only this new migration; do not rerun the base schema.
   The new migration adds transaction RPCs, content notifications, Storage policies and a
   non-recursive attendance-session read policy required by the attendance RLS rules.
6. Create the three private Storage buckets (the base migration does this) and keep them **private**.
   Path convention: `department_id/subject_id/filename`.
7. In Supabase Auth, enable the Email provider and set the production Site URL plus allowed redirect
   URLs (include your production origin and `/set-password`, plus local equivalents for development).
   These must match the `SITE_URL` and `PORTAL_ALLOWED_ORIGIN` values below.
8. Deploy the trusted provisioning and student sign-in functions and set server-only secrets:
   ```bash
   supabase functions deploy provision-staff
   supabase functions deploy provision-student
   supabase functions deploy student-portal-sign-in --no-verify-jwt
   supabase functions deploy submit-staff-application
   supabase functions deploy review-staff-application
   supabase secrets set SITE_URL="https://app.example.com" PORTAL_ALLOWED_ORIGIN="https://app.example.com" PORTAL_HASH_PEPPER="<long-random-value>"
   ```
9. Apply `20261202000000_staff_application_review.sql` after the live workflow migration. This also
   installs the non-recursive attendance-session read policy. Staff can submit their details from
   `/staff-signup`; applications remain inaccessible to the public after
   submission. An active admin reviews the application, assigns an active department and approves
   it. Approval creates the staff Auth invitation, profile and staff details; the applicant sets a
   password from the email invitation and can sign in only after approval. Applicants cannot choose
   their role or grant themselves access. Admins may also continue to provision trusted staff
   directly. HOD/admin student admission provisions the student Auth identity, `profiles`,
   `students` and PBKDF2 credential on the server. Existing student records created before this
   integration need a one-time trusted provisioning/backfill before those students can use the portal.
10. Review `student_credentials` and `login_attempts`: both have RLS enabled and **no policies**, so
   they are accessible only to the service role.

### Security decisions
- Every application table has RLS enabled; development convenience “allow all” policies are absent.
- Student DOB, guardian contact, address and emergency details are protected with column
  privileges; staff use `get_student_sensitive()` and receive a reduced field set.
- Role/department/status changes are guarded by a trigger and administrator policies to prevent
  privilege escalation.
- Attendance uniqueness is enforced at `(subject, date, hour, semester)` and `(session, student)`.
  Marks are unique per `(assessment, student)` and validated against the assessment maximum.
- Corrections create append-only history rows; audit logs are insert-only by trigger.
- Private storage objects require an RLS-authorized institutional relationship.
- Public staff applications are rate-limited by server-generated hashes, while the application
  records and rate-limit table remain inaccessible to anonymous clients.
- `.env.example` documents secrets; no service-role key is ever referenced in client code.

---

## 7. Testing checklist

Run `npx tsc --noEmit && npm run build` before release. The delivered seed was executed and produced
48 students, 30 subjects, 180 attendance sessions, 936 attendance records, 90 assessments and 468
mark rows, with zero type errors.

| # | Scenario | Expected |
| --- | --- | --- |
| 1 | Admin creates a department with an existing code | Blocked with duplicate-code message |
| 2 | Admin appoints a faculty member as HOD | Role updated, previous HOD demoted, audit row |
| 3 | HOD adds a student with an existing roll number | Blocked; no record written |
| 4 | HOD opens another department's student URL | Access-denied state; no data leakage |
| 5 | HOD allocates cross-department faculty | Rejected by UI and database trigger |
| 6 | Staff marks attendance twice for same subject/date/hour | Second submission blocked as duplicate |
| 7 | Staff corrects attendance | Updated value + correction audit entry |
| 8 | Staff enters marks above assessment maximum | Inline + database validation error |
| 9 | Staff publishes a draft assessment | Result becomes visible to enrolled students |
| 10 | Staff accesses a non-allocated subject | Blocked by authorization |
| 11 | Student attempts `/admin` or another portal URL | Redirect to Unauthorized; no dashboard |
| 12 | Student views marks/attendance | Own published records only; read-only |
| 13 | Student submits an assignment | Own submission recorded; others unaffected |
| 14 | Student downloads material for another class | No link/data (storage policy denies) |
| 15 | Invalid login / unknown roll number | Generic message; account enumeration prevented |
| 16 | Six rapid failed logins | Throttled response after five attempts |
| 17 | Institution settings: enable OD counting | Percentages recalculate immediately |
| 18 | HOD tries to delete a subject with attendance | Blocked; suggestion to deactivate |
| 19 | Empty result sets | Purposeful empty state, never a crash |
| 20 | Theme + mobile viewport | Readable, navigable, no horizontal page scroll |
| 21 | Anonymous staff submits an application | Details are stored privately; no profile or portal access is created |
| 22 | Admin approves applicant and assigns active department | Staff profile/details are created and invitation email is sent |
| 23 | Applicant signs in before approval | No staff access; only approved/invited accounts have profiles |

RLS regression tests should be repeated with real JWTs for each role after applying the migration.

---

## 8. Deployment (Vercel)

1. Push the repository to Git and import it in Vercel.
2. Framework preset: **Vite** · build `npm run build` · output `dist`.
3. Add the `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables.
4. Configure Supabase Auth redirect URLs for the production domain.
5. Set security headers (included in `vercel.json`), enforce HTTPS and review Content-Security-Policy
   for your storage and font CDN origins.
6. Run the §7 checks on a staging project before switching real institutional data.

The app uses hash-based routing, so deep links work on any static host without a rewrite rule.

---

## 9. Live integration and deployment checks

When Supabase environment variables are present, all role routes use the live RLS-scoped database
loader. CRUD writes surface Postgres errors and refresh live data only after confirmed writes.
Attendance submit/correction, HOD appointment, staff updates and current-year changes use
transactional Postgres RPCs. Student DOB and private file access stay server-side or use short-lived
signed Storage URLs; no service-role key is shipped to the browser. When Supabase is not configured,
the app uses the local demonstration repository.

The code change does not operate on your Supabase project. Before production, apply
`20261201000000_live_workflow_rpcs.sql` and `20261202000000_staff_application_review.sql` after the
base migration (the base migration is already applied), deploy all five Edge Functions, set
server-only secrets, configure Auth URLs, create/verify trusted profiles and run the RLS regression
checklist in §7 with real admin, HOD, staff and student accounts.
Existing students must be provisioned through a trusted process before student login; do not insert
Auth users or credentials from browser code. Cross-service Auth/Storage/Postgres steps include
compensating cleanup and surface cleanup failures; verify those cases in staging as well.

---

## 10. License / ownership

Prepared for Global Institute of Technology. Institutional branding and student data are owned by
the institute. Demonstration records are deterministic sample data, not real persons.
