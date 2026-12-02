import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  Edit3,
  GraduationCap,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  UserCog,
  UserPlus,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/providers";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Menu,
  MenuItem,
  Modal,
  PageHeader,
  Progress,
  SearchInput,
  SectionCard,
  Select,
  StatCard,
  Textarea,
  type DataColumn,
} from "@/components/ui";
import { departmentSchema, type DepartmentInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import { departmentBreakdown, departmentMetrics, deptCode, profileName, staffDetailFor, attendanceTrend } from "@/lib/selectors";
import { formatDate } from "@/lib/utils";
import { AreaTrend } from "@/components/charts";
import { DashboardHero, ExportCsvButton } from "@/components/shared";
import type { Department, Student, Subject } from "@/types";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function DepartmentsPage() {
  const { db, createDepartment, updateDepartment, setDepartmentStatus, assignHod } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [assignOpen, setAssignOpen] = useState<Department | null>(null);
  const [selectedHod, setSelectedHod] = useState("");
  const [toggleTarget, setToggleTarget] = useState<Department | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<DepartmentInput>({
    resolver: formResolver<DepartmentInput>(departmentSchema),
    defaultValues: { name: "", code: "", description: "", established: 2024, status: "active" },
  });

  const departments = useMemo(() => departmentBreakdown(db), [db]);
  const filtered = departments.filter(
    (d) =>
      !search.trim() ||
      d.fullName.toLowerCase().includes(search.toLowerCase()) ||
      d.code.toLowerCase().includes(search.toLowerCase()) ||
      (profileName(db, db.departments.find((x) => x.id === d.id)?.hodId) ?? "").toLowerCase().includes(search.toLowerCase())
  );
  const unassignedHod = db.departments.filter((d) => !d.hodId).length;

  const openCreate = () => {
    setEditing(null);
    setServerError(null);
    form.reset({ name: "", code: "", description: "", established: new Date().getFullYear(), status: "active" });
    setFormOpen(true);
  };

  const openEdit = (departmentId: string) => {
    const department = db.departments.find((d) => d.id === departmentId);
    if (!department) return;
    setEditing(department);
    setServerError(null);
    form.reset({
      name: department.name,
      code: department.code,
      description: department.description,
      established: department.established,
      status: department.status,
    });
    setFormOpen(true);
  };

  const submit = async (values: DepartmentInput) => {
    setServerError(null);
    try {
      if (editing) {
        await updateDepartment(editing.id, values);
        toast({ title: "Department updated", description: `${values.name} has been saved.`, tone: "success" });
      } else {
        await createDepartment({ ...values, code: values.code.toUpperCase() });
        toast({ title: "Department created", description: `${values.name} is now part of the institution.`, tone: "success" });
      }
      setFormOpen(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to save the department.");
    }
  };

  const candidates = assignOpen
    ? db.profiles.filter((p) => p.departmentId === assignOpen.id && (p.role === "staff" || p.role === "hod"))
    : [];

  const confirmAssign = async () => {
    if (!assignOpen || !selectedHod) return;
    try {
      await assignHod(assignOpen.id, selectedHod);
      toast({ title: "HOD assigned", description: `${profileName(db, selectedHod)} now leads ${assignOpen.code}.`, tone: "success" });
      setAssignOpen(null);
      setSelectedHod("");
    } catch (error) {
      toast({ title: "Could not assign HOD", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
    }
  };

  return (
    <div>
      <DashboardHero
        eyebrow="Institution structure"
        title="Department management"
        description={isSupabaseConfigured
          ? "Create, update and activate department records stored in Supabase."
          : "Create academic units, appoint heads of department and monitor the operational health of every department."}
        chips={isSupabaseConfigured
          ? [`${db.departments.length} departments`, "Supabase · RLS enabled"]
          : [`${db.departments.length} departments`, `${unassignedHod} awaiting an HOD`, db.settings.currentAcademicYear]}
        actions={
          <>
            <Button size="sm" icon={Plus} onClick={openCreate}>New department</Button>
            <ExportCsvButton
              filename="git-departments.csv"
              headers={["Code", "Department", "HOD", "Students", "Staff", "Subjects", "Attendance %", "Performance %", "Status"]}
              rows={departments.map((d) => [d.code, d.fullName, profileName(db, db.departments.find((x) => x.id === d.id)?.hodId), d.students, d.staff, d.subjects, d.attendance, d.performance, d.status])}
              variant="secondary"
              label="Export"
            />
          </>
        }
        aside={<div className="flex gap-2.5"><Mini label="Active" value={String(departments.filter((d) => d.status === "active").length)} />{!isSupabaseConfigured ? <><Mini label="Students" value={String(db.students.length)} /><Mini label="Faculty" value={String(db.profiles.filter((p) => p.role === "staff" || p.role === "hod").length)} /></> : null}</div>}
      />

      {isSupabaseConfigured ? (
        <Alert className="mb-4" tone="amber" title="Connected workflow: department directory">
          Department listing, create, edit and activation use Supabase with database RLS. HOD appointments,
          student/faculty/subject metrics, and the other academic workflows are not connected in this release;
          they are intentionally unavailable rather than shown from demo data.
        </Alert>
      ) : null}

      {!isSupabaseConfigured ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Departments" value={db.departments.length} sub="Across all programmes" icon={Building2} tone="blue" />
        <StatCard label="With an HOD" value={db.departments.filter((d) => d.hodId).length} sub={`${unassignedHod} need appointment`} icon={ShieldCheck} tone="teal" />
        <StatCard label="Department students" value={db.students.length} sub="Active and on-leave" icon={GraduationCap} tone="amber" />
        <StatCard label="Semester subjects" value={db.subjects.filter((s) => s.status === "active").length} sub="All departments" icon={BookOpen} tone="violet" />
      </div> : null}

      <div className="mt-4 mb-3 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search departments, codes or HODs…" className="w-full sm:w-72" />
        <p className="text-[11px] text-muted">{filtered.length} of {departments.length} departments</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((summary) => {
          const department = db.departments.find((d) => d.id === summary.id)!;
          const studentsInDept = db.students.filter((s) => s.departmentId === department.id);
          return (
            <Card key={summary.id} className="group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-royal/30 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3 border-b border-line p-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-navy to-[#1d3a6e] text-[11px] font-extrabold tracking-wide text-white">
                    {department.code}
                  </span>
                  <div>
                    <p className="text-[12.5px] leading-tight font-bold text-ink">{department.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted">Est. {department.established} · {department.status === "active" ? "Operating" : "Inactive"}</p>
                  </div>
                </div>
                <Menu
                  trigger={<button className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-ink" aria-label="Department actions"><MoreHorizontal className="h-4 w-4" /></button>}
                >
                  {!isSupabaseConfigured ? <MenuItem icon={ArrowRight} onClick={() => navigate(`/admin/departments/${department.id}`)}>View department</MenuItem> : null}
                  <MenuItem icon={Edit3} onClick={() => openEdit(department.id)}>Edit details</MenuItem>
                  {!isSupabaseConfigured ? <MenuItem icon={UserPlus} onClick={() => { setSelectedHod(department.hodId ?? ""); setAssignOpen(department); }}>Assign HOD</MenuItem> : null}
                  <MenuItem
                    icon={CheckCircle2}
                    destructive={department.status === "active"}
                    onClick={() => setToggleTarget(department)}
                  >
                    {department.status === "active" ? "Deactivate" : "Activate"}
                  </MenuItem>
                </Menu>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="line-clamp-2 text-[11px] leading-relaxed text-muted">{department.description}</p>
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-elevated/60 p-2">
                  <Avatar name={profileName(db, department.hodId) === "Unassigned" ? "Not assigned" : profileName(db, department.hodId)} tone="teal" size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10.5px] font-semibold text-ink">{department.hodId ? profileName(db, department.hodId) : "HOD not assigned"}</p>
                    <p className="text-[9px] text-muted">Head of Department</p>
                  </div>
                  <Badge tone={department.hodId ? "green" : "amber"} dot>{department.hodId ? "Assigned" : "Vacant"}</Badge>
                </div>
                {!isSupabaseConfigured ? <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: "Students", value: summary.students },
                    { label: "Faculty", value: summary.staff },
                    { label: "Subjects", value: summary.subjects },
                  ].map((metric) => (
                    <div key={metric.label} className="rounded-lg border border-line py-1.5">
                      <p className="text-[14px] font-extrabold text-ink">{metric.value}</p>
                      <p className="text-[9px] text-muted uppercase">{metric.label}</p>
                    </div>
                  ))}
                </div> : <p className="mt-3 rounded-lg border border-line bg-elevated/50 px-2 py-2 text-center text-[10px] text-muted">Academic counts and outcomes are not connected.</p>}
                {!isSupabaseConfigured ? <div className="mt-3 space-y-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[9.5px] text-muted"><span>Attendance</span><span className="font-semibold text-ink">{summary.attendance}%</span></div>
                    <Progress value={summary.attendance} tone={summary.attendance >= 75 ? "green" : "amber"} />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[9.5px] text-muted"><span>Academic performance</span><span className="font-semibold text-ink">{summary.performance}%</span></div>
                    <Progress value={summary.performance} tone="blue" />
                  </div>
                </div> : null}
                <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                  <span className="text-[9.5px] text-muted">{isSupabaseConfigured ? "Live department record" : `${studentsInDept.filter((s) => s.status === "Active").length} active learners`}</span>
                  {!isSupabaseConfigured ? <button onClick={() => navigate(`/admin/departments/${department.id}`)} className="flex items-center gap-1 text-[10.5px] font-semibold text-royal hover:underline">
                    Open <ArrowRight className="h-3 w-3" />
                  </button> : null}
                </div>
              </div>
            </Card>
          );
        })}
        {!filtered.length ? (
          <Card className="col-span-full">
            <EmptyState icon={Building2} title="No departments match" description="Adjust the search or create a new academic unit." action={<Button icon={Plus} onClick={openCreate}>Create department</Button>} />
          </Card>
        ) : null}
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit department" : "Create department"}
        description="Department codes must be unique across the institution and cannot be changed without review."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={form.handleSubmit(submit)} loading={form.formState.isSubmitting}>{editing ? "Save changes" : "Create department"}</Button>
          </>
        }
      >
        <form onSubmit={form.handleSubmit(submit)} className="space-y-3.5" noValidate>
          {serverError ? <Alert tone="red" title="Unable to save">{serverError}</Alert> : null}
          <div className="grid gap-3.5 sm:grid-cols-3">
            <Field label="Department code" required error={form.formState.errors.code?.message} className="sm:col-span-1">
              <Input {...form.register("code")} placeholder="CSE" className="uppercase" maxLength={6} />
            </Field>
            <Field label="Department name" required error={form.formState.errors.name?.message} className="sm:col-span-2">
              <Input {...form.register("name")} placeholder="Computer Science & Engineering" />
            </Field>
          </div>
          <Field label="Description" required error={form.formState.errors.description?.message}>
            <Textarea {...form.register("description")} rows={3} placeholder="Programmes, research focus and facilities offered by this department." />
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Established" required error={form.formState.errors.established?.message}>
              <Input {...form.register("established")} type="number" min={1950} max={new Date().getFullYear()} />
            </Field>
            <Field label="Status" error={form.formState.errors.status?.message}>
              <Select {...form.register("status")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          </div>
        </form>
      </Modal>

      {!isSupabaseConfigured ? <Modal
        open={!!assignOpen}
        onClose={() => setAssignOpen(null)}
        title={`Assign HOD · ${assignOpen?.code ?? ""}`}
        description="Only faculty currently attached to this department can be appointed. Appointment changes role permissions immediately."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignOpen(null)}>Cancel</Button>
            <Button onClick={confirmAssign} disabled={!selectedHod} icon={ShieldCheck}>Confirm appointment</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Faculty member" required>
            <Select value={selectedHod} onChange={(event) => setSelectedHod(event.target.value)}>
              <option value="">Select a faculty member…</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>{candidate.fullName} · {candidate.designation}</option>
              ))}
            </Select>
          </Field>
          {candidates.length === 0 ? <Alert tone="amber" title="No eligible faculty">Add a faculty member to this department before appointing an HOD.</Alert> : null}
          <div className="rounded-xl border border-line bg-elevated p-3 text-[11px] leading-relaxed text-muted">
            The outgoing HOD will be moved to the teaching faculty role. This action is recorded in the audit log.
          </div>
        </div>
      </Modal> : null}

      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        onConfirm={async () => {
          if (!toggleTarget) return;
          try {
            await setDepartmentStatus(toggleTarget.id, toggleTarget.status === "active" ? "inactive" : "active");
            toast({
              title: toggleTarget.status === "active" ? "Department deactivated" : "Department activated",
              description: `${toggleTarget.code} status updated. Existing academic records are preserved.`,
              tone: toggleTarget.status === "active" ? "warning" : "success",
            });
            setToggleTarget(null);
          } catch (error) {
            toast({ title: "Could not update department", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
          }
        }}
        title={toggleTarget?.status === "active" ? "Deactivate department?" : "Activate department?"}
        message={
          toggleTarget?.status === "active"
            ? "Deactivated departments remain in reports and history but cannot receive new admissions or allocations. You can reactivate at any time."
            : "The department will become available for admissions, subject creation and faculty allocations again."
        }
        confirmLabel={toggleTarget?.status === "active" ? "Deactivate" : "Activate"}
        destructive={toggleTarget?.status === "active"}
      />
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-[92px] rounded-xl border border-white/10 bg-white/[0.07] px-3 py-2">
      <p className="text-[9px] font-bold tracking-wide text-slate-400 uppercase">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold text-white">{value}</p>
    </div>
  );
}

export function DepartmentDetailsPage() {
  const { departmentId } = useParams();
  const { db } = useApp();
  const navigate = useNavigate();
  const department = db.departments.find((d) => d.id === departmentId);

  if (!department) {
    return <EmptyState icon={Building2} title="Department not found" description="It may have been removed or you may not have access." action={<Button onClick={() => navigate("/admin/departments")}>Back to departments</Button>} />;
  }

  const metrics = departmentMetrics(db, department.id);
  const hod = db.profiles.find((p) => p.id === department.hodId);
  const staff = db.profiles.filter((p) => p.departmentId === department.id && (p.role === "staff" || p.role === "hod"));
  const subjects = db.subjects.filter((s) => s.departmentId === department.id);
  const students = db.students.filter((s) => s.departmentId === department.id);
  const trend = attendanceTrend(db, department.id);

  const staffColumns: DataColumn<(typeof staff)[number]>[] = [
    { key: "name", header: "Faculty", render: (p) => <div className="flex items-center gap-2.5"><Avatar name={p.fullName} tone={p.avatarTone} size="xs" /><div><p className="text-[11.5px] font-semibold text-ink">{p.fullName}</p><p className="text-[9.5px] text-muted">{p.email}</p></div></div>, sortValue: (p) => p.fullName },
    { key: "designation", header: "Designation", render: (p) => <span className="text-[11px] text-muted">{staffDetailFor(db, p.id)?.designation ?? p.designation}</span>, sortValue: (p) => p.designation ?? "" },
    { key: "role", header: "Role", render: (p) => <Badge tone={p.role === "hod" ? "teal" : "slate"}>{p.role === "hod" ? "HOD" : "Teaching staff"}</Badge> },
    { key: "employee", header: "Employee ID", render: (p) => <span className="font-mono text-[10.5px] text-muted">{staffDetailFor(db, p.id)?.employeeId ?? "—"}</span> },
    { key: "joined", header: "Joined", render: (p) => <span className="text-[10.5px] text-muted">{formatDate(staffDetailFor(db, p.id)?.joiningDate)}</span> },
  ];

  const studentColumns: DataColumn<Student>[] = [
    { key: "name", header: "Student", render: (s) => <div><p className="text-[11.5px] font-semibold text-ink">{s.fullName}</p><p className="font-mono text-[9.5px] text-muted">{s.rollNumber}</p></div>, sortValue: (s) => s.fullName },
    { key: "semester", header: "Semester", render: (s) => <span className="text-[11px] text-muted">Sem {s.semester}</span>, sortValue: (s) => s.semester },
    { key: "batch", header: "Batch", render: (s) => <span className="text-[11px] text-muted">{s.batch}</span> },
    { key: "status", header: "Status", render: (s) => <Badge tone={s.status === "Active" ? "green" : s.status === "On Leave" ? "amber" : "slate"} dot>{s.status}</Badge> },
  ];

  const subjectColumns: DataColumn<Subject>[] = [
    { key: "code", header: "Code", render: (s) => <span className="font-mono text-[10.5px] font-semibold text-royal">{s.code}</span> },
    { key: "name", header: "Subject", render: (s) => <div><p className="text-[11.5px] font-semibold text-ink">{s.name}</p><p className="text-[9.5px] text-muted">{s.type} · {s.credits} credits</p></div>, sortValue: (s) => s.name },
    { key: "semester", header: "Semester", render: (s) => <span className="text-[11px] text-muted">Sem {s.semester}</span>, sortValue: (s) => s.semester },
    { key: "hours", header: "Weekly hours", render: (s) => <span className="text-[11px] text-muted">{s.weeklyHours}h</span> },
    { key: "status", header: "Status", render: (s) => <Badge tone={s.status === "active" ? "green" : "slate"} dot>{s.status}</Badge> },
  ];

  return (
    <div>
      <button onClick={() => navigate("/admin/departments")} className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All departments
      </button>
      <PageHeader
        eyebrow={`Department · ${deptCode(db, department.id)}`}
        title={department.name}
        description={department.description}
        meta={
          <>
            <Badge tone={department.status === "active" ? "green" : "slate"} dot>{department.status}</Badge>
            <Badge tone="slate">Established {department.established}</Badge>
            <Badge tone="blue">Created {formatDate(department.createdAt)}</Badge>
          </>
        }
        actions={<ExportCsvButton filename={`git-${department.code.toLowerCase()}-students.csv`} headers={["Roll number", "Name", "Semester", "Status", "Email"]} rows={students.map((s) => [s.rollNumber, s.fullName, s.semester, s.status, s.email])} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Students" value={metrics.students} sub={`${metrics.activeStudents} active`} icon={GraduationCap} tone="blue" />
        <StatCard label="Faculty" value={metrics.staff} sub={`HOD: ${metrics.hod}`} icon={UserCog} tone="teal" />
        <StatCard label="Subjects" value={metrics.subjects} sub={`Semester 5: ${subjects.filter((s) => s.semester === 5).length}`} icon={BookOpen} tone="violet" />
        <StatCard label="Attendance" value={`${metrics.attendance}%`} sub={`Minimum ${db.settings.minAttendance}% required`} icon={CalendarDays} tone="amber" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Attendance trend" description={`Daily attendance for ${department.code}.`}>
          <AreaTrend data={trend} height={220} />
        </SectionCard>
        <SectionCard title="Head of department" description="Accountable academic leader.">
          {hod ? (
            <div>
              <div className="flex flex-col items-center rounded-xl border border-line bg-elevated/50 p-4 text-center">
                <Avatar name={hod.fullName} tone="teal" size="lg" />
                <p className="mt-2 text-[13px] font-bold text-ink">{hod.fullName}</p>
                <p className="text-[10.5px] text-muted">{staffDetailFor(db, hod.id)?.designation ?? "Head of Department"}</p>
                <p className="mt-1 text-[10px] text-muted">{hod.email}</p>
                <div className="mt-2 flex gap-1.5"><Badge tone="green" dot>Active</Badge><Badge tone="blue">{staffDetailFor(db, hod.id)?.qualification ?? "—"}</Badge></div>
              </div>
              <div className="mt-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between border-b border-line py-1"><span className="text-muted">Employee ID</span><span className="font-semibold text-ink">{staffDetailFor(db, hod.id)?.employeeId}</span></div>
                <div className="flex justify-between border-b border-line py-1"><span className="text-muted">Joined</span><span className="font-semibold text-ink">{formatDate(staffDetailFor(db, hod.id)?.joiningDate)}</span></div>
                <div className="flex justify-between py-1"><span className="text-muted">Contact</span><span className="font-semibold text-ink">{hod.phone}</span></div>
              </div>
            </div>
          ) : (
            <EmptyState icon={ShieldCheck} title="No HOD appointed" description="Assign a head of department from the department list." />
          )}
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <SectionCard title="Faculty" description="Teaching staff and the department head." noPadding>
          <DataTable data={staff} columns={staffColumns} rowKey={(p) => p.id} pageSize={5} emptyTitle="No faculty records" emptyDescription="Provision faculty accounts from staff management." />
        </SectionCard>
        <SectionCard title="Subjects" description="Semester subject catalogue." noPadding>
          <DataTable data={subjects} columns={subjectColumns} rowKey={(s) => s.id} pageSize={5} emptyTitle="No subjects configured" emptyDescription="HODs can create subjects for this department." />
        </SectionCard>
      </div>

      <div className="mt-4">
        <SectionCard title="Department students" description="Institution-level read access to enrolled student records." noPadding>
          <DataTable
            data={students}
            columns={studentColumns}
            rowKey={(s) => s.id}
            pageSize={8}
            searchText={(s) => `${s.fullName} ${s.rollNumber}`}
            searchPlaceholder="Search by name or roll number…"
            onRowClick={(s) => navigate(`/admin/students/${s.id}`)}
            emptyTitle="No student records"
            emptyDescription="No students have been admitted to this department yet."
          />
        </SectionCard>
      </div>
    </div>
  );
}
