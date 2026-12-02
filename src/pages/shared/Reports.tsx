import { useMemo, useState } from "react";
import { BarChart3, ClipboardList, FileBarChart, GraduationCap, TrendingUp } from "lucide-react";
import { useApp } from "@/lib/store";
import {
  Badge,
  Card,
  DataTable,
  PageHeader,
  SectionCard,
  StatCard,
  Tabs,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton, PrintButton, AttendanceRulesLegend } from "@/components/shared";
import { AreaTrend, GroupedBars } from "@/components/charts";
import {
  attendanceSummary,
  attendanceTrend,
  departmentBreakdown,
  deptCode,
  deptName,
  enrolledStudents,
  institutionOverview,
  staffSubjects,
  studentById,
  subjectAttendance,
  subjectStaff,
} from "@/lib/selectors";
import { formatDate, pct, STUDENT_STATUS_TONE } from "@/lib/utils";
import type { Role } from "@/types";

interface SubjectReportRow {
  id: string;
  code: string;
  name: string;
  department: string;
  semester: number;
  staff: string;
  held: number;
  attended: number;
  percentage: number;
  students: number;
}

export default function ReportsPage() {
  const { db, session, user } = useApp();
  const role = (session?.role ?? "admin") as Role;
  const isStaff = role === "staff";
  const [tab, setTab] = useState(isStaff ? "attendance" : "students");

  const overview = useMemo(() => institutionOverview(db), [db]);
  const departments = useMemo(() => departmentBreakdown(db), [db]);
  const trend = useMemo(
    () => attendanceTrend(db, role === "hod" ? user?.departmentId ?? undefined : undefined),
    [db, role, user]
  );

  const studentRows = useMemo(() => {
    const students = role === "admin" ? db.students : db.students.filter((s) => s.departmentId === user?.departmentId);
    return students.map((student) => {
      const attendance = attendanceSummary(db, { studentId: student.id });
      const publishedIds = new Set(db.assessments.filter((a) => a.status === "published").map((a) => a.id));
      const marks = db.studentMarks.filter((m) => m.studentId === student.id && publishedIds.has(m.assessmentId));
      const obtained = marks.reduce((sum, m) => sum + (m.absent ? 0 : m.marks ?? 0), 0);
      const maximum = marks.reduce((sum, m) => sum + (db.assessments.find((a) => a.id === m.assessmentId)?.maxMarks ?? 0), 0);
      return {
        id: student.id,
        roll: student.rollNumber,
        name: student.fullName,
        department: deptCode(db, student.departmentId),
        semester: student.semester,
        status: student.status,
        attendance: attendance.percentage,
        held: attendance.held,
        performance: pct(obtained, maximum),
        email: student.email,
      };
    });
  }, [db, role, user]);

  const subjectRows: SubjectReportRow[] = useMemo(() => {
    const subjects =
      role === "staff"
        ? staffSubjects(db, user?.id ?? "")
        : role === "hod"
          ? db.subjects.filter((s) => s.departmentId === user?.departmentId)
          : db.subjects;
    return subjects.map((subject) => {
      const summary = subjectAttendance(db, subject.id);
      return {
        id: subject.id,
        code: subject.code,
        name: subject.name,
        department: deptCode(db, subject.departmentId),
        semester: subject.semester,
        staff: subjectStaff(db, subject.id)?.profile?.fullName ?? "Unallocated",
        held: summary.held,
        attended: summary.attended,
        percentage: summary.percentage,
        students: enrolledStudents(db, subject).length,
      };
    });
  }, [db, role, user]);

  const performanceRows = useMemo(() => {
    const scope =
      role === "admin"
        ? db.subjects
        : role === "hod"
          ? db.subjects.filter((s) => s.departmentId === user?.departmentId)
          : staffSubjects(db, user?.id ?? "");
    return scope.map((subject) => {
      const assessments = db.assessments.filter((a) => a.subjectId === subject.id && a.status === "published");
      const ids = new Set(assessments.map((a) => a.id));
      const marks = db.studentMarks.filter((m) => ids.has(m.assessmentId));
      const maxTotal = marks.reduce((sum, m) => sum + (assessments.find((a) => a.id === m.assessmentId)?.maxMarks ?? 0), 0);
      const obtained = marks.reduce((sum, m) => sum + (m.absent ? 0 : m.marks ?? 0), 0);
      const passed = new Set<string>();
      assessments.forEach((assessment) => {
        db.studentMarks
          .filter((m) => m.assessmentId === assessment.id && !m.absent && (m.marks ?? 0) >= assessment.passingMarks)
          .forEach((m) => passed.add(m.studentId));
      });
      const enrolled = new Set(
        db.students.filter((s) => s.departmentId === subject.departmentId && s.semester === subject.semester).map((s) => s.id)
      );
      return {
        id: subject.id,
        code: subject.code,
        name: subject.name,
        department: deptCode(db, subject.departmentId),
        average: pct(obtained, maxTotal),
        assessments: assessments.length,
        passRate: enrolled.size ? Math.round((passed.size / enrolled.size) * 100) : 0,
        topper:
          marks
            .filter((m) => !m.absent && m.marks !== null)
            .sort((a, b) => (b.marks ?? 0) - (a.marks ?? 0))
            .map((m) => studentById(db, m.studentId)?.fullName)
            .filter((name): name is string => !!name)[0] ?? "—",
      };
    });
  }, [db, role, user]);

  const assessmentRows = useMemo(() => {
    const subjects = role === "staff" ? staffSubjects(db, user?.id ?? "") : db.subjects;
    return db.assessments
      .filter((a) => subjects.some((s) => s.id === a.subjectId))
      .map((assessment) => {
        const marks = db.studentMarks.filter((m) => m.assessmentId === assessment.id);
        const present = marks.filter((m) => !m.absent && m.marks !== null);
        const total = present.reduce((sum, m) => sum + (m.marks ?? 0), 0);
        return {
          id: assessment.id,
          name: assessment.name,
          subject: db.subjects.find((s) => s.id === assessment.subjectId)?.code ?? "—",
          type: assessment.type,
          date: assessment.date,
          max: assessment.maxMarks,
          average: present.length ? Math.round((total / present.length) * 10) / 10 : 0,
          highest: present.length ? Math.max(...present.map((m) => m.marks ?? 0)) : 0,
          passRate: present.length ? Math.round((present.filter((m) => (m.marks ?? 0) >= assessment.passingMarks).length / present.length) * 100) : 0,
          status: assessment.status,
          entered: marks.length,
        };
      });
  }, [db, role, user]);

  const scopedDepartments = role === "admin" ? departments : departments.filter((d) => d.id === user?.departmentId);
  const scopedOverview =
    role === "admin"
      ? overview
      : role === "hod"
        ? {
            students: db.students.filter((s) => s.departmentId === user?.departmentId).length,
            staff: db.profiles.filter((p) => p.departmentId === user?.departmentId && p.role !== "student").length,
            subjects: db.subjects.filter((s) => s.departmentId === user?.departmentId).length,
            attendance: attendanceSummary(db, { departmentId: user?.departmentId ?? undefined }).percentage,
            performance: departments.find((d) => d.id === user?.departmentId)?.performance ?? 0,
          }
        : {
            students: new Set(subjectRows.flatMap((s) => db.students.filter((x) => x.departmentId && s.department === deptCode(db, x.departmentId) && x.semester === s.semester).map((x) => x.id))).size,
            staff: 1,
            subjects: subjectRows.length,
            attendance: subjectRows.length ? Math.round(subjectRows.reduce((sum, s) => sum + s.percentage, 0) / subjectRows.length) : 0,
            performance: performanceRows.length ? Math.round(performanceRows.reduce((sum, s) => sum + s.average, 0) / performanceRows.length) : 0,
          };

  const studentColumns: DataColumn<(typeof studentRows)[number]>[] = [
    { key: "name", header: "Student", render: (s) => <div><p className="text-[11.5px] font-semibold text-ink">{s.name}</p><p className="font-mono text-[9.5px] text-muted">{s.roll}</p></div>, sortValue: (s) => s.name },
    ...(role === "admin" ? [{ key: "department", header: "Dept", render: (s: (typeof studentRows)[number]) => <Badge tone="slate">{s.department}</Badge>, sortValue: (s: (typeof studentRows)[number]) => s.department }] : []),
    { key: "semester", header: "Sem", render: (s) => <span className="text-[11px] text-muted">S{s.semester}</span>, sortValue: (s) => s.semester },
    { key: "attendance", header: "Attendance", render: (s) => <span className={`text-[11.5px] font-bold ${s.attendance >= db.settings.minAttendance ? "text-emerald-600" : "text-amber-600"}`}>{s.held ? `${s.attendance}%` : "—"}</span>, sortValue: (s) => s.attendance },
    { key: "performance", header: "Performance", render: (s) => <span className="text-[11.5px] font-semibold text-ink">{s.performance ? `${s.performance}%` : "—"}</span>, sortValue: (s) => s.performance },
    { key: "status", header: "Status", render: (s) => <Badge tone={STUDENT_STATUS_TONE[s.status]} dot>{s.status}</Badge> },
  ];

  const subjectColumns: DataColumn<SubjectReportRow>[] = [
    { key: "code", header: "Subject", render: (s) => <div><p className="font-mono text-[10.5px] font-bold text-royal">{s.code}</p><p className="max-w-[190px] truncate text-[11px] font-semibold text-ink">{s.name}</p></div>, sortValue: (s) => s.code },
    { key: "dept", header: "Dept", render: (s) => <Badge tone="slate">{s.department}</Badge>, sortValue: (s) => s.department },
    { key: "sem", header: "Sem", render: (s) => <span className="text-[11px] text-muted">S{s.semester}</span>, sortValue: (s) => s.semester },
    { key: "staff", header: "Faculty", render: (s) => <span className="text-[11px] text-muted">{s.staff}</span>, sortValue: (s) => s.staff },
    { key: "students", header: "Class", render: (s) => <span className="text-[11px] text-muted">{s.students}</span>, sortValue: (s) => s.students },
    { key: "hours", header: "Attended / held", render: (s) => <span className="text-[11px] text-muted">{s.attended} / {s.held}</span>, sortValue: (s) => s.percentage },
    { key: "pct", header: "Attendance", render: (s) => <Badge tone={s.held === 0 ? "slate" : s.percentage >= db.settings.minAttendance ? "green" : "amber"}>{s.held ? `${s.percentage}%` : "No data"}</Badge>, sortValue: (s) => s.percentage },
  ];

  const performanceColumns: DataColumn<(typeof performanceRows)[number]>[] = [
    { key: "code", header: "Subject", render: (s) => <div><p className="font-mono text-[10.5px] font-bold text-royal">{s.code}</p><p className="max-w-[180px] truncate text-[11px] text-ink">{s.name}</p></div>, sortValue: (s) => s.code },
    { key: "dept", header: "Dept", render: (s) => <Badge tone="slate">{s.department}</Badge> },
    { key: "assessments", header: "Published", render: (s) => <span className="text-[11px] text-muted">{s.assessments}</span>, sortValue: (s) => s.assessments },
    { key: "average", header: "Average", render: (s) => <span className="text-[11.5px] font-bold text-ink">{s.average}%</span>, sortValue: (s) => s.average },
    { key: "pass", header: "Pass rate", render: (s) => <Badge tone={s.passRate >= 70 ? "green" : "amber"}>{s.passRate}%</Badge>, sortValue: (s) => s.passRate },
    { key: "topper", header: "Top performer", render: (s) => <span className="text-[10.5px] text-muted">{s.topper}</span> },
  ];

  const assessmentColumns: DataColumn<(typeof assessmentRows)[number]>[] = [
    { key: "name", header: "Assessment", render: (a) => <div><p className="text-[11.5px] font-semibold text-ink">{a.name}</p><p className="text-[9.5px] text-muted">{a.subject} · {a.type}</p></div>, sortValue: (a) => a.name },
    { key: "date", header: "Date", render: (a) => <span className="text-[10.5px] text-muted">{formatDate(a.date)}</span>, sortValue: (a) => a.date },
    { key: "max", header: "Max", render: (a) => <span className="text-[11px] text-muted">{a.max}</span> },
    { key: "avg", header: "Average", render: (a) => <span className="text-[11.5px] font-semibold text-ink">{a.average}</span>, sortValue: (a) => a.average },
    { key: "high", header: "Highest", render: (a) => <span className="text-[11px] text-muted">{a.highest}</span> },
    { key: "pass", header: "Pass", render: (a) => <Badge tone={a.passRate >= 70 ? "green" : "amber"}>{a.passRate}%</Badge> },
    { key: "status", header: "Status", render: (a) => <Badge tone={a.status === "published" ? "green" : "slate"} dot>{a.status}</Badge> },
  ];

  const tabs = isStaff
    ? [
        { value: "attendance", label: "Subject attendance" },
        { value: "performance", label: "Academic results" },
        { value: "assessments", label: "Assessments" },
      ]
    : [
        { value: "students", label: "Student report" },
        { value: "attendance", label: "Attendance report" },
        { value: "performance", label: "Performance report" },
        ...(role === "admin" ? [{ value: "departments", label: "Department report" }] : []),
      ];

  return (
    <div>
      <PageHeader
        eyebrow={`${role === "admin" ? "Institutional" : role === "hod" ? "Department" : "Faculty"} analytics`}
        title="Reports & analytics"
        description={
          role === "admin"
            ? "Exportable institutional reports across enrolment, attendance and academic outcomes. Data is computed live from academic records."
            : role === "hod"
              ? `Reports scoped to ${deptName(db, user?.departmentId)}. Attendance counts follow institution rules.`
              : "Your assigned subjects, attendance completion and assessment outcomes."
        }
        meta={
          <>
            <Badge tone="blue">{db.settings.currentAcademicYear}</Badge>
            <Badge tone="green" dot>{role === "staff" ? `${subjectRows.length} subjects` : `${scopedOverview.students} students`}</Badge>
            <span className="text-[10px] text-muted">Generated {formatDate(new Date().toISOString())}</span>
          </>
        }
        actions={
          <>
            <ExportCsvButton
              filename={`git-${role}-report-${tab}.csv`}
              headers={
                tab === "students"
                  ? ["Roll", "Name", "Department", "Semester", "Attendance %", "Performance %", "Status"]
                  : tab === "assessments"
                    ? ["Assessment", "Subject", "Type", "Date", "Max", "Average", "Highest", "Pass %", "Status"]
                    : tab === "performance"
                      ? ["Subject code", "Subject", "Department", "Average %", "Pass rate %", "Topper"]
                      : ["Subject code", "Subject", "Department", "Semester", "Faculty", "Attended", "Held", "Attendance %"]
              }
              rows={
                tab === "students"
                  ? studentRows.map((s) => [s.roll, s.name, s.department, s.semester, s.attendance, s.performance, s.status])
                  : tab === "assessments"
                    ? assessmentRows.map((a) => [a.name, a.subject, a.type, a.date, a.max, a.average, a.highest, a.passRate, a.status])
                    : tab === "performance"
                      ? performanceRows.map((p) => [p.code, p.name, p.department, p.average, p.passRate, p.topper])
                      : subjectRows.map((s) => [s.code, s.name, s.department, s.semester, s.staff, s.attended, s.held, s.percentage])
              }
              label="Export report"
            />
            <PrintButton />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={role === "staff" ? "Assigned subjects" : "Students in scope"} value={role === "staff" ? subjectRows.length : scopedOverview.students} sub="Academic year in session" icon={GraduationCap} tone="blue" />
        <StatCard label="Attendance" value={`${scopedOverview.attendance}%`} sub={`Minimum ${db.settings.minAttendance}%`} icon={ClipboardList} tone="teal" />
        <StatCard label="Academic performance" value={`${scopedOverview.performance}%`} sub="Published assessments" icon={TrendingUp} tone="violet" />
        <StatCard label="Subjects reported" value={subjectRows.length} sub={`${role === "staff" ? "Allocated" : "Department"} catalogue`} icon={BarChart3} tone="amber" />
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-card p-3">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
          <div className="no-print"><AttendanceRulesLegend /></div>
        </div>

        {tab === "students" ? (
          <DataTable
            data={studentRows}
            columns={studentColumns}
            rowKey={(s) => s.id}
            pageSize={9}
            searchText={(s) => `${s.name} ${s.roll} ${s.department}`}
            searchPlaceholder="Search student report…"
            emptyTitle="No student records in scope"
            emptyDescription="Admissions must be created before reports can be generated."
          />
        ) : tab === "attendance" ? (
          <div className="space-y-4">
            <SectionCard title="Attendance trend" description="Recent institutional attendance percentages.">
              <AreaTrend data={trend} height={200} />
            </SectionCard>
            <DataTable data={subjectRows} columns={subjectColumns} rowKey={(s) => s.id} pageSize={8} searchText={(s) => `${s.code} ${s.name} ${s.staff}`} searchPlaceholder="Search subject or faculty…" emptyTitle="No subject attendance" />
          </div>
        ) : tab === "performance" ? (
          <div className="space-y-4">
            <SectionCard title="Performance by department" description="Average published assessment percentage.">
              <GroupedBars data={scopedDepartments.map((d) => ({ name: d.code, attendance: d.attendance, performance: d.performance }))} series={[{ key: "attendance", label: "Attendance", color: "#14b8a6" }, { key: "performance", label: "Performance", color: "#2563eb" }]} height={220} />
            </SectionCard>
            <DataTable data={performanceRows} columns={performanceColumns} rowKey={(s) => s.id} pageSize={8} searchText={(s) => `${s.code} ${s.name}`} searchPlaceholder="Search subject report…" emptyTitle="No published results" />
          </div>
        ) : tab === "assessments" ? (
          <DataTable data={assessmentRows} columns={assessmentColumns} rowKey={(a) => a.id} pageSize={8} searchText={(a) => `${a.name} ${a.subject} ${a.type}`} searchPlaceholder="Search assessments…" emptyTitle="No assessments" />
        ) : (
          <div className="space-y-4">
            <SectionCard title="Department comparison" description="Students, faculty and published performance.">
              <GroupedBars data={departments.map((d) => ({ name: d.code, students: d.students, staff: d.staff }))} series={[{ key: "students", label: "Students", color: "#2563eb" }, { key: "staff", label: "Faculty", color: "#14b8a6" }]} height={230} />
            </SectionCard>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {departments.map((department) => (
                <Card key={department.id} className="p-3.5">
                  <div className="flex items-center justify-between">
                    <div><p className="text-[12px] font-bold text-ink">{department.code}</p><p className="text-[9.5px] text-muted">{department.fullName}</p></div>
                    <Badge tone={department.attendance >= db.settings.minAttendance ? "green" : "amber"}>{department.attendance}%</Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                    <div className="rounded-lg bg-elevated py-1.5"><p className="font-bold text-ink">{department.students}</p><p className="text-muted">Students</p></div>
                    <div className="rounded-lg bg-elevated py-1.5"><p className="font-bold text-ink">{department.staff}</p><p className="text-muted">Faculty</p></div>
                    <div className="rounded-lg bg-elevated py-1.5"><p className="font-bold text-ink">{department.performance}%</p><p className="text-muted">Academics</p></div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-elevated p-3 text-[10px] leading-relaxed text-muted">
        <FileBarChart className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          Reports are computed from live records each time this page loads. CSV exports respect the same role scope as the
          interface. Published figures exclude draft assessments; attendance counts OD and leave according to institution
          settings ({db.settings.odCountsPresent ? "counted" : "not counted"}).
        </p>
      </div>
    </div>
  );
}
