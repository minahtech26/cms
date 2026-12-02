import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  GraduationCap,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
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
  DataTable,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Progress,
  SectionCard,
  Select,
  StatCard,
  Textarea,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton } from "@/components/shared";
import { studentSchema, type StudentInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import { attendanceSummary, deptName, overallPerformance } from "@/lib/selectors";
import { STUDENT_STATUS_TONE, formatDate } from "@/lib/utils";
import type { Student } from "@/types";

export function HodStudentsPage() {
  const { db, user } = useApp();
  const navigate = useNavigate();
  const [semester, setSemester] = useState("all");
  const [year, setYear] = useState("all");
  const [status, setStatus] = useState("all");
  const departmentId = user?.departmentId ?? "";

  const students = useMemo(
    () =>
      db.students.filter((student) => {
        if (student.departmentId !== departmentId) return false;
        if (semester !== "all" && String(student.semester) !== semester) return false;
        if (year !== "all" && student.academicYear !== year) return false;
        if (status !== "all" && student.status !== status) return false;
        return true;
      }),
    [db.students, departmentId, semester, status, year]
  );

  const columns: DataColumn<Student>[] = [
    { key: "name", header: "Student", render: (s) => <div className="flex items-center gap-2.5"><Avatar name={s.fullName} tone="teal" size="sm" /><div className="min-w-0"><p className="truncate text-[12px] font-bold text-ink">{s.fullName}</p><p className="font-mono text-[9.5px] text-muted">{s.rollNumber}</p></div></div>, sortValue: (s) => s.fullName },
    { key: "sem", header: "Semester", render: (s) => <Badge tone="slate">Sem {s.semester}</Badge>, sortValue: (s) => s.semester },
    { key: "batch", header: "Batch", render: (s) => <span className="text-[10.5px] text-muted">{s.batch}</span>, sortValue: (s) => s.batch },
    { key: "attendance", header: "Attendance", render: (s) => { const a = attendanceSummary(db, { studentId: s.id }); return <div className="min-w-[76px]"><div className="flex items-center justify-between text-[10px]"><span className={a.held && a.percentage < db.settings.minAttendance ? "font-bold text-amber-600" : "font-bold text-emerald-600"}>{a.held ? `${a.percentage}%` : "—"}</span><span className="text-muted">{a.held}h</span></div><Progress value={a.percentage} className="mt-1" tone={a.percentage >= db.settings.minAttendance ? "green" : "amber"} /></div>; }, sortValue: (s) => attendanceSummary(db, { studentId: s.id }).percentage },
    { key: "performance", header: "Academics", render: (s) => { const p = overallPerformance(db, s.id); return <span className="text-[11px] font-semibold text-ink">{p.maximum ? `${p.percentage}%` : "—"}</span>; }, sortValue: (s) => overallPerformance(db, s.id).percentage },
    { key: "status", header: "Status", render: (s) => <Badge tone={STUDENT_STATUS_TONE[s.status]} dot>{s.status}</Badge> },
    { key: "actions", header: "", align: "right", render: (s) => <div className="flex justify-end gap-1"><Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); navigate(`/hod/students/${s.id}/edit`); }} aria-label="Edit student"><Pencil className="h-3.5 w-3.5" /></Button><ArrowRight className="mt-2 h-3.5 w-3.5 text-muted" /></div> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={deptName(db, departmentId)}
        title="Department students"
        description="Admit, maintain and progress student records for your department only. Roll numbers must be unique across the institution."
        meta={<><Badge tone="teal">{db.students.filter((s) => s.departmentId === departmentId).length} students</Badge><Badge tone="blue">Semester {db.settings.currentSemester} in session</Badge></>}
        actions={
          <>
            <ExportCsvButton
              filename="git-department-students.csv"
              headers={["Roll", "Name", "Semester", "Batch", "Academic year", "Status", "Email", "Guardian"]}
              rows={students.map((s) => [s.rollNumber, s.fullName, s.semester, s.batch, s.academicYear, s.status, s.email, s.guardianName])}
            />
            <Button icon={UserPlus} onClick={() => navigate("/hod/students/new")}>Add student</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total students" value={db.students.filter((s) => s.departmentId === departmentId).length} sub="All semesters" icon={GraduationCap} tone="blue" />
        <StatCard label="Active" value={db.students.filter((s) => s.departmentId === departmentId && s.status === "Active").length} sub="Currently progressing" icon={Users} tone="green" />
        <StatCard label="Current semester" value={db.students.filter((s) => s.departmentId === departmentId && s.semester === db.settings.currentSemester).length} sub={`Semester ${db.settings.currentSemester}`} icon={GraduationCap} tone="violet" />
        <StatCard label="On leave" value={db.students.filter((s) => s.departmentId === departmentId && s.status === "On Leave").length} sub="Approved academic leave" icon={ShieldCheck} tone="amber" />
      </div>
      <div className="mt-4">
        <DataTable
          data={students}
          columns={columns}
          rowKey={(s) => s.id}
          pageSize={9}
          searchText={(s) => `${s.fullName} ${s.rollNumber} ${s.email}`}
          searchPlaceholder="Search by name or roll number…"
          onRowClick={(s) => navigate(`/hod/students/${s.id}`)}
          emptyTitle="No students found"
          emptyDescription="Adjust the filters or admit a new student to the department."
          filters={
            <>
              <Select value={semester} onChange={(e) => setSemester(e.target.value)} className="h-9 w-[124px] text-[11.5px]"><option value="all">All semesters</option>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={String(s)}>Semester {s}</option>)}</Select>
              <Select value={year} onChange={(e) => setYear(e.target.value)} className="h-9 w-[132px] text-[11.5px]"><option value="all">All years</option>{db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}</Select>
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-[124px] text-[11.5px]"><option value="all">Any status</option>{["Active", "On Leave", "Graduated", "Suspended"].map((s) => <option key={s} value={s}>{s}</option>)}</Select>
            </>
          }
          toolbar={<Button size="sm" variant="secondary" icon={Plus} onClick={() => navigate("/hod/students/new")}>Add student</Button>}
        />
      </div>
    </div>
  );
}

export function StudentFormPage() {
  const { studentId } = useParams();
  const { db, user, createStudent, updateStudent } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const editing = !!studentId;
  const departmentId = user?.departmentId ?? "";
  const target = editing ? db.students.find((s) => s.id === studentId) : undefined;

  const form = useForm<StudentInput>({
    resolver: formResolver<StudentInput>(studentSchema),
    defaultValues: target
      ? {
          fullName: target.fullName, rollNumber: target.rollNumber, dob: target.dob, gender: target.gender,
          email: target.email, phone: target.phone, address: target.address, guardianName: target.guardianName,
          guardianPhone: target.guardianPhone, departmentId: target.departmentId, admissionNumber: target.admissionNumber,
          admissionDate: target.admissionDate, academicYear: target.academicYear, semester: target.semester,
          batch: target.batch, course: target.course, status: target.status,
          bloodGroup: target.bloodGroup ?? "", emergencyContact: target.emergencyContact ?? "",
        }
      : {
          fullName: "", rollNumber: "", dob: "", gender: "Male", email: "", phone: "", address: "",
          guardianName: "", guardianPhone: "", departmentId, admissionNumber: "", admissionDate: new Date().toISOString().slice(0, 10),
          academicYear: db.settings.currentAcademicYear, semester: db.settings.currentSemester, batch: "2025–29",
          course: `B.Tech ${deptName(db, departmentId)}`, status: "Active", bloodGroup: "", emergencyContact: "",
        },
  });

  if ((editing && (!target || target.departmentId !== departmentId)) || !departmentId) {
    return <EmptyState icon={ShieldCheck} title="Student record outside your department" description="HODs can only manage students within their assigned department. This restriction is enforced by database policy." action={<Button onClick={() => navigate("/hod/students")}>Back to students</Button>} />;
  }

  const submit = async (values: StudentInput) => {
    setServerError(null);
    try {
      const payload = { ...values, departmentId, photoUrl: photo ?? target?.photoUrl };
      if (editing && target) {
        await updateStudent(target.id, payload);
        toast({ title: "Student record updated", description: `${values.fullName}'s details were saved.`, tone: "success" });
        navigate(`/hod/students/${target.id}`);
      } else {
        await createStudent(payload);
        toast({ title: "Student admitted", description: `${values.fullName} (${values.rollNumber}) was added to the department.`, tone: "success" });
        navigate("/hod/students");
      }
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to save the student record.");
    }
  };

  const onPhoto = (file?: File) => {
    if (!file) return;
    if (file.size > 1_200_000) {
      toast({ title: "Image too large", description: "Choose an image under 1.2 MB for the profile photo.", tone: "warning" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <button onClick={() => navigate("/hod/students")} className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Department students</button>
      <PageHeader
        eyebrow="Admissions"
        title={editing ? "Edit student record" : "Admit a new student"}
        description="All fields marked required are validated on this client and again by the trusted database function. Roll numbers are unique institution-wide."
        meta={<Badge tone="teal">{deptName(db, departmentId)}</Badge>}
        actions={<Button variant="secondary" icon={ShieldCheck} onClick={() => navigate("/hod/students")}>Cancel</Button>}
      />

      {serverError ? <Alert tone="red" title="Admission not saved" className="mb-3" icon={ShieldCheck}>{serverError}</Alert> : null}

      <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
        <SectionCard title="Personal details" description="Identify the student and primary contact information.">
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Full name" required error={form.formState.errors.fullName?.message}><Input {...form.register("fullName")} placeholder="Aarav Sharma" /></Field>
            <Field label="Roll number" required error={form.formState.errors.rollNumber?.message} hint="Must be unique across all departments."><Input {...form.register("rollNumber")} placeholder="GIT2025CSE021" className="uppercase" /></Field>
            <Field label="Date of birth" required error={form.formState.errors.dob?.message}><Input {...form.register("dob")} type="date" /></Field>
            <Field label="Gender" required error={form.formState.errors.gender?.message}><Select {...form.register("gender")}><option>Male</option><option>Female</option><option>Other</option></Select></Field>
            <Field label="Email" required error={form.formState.errors.email?.message}><Input {...form.register("email")} type="email" placeholder="aarav.sharma@student.git.edu" /></Field>
            <Field label="Mobile number" required error={form.formState.errors.phone?.message}><Input {...form.register("phone")} placeholder="+91 98450 12345" /></Field>
            <Field label="Parent / guardian name" required error={form.formState.errors.guardianName?.message}><Input {...form.register("guardianName")} /></Field>
            <Field label="Guardian contact" required error={form.formState.errors.guardianPhone?.message}><Input {...form.register("guardianPhone")} /></Field>
            <Field label="Address" required error={form.formState.errors.address?.message} className="sm:col-span-2 xl:col-span-1"><Textarea {...form.register("address")} rows={2} placeholder="House, street, city, PIN" /></Field>
          </div>
        </SectionCard>

        <SectionCard title="Academic details" description="Enrolment, progression and programme details.">
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Department" required><Input value={deptName(db, departmentId)} disabled /></Field>
            <Field label="Admission number" required error={form.formState.errors.admissionNumber?.message}><Input {...form.register("admissionNumber")} placeholder="ADM/2025/CSE/021" /></Field>
            <Field label="Admission date" required error={form.formState.errors.admissionDate?.message}><Input {...form.register("admissionDate")} type="date" /></Field>
            <Field label="Academic year" required error={form.formState.errors.academicYear?.message}><Select {...form.register("academicYear")}>{db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}</Select></Field>
            <Field label="Current semester" required error={form.formState.errors.semester?.message}><Select {...form.register("semester")}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}</Select></Field>
            <Field label="Batch" required error={form.formState.errors.batch?.message}><Input {...form.register("batch")} placeholder="2025–29" /></Field>
            <Field label="Course / programme" required error={form.formState.errors.course?.message} className="sm:col-span-2"><Input {...form.register("course")} /></Field>
            <Field label="Student status" required error={form.formState.errors.status?.message}><Select {...form.register("status")}>{["Active", "On Leave", "Graduated", "Suspended"].map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
          </div>
        </SectionCard>

        <SectionCard title="Additional details" description="Optional health and emergency information, restricted to authorized staff.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Blood group" error={form.formState.errors.bloodGroup?.message}><Select {...form.register("bloodGroup")}><option value="">Not provided</option>{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => <option key={b} value={b}>{b}</option>)}</Select></Field>
            <Field label="Emergency contact" error={form.formState.errors.emergencyContact?.message}><Input {...form.register("emergencyContact")} placeholder="+91 …" /></Field>
            <div>
              <span className="mb-1.5 block text-[11.5px] font-semibold tracking-wide text-ink/80 uppercase">Profile photo</span>
              <div className="flex items-center gap-2.5">
                {photo || target?.photoUrl ? (
                  <img src={photo ?? target?.photoUrl} alt="Selected student" className="h-10 w-10 rounded-full border border-line object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-line-strong text-muted"><Camera className="h-4 w-4" /></span>
                )}
                <label className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-royal/40">
                  Choose image
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
                </label>
                <span className="text-[9.5px] text-muted">JPG/PNG · max 1.2 MB</span>
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-elevated p-2.5 text-[10px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>Date of birth, guardian contact, address and health details are classified as sensitive personal data. They are only exposed to the student, their department HOD, administrators and staff with a legitimate academic need.</p>
          </div>
        </SectionCard>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] text-muted">Department is immutable for HOD-created records; transfers require administrator review.</p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate("/hod/students")}>Cancel</Button>
            <Button type="submit" icon={Save} loading={form.formState.isSubmitting}>{editing ? "Save student record" : "Admit student"}</Button>
          </div>
        </div>
      </form>
      <p className="mt-3 text-[9.5px] text-muted">Record preview: {form.watch("fullName") || "New student"} · {form.watch("rollNumber") || "roll number pending"} · admitted {formatDate(form.watch("admissionDate"))}</p>
    </div>
  );
}
