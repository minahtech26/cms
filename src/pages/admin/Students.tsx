import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgePercent, GraduationCap, UserCheck, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton } from "@/components/shared";
import { attendanceSummary, deptCode, studentById } from "@/lib/selectors";
import { formatDate, STUDENT_STATUS_TONE } from "@/lib/utils";
import type { Student } from "@/types";

export default function AdminStudentsPage() {
  const { db } = useApp();
  const navigate = useNavigate();
  const [department, setDepartment] = useState("all");
  const [semester, setSemester] = useState("all");
  const [academicYear, setAcademicYear] = useState("all");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(
    () =>
      db.students.filter((student) => {
        if (department !== "all" && student.departmentId !== department) return false;
        if (semester !== "all" && String(student.semester) !== semester) return false;
        if (academicYear !== "all" && student.academicYear !== academicYear) return false;
        if (status !== "all" && student.status !== status) return false;
        return true;
      }),
    [academicYear, db.students, department, semester, status]
  );

  const lowAttendance = db.students.filter((s) => {
    const summary = attendanceSummary(db, { studentId: s.id });
    return summary.held > 0 && summary.percentage < db.settings.minAttendance;
  }).length;

  const columns: DataColumn<Student>[] = [
    {
      key: "student",
      header: "Student",
      render: (s) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={s.fullName} tone="royal" size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[12px] font-bold text-ink">{s.fullName}</p>
            <p className="font-mono text-[9.5px] text-muted">{s.rollNumber}</p>
          </div>
        </div>
      ),
      sortValue: (s) => s.fullName,
    },
    {
      key: "department",
      header: "Department",
      render: (s) => (
        <div>
          <Badge tone="slate">{deptCode(db, s.departmentId)}</Badge>
          <p className="mt-0.5 max-w-[132px] truncate text-[9.5px] text-muted">{s.course}</p>
        </div>
      ),
      sortValue: (s) => deptCode(db, s.departmentId),
    },
    {
      key: "semester",
      header: "Sem",
      align: "center",
      render: (s) => <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10.5px] font-bold text-ink">S{s.semester}</span>,
      sortValue: (s) => s.semester,
    },
    {
      key: "year",
      header: "Academic year",
      render: (s) => <span className="text-[10.5px] text-muted">{s.academicYear}</span>,
      sortValue: (s) => s.academicYear,
    },
    {
      key: "attendance",
      header: "Attendance",
      render: (s) => {
        const summary = attendanceSummary(db, { studentId: s.id });
        return (
          <div className="min-w-[80px]">
            <span className={`text-[11.5px] font-bold ${summary.percentage >= db.settings.minAttendance ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
              {summary.held ? `${summary.percentage}%` : "—"}
            </span>
            <p className="text-[9px] text-muted">{summary.held} hours</p>
          </div>
        );
      },
      sortValue: (s) => attendanceSummary(db, { studentId: s.id }).percentage,
    },
    {
      key: "status",
      header: "Status",
      render: (s) => <Badge tone={STUDENT_STATUS_TONE[s.status]} dot>{s.status}</Badge>,
    },
    {
      key: "admitted",
      header: "Admitted",
      render: (s) => <span className="text-[10.5px] whitespace-nowrap text-muted">{formatDate(s.admissionDate)}</span>,
      sortValue: (s) => s.admissionDate,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Institutional records"
        title="Student directory"
        description="Read-only institutional oversight of every student record. Personal data is minimised; academic changes remain with the department."
        meta={
          <>
            <Badge tone="blue">{db.students.length} enrolled</Badge>
            <Badge tone="green" dot>{db.students.filter((s) => s.status === "Active").length} active</Badge>
            <Badge tone="amber">{lowAttendance} below {db.settings.minAttendance}% attendance</Badge>
          </>
        }
        actions={
          <ExportCsvButton
            filename="git-student-directory.csv"
            headers={["Roll number", "Full name", "Department", "Course", "Semester", "Academic year", "Status", "Admission number", "Email", "Phone"]}
            rows={filtered.map((s) => [s.rollNumber, s.fullName, deptCode(db, s.departmentId), s.course, s.semester, s.academicYear, s.status, s.admissionNumber, s.email, s.phone])}
            label={`Export ${filtered.length} students`}
          />
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total students" value={db.students.length} sub={`${db.departments.length} departments`} icon={GraduationCap} tone="blue" />
        <StatCard label="Active" value={db.students.filter((s) => s.status === "Active").length} sub="Currently enrolled" icon={UserCheck} tone="green" />
        <StatCard label="On leave" value={db.students.filter((s) => s.status === "On Leave").length} sub="Academic leave records" icon={Users} tone="amber" />
        <StatCard label="Attendance watch" value={lowAttendance} sub={`Below ${db.settings.minAttendance}% threshold`} icon={BadgePercent} tone="violet" />
      </div>

      <div className="mt-4">
        <SectionCard title="All students" description="Filter by department, progression and status. Select a row to open the complete profile." noPadding>
          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(s) => s.id}
            pageSize={9}
            searchText={(s) => `${s.fullName} ${s.rollNumber} ${s.email} ${s.admissionNumber}`}
            searchPlaceholder="Search by name or roll number…"
            initialSort={{ key: "student", direction: "asc" }}
            onRowClick={(s) => navigate(`/admin/students/${s.id}`)}
            filters={
              <>
                <Select value={department} onChange={(e) => setDepartment(e.target.value)} className="h-9 w-[148px] text-[11.5px]">
                  <option value="all">All departments</option>
                  {db.departments.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
                </Select>
                <Select value={semester} onChange={(e) => setSemester(e.target.value)} className="h-9 w-[120px] text-[11.5px]">
                  <option value="all">All semesters</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={String(s)}>Semester {s}</option>)}
                </Select>
                <Select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="h-9 w-[136px] text-[11.5px]">
                  <option value="all">All years</option>
                  {db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}
                </Select>
                <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-[124px] text-[11.5px]">
                  <option value="all">Any status</option>
                  {["Active", "On Leave", "Graduated", "Suspended"].map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </>
            }
            emptyTitle="No students match these filters"
            emptyDescription="Clear a filter or check that the department has enrolled students."
          />
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.departments.map((department) => {
          const students = db.students.filter((s) => s.departmentId === department.id);
          return (
            <SectionCard key={department.id} title={`${department.code} · ${department.name}`} description={`${students.length} student records`}>
              <div className="flex flex-wrap gap-1.5">
                {students.slice(0, 8).map((s) => {
                  const full = studentById(db, s.id);
                  return full ? (
                    <button key={s.id} onClick={() => navigate(`/admin/students/${s.id}`)} className="flex items-center gap-1.5 rounded-full border border-line bg-elevated py-1 pr-2.5 pl-1 transition hover:border-royal/40">
                      <Avatar name={s.fullName} tone="royal" size="xs" />
                      <span className="text-[10.5px] font-semibold text-ink">{s.fullName.split(" ")[0]}</span>
                    </button>
                  ) : null;
                })}
                {students.length === 0 ? <p className="text-[11px] text-muted">No admissions yet.</p> : null}
              </div>
              {students.length > 8 ? <p className="mt-2 text-[10px] text-muted">+{students.length - 8} more students</p> : null}
              <Button variant="ghost" size="sm" className="mt-2 px-0" onClick={() => { setDepartment(department.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                Filter directory
              </Button>
            </SectionCard>
          );
        })}
      </div>
    </div>
  );
}
