import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Droplets,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Progress,
  ProgressRing,
  SectionCard,
  Select,
  StatCard,
} from "@/components/ui";
import { ExportCsvButton, PrintButton, AttendanceRulesLegend } from "@/components/shared";
import {
  attendanceSummary,
  deptCode,
  deptName,
  overallPerformance,
  studentSubjectAttendance,
  studentPerformance,
  subjectsForStudent,
} from "@/lib/selectors";
import { ATTENDANCE_META, formatDate, formatDateTime, gradeFor, STUDENT_STATUS_TONE } from "@/lib/utils";
import { HorizontalBars } from "@/components/charts";
import type { StudentStatus } from "@/types";

export default function StudentProfilePage() {
  const { studentId } = useParams();
  const { db, session, user, student: ownStudent, updateStudent, setStudentEnrollments } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [status, setStatus] = useState<StudentStatus>("Active");
  const [enrollmentOpen, setEnrollmentOpen] = useState(false);
  const [selectedEnrollments, setSelectedEnrollments] = useState<string[]>([]);
  const [tab, setTab] = useState<"overview" | "attendance" | "marks">("overview");

  const role = session?.role ?? "student";
  const target = role === "student" ? ownStudent : db.students.find((s) => s.id === studentId);

  const allowed =
    !!target &&
    (role === "admin" ||
      role === "student" ||
      (role === "hod" && target.departmentId === user?.departmentId) ||
      (role === "staff" &&
        db.studentEnrollments.some((enrollment) =>
          enrollment.studentId === target.id &&
          enrollment.status === "active" &&
          db.staffSubjectAssignments.some(
            (assignment) => assignment.staffProfileId === user?.id && assignment.active && assignment.subjectId === enrollment.subjectId
          )
        )));

  const attendance = useMemo(() => (target ? attendanceSummary(db, { studentId: target.id }) : null), [db, target]);
  const subjects = useMemo(() => (target ? studentSubjectAttendance(db, target) : []), [db, target]);
  const performance = useMemo(() => (target ? studentPerformance(db, target.id) : []), [db, target]);
  const overall = useMemo(() => (target ? overallPerformance(db, target.id) : null), [db, target]);

  if (!target || !allowed) {
    return (
      <EmptyState
        icon={Lock}
        title="Student record unavailable"
        description="This record is outside your authorized scope, or it does not exist. Access attempts are validated server-side, not only in the interface."
        action={<Button onClick={() => navigate(role === "admin" ? "/admin/students" : `/${role}`)}>Return to directory</Button>}
        className="rounded-2xl border border-line bg-card"
      />
    );
  }

  const canEdit = role === "hod" && target.departmentId === user?.departmentId;
  const canManageEnrollments = role === "admin" || canEdit;
  const canSeeSensitive = role === "admin" || canEdit || role === "student";
  const enrollmentSubjects = db.subjects.filter((subject) =>
    subject.departmentId === target.departmentId &&
    subject.semester === target.semester &&
    subject.academicYear === db.settings.currentAcademicYear &&
    subject.status === "active"
  );
  const openEnrollments = () => {
    setSelectedEnrollments(db.studentEnrollments
      .filter((enrollment) =>
        enrollment.studentId === target.id &&
        enrollment.academicYear === db.settings.currentAcademicYear &&
        enrollment.status === "active"
      )
      .map((enrollment) => enrollment.subjectId));
    setEnrollmentOpen(true);
  };
  const grade = overall ? gradeFor(overall.percentage, db.settings.gradeBands) : "—";

  const marksRows = performance.flatMap((row) => {
    const assessments = db.assessments.filter((a) => a.subjectId === row.subject.id && a.status === "published");
    return assessments.map((assessment) => {
      const mark = db.studentMarks.find((m) => m.assessmentId === assessment.id && m.studentId === target.id);
      return {
        subject: row.subject.code,
        assessment: assessment.name,
        type: assessment.type,
        max: assessment.maxMarks,
        marks: mark?.absent ? "Absent" : mark?.marks ?? "—",
        percentage: mark && mark.marks !== null ? Math.round((mark.marks / assessment.maxMarks) * 100) : 0,
        date: assessment.date,
      };
    });
  });

  const records = db.attendanceRecords
    .filter((record) => record.studentId === target.id)
    .map((record) => ({ record, session: db.attendanceSessions.find((s) => s.id === record.sessionId) }))
    .filter((row) => row.session)
    .sort((a, b) => (b.session!.date ?? "").localeCompare(a.session!.date ?? ""))
    .slice(0, 12);

  return (
    <div>
      <button onClick={() => navigate(role === "student" ? "/student" : `/${role}/students`)} className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      <Card className="mb-4 overflow-hidden">
        <div className="relative h-20 bg-gradient-to-r from-navy via-[#17336a] to-royal">
          <div className="grid-pattern absolute inset-0 opacity-25" />
        </div>
        <div className="px-4 pb-4 sm:px-5">
          <div className="-mt-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-3">
              <Avatar name={target.fullName} tone="royal" size="xl" className="h-20 w-20 border-4 border-card text-2xl ring-0" />
              <div className="min-w-0 pb-1">
                <h1 className="truncate text-xl font-extrabold tracking-tight text-ink">{target.fullName}</h1>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                  <span className="font-mono font-semibold text-ink/80">{target.rollNumber}</span>
                  <span>·</span>
                  <span>{target.course}</span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone="blue">{deptCode(db, target.departmentId)}</Badge>
                  <Badge tone="slate">Semester {target.semester}</Badge>
                  <Badge tone={STUDENT_STATUS_TONE[target.status]} dot>{target.status}</Badge>
                  <Badge tone="green" dot>{target.academicYear}</Badge>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              <ExportCsvButton
                filename={`git-${target.rollNumber}-profile.csv`}
                headers={["Field", "Value"]}
                rows={[
                  ["Roll number", target.rollNumber],
                  ["Full name", target.fullName],
                  ["Department", deptName(db, target.departmentId)],
                  ["Course", target.course],
                  ["Semester", target.semester],
                  ["Academic year", target.academicYear],
                  ["Status", target.status],
                  ["Attendance %", attendance?.percentage ?? 0],
                  ["Performance %", overall?.percentage ?? 0],
                  ["Grade", grade],
                ]}
                label="Export"
              />
              <PrintButton />
              {canEdit ? (
                <Button size="sm" icon={Pencil} onClick={() => { setStatus(target.status); setEditOpen(true); }}>
                  Update academic status
                </Button>
              ) : null}
              {canManageEnrollments ? (
                <Button size="sm" icon={BookOpen} onClick={openEnrollments} disabled={!enrollmentSubjects.length}>
                  Manage enrollment
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Overall attendance" value={attendance?.held ? `${attendance.percentage}%` : "—"} sub={`${attendance?.attended ?? 0} of ${attendance?.held ?? 0} hours`} icon={ClipboardCheck} tone="blue" />
        <StatCard label="Academic performance" value={overall?.maximum ? `${overall.percentage}%` : "—"} sub={`Grade ${grade} · published marks`} icon={Award} tone="violet" />
        <StatCard label="Subjects" value={subjects.length} sub={`Semester ${target.semester}`} icon={BookOpen} tone="teal" />
        <StatCard label="Credits" value={subjects.reduce((sum, s) => sum + s.credits, 0)} sub="Current semester load" icon={GraduationCap} tone="amber" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <SectionCard
            title="Academic snapshot"
            description="Attendance and published assessment performance for the current semester."
            action={<Badge tone={overall?.percentage && overall.percentage >= 40 ? "green" : "amber"}>{grade} grade band</Badge>}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex shrink-0 items-center gap-4">
                <ProgressRing value={attendance?.percentage ?? 0} size={112} label={`${attendance?.percentage ?? 0}%`} sublabel="Attendance" />
                <div className="space-y-2 text-[11px]">
                  <div><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />Present <span className="font-bold text-ink">{attendance?.present ?? 0}</span></div>
                  <div><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500" />Absent <span className="font-bold text-ink">{attendance?.absent ?? 0}</span></div>
                  <div><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-500" />Late <span className="font-bold text-ink">{attendance?.late ?? 0}</span></div>
                  <div><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-blue-500" />OD / Leave <span className="font-bold text-ink">{(attendance?.od ?? 0) + (attendance?.leave ?? 0)}</span></div>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <HorizontalBars
                  data={subjects.map((s) => ({ label: s.code, value: s.percentage }))}
                  height={Math.max(120, subjects.length * 34)}
                  color="#2563eb"
                />
              </div>
            </div>
            <div className="mt-3 border-t border-line pt-3"><AttendanceRulesLegend /></div>
          </SectionCard>

          <SectionCard
            title="Subject performance"
            description="Published assessments only. Marks are read-only at institutional level."
            action={
              <div className="flex gap-1 rounded-lg border border-line bg-elevated p-0.5">
                {(["overview", "attendance", "marks"] as const).map((value) => (
                  <button
                    key={value}
                    onClick={() => setTab(value)}
                    className={`rounded-md px-2 py-1 text-[10.5px] font-semibold capitalize transition ${tab === value ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"}`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            }
            noPadding
          >
            {tab === "marks" ? (
              <div className="scroll-thin overflow-x-auto">
                <table className="w-full min-w-[520px]">
                  <thead><tr className="bg-elevated/60 text-left">{["Subject", "Assessment", "Score", "%", "Date"].map((h) => <th key={h} className="px-4 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
                  <tbody>
                    {marksRows.map((row, index) => (
                      <tr key={`${row.subject}-${index}`} className="border-t border-line/70">
                        <td className="px-4 py-2.5 font-mono text-[10.5px] font-semibold text-royal">{row.subject}</td>
                        <td className="px-4 py-2.5 text-[11px] text-ink">{row.assessment}<p className="text-[9px] text-muted">{row.type}</p></td>
                        <td className="px-4 py-2.5 text-[11px] font-semibold text-ink">{row.marks} <span className="font-normal text-muted">/ {row.max}</span></td>
                        <td className="px-4 py-2.5"><Badge tone={row.percentage >= 40 ? "green" : "red"}>{row.percentage}%</Badge></td>
                        <td className="px-4 py-2.5 text-[10px] text-muted">{formatDate(row.date)}</td>
                      </tr>
                    ))}
                    {!marksRows.length ? <tr><td colSpan={5} className="px-4 py-10 text-center text-[11px] text-muted">No published marks for this semester.</td></tr> : null}
                  </tbody>
                </table>
              </div>
            ) : tab === "attendance" ? (
              <div className="p-4">
                <div className="space-y-3">
                  {subjects.map((subject) => (
                    <div key={subject.id} className="rounded-xl border border-line p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-bold text-ink">{subject.code} · {subject.name}</p>
                          <p className="text-[10px] text-muted">{subject.staffName} · {subject.attended}/{subject.held} hours</p>
                        </div>
                        <Badge tone={subject.percentage >= db.settings.minAttendance ? "green" : "amber"}>{subject.percentage}%</Badge>
                      </div>
                      <Progress value={subject.percentage} className="mt-2" tone={subject.percentage >= db.settings.minAttendance ? "green" : "amber"} />
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <p className="mb-2 text-[10px] font-bold tracking-wide text-muted uppercase">Recent attendance</p>
                  <div className="space-y-1.5">
                    {records.slice(0, 8).map(({ record, session }) => {
                      const subject = db.subjects.find((s) => s.id === record.subjectId);
                      const meta = ATTENDANCE_META[record.status];
                      return (
                        <div key={record.id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-2.5 py-2 text-[11px]">
                          <span className="min-w-0 truncate"><span className="font-semibold text-ink">{subject?.code}</span> <span className="text-muted">· {formatDate(session?.date)} · hour {session?.hour}</span></span>
                          <Badge tone={meta.tone} dot>{meta.label}</Badge>
                        </div>
                      );
                    })}
                    {!records.length ? <p className="py-6 text-center text-[11px] text-muted">No attendance recorded yet.</p> : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4">
                <div className="space-y-3">
                  {performance.map((row) => (
                    <div key={row.subject.id}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-semibold text-ink">{row.subject.code} · {row.subject.name}</p>
                          <p className="text-[9.5px] text-muted">{row.maximum ? `${row.obtained} / ${row.maximum} marks` : "No published assessments"}{row.absent ? ` · ${row.absent} absent` : ""}</p>
                        </div>
                        <Badge tone={row.percentage >= 40 ? "blue" : "red"}>{row.maximum ? `${row.percentage}%` : "—"}</Badge>
                      </div>
                      <Progress value={row.percentage} className="mt-1.5" tone={row.percentage >= 40 ? "blue" : "red"} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Personal details" description={canSeeSensitive ? "Visible within your authorized scope." : "Sensitive fields are restricted."}>
            <dl className="space-y-2 text-[11.5px]">
              {[
                { icon: UserRound, label: "Date of birth", value: canSeeSensitive ? formatDate(target.dob) : "Restricted" },
                { icon: Mail, label: "Email", value: target.email },
                { icon: Phone, label: "Mobile", value: canSeeSensitive ? target.phone : "Restricted" },
                { icon: MapPin, label: "Address", value: canSeeSensitive ? target.address : "Restricted" },
                { icon: Droplets, label: "Blood group", value: target.bloodGroup ?? "—" },
                { icon: ShieldCheck, label: "Emergency contact", value: canSeeSensitive ? target.emergencyContact ?? "—" : "Restricted" },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-2 border-b border-line/70 pb-2 last:border-0">
                  <item.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-[9.5px] font-bold tracking-wide text-muted uppercase">{item.label}</dt>
                    <dd className={`mt-0.5 break-words ${item.value === "Restricted" ? "font-medium text-muted italic" : "font-semibold text-ink"}`}>{item.value}</dd>
                  </div>
                  {item.value === "Restricted" ? <Lock className="h-3 w-3 text-muted" /> : null}
                </div>
              ))}
            </dl>
          </SectionCard>

          <SectionCard title="Guardian & admission">
            <dl className="space-y-2 text-[11.5px]">
              {[
                ["Guardian", canSeeSensitive ? target.guardianName : "Restricted"],
                ["Guardian contact", canSeeSensitive ? target.guardianPhone : "Restricted"],
                ["Admission number", target.admissionNumber],
                ["Admission date", formatDate(target.admissionDate)],
                ["Batch", target.batch],
                ["Course", target.course],
              ].map(([label, value]) => (
                <div key={label as string} className="flex items-center justify-between gap-2 border-b border-line/70 pb-1.5 last:border-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className="max-w-[60%] truncate text-right font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>

          <SectionCard title="Enrolment subjects" description={`Semester ${target.semester} · ${target.academicYear}`}>
            <div className="space-y-1.5">
              {subjectsForStudent(db, target).map((subject) => (
                <div key={subject.id} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10.5px] font-semibold text-ink">{subject.code} · {subject.name}</p>
                    <p className="text-[9px] text-muted">{subject.type} · {subject.credits} credits</p>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <div className="rounded-xl border border-line bg-elevated p-3 text-[10px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5 font-bold text-ink"><CalendarDays className="h-3 w-3" /> Record integrity</p>
            <p className="mt-1">Profile created {formatDateTime(target.createdAt)}. Attendance and marks are derived from audited academic records and cannot be edited directly on this profile.</p>
          </div>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Update academic status"
        description="This changes the student's standing. Historical attendance and marks are always preserved."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                try {
                  await updateStudent(target.id, { status });
                  toast({ title: "Academic status updated", description: `${target.fullName} is now marked ${status}.`, tone: "success" });
                  setEditOpen(false);
                } catch (error) {
                  toast({ title: "Update failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
                }
              }}
            >
              Save status
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[12px] text-muted">Student: <span className="font-semibold text-ink">{target.fullName}</span> · {target.rollNumber}</p>
          <Select value={status} onChange={(e) => setStatus(e.target.value as StudentStatus)}>
            {["Active", "On Leave", "Graduated", "Suspended"].map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <div className="rounded-lg border border-line bg-elevated p-2.5 text-[10px] leading-relaxed text-muted">
            Account access is evaluated at each sign-in. Suspended students cannot open the portal.
          </div>
        </div>
      </Modal>

      <Modal
        open={enrollmentOpen}
        onClose={() => setEnrollmentOpen(false)}
        title="Manage subject enrollment"
        description={`Select active subjects for ${db.settings.currentAcademicYear}, semester ${target.semester}.`}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEnrollmentOpen(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                try {
                  await setStudentEnrollments(target.id, selectedEnrollments);
                  toast({ title: "Enrollment saved", description: `${selectedEnrollments.length} subjects are active for ${target.fullName}.`, tone: "success" });
                  setEnrollmentOpen(false);
                } catch (error) {
                  toast({ title: "Unable to save enrollment", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
                }
              }}
            >
              Save enrollment
            </Button>
          </>
        }
      >
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {enrollmentSubjects.map((subject) => (
            <label key={subject.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line p-3 hover:bg-elevated">
              <input
                type="checkbox"
                checked={selectedEnrollments.includes(subject.id)}
                onChange={(event) => setSelectedEnrollments((current) =>
                  event.target.checked
                    ? [...current, subject.id]
                    : current.filter((id) => id !== subject.id)
                )}
                className="mt-0.5 h-3.5 w-3.5 accent-royal"
              />
              <span>
                <span className="block text-[11px] font-semibold text-ink">{subject.code} · {subject.name}</span>
                <span className="text-[10px] text-muted">{subject.credits} credits · {subject.type}</span>
              </span>
            </label>
          ))}
          {!enrollmentSubjects.length ? <EmptyState icon={BookOpen} title="No current subjects" description="Create active subjects for this department, semester and academic year first." /> : null}
        </div>
      </Modal>
    </div>
  );
}
