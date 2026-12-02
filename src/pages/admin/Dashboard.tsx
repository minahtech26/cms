import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgePercent,
  Building2,
  CalendarPlus,
  ClipboardList,
  FileBarChart,
  GraduationCap,
  LayoutGrid,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { StatCard, SectionCard, Badge, Button, Avatar, Progress } from "@/components/ui";
import { AreaTrend, Donut, GroupedBars, PerformanceLine } from "@/components/charts";
import { ActivityFeed, AttendanceRulesLegend, DashboardHero, ExportCsvButton, MiniMetric } from "@/components/shared";
import {
  attendanceSummary,
  attendanceTrend,
  departmentBreakdown,
  deptCode,
  institutionOverview,
  performanceTrend,
  profileName,
} from "@/lib/selectors";
import { formatDate, relativeTime, STUDENT_STATUS_TONE } from "@/lib/utils";

export default function AdminDashboard() {
  const { db, user } = useApp();
  const navigate = useNavigate();
  const overview = useMemo(() => institutionOverview(db), [db]);
  const departments = useMemo(() => departmentBreakdown(db), [db]);
  const trend = useMemo(() => attendanceTrend(db), [db]);
  const performance = useMemo(() => performanceTrend(db), [db]);
  const attendance = useMemo(() => attendanceSummary(db), [db]);
  const recentStudents = useMemo(
    () => [...db.students].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [db.students]
  );
  const activeDepartments = db.departments.filter((d) => d.status === "active").length;
  const staffTone = ["#2563eb", "#14b8a6", "#38bdf8", "#8b5cf6", "#f59e0b", "#10b981"];

  const hourly = new Intl.DateTimeFormat("en-IN", { hour: "numeric" }).format(new Date());
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <DashboardHero
        eyebrow="Institutional command centre"
        title={`${greeting}, ${user?.fullName?.replace(/^Dr\.\s*/, "Dr. ") ?? "Administrator"}`}
        description="A live view of academic operations across Global Institute of Technology. Everything below is computed from current institutional records."
        chips={[`${db.settings.currentAcademicYear} academic year`, "Semester 5 in session", `${activeDepartments} active departments`, `Snapshot ${hourly}`]}
        actions={
          <>
            <Button variant="primary" size="sm" icon={Building2} onClick={() => navigate("/admin/departments")}>
              Manage departments
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="border-white/15 bg-white/10 text-white hover:bg-white/15 hover:text-white"
              icon={FileBarChart}
              onClick={() => navigate("/admin/reports")}
            >
              Institutional reports
            </Button>
            <ExportCsvButton
              filename="git-institution-students.csv"
              headers={["Roll number", "Name", "Department", "Semester", "Academic year", "Status", "Email"]}
              rows={db.students.map((s) => [s.rollNumber, s.fullName, deptCode(db, s.departmentId), s.semester, s.academicYear, s.status, s.email])}
              label="Export roster"
              variant="secondary"
              size="sm"
            />
          </>
        }
        aside={
          <div className="flex gap-2.5">
            <MiniMetric label="Students" value={overview.students} tone="blue" />
            <MiniMetric label="Attendance" value={`${attendance.percentage}%`} tone="green" />
            <MiniMetric label="Performance" value={`${overview.performance}%`} tone="violet" />
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Departments" value={overview.departments} sub={`${db.departments.length} total · ${activeDepartments} active`} icon={Building2} tone="blue" trend="+1" onClick={() => navigate("/admin/departments")} />
        <StatCard label="Students enrolled" value={overview.students} sub={`${db.students.filter((s) => s.status === "Active").length} active learners`} icon={GraduationCap} tone="teal" trend="+8" onClick={() => navigate("/admin/students")} />
        <StatCard label="Teaching staff" value={overview.staff} sub={`${db.staffDetails.length} employee records`} icon={UserCog} tone="violet" onClick={() => navigate("/admin/staff")} />
        <StatCard label="Heads of department" value={overview.hods} sub={`${db.subjects.length} subjects configured`} icon={ShieldCheck} tone="amber" onClick={() => navigate("/admin/staff")} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Attendance overview"
          description="Daily institutional attendance, respecting the configured counting rules."
          action={<Badge tone={attendance.percentage >= db.settings.minAttendance ? "green" : "amber"} dot>{attendance.percentage}% overall</Badge>}
        >
          <AreaTrend data={trend} height={246} />
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 sm:grid-cols-4">
            {[
              { label: "Held hours", value: attendance.held },
              { label: "Present", value: attendance.present },
              { label: "Absent", value: attendance.absent },
              { label: "OD / Leave", value: attendance.od + attendance.leave },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-[9.5px] font-bold tracking-wide text-muted uppercase">{item.label}</p>
                <p className="mt-0.5 text-[15px] font-extrabold text-ink">{item.value.toLocaleString("en-IN")}</p>
              </div>
            ))}
          </div>
          <div className="mt-3"><AttendanceRulesLegend /></div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Department mix" description="Enrolled students by department.">
            <Donut
              data={departments.map((d, i) => ({ name: d.code, value: d.students, color: staffTone[i % staffTone.length] }))}
              centerLabel="Students"
              centerValue={String(overview.students)}
              height={186}
            />
          </SectionCard>
          <SectionCard title="Quick actions" noPadding bodyClassName="p-2">
            <div className="grid gap-1">
              {[
                { label: "Create a department", desc: "Add an academic unit", icon: Building2, to: "/admin/departments" },
                { label: "Provision staff access", desc: "Onboard faculty securely", icon: UserPlus, to: "/admin/staff" },
                { label: "Review academic year", desc: "Terms & progression", icon: CalendarPlus, to: "/admin/academic-years" },
                { label: "Inspect audit history", desc: "Sensitive action trail", icon: ClipboardList, to: "/admin/audit-logs" },
              ].map((action) => (
                <button
                  key={action.label}
                  onClick={() => navigate(action.to)}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-elevated"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-elevated text-muted transition group-hover:bg-royal group-hover:text-white">
                    <action.icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11.5px] font-semibold text-ink">{action.label}</span>
                    <span className="block text-[10px] text-muted">{action.desc}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Department-wise strength"
          description="Students and faculty distribution across academic units."
          action={<Button variant="ghost" size="sm" icon={LayoutGrid} onClick={() => navigate("/admin/departments")}>All departments</Button>}
        >
          <GroupedBars
            data={departments.map((d) => ({ name: d.code, students: d.students, staff: d.staff }))}
            series={[
              { key: "students", label: "Students", color: "#2563eb" },
              { key: "staff", label: "Staff", color: "#14b8a6" },
            ]}
            height={250}
          />
        </SectionCard>
        <SectionCard title="Academic performance" description="Average published assessment score.">
          <PerformanceLine data={performance} height={220} />
          <p className="mt-1 text-[10px] leading-relaxed text-muted">Only published assessments are included; drafts remain private to the allocating faculty.</p>
        </SectionCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Recent admissions"
          description="Latest student records created across departments."
          action={<Button variant="ghost" size="sm" icon={GraduationCap} onClick={() => navigate("/admin/students")}>Student directory</Button>}
          noPadding
        >
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr className="bg-elevated/60 text-left">
                  {["Student", "Roll number", "Department", "Semester", "Status", "Admitted"].map((header) => (
                    <th key={header} className="px-4 py-2.5 text-[10px] font-bold tracking-wider text-muted uppercase">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentStudents.map((student) => (
                  <tr
                    key={student.id}
                    onClick={() => navigate(`/admin/students/${student.id}`)}
                    className="cursor-pointer border-t border-line/70 transition hover:bg-elevated/60"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={student.fullName} tone="royal" size="xs" />
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-semibold text-ink">{student.fullName}</p>
                          <p className="truncate text-[9.5px] text-muted">{student.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10.5px] text-muted">{student.rollNumber}</td>
                    <td className="px-4 py-2.5"><Badge tone="slate">{deptCode(db, student.departmentId)}</Badge></td>
                    <td className="px-4 py-2.5 text-[11px] text-muted">Sem {student.semester}</td>
                    <td className="px-4 py-2.5"><Badge tone={STUDENT_STATUS_TONE[student.status]} dot>{student.status}</Badge></td>
                    <td className="px-4 py-2.5 text-[10.5px] text-muted">{relativeTime(student.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SectionCard
          title="Recent activity"
          description="Audited actions from your institution."
          action={<Button variant="ghost" size="sm" onClick={() => navigate("/admin/audit-logs")}>View all</Button>}
        >
          <ActivityFeed logs={db.auditLogs} limit={5} />
        </SectionCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Department health" description="Attendance and academic performance by department.">
          <div className="space-y-3.5">
            {departments.slice(0, 5).map((department) => (
              <div key={department.id}>
                <div className="flex items-center justify-between gap-3">
                  <button onClick={() => navigate(`/admin/departments/${department.id}`)} className="flex min-w-0 items-center gap-2 hover:text-royal">
                    <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[9.5px] font-bold text-muted">{department.code}</span>
                    <span className="truncate text-[11.5px] font-semibold">{department.fullName}</span>
                  </button>
                  <span className="shrink-0 text-[10.5px] text-muted">{department.attendance}% att · {department.performance}% acad</span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <Progress value={department.attendance} tone={department.attendance >= 75 ? "green" : "amber"} />
                  <Progress value={department.performance} tone="blue" />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Compliance snapshot" description="Signals that need administrator attention.">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Active departments", value: `${activeDepartments}/${db.departments.length}`, tone: "green" as const, icon: Building2 },
              { label: "Students below 75%", value: String(db.students.filter((s) => attendanceSummary(db, { studentId: s.id }).percentage < 75 && attendanceSummary(db, { studentId: s.id }).held > 0).length), tone: "amber" as const, icon: BadgePercent },
              { label: "Unallocated subjects", value: String(db.subjects.filter((s) => !db.staffSubjectAssignments.some((a) => a.subjectId === s.id && a.active)).length), tone: "red" as const, icon: ClipboardList },
              { label: "Draft assessments", value: String(db.assessments.filter((a) => a.status === "draft").length), tone: "blue" as const, icon: FileBarChart },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-elevated/50 p-3">
                <div className="flex items-center justify-between">
                  <item.icon className="h-4 w-4 text-muted" />
                  <Badge tone={item.tone}>{item.tone === "green" ? "healthy" : item.tone === "blue" ? "in review" : "attention"}</Badge>
                </div>
                <p className="mt-2 text-lg font-extrabold text-ink">{item.value}</p>
                <p className="text-[10px] leading-snug text-muted">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-[10.5px] text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200">
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>{profileName(db, db.departments[0]?.hodId)} and {overview.hods - 1} other HODs are active this term.</span>
          </div>
        </SectionCard>
      </div>
      <p className="mt-4 text-right text-[10px] text-muted">Institution snapshot generated {formatDate(new Date().toISOString())} · {db.settings.institutionName}</p>
    </div>
  );
}
