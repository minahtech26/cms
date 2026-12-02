import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Library,
  NotebookPen,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { Badge, Button, Card, EmptyState, Progress, SectionCard, StatCard } from "@/components/ui";
import { DashboardHero, MiniMetric, AttendanceRulesLegend } from "@/components/shared";
import {
  enrolledStudents,
  staffSubjectAssignments,
  staffSubjects,
  subjectAttendance,
} from "@/lib/selectors";
import { formatDate, weekdayName } from "@/lib/utils";

export default function StaffDashboard() {
  const { db, user } = useApp();
  const navigate = useNavigate();
  const staffId = user?.id ?? "";
  const subjects = useMemo(() => staffSubjects(db, staffId), [db, staffId]);
  const assignments = staffSubjectAssignments(db, staffId);
  const today = weekdayName();

  const classSchedules = db.classSchedules.filter((c) => c.staffProfileId === staffId);
  const todaysClasses = classSchedules.filter((c) => c.day === today);
  const studentIds = new Set(subjects.flatMap((subject) => enrolledStudents(db, subject).map((s) => s.id)));
  const subjectRows = subjects.map((subject) => ({
    subject,
    attendance: subjectAttendance(db, subject.id),
    students: enrolledStudents(db, subject).length,
    assessments: db.assessments.filter((a) => a.subjectId === subject.id).length,
    materials: db.studyMaterials.filter((m) => m.subjectId === subject.id).length,
    assignments: db.assignments.filter((a) => a.subjectId === subject.id).length,
  }));
  const avgAttendance = subjectRows.length
    ? Math.round(subjectRows.reduce((sum, row) => sum + row.attendance.percentage, 0) / subjectRows.length)
    : 0;
  const pendingPublish = db.assessments.filter((a) => subjects.some((s) => s.id === a.subjectId) && a.status === "draft");
  const upcomingAssignments = db.assignments
    .filter((a) => subjects.some((s) => s.id === a.subjectId) && a.status === "open")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);
  const recentMaterials = db.studyMaterials
    .filter((m) => subjects.some((s) => s.id === m.subjectId))
    .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate))
    .slice(0, 3);

  return (
    <div>
      <DashboardHero
        eyebrow={`Faculty workspace · ${today}`}
        title={`Welcome, ${user?.fullName ?? "Faculty"}`}
        description="Your assigned subjects, classes and pending academic actions. Access is limited to the classes allocated to you."
        chips={[`${subjects.length} subjects`, `${studentIds.size} students`, db.settings.currentAcademicYear, `${todaysClasses.length} classes today`]}
        actions={
          <>
            <Button size="sm" icon={ClipboardCheck} onClick={() => navigate("/staff/attendance")}>Take attendance</Button>
            <Button size="sm" variant="secondary" className="border-white/15 bg-white/10 text-white hover:bg-white/15 hover:text-white" icon={NotebookPen} onClick={() => navigate("/staff/marks")}>Enter marks</Button>
            <Button size="sm" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white" icon={Library} onClick={() => navigate("/staff/notes")}>Upload notes</Button>
          </>
        }
        aside={<div className="flex gap-2.5"><MiniMetric label="Subjects" value={subjects.length} /><MiniMetric label="Attendance" value={`${avgAttendance}%`} tone="green" /><MiniMetric label="Students" value={studentIds.size} tone="violet" /></div>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assigned subjects" value={subjects.length} sub={`${assignments.filter((a) => a.subject.semester === db.settings.currentSemester).length} in current semester`} icon={BookOpen} tone="blue" onClick={() => navigate("/staff/subjects")} />
        <StatCard label="Assigned classes" value={classSchedules.length} sub={`${todaysClasses.length} scheduled today`} icon={CalendarDays} tone="teal" onClick={() => navigate("/staff/classes")} />
        <StatCard label="Students in classes" value={studentIds.size} sub="Across all allocated subjects" icon={Users} tone="violet" />
        <StatCard label="Average attendance" value={`${avgAttendance}%`} sub={`Minimum ${db.settings.minAttendance}% policy`} icon={ClipboardCheck} tone="amber" onClick={() => navigate("/staff/attendance/history")} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Today's timetable" description={`${today} · scheduled hours for your allocated classes.`} action={<Button variant="ghost" size="sm" onClick={() => navigate("/staff/classes")}>Full week <ArrowRight className="h-3 w-3" /></Button>} noPadding>
          {todaysClasses.length ? (
            <div className="divide-y divide-line">
              {todaysClasses.sort((a, b) => a.startTime.localeCompare(b.startTime)).map((slot) => {
                const subject = db.subjects.find((s) => s.id === slot.subjectId);
                const students = subject ? enrolledStudents(db, subject).length : 0;
                return (
                  <div key={slot.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="w-16 shrink-0 rounded-lg border border-line bg-elevated py-1.5 text-center">
                      <p className="text-[12px] font-extrabold text-ink">{slot.startTime}</p>
                      <p className="text-[8.5px] text-muted">{slot.endTime}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-bold text-ink">{subject?.code} · {subject?.name}</p>
                      <p className="text-[10px] text-muted">Room {slot.room} · Semester {slot.semester} · {students} students</p>
                    </div>
                    <Button size="sm" variant="secondary" icon={ClipboardCheck} onClick={() => navigate("/staff/attendance")}>Attendance</Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={CalendarClock} title="No scheduled classes today" description="Your timetable entries for the current term will appear here." action={<Button size="sm" variant="secondary" onClick={() => navigate("/staff/classes")}>View timetable</Button>} />
          )}
          <div className="border-t border-line p-3"><AttendanceRulesLegend /></div>
        </SectionCard>

        <SectionCard title="Subject performance" description="Attendance completion per allocated subject.">
          {subjectRows.length ? (
            <div className="space-y-3">
              {subjectRows.map((row) => (
                <div key={row.subject.id}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0"><p className="truncate text-[11px] font-semibold text-ink">{row.subject.code}</p><p className="text-[9px] text-muted">{row.attendance.held} hours recorded</p></div>
                    <span className={`text-[11px] font-bold ${row.attendance.percentage >= db.settings.minAttendance ? "text-emerald-600" : "text-amber-600"}`}>{row.attendance.percentage}%</span>
                  </div>
                  <Progress value={row.attendance.percentage} className="mt-1" tone={row.attendance.percentage >= db.settings.minAttendance ? "green" : "amber"} />
                </div>
              ))}
            </div>
          ) : <EmptyState icon={BookOpen} title="No subjects allocated" description="Your HOD must allocate subjects before you can teach." />}
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="My subjects" description="Attendance, students and academic content at a glance." noPadding>
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead><tr className="bg-elevated/60 text-left">{["Subject", "Class", "Attendance", "Assessments", "Material", "Actions"].map((h) => <th key={h} className="px-4 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {subjectRows.map((row) => (
                  <tr key={row.subject.id} className="border-t border-line/70 hover:bg-elevated/50">
                    <td className="px-4 py-2.5"><p className="font-mono text-[10px] font-bold text-royal">{row.subject.code}</p><p className="max-w-[180px] truncate text-[11px] font-semibold text-ink">{row.subject.name}</p><p className="text-[9px] text-muted">Sem {row.subject.semester} · {row.subject.type}</p></td>
                    <td className="px-4 py-2.5 text-[10.5px] text-muted">{row.students} students</td>
                    <td className="px-4 py-2.5"><Badge tone={row.attendance.percentage >= db.settings.minAttendance ? "green" : "amber"}>{row.attendance.percentage}%</Badge></td>
                    <td className="px-4 py-2.5 text-[10.5px] text-muted">{row.assessments}</td>
                    <td className="px-4 py-2.5 text-[10.5px] text-muted">{row.materials} notes</td>
                    <td className="px-4 py-2.5"><Button size="sm" variant="ghost" onClick={() => navigate("/staff/attendance")}>Mark</Button></td>
                  </tr>
                ))}
                {!subjectRows.length ? <tr><td colSpan={6}><EmptyState icon={BookOpen} title="Nothing allocated yet" description="Contact your HOD to be assigned to subjects." /></td></tr> : null}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Upcoming deadlines" description="Open assignments you created." noPadding>
          <div className="divide-y divide-line">
            {upcomingAssignments.map((assignment) => (
              <button key={assignment.id} onClick={() => navigate("/staff/assignments")} className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition hover:bg-elevated">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><FileText className="h-3.5 w-3.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold text-ink">{assignment.title}</span>
                  <span className="block text-[9.5px] text-muted">Due {formatDate(assignment.dueDate)} · max {assignment.maxMarks} marks</span>
                </span>
                <ArrowRight className="mt-1 h-3 w-3 shrink-0 text-muted" />
              </button>
            ))}
            {!upcomingAssignments.length ? <p className="px-4 py-6 text-center text-[11px] text-muted">No open assignments.</p> : null}
          </div>
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SectionCard title="Needs your attention" description="Draft assessments awaiting publication." noPadding>
          <div className="divide-y divide-line">
            {pendingPublish.slice(0, 4).map((assessment) => {
              const subject = db.subjects.find((s) => s.id === assessment.subjectId);
              const entered = db.studentMarks.filter((m) => m.assessmentId === assessment.id).length;
              return (
                <button key={assessment.id} onClick={() => navigate("/staff/marks")} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-elevated">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-royal/10 text-royal"><Award className="h-3.5 w-3.5" /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-ink">{assessment.name} · {subject?.code}</p><p className="text-[9.5px] text-muted">{entered} marks entered · max {assessment.maxMarks}</p></div>
                  <Badge tone="amber" dot>Draft</Badge>
                </button>
              );
            })}
            {!pendingPublish.length ? <p className="px-4 py-6 text-center text-[11px] text-muted">All assessments are published.</p> : null}
          </div>
        </SectionCard>
        <SectionCard title="Recently uploaded material" description="Your latest study resources." noPadding>
          <div className="divide-y divide-line">
            {recentMaterials.map((material) => (
              <button key={material.id} onClick={() => navigate("/staff/notes")} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-elevated">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300"><Library className="h-3.5 w-3.5" /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-ink">{material.title}</p><p className="text-[9.5px] text-muted">{formatDate(material.uploadDate)} · {material.fileName}</p></div>
                <Badge tone="slate">PDF</Badge>
              </button>
            ))}
            {!recentMaterials.length ? <p className="px-4 py-6 text-center text-[11px] text-muted">No materials uploaded yet.</p> : null}
          </div>
        </SectionCard>
      </div>

      <Card className="mt-4 flex items-center gap-2.5 p-3.5">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
        <p className="text-[10.5px] leading-relaxed text-muted">You are signed in to the faculty workspace. Attendance and marks are validated against your active allocations on every write — trying to access another faculty member's records is rejected and audited.</p>
      </Card>
    </div>
  );
}


