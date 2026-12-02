import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Edit3,
  Layers,
  Mail,
  Phone,
  Plus,
  Power,
  Save,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/providers";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  SectionCard,
  Select,
  StatCard,
  Textarea,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton } from "@/components/shared";
import { subjectSchema, type SubjectInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import {
  deptName,
  enrolledStudents,
  staffDetailFor,
  staffSubjectAssignments,
  subjectAttendance,
  subjectStaff,
} from "@/lib/selectors";
import { formatDate, relativeTime } from "@/lib/utils";
import type { Subject } from "@/types";

function useHodDepartment() {
  const { db, user } = useApp();
  const departmentId = user?.departmentId ?? "";
  return { db, user, departmentId, department: db.departments.find((d) => d.id === departmentId) };
}

/* ------------------------------------------------------------ subject form */

function SubjectForm({ subject, onDone, fullPage }: { subject?: Subject; onDone: () => void; fullPage?: boolean }) {
  const { db, user, createSubject, updateSubject } = useApp();
  const departmentId = user?.departmentId ?? "";
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<SubjectInput>({
    resolver: formResolver<SubjectInput>(subjectSchema),
    defaultValues: subject
      ? {
          code: subject.code, name: subject.name, type: subject.type, departmentId: subject.departmentId,
          semester: subject.semester, academicYear: subject.academicYear, credits: subject.credits,
          weeklyHours: subject.weeklyHours, description: subject.description,
        }
      : {
          code: "", name: "", type: "Theory", departmentId: user?.departmentId ?? departmentId,
          semester: db.settings.currentSemester, academicYear: db.settings.currentAcademicYear,
          credits: 4, weeklyHours: 4, description: "",
        },
  });

  const submit = async (values: SubjectInput) => {
    setError(null);
    if (values.departmentId !== departmentId) {
      setError("Subjects must belong to your assigned department.");
      return;
    }
    try {
      if (subject) {
        await updateSubject(subject.id, values);
        toast({ title: "Subject updated", description: `${values.code} · ${values.name} was saved.`, tone: "success" });
      } else {
        await createSubject(values);
        toast({ title: "Subject created", description: `${values.code} was added to the semester ${values.semester} catalogue.`, tone: "success" });
      }
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the subject.");
    }
  };

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-3.5" noValidate>
      {error ? <Alert tone="red" title="Subject not saved">{error}</Alert> : null}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Subject code" required error={form.formState.errors.code?.message} hint="Unique within department and academic year."><Input {...form.register("code")} placeholder="CS505" className="uppercase" maxLength={12} /></Field>
        <Field label="Subject name" required error={form.formState.errors.name?.message}><Input {...form.register("name")} placeholder="Distributed Systems" /></Field>
        <Field label="Subject type" required error={form.formState.errors.type?.message}><Select {...form.register("type")}><option>Theory</option><option>Practical</option><option>Elective</option></Select></Field>
        <Field label="Semester" required error={form.formState.errors.semester?.message}><Select {...form.register("semester")}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}</Select></Field>
        <Field label="Academic year" required error={form.formState.errors.academicYear?.message}><Select {...form.register("academicYear")}>{db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}</Select></Field>
        <Field label="Department" required><Input value={deptName(db, departmentId)} disabled /><input type="hidden" {...form.register("departmentId")} /></Field>
        <Field label="Credits" required error={form.formState.errors.credits?.message}><Input {...form.register("credits")} type="number" min={1} max={10} /></Field>
        <Field label="Weekly hours" required error={form.formState.errors.weeklyHours?.message}><Input {...form.register("weeklyHours")} type="number" min={1} max={12} /></Field>
        <Field label="Description" required error={form.formState.errors.description?.message} className="sm:col-span-2"><Textarea {...form.register("description")} rows={3} placeholder="Learning outcomes, syllabus units and assessment pattern." /></Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Save} loading={form.formState.isSubmitting}>{subject ? "Save subject" : "Create subject"}</Button>
      </div>
      {!fullPage ? <p className="text-[9.5px] text-muted">Required fields are validated with Zod before the trusted write operation.</p> : null}
    </form>
  );
}

/* -------------------------------------------------------------- subjects */

export function HodSubjectsPage({ forceCreate = false }: { forceCreate?: boolean }) {
  const { db, departmentId } = useHodDepartment();
  const { setSubjectStatus, deleteSubject } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [semester, setSemester] = useState("all");
  const [status, setStatus] = useState("all");
  const [formOpen, setFormOpen] = useState(forceCreate);
  const [editing, setEditing] = useState<Subject | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  const subjects = useMemo(() => db.subjects.filter((s) => s.departmentId === departmentId), [db.subjects, departmentId]);
  const filtered = subjects.filter((s) => {
    if (semester !== "all" && String(s.semester) !== semester) return false;
    if (status !== "all" && s.status !== status) return false;
    return true;
  });

  const openEdit = (subject: Subject) => { setEditing(subject); setFormOpen(true); };
  const openCreate = () => { setEditing(undefined); setFormOpen(true); };
  const toggleSubjectStatus = async (subject: Subject) => {
    const nextStatus = subject.status === "active" ? "inactive" : "active";
    try {
      await setSubjectStatus(subject.id, nextStatus);
      toast({
        title: nextStatus === "active" ? "Subject activated" : "Subject deactivated",
        description: `${subject.code} status updated. Historical records preserved.`,
        tone: "success",
      });
    } catch (error) {
      toast({
        title: "Unable to update subject",
        description: error instanceof Error ? error.message : "Try again.",
        tone: "error",
      });
    }
  };

  if (forceCreate) {
    return (
      <div>
        <button onClick={() => navigate("/hod/subjects")} className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Subject catalogue</button>
        <PageHeader eyebrow="Curriculum" title="Create a subject" description="Define a semester subject for your department. Codes must be unique within the department for the selected academic year." meta={<Badge tone="teal">{deptName(db, departmentId)}</Badge>} />
        <SectionCard title="Subject specification" description="All required fields are validated before the subject is created.">
          <SubjectForm fullPage onDone={() => navigate("/hod/subjects")} />
        </SectionCard>
      </div>
    );
  }

  const columns: DataColumn<Subject>[] = [
    { key: "subject", header: "Subject", render: (s) => <div><p className="font-mono text-[10.5px] font-bold text-royal">{s.code}</p><p className="max-w-[200px] truncate text-[11.5px] font-semibold text-ink">{s.name}</p><p className="text-[9px] text-muted">{s.type}</p></div>, sortValue: (s) => s.code },
    { key: "semester", header: "Semester", render: (s) => <Badge tone="slate">Sem {s.semester}</Badge>, sortValue: (s) => s.semester },
    { key: "credits", header: "Credits / hours", render: (s) => <span className="text-[11px] text-muted">{s.credits} cr · {s.weeklyHours}h</span>, sortValue: (s) => s.credits },
    { key: "staff", header: "Faculty", render: (s) => <span className="text-[10.5px] text-muted">{subjectStaff(db, s.id)?.profile?.fullName ?? "Unallocated"}</span> },
    { key: "class", header: "Class", render: (s) => <span className="text-[11px] text-muted">{enrolledStudents(db, s).length} students</span>, sortValue: (s) => enrolledStudents(db, s).length },
    { key: "attendance", header: "Attendance", render: (s) => { const a = subjectAttendance(db, s.id); return <Badge tone={a.held === 0 ? "slate" : a.percentage >= db.settings.minAttendance ? "green" : "amber"}>{a.held ? `${a.percentage}%` : "No data"}</Badge>; }, sortValue: (s) => subjectAttendance(db, s.id).percentage },
    { key: "status", header: "Status", render: (s) => <Badge tone={s.status === "active" ? "green" : "slate"} dot>{s.status}</Badge> },
    { key: "actions", header: "", align: "right", render: (s) => (
      <div className="flex items-center justify-end gap-0.5">
        <button onClick={() => openEdit(s)} className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink" title="Edit subject" aria-label="Edit subject">
          <Edit3 className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => navigate("/hod/allocations")} className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink" title="Manage allocation" aria-label="Manage allocation">
          <Layers className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => void toggleSubjectStatus(s)} className={`rounded-lg p-1.5 transition hover:bg-elevated ${s.status === "active" ? "text-amber-600" : "text-emerald-600"}`} title={s.status === "active" ? "Deactivate subject" : "Activate subject"}>
          <Power className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => setDeleteTarget(s)} className="rounded-lg p-1.5 text-red-500 transition hover:bg-red-50 dark:hover:bg-red-500/10" title="Delete subject" aria-label="Delete subject">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    ) },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Curriculum"
        title="Subject management"
        description={`Semester subject catalogue for ${deptName(db, departmentId)}. Subjects with dependent academic records can only be deactivated.`}
        meta={<><Badge tone="teal">{subjects.length} subjects</Badge><Badge tone="amber">{subjects.filter((s) => !subjectStaff(db, s.id)).length} unallocated</Badge></>}
        actions={
          <>
            <ExportCsvButton filename="git-subjects.csv" headers={["Code", "Name", "Type", "Semester", "Academic year", "Credits", "Weekly hours", "Faculty", "Status"]} rows={subjects.map((s) => [s.code, s.name, s.type, s.semester, s.academicYear, s.credits, s.weeklyHours, subjectStaff(db, s.id)?.profile?.fullName ?? "", s.status])} />
            <Button icon={Plus} onClick={openCreate}>Create subject</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Subjects" value={subjects.length} sub="Across all semesters" icon={BookOpen} tone="blue" />
        <StatCard label="Active" value={subjects.filter((s) => s.status === "active").length} sub={`${subjects.filter((s) => s.status === "inactive").length} inactive`} icon={CheckCircle2} tone="green" />
        <StatCard label="Allocated" value={subjects.filter((s) => subjectStaff(db, s.id)).length} sub={`${subjects.filter((s) => !subjectStaff(db, s.id)).length} need faculty`} icon={UserCog} tone="violet" />
        <StatCard label="Credit load" value={subjects.reduce((sum, s) => sum + s.credits, 0)} sub="Department catalogue" icon={Layers} tone="amber" />
      </div>
      <div className="mt-4">
        <SectionCard title="Subject catalogue" description="Filter by semester or status." noPadding>
          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(s) => s.id}
            pageSize={8}
            searchText={(s) => `${s.code} ${s.name} ${s.type}`}
            searchPlaceholder="Search subject code or name…"
            initialSort={{ key: "semester", direction: "asc" }}
            filters={
              <>
                <Select value={semester} onChange={(e) => setSemester(e.target.value)} className="h-9 w-[126px] text-[11.5px]"><option value="all">All semesters</option>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={String(s)}>Semester {s}</option>)}</Select>
                <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-[116px] text-[11.5px]"><option value="all">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option></Select>
              </>
            }
            toolbar={<Button size="sm" variant="secondary" icon={Plus} onClick={openCreate}>Add subject</Button>}
            emptyTitle="No subjects match"
            emptyDescription="Create a semester subject to begin attendance and assessments."
          />
        </SectionCard>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit subject" : "Create subject"} description="Subject scope: department and academic year. Codes must be unique in that scope." size="lg">
        <SubjectForm subject={editing} onDone={() => setFormOpen(false)} />
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteSubject(deleteTarget.id);
            toast({ title: "Subject deleted", description: `${deleteTarget.code} was removed.`, tone: "success" });
          } catch (error) {
            toast({ title: "Subject cannot be deleted", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
          }
        }}
        title={`Delete ${deleteTarget?.code ?? "subject"}?`}
        message="Subjects with attendance sessions, marks, materials or assignments cannot be deleted. The database will reject the operation; deactivate the subject instead."
        confirmLabel="Delete subject"
        destructive
      />
    </div>
  );
}

/* ------------------------------------------------------------- allocations */

export function HodAllocationsPage() {
  const { db, departmentId } = useHodDepartment();
  const { assignSubject } = useApp();
  const toast = useToast();
  const [assignTarget, setAssignTarget] = useState<Subject | null>(null);
  const [selectedStaff, setSelectedStaff] = useState("");
  const faculty = db.profiles.filter((p) => p.departmentId === departmentId && (p.role === "staff" || p.role === "hod"));
  const subjects = db.subjects.filter((s) => s.departmentId === departmentId);

  const histories = db.staffSubjectAssignments
    .filter((a) => a.departmentId === departmentId)
    .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));

  return (
    <div>
      <PageHeader
        eyebrow="Teaching allocation"
        title="Staff–subject allocation"
        description="Assign department faculty to subjects. Faculty can only mark attendance and enter marks for actively allocated subjects."
        meta={<><Badge tone="teal">{faculty.length} faculty</Badge><Badge tone="blue">{subjects.filter((s) => subjectStaff(db, s.id)).length} allocated</Badge><Badge tone="amber">{subjects.filter((s) => !subjectStaff(db, s.id)).length} vacant</Badge></>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Department subjects" value={subjects.length} sub="Active catalogue" icon={BookOpen} tone="blue" />
        <StatCard label="Allocated" value={subjects.filter((s) => subjectStaff(db, s.id)).length} sub="Ready for teaching" icon={CheckCircle2} tone="green" />
        <StatCard label="Vacant" value={subjects.filter((s) => !subjectStaff(db, s.id)).length} sub="Awaiting faculty" icon={Layers} tone="amber" />
        <StatCard label="Teaching faculty" value={faculty.length} sub="Eligible for allocation" icon={Users} tone="violet" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SectionCard title="Subject allocation" description="One active faculty owner per subject; reassignment keeps history." noPadding>
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead><tr className="bg-elevated/60 text-left">{["Subject", "Semester", "Class", "Allocated faculty", "Since", ""].map((h) => <th key={h} className="px-4 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
                <tbody>
                  {subjects.map((subject) => {
                    const allocation = subjectStaff(db, subject.id);
                    return (
                      <tr key={subject.id} className="border-t border-line/70">
                        <td className="px-4 py-2.5"><p className="font-mono text-[10px] font-bold text-royal">{subject.code}</p><p className="max-w-[190px] truncate text-[11px] font-semibold text-ink">{subject.name}</p></td>
                        <td className="px-4 py-2.5"><Badge tone="slate">Sem {subject.semester}</Badge></td>
                        <td className="px-4 py-2.5 text-[10.5px] text-muted">{enrolledStudents(db, subject).length} students</td>
                        <td className="px-4 py-2.5">{allocation?.profile ? <div className="flex items-center gap-2"><Avatar name={allocation.profile.fullName} tone="sky" size="xs" /><div><p className="text-[10.5px] font-semibold text-ink">{allocation.profile.fullName}</p><p className="text-[9px] text-muted">{staffDetailFor(db, allocation.profile.id)?.designation}</p></div></div> : <Badge tone="amber" dot>Vacant</Badge>}</td>
                        <td className="px-4 py-2.5 text-[10px] text-muted">{allocation ? relativeTime(allocation.assignment.assignedAt) : "—"}</td>
                        <td className="px-4 py-2.5 text-right"><Button size="sm" variant={allocation ? "secondary" : "primary"} onClick={() => { setAssignTarget(subject); setSelectedStaff(allocation?.profile?.id ?? ""); }}>{allocation ? "Reassign" : "Assign"}</Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!subjects.length ? <EmptyState icon={BookOpen} title="No subjects to allocate" description="Create subjects first, then allocate faculty." /> : null}
          </SectionCard>
        </div>
        <SectionCard title="Allocation history" description="Reassignment and revocation trail.">
          <div className="space-y-0">
            {histories.slice(0, 12).map((history, index) => {
              const subject = db.subjects.find((s) => s.id === history.subjectId);
              const member = db.profiles.find((p) => p.id === history.staffProfileId);
              return (
                <div key={history.id} className="flex gap-2.5 py-2.5">
                  <div className="relative flex flex-col items-center">
                    <span className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-lg text-[9px] font-bold ${history.active ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-500/15 dark:text-slate-300"}`}>{subject?.code.slice(0, 2)}</span>
                    {index < histories.slice(0, 12).length - 1 ? <span className="mt-1 w-px flex-1 bg-line" /> : null}
                  </div>
                  <div className="min-w-0 flex-1 pb-1">
                    <p className="truncate text-[11px] font-semibold text-ink">{subject?.code} → {member?.fullName}</p>
                    <p className="text-[9.5px] text-muted">{history.active ? "Active allocation" : "Revoked"} · {relativeTime(history.assignedAt)}</p>
                  </div>
                  <Badge tone={history.active ? "green" : "slate"}>{history.active ? "Active" : "History"}</Badge>
                </div>
              );
            })}
            {!histories.length ? <EmptyState icon={Layers} title="No allocations yet" description="Assign a subject to begin the allocation history." /> : null}
          </div>
        </SectionCard>
      </div>

      <Modal
        open={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        title={`Assign faculty · ${assignTarget?.code ?? ""}`}
        description="Only faculty attached to your department can be allocated. Authorisation is re-validated on write."
        size="sm"
        footer={<><Button variant="secondary" onClick={() => setAssignTarget(null)}>Cancel</Button><Button disabled={!selectedStaff} icon={UserPlus} onClick={async () => { if (!assignTarget || !selectedStaff) return; try { await assignSubject(assignTarget.id, selectedStaff); toast({ title: "Subject allocated", description: `${assignTarget.code} is now assigned. Attendance access granted.`, tone: "success" }); setAssignTarget(null); } catch (error) { toast({ title: "Allocation failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" }); } }}>Confirm allocation</Button></>}
      >
        <div className="space-y-3">
          <Field label="Faculty member" required>
            <Select value={selectedStaff} onChange={(e) => setSelectedStaff(e.target.value)}>
              <option value="">Select faculty…</option>
              {faculty.map((member) => <option key={member.id} value={member.id}>{member.fullName} · {member.designation}</option>)}
            </Select>
          </Field>
          <div className="rounded-xl border border-line bg-elevated p-3 text-[11px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5 font-semibold text-ink"><ShieldCheck className="h-3.5 w-3.5" /> Same-department rule</p>
            <p className="mt-1">Cross-department allocations are rejected. Existing allocation history is preserved when a subject is reassigned.</p>
          </div>
          {assignTarget ? (
            <div className="text-[10px] text-muted">Semester {assignTarget.semester} · {enrolledStudents(db, assignTarget).length} enrolled students · {assignTarget.academicYear}</div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ staff */

export function HodStaffPage() {
  const { db, departmentId } = useHodDepartment();
  const [search, setSearch] = useState("");
  const faculty = db.profiles.filter((p) => p.departmentId === departmentId && (p.role === "staff" || p.role === "hod"));
  const filtered = faculty.filter((p) => !search.trim() || `${p.fullName} ${p.email} ${p.designation}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageHeader
        eyebrow="Department faculty"
        title="Faculty directory"
        description="Read-only view of department teaching staff and their current subject allocation. Account provisioning is controlled by the registrar."
        meta={<><Badge tone="teal">{faculty.length} faculty</Badge><Badge tone="blue">{faculty.filter((f) => f.role === "hod").length} HOD</Badge></>}
        actions={<ExportCsvButton filename="git-department-faculty.csv" headers={["Name", "Email", "Phone", "Employee ID", "Designation", "Qualification", "Subjects"]} rows={faculty.map((p) => [p.fullName, p.email, p.phone, staffDetailFor(db, p.id)?.employeeId ?? "", p.designation ?? "", staffDetailFor(db, p.id)?.qualification ?? "", staffSubjectAssignments(db, p.id).map((a) => a.subject.code).join(" | ")])} />}
      />
      <div className="mb-3 flex items-center gap-2"><SearchInput value={search} onChange={setSearch} placeholder="Search faculty name or email…" className="w-full sm:w-72" /><span className="text-[11px] text-muted">{filtered.length} shown</span></div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((member) => {
          const detail = staffDetailFor(db, member.id);
          const subjects = staffSubjectAssignments(db, member.id);
          return (
            <SectionCard key={member.id} title={member.fullName} description={detail?.designation ?? member.designation} action={<Badge tone={member.role === "hod" ? "teal" : member.status === "active" ? "green" : "red"} dot>{member.role === "hod" ? "HOD" : member.status}</Badge>}>
              <div className="flex items-center gap-2.5">
                <Avatar name={member.fullName} tone={member.avatarTone ?? "sky"} size="md" />
                <div className="min-w-0 flex-1 text-[10.5px] text-muted">
                  <p className="flex items-center gap-1.5 truncate"><Mail className="h-3 w-3 shrink-0" />{member.email}</p>
                  <p className="mt-0.5 flex items-center gap-1.5"><Phone className="h-3 w-3 shrink-0" />{member.phone}</p>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="rounded-lg bg-elevated p-2"><p className="text-[8.5px] font-bold tracking-wide text-muted uppercase">Employee ID</p><p className="mt-0.5 font-semibold text-ink">{detail?.employeeId}</p></div>
                <div className="rounded-lg bg-elevated p-2"><p className="text-[8.5px] font-bold tracking-wide text-muted uppercase">Qualification</p><p className="mt-0.5 truncate font-semibold text-ink">{detail?.qualification}</p></div>
              </div>
              <div className="mt-2.5">
                <p className="mb-1 text-[9px] font-bold tracking-wide text-muted uppercase">Allocated subjects · {subjects.length}</p>
                {subjects.length ? (
                  <div className="flex flex-wrap gap-1">{subjects.map(({ subject }) => <Badge key={subject.id} tone="blue">{subject.code}</Badge>)}</div>
                ) : <p className="text-[10px] text-muted">No active allocation.</p>}
              </div>
              <p className="mt-2.5 border-t border-line pt-2 text-[9px] text-muted">Joined {formatDate(detail?.joiningDate)} · {detail?.isHod ? "Department head" : "Teaching faculty"}</p>
            </SectionCard>
          );
        })}
        {!filtered.length ? <div className="col-span-full"><EmptyState icon={Users} title="No faculty found" description="Provision faculty through the registrar or clear the search." /></div> : null}
      </div>
    </div>
  );
}
