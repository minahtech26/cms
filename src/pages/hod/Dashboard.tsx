import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Layers,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { Avatar, Badge, Button, Card, EmptyState, Progress, SectionCard, StatCard } from "@/components/ui";
import { AreaTrend, HorizontalBars } from "@/components/charts";
import { ActivityFeed, AttendanceRulesLegend, DashboardHero, MiniMetric } from "@/components/shared";
import {
  attendanceSummary,
  attendanceTrend,
  departmentMetrics,
  overallPerformance,
  subjectAttendance,
  subjectStaff,
} from "@/lib/selectors";
import { formatDate } from "@/lib/utils";

export default function HodDashboard() {
  const { db, user } = useApp();
  const navigate = useNavigate();
  const departmentId = user?.departmentId ?? "";
  const department = db.departments.find((d) => d.id === departmentId);

  const metrics = useMemo(() => departmentMetrics(db, departmentId), [db, departmentId]);
  const students = useMemo(() => db.students.filter((s) => s.departmentId === departmentId), [db, departmentId]);
  const subjects = useMemo(() => db.subjects.filter((s) => s.departmentId === departmentId), [db, departmentId]);
  const faculty = useMemo(
    () => db.profiles.filter((p) => p.departmentId === departmentId && (p.role === "staff" || p.role === "hod")),
    [db, departmentId]
  );
  const trend = useMemo(() => attendanceTrend(db, departmentId), [db, departmentId]);
  const attendance = useMemo(() => attendanceSummary(db, { departmentId }), [db, departmentId]);
  const subjectAttendanceRows = subjects
    .filter((s) => s.semester === db.settings.currentSemester)
    .map((s) => ({ label: s.code, value: subjectAttendance(db, s.id).percentage }));
  const recentStudents = [...students].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const pendingAllocations = subjects.filter((s) => !subjectStaff(db, s.id)).length;
  const lowAttendance = students.filter((s) => {
    const summary = attendanceSummary(db, { studentId: s.id });
    return summary.held > 0 && summary.percentage < db.settings.minAttendance;
  });
  const bestSubject = [...subjects].sort((a, b) => subjectAttendance(db, b.id).percentage - subjectAttendance(db, a.id).percentage)[0];
  const ungradedAssessments = db.assessments.filter((a) => subjects.some((s) => s.id === a.subjectId) && a.status === "draft").length;

  const departmentLogs = db.auditLogs.filter(
    (log) =>
      log.detail.toUpperCase().includes(department?.code ?? "") ||
      faculty.some((member) => member.id === log.actorId) ||
      students.some((s) => s.id === log.actorId)
  );

  if (!department) {
    return <EmptyState icon={Users} title="No department assigned" description="Contact the registrar to attach your HOD account to a department." action={<Button onClick={() => navigate("/unauthorized")}>View access details</Button>} />;
  }

  return (
    <div>
      <DashboardHero
        eyebrow={`${department.code} · Department office`}
        title={`${department.name}`}
        description={`Departmental control centre for ${metrics.students} students and ${metrics.staff} faculty. Attendance and results are computed from live academic records.`}
        chips={[`HOD: ${metrics.hod}`, `${db.settings.currentAcademicYear}`, `Semester ${db.settings.currentSemester}`, `${subjects.length} subjects`]}
        actions={
          <>
            <Button size="sm" icon={UserPlus} onClick={() => navigate("/hod/students/new")}>Add student</Button>
            <Button size="sm" variant="secondary" className="border-white/15 bg-white/10 text-white hover:bg-white/15 hover:text-white" icon={BookOpen} onClick={() => navigate("/hod/subjects")}>
              Manage subjects
            </Button>
            <Button size="sm" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white" icon={Layers} onClick={() => navigate("/hod/allocations")}>
              Allocations
            </Button>
          </>
        }
        aside={
          <div className="flex gap-2.5">
            <MiniMetric label="Students" value={metrics.students} />
            <MiniMetric label="Attendance" value={`${metrics.attendance}%`} tone="green" />
            <MiniMetric label="Academics" value={`${metrics.performance}%`} tone="violet" />
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Department students" value={metrics.students} sub={`${metrics.activeStudents} active · ${students.filter((s) => s.status === "On Leave").length} on leave`} icon={GraduationCap} tone="blue" onClick={() => navigate("/hod/students")} />
        <StatCard label="Teaching staff" value={faculty.length} sub={`${faculty.filter((f) => f.role === "hod").length} HOD · ${faculty.filter((f) => f.role === "staff").length} faculty`} icon={Users} tone="teal" onClick={() => navigate("/hod/staff")} />
        <StatCard label="Subjects" value={subjects.length} sub={`${subjects.filter((s) => s.semester === db.settings.currentSemester).length} in semester ${db.settings.currentSemester}`} icon={BookOpen} tone="violet" onClick={() => navigate("/hod/subjects")} />
        <StatCard label="Overall attendance" value={`${metrics.attendance}%`} sub={`${attendance.attended} of ${attendance.held} hours counted`} icon={ClipboardCheck} tone="amber" onClick={() => navigate("/hod/reports")} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Department attendance trend" description="Recent attendance percentage across all department subjects." action={<Badge tone={metrics.attendance >= db.settings.minAttendance ? "green" : "amber"} dot>{metrics.attendance}%</Badge>}>
          <AreaTrend data={trend} height={235} />
          <div className="mt-3 border-t border-line pt-3"><AttendanceRulesLegend /></div>
        </SectionCard>
        <SectionCard title="Subject-wise attendance" description={`Semester ${db.settings.currentSemester} subjects.`}>
          {subjectAttendanceRows.length ? (
            <HorizontalBars data={subjectAttendanceRows.slice(0, 6)} height={220} color="#2563eb" />
          ) : (
            <EmptyState icon={BookOpen} title="No current subjects" description="Create semester subjects to start tracking attendance." action={<Button size="sm" onClick={() => navigate("/hod/subjects")}>Create subject</Button>} />
          )}
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Recent admissions" description="Latest students admitted to your department." action={<Button variant="ghost" size="sm" onClick={() => navigate("/hod/students")}>All students <ArrowRight className="h-3 w-3" /></Button>} noPadding>
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[500px]">
              <thead><tr className="bg-elevated/60 text-left">{["Student", "Roll", "Semester", "Attendance", "Status"].map((h) => <th key={h} className="px-4 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {recentStudents.map((student) => {
                  const summary = attendanceSummary(db, { studentId: student.id });
                  return (
                    <tr key={student.id} onClick={() => navigate(`/hod/students/${student.id}`)} className="cursor-pointer border-t border-line/70 transition hover:bg-elevated/60">
                      <td className="px-4 py-2.5"><div className="flex items-center gap-2"><Avatar name={student.fullName} tone="teal" size="xs" /><div><p className="text-[11px] font-semibold text-ink">{student.fullName}</p><p className="text-[9px] text-muted">{student.email}</p></div></div></td>
                      <td className="px-4 py-2.5 font-mono text-[10px] text-muted">{student.rollNumber}</td>
                      <td className="px-4 py-2.5 text-[10.5px] text-muted">Sem {student.semester}</td>
                      <td className="px-4 py-2.5"><span className={`text-[11px] font-bold ${summary.percentage >= db.settings.minAttendance ? "text-emerald-600" : "text-amber-600"}`}>{summary.held ? `${summary.percentage}%` : "—"}</span></td>
                      <td className="px-4 py-2.5"><Badge tone={student.status === "Active" ? "green" : "amber"} dot>{student.status}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SectionCard title="Recent department activity" description="Audited academic actions."><ActivityFeed logs={departmentLogs.length ? departmentLogs : db.auditLogs} limit={5} /></SectionCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SectionCard title="Faculty allocation" description="Subjects with assigned teaching staff." noPadding>
          <div className="divide-y divide-line">
            {subjects.slice(0, 6).map((subject) => {
              const staff = subjectStaff(db, subject.id);
              return (
                <div key={subject.id} className="flex items-center gap-2.5 px-4 py-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-elevated text-[9px] font-bold text-muted">{subject.semester}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-ink">{subject.code} · {subject.name}</p>
                    <p className="truncate text-[9.5px] text-muted">{staff?.profile?.fullName ?? "Awaiting allocation"}</p>
                  </div>
                  {staff ? <Badge tone="green" dot>Allocated</Badge> : <Badge tone="amber" dot>Vacant</Badge>}
                </div>
              );
            })}
          </div>
          {pendingAllocations ? (
            <div className="border-t border-line p-3">
              <Button size="sm" variant="secondary" className="w-full" icon={Plus} onClick={() => navigate("/hod/allocations")}>Allocate {pendingAllocations} pending subject{pendingAllocations > 1 ? "s" : ""}</Button>
            </div>
          ) : null}
        </SectionCard>
        <SectionCard title="Department academic performance" description="Published assessments across semesters.">
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: "Average performance", value: `${metrics.performance}%`, icon: Award, hint: "Published assessments only" },
              { label: "Best attendance", value: bestSubject ? bestSubject.code : "—", icon: ClipboardCheck, hint: bestSubject ? `${subjectAttendance(db, bestSubject.id).percentage}% attendance` : "No sessions yet" },
              { label: "Below threshold", value: String(lowAttendance.length), icon: Users, hint: `Under ${db.settings.minAttendance}% attendance` },
              { label: "Draft assessments", value: String(ungradedAssessments), icon: Layers, hint: "Awaiting publication" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-elevated/50 p-3">
                <item.icon className="h-4 w-4 text-muted" />
                <p className="mt-1.5 text-lg font-extrabold text-ink">{item.value}</p>
                <p className="text-[10px] font-semibold text-ink">{item.label}</p>
                <p className="text-[9px] leading-snug text-muted">{item.hint}</p>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <p className="mb-2 text-[9.5px] font-bold tracking-wide text-muted uppercase">Student performance distribution</p>
            <div className="space-y-2">
              {students.slice(0, 4).map((student) => {
                const performance = overallPerformance(db, student.id);
                return (
                  <div key={student.id}>
                    <div className="flex items-center justify-between text-[10px]"><span className="truncate text-muted">{student.fullName}</span><span className="font-semibold text-ink">{performance.maximum ? `${performance.percentage}%` : "No marks"}</span></div>
                    <Progress value={performance.percentage} className="mt-1" tone={performance.percentage >= 40 ? "blue" : "amber"} />
                  </div>
                );
              })}
            </div>
          </div>
        </SectionCard>
      </div>

      <Card className="mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-royal/10 text-royal"><CalendarDays className="h-4 w-4" /></span>
          <div>
            <p className="text-[12px] font-bold text-ink">Semester {db.settings.currentSemester} · {db.settings.currentAcademicYear}</p>
            <p className="text-[10.5px] text-muted">Snapshot generated {formatDate(new Date().toISOString())}. {students.filter((s) => s.semester === db.settings.currentSemester).length} students currently progressing in this semester.</p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => navigate("/hod/reports")}>Department reports <ArrowRight className="h-3.5 w-3.5" /></Button>
      </Card>
    </div>
  );
}
