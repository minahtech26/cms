import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  Library,
  NotebookPen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { Avatar, Badge, Button, Card, EmptyState, Progress, SectionCard, StatCard } from "@/components/ui";
import { HorizontalBars } from "@/components/charts";
import { AttendanceRulesLegend, DashboardHero } from "@/components/shared";
import {
  deptName,
  monthlyAttendance,
  overallPerformance,
  studentAssignments,
  studentMaterials,
  studentSubjectAttendance,
  subjectById,
  submissionFor,
} from "@/lib/selectors";
import { formatDate, gradeFor } from "@/lib/utils";

export default function StudentDashboard() {
  const { db, student } = useApp();
  const navigate = useNavigate();

  const subjects = useMemo(() => (student ? studentSubjectAttendance(db, student) : []), [db, student]);
  const performance = useMemo(
    () => (student ? overallPerformance(db, student.id) : { obtained: 0, maximum: 0, percentage: 0, rows: [] as ReturnType<typeof overallPerformance>["rows"] }),
    [db, student]
  );
  const assignments = useMemo(() => (student ? studentAssignments(db, student) : []), [db, student]);
  const materials = useMemo(() => (student ? studentMaterials(db, student) : []), [db, student]);
  const monthly = useMemo(() => (student ? monthlyAttendance(db, student.id) : []), [db, student]);
  const overallAttendance = subjects.length
    ? Math.round(subjects.reduce((sum, s) => sum + s.percentage * s.held, 0) / Math.max(1, subjects.reduce((sum, s) => sum + s.held, 0)))
    : 0;
  const pending = student
    ? assignments.filter((a) => {
        const submission = submissionFor(db, a.id, student.id);
        return !submission?.submittedAt && a.status === "open";
      })
    : [];
  const grade = gradeFor(performance.percentage, db.settings.gradeBands);
  const publishedMarks = student
    ? db.studentMarks
        .filter((m) => m.studentId === student.id)
        .map((mark) => ({ mark, assessment: db.assessments.find((a) => a.id === mark.assessmentId && a.status === "published") }))
        .filter((row) => row.assessment)
        .sort((a, b) => (b.assessment!.date ?? "").localeCompare(a.assessment!.date ?? ""))
        .slice(0, 5)
    : [];

  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";

  if (!student) {
    return <EmptyState icon={GraduationCap} title="Student record unavailable" description="Your account is not linked to an active student record. Contact the academic office." />;
  }

  return (
    <div>
      <DashboardHero
        eyebrow={`${student.rollNumber} · Student portal`}
        title={`${greeting}, ${student.fullName.split(" ")[0]}`}
        description={`${deptName(db, student.departmentId)} · ${student.course} · Semester ${student.semester}. Here is everything happening in your academic term.`}
        chips={[`Academic year ${student.academicYear}`, `Batch ${student.batch}`, `${subjects.length} subjects`, `Semester ${student.semester}`]}
        actions={
          <>
            <Button size="sm" icon={ClipboardCheck} onClick={() => navigate("/student/attendance")}>My attendance</Button>
            <Button size="sm" variant="secondary" className="border-white/15 bg-white/10 text-white hover:bg-white/15 hover:text-white" icon={Award} onClick={() => navigate("/student/marks")}>My marks</Button>
            <Button size="sm" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white" icon={NotebookPen} onClick={() => navigate("/student/assignments")}>Assignments {pending.length ? `(${pending.length})` : ""}</Button>
          </>
        }
        aside={
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
            <div className="relative">
              <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-[5px] border-sky/70 bg-white/5 text-base font-extrabold text-white">
                {overallAttendance}%
              </span>
            </div>
            <div>
              <p className="text-[9px] font-bold tracking-wide text-slate-400 uppercase">Attendance</p>
              <p className="text-[11px] font-semibold text-white">{overallAttendance >= db.settings.minAttendance ? "On track" : "Below threshold"}</p>
              <p className="mt-1 text-[9px] text-slate-400">Min {db.settings.minAttendance}% required</p>
              <p className="mt-2 text-[9px] font-bold tracking-wide text-slate-400 uppercase">Grade {grade}</p>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Overall attendance" value={`${overallAttendance}%`} sub={`${subjects.reduce((sum, s) => sum + s.attended, 0)} attended of ${subjects.reduce((sum, s) => sum + s.held, 0)} hours`} icon={ClipboardCheck} tone="blue" onClick={() => navigate("/student/attendance")} />
        <StatCard label="Academic performance" value={performance.maximum ? `${performance.percentage}%` : "—"} sub={`${performance.obtained} of ${performance.maximum} published marks`} icon={Award} tone="violet" onClick={() => navigate("/student/marks")} />
        <StatCard label="Pending assignments" value={pending.length} sub={`${assignments.length} total this semester`} icon={NotebookPen} tone="amber" onClick={() => navigate("/student/assignments")} />
        <StatCard label="Study materials" value={materials.length} sub="For your enrolled subjects" icon={Library} tone="teal" onClick={() => navigate("/student/materials")} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Subject-wise attendance" description="Present, absent and authorized leave/OD hours for your semester." action={<Badge tone={overallAttendance >= db.settings.minAttendance ? "green" : "amber"} dot>{overallAttendance}% overall</Badge>}>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              {subjects.map((subject) => (
                <div key={subject.id}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0"><p className="truncate text-[11px] font-semibold text-ink">{subject.code} · {subject.name}</p><p className="text-[9px] text-muted">{subject.attended}/{subject.held} hours · {subject.staffName}</p></div>
                    <span className={`text-[11px] font-bold ${subject.percentage >= db.settings.minAttendance ? "text-emerald-600" : "text-amber-600"}`}>{subject.held ? `${subject.percentage}%` : "—"}</span>
                  </div>
                  <Progress value={subject.percentage} className="mt-1" tone={subject.percentage >= db.settings.minAttendance ? "green" : "amber"} />
                </div>
              ))}
              {!subjects.length ? <EmptyState icon={BookOpen} title="No subjects enrolled" description="Your semester subjects will appear once allocated." /> : null}
            </div>
            <div>
              <HorizontalBars data={subjects.map((s) => ({ label: s.code, value: s.percentage }))} height={Math.max(160, subjects.length * 32)} />
            </div>
          </div>
          <div className="mt-3 border-t border-line pt-3"><AttendanceRulesLegend /></div>
        </SectionCard>

        <SectionCard title="Your academic snapshot" description="Published results only." action={<Button variant="ghost" size="sm" onClick={() => navigate("/student/marks")}>View marks</Button>}>
          <div className="space-y-2.5">
            {performance.rows.map((row) => (
              <div key={row.subject.id} className="rounded-lg border border-line p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><p className="truncate text-[10.5px] font-semibold text-ink">{row.subject.code}</p><p className="truncate text-[9px] text-muted">{row.subject.name}</p></div>
                  <Badge tone={row.percentage >= 40 ? "green" : "amber"}>{row.maximum ? `${row.percentage}%` : "Pending"}</Badge>
                </div>
                <Progress value={row.percentage} className="mt-1.5" tone={row.percentage >= 40 ? "blue" : "amber"} />
              </div>
            ))}
            {!performance.rows.length ? <p className="py-6 text-center text-[11px] text-muted">No published results yet.</p> : null}
          </div>
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Recent marks" description="Your latest published assessment results." noPadding action={<Button variant="ghost" size="sm" onClick={() => navigate("/student/marks")}>All marks</Button>}>
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead><tr className="bg-elevated/60 text-left">{["Assessment", "Subject", "Score", "Result", "Date"].map((h) => <th key={h} className="px-4 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {publishedMarks.map(({ mark, assessment }) => {
                  const subject = subjectById(db, assessment!.subjectId);
                  const percent = mark.absent || mark.marks === null ? 0 : Math.round((mark.marks / assessment!.maxMarks) * 100);
                  return (
                    <tr key={mark.id} className="border-t border-line/70">
                      <td className="px-4 py-2.5"><p className="text-[11px] font-semibold text-ink">{assessment!.name}</p><p className="text-[9px] text-muted">{assessment!.type}</p></td>
                      <td className="px-4 py-2.5"><Badge tone="slate">{subject?.code}</Badge></td>
                      <td className="px-4 py-2.5 text-[11px] font-semibold text-ink">{mark.absent ? "Absent" : mark.marks}<span className="font-normal text-muted"> / {assessment!.maxMarks}</span></td>
                      <td className="px-4 py-2.5"><Badge tone={mark.absent || percent < 40 ? "red" : "green"}>{mark.absent ? "Absent" : `${percent}%`}</Badge></td>
                      <td className="px-4 py-2.5 text-[10px] text-muted">{formatDate(assessment!.date)}</td>
                    </tr>
                  );
                })}
                {!publishedMarks.length ? <tr><td colSpan={5}><EmptyState icon={Award} title="No results published" description="Your faculty publish marks after each assessment." /></td></tr> : null}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Monthly attendance" description="Your recorded attendance by month.">
          {monthly.length ? (
            <div className="space-y-2.5">
              {monthly.map((month) => (
                <div key={month.month}>
                  <div className="flex justify-between text-[10px]"><span className="text-muted">{month.label}</span><span className="font-semibold text-ink">{month.percentage}% · {month.attended}/{month.held}h</span></div>
                  <Progress value={month.percentage} className="mt-1" tone={month.percentage >= db.settings.minAttendance ? "green" : "amber"} />
                </div>
              ))}
            </div>
          ) : <EmptyState icon={CalendarClock} title="No attendance recorded" description="Monthly summaries appear after your first class." />}
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <SectionCard title="Pending assignments" description="Due soon — submit from the assignments page." noPadding action={<Button variant="ghost" size="sm" onClick={() => navigate("/student/assignments")}>View all</Button>}>
          <div className="divide-y divide-line">
            {pending.slice(0, 4).map((assignment) => {
              const subject = subjectById(db, assignment.subjectId);
              return (
                <button key={assignment.id} onClick={() => navigate("/student/assignments")} className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition hover:bg-elevated">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><FileText className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-ink">{assignment.title}</span><span className="block text-[9.5px] text-muted">{subject?.code} · due {formatDate(assignment.dueDate)} · {assignment.maxMarks} marks</span></span>
                  <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[9px] font-semibold text-muted">{Math.max(0, Math.ceil((new Date(assignment.dueDate).getTime() - Date.now()) / 86400000))}d</span>
                </button>
              );
            })}
            {!pending.length ? <div className="p-4"><div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[10.5px] text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200"><CheckCircle2 className="h-3.5 w-3.5" /> You're up to date on submissions.</div></div> : null}
          </div>
        </SectionCard>

        <SectionCard title="Recently uploaded notes" description="From your enrolled subjects." noPadding action={<Button variant="ghost" size="sm" onClick={() => navigate("/student/materials")}>Library</Button>}>
          <div className="divide-y divide-line">
            {materials.slice(0, 4).map((material) => {
              const subject = subjectById(db, material.subjectId);
              return (
                <button key={material.id} onClick={() => navigate("/student/materials")} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-elevated">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300"><Download className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-ink">{material.title}</span><span className="block text-[9.5px] text-muted">{subject?.code} · {formatDate(material.uploadDate)}</span></span>
                  <span className="text-[9px] text-muted">PDF</span>
                </button>
              );
            })}
            {!materials.length ? <p className="px-4 py-6 text-center text-[11px] text-muted">No materials uploaded yet.</p> : null}
          </div>
        </SectionCard>
      </div>

      <Card className="mt-4 flex flex-wrap items-center gap-2.5 p-3.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><ShieldCheck className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-ink">Your records are read-only and private</p>
          <p className="text-[10px] text-muted">Only you can see your attendance, marks and assignment submissions. Faculty changes are audited; contact your department for corrections.</p>
        </div>
        <Button size="sm" variant="secondary" icon={Sparkles} onClick={() => navigate("/student/profile")}>View profile</Button>
      </Card>
      <div className="mt-3 flex items-center gap-1.5 text-[9.5px] text-muted"><Avatar name={student.fullName} tone="royal" size="xs" /> Signed in as {student.fullName} · {student.rollNumber} · data scoped to your enrolment.</div>
    </div>
  );
}
