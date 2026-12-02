import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  MapPin,
  Pencil,
  RotateCcw,
  Save,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/providers";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Progress,
  SectionCard,
  Select,
  StatCard,
  Input,
  type DataColumn,
} from "@/components/ui";
import { AttendanceRulesLegend, ExportCsvButton, PrintButton } from "@/components/shared";
import {
  enrolledStudents,
  staffSubjectAssignments,
  staffSubjects,
  subjectAttendance,
} from "@/lib/selectors";
import { ATTENDANCE_META, formatDate, formatDateTime, relativeTime, todayIso, weekdayName } from "@/lib/utils";
import type { AttendanceStatus, AttendanceSession } from "@/types";

/* ------------------------------------------------------------ my subjects */

export function MySubjectsPage() {
  const { db, user } = useApp();
  const navigate = useNavigate();
  const subjects = staffSubjectAssignments(db, user?.id ?? "");
  return (
    <div>
      <PageHeader
        eyebrow="Teaching portfolio"
        title="My subjects"
        description="Only subjects actively allocated to you appear here. Allocation changes are controlled by your HOD."
        meta={<Badge tone="blue">{subjects.length} allocated subjects</Badge>}
        actions={<Button variant="secondary" icon={ClipboardCheck} onClick={() => navigate("/staff/attendance")}>Take attendance</Button>}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {subjects.map(({ subject, assignment }) => {
          const attendance = subjectAttendance(db, subject.id);
          const students = enrolledStudents(db, subject);
          const marks = db.studentMarks.filter((m) => m.subjectId === subject.id).length;
          return (
            <Card key={subject.id} className="flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-royal/30 hover:shadow-lg">
              <div className="flex items-start justify-between gap-2 border-b border-line p-4">
                <div>
                  <p className="font-mono text-[11px] font-extrabold tracking-wide text-royal">{subject.code}</p>
                  <p className="mt-0.5 text-[13px] leading-tight font-bold text-ink">{subject.name}</p>
                  <p className="mt-1 text-[10px] text-muted">Semester {subject.semester} · {subject.type} · {subject.credits} credits</p>
                </div>
                <Badge tone={subject.status === "active" ? "green" : "slate"} dot>{subject.status}</Badge>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-lg bg-elevated p-2"><p className="text-base font-extrabold text-ink">{students.length}</p><p className="text-[8.5px] text-muted uppercase">Students</p></div>
                  <div className="rounded-lg bg-elevated p-2"><p className="text-base font-extrabold text-ink">{attendance.percentage}%</p><p className="text-[8.5px] text-muted uppercase">Attendance</p></div>
                  <div className="rounded-lg bg-elevated p-2"><p className="text-base font-extrabold text-ink">{marks}</p><p className="text-[8.5px] text-muted uppercase">Mark entries</p></div>
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-[9.5px] text-muted"><span>Attendance completion</span><span>{attendance.attended}/{attendance.held}h</span></div>
                  <Progress value={attendance.percentage} tone={attendance.percentage >= db.settings.minAttendance ? "green" : "amber"} />
                </div>
                <p className="mt-2.5 text-[9.5px] text-muted">Allocated {relativeTime(assignment.assignedAt)} · {subject.weeklyHours} hours / week · {subject.academicYear}</p>
                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <Button size="sm" variant="secondary" className="flex-1" onClick={() => navigate("/staff/attendance")}>Attendance</Button>
                  <Button size="sm" className="flex-1" onClick={() => navigate("/staff/marks")}>Marks</Button>
                </div>
              </div>
            </Card>
          );
        })}
        {!subjects.length ? (
          <Card className="col-span-full"><EmptyState icon={BookOpen} title="No subjects allocated" description="Once your HOD allocates a subject, it will appear here with its class and attendance controls." /></Card>
        ) : null}
      </div>
      <div className="mt-4"><Alert tone="blue" icon={ShieldCheck} title="Allocation-based access">Attendance, marks and materials are only writable for the subjects shown above. The database re-checks your active allocation on every request.</Alert></div>
    </div>
  );
}

/* -------------------------------------------------------------- my classes */

export function MyClassesPage() {
  const { db, user } = useApp();
  const navigate = useNavigate();
  const staffId = user?.id ?? "";
  const schedules = db.classSchedules.filter((c) => c.staffProfileId === staffId);
  const subjects = staffSubjects(db, staffId);
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const today = weekdayName();

  return (
    <div>
      <PageHeader
        eyebrow="Timetable"
        title="My classes"
        description="Weekly schedule for your allocated subjects, including class strength and rooms."
        meta={<Badge tone="teal">{schedules.length} weekly classes · {today}</Badge>}
        actions={<Button variant="secondary" icon={ClipboardCheck} onClick={() => navigate("/staff/attendance")}>Take attendance</Button>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Weekly classes" value={schedules.length} sub="Scheduled hours" icon={CalendarDays} tone="blue" />
        <StatCard label="Today" value={schedules.filter((s) => s.day === today).length} sub={today} icon={CalendarClock} tone="teal" />
        <StatCard label="Subjects" value={subjects.length} sub="Allocated to you" icon={BookOpen} tone="violet" />
        <StatCard label="Students" value={new Set(subjects.flatMap((s) => enrolledStudents(db, s).map((x) => x.id))).size} sub="Across classes" icon={Users} tone="amber" />
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-5">
        {days.map((day) => (
          <Card key={day} className={`p-2.5 ${day === today ? "border-royal/40 ring-1 ring-royal/15" : ""}`}>
            <div className="mb-2 flex items-center justify-between px-0.5">
              <p className={`text-[10px] font-bold tracking-wide uppercase ${day === today ? "text-royal" : "text-muted"}`}>{day.slice(0, 3)}</p>
              {day === today ? <Badge tone="blue" className="px-1.5 py-0 text-[8px]">today</Badge> : null}
            </div>
            <div className="space-y-2">
              {schedules.filter((s) => s.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime)).map((slot) => {
                const subject = db.subjects.find((s) => s.id === slot.subjectId);
                return (
                  <button key={slot.id} onClick={() => navigate("/staff/attendance")} className="w-full rounded-lg border border-line bg-elevated/60 p-2 text-left transition hover:border-royal/30 hover:bg-royal/[0.04]">
                    <p className="text-[10px] font-extrabold text-ink">{slot.startTime}–{slot.endTime}</p>
                    <p className="mt-0.5 text-[10px] font-semibold text-royal">{subject?.code}</p>
                    <p className="line-clamp-2 text-[9px] leading-snug text-muted">{subject?.name}</p>
                    <p className="mt-1 flex items-center gap-1 text-[8.5px] text-muted"><MapPin className="h-2.5 w-2.5" /> {slot.room}</p>
                  </button>
                );
              })}
              {!schedules.some((s) => s.day === day) ? <p className="rounded-lg border border-dashed border-line px-2 py-4 text-center text-[9px] text-muted">No classes</p> : null}
            </div>
          </Card>
        ))}
      </div>
      {!schedules.length ? <Card className="mt-4"><EmptyState icon={CalendarDays} title="No timetable entries" description="Scheduled classes for allocated subjects will appear here once published by the department." action={<Button variant="secondary" onClick={() => navigate("/staff/subjects")}>View subjects</Button>} /></Card> : null}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {subjects.map((subject) => (
          <SectionCard key={subject.id} title={`${subject.code} · ${subject.name}`} description={`Semester ${subject.semester} class list`} action={<Badge tone="slate">{enrolledStudents(db, subject).length} enrolled</Badge>}>
            <div className="flex flex-wrap gap-1.5">
              {enrolledStudents(db, subject).slice(0, 10).map((student) => (
                <span key={student.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated py-1 pr-2 pl-1">
                  <Avatar name={student.fullName} tone="sky" size="xs" />
                  <span className="text-[9.5px] font-medium text-ink">{student.fullName.split(" ")[0]}</span>
                </span>
              ))}
            </div>
            <Button size="sm" variant="ghost" className="mt-2 px-0" onClick={() => navigate("/staff/attendance")}>Open attendance <ArrowRight className="h-3 w-3" /></Button>
          </SectionCard>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- attendance */

const STATUS_ORDER: AttendanceStatus[] = ["present", "absent", "late", "od", "leave"];

export function AttendancePage() {
  const { db, user, saveAttendance } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const staffId = user?.id ?? "";
  const allocated = staffSubjectAssignments(db, staffId);
  const subjects = allocated.map((a) => a.subject);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [semester, setSemester] = useState(String(subjects[0]?.semester ?? db.settings.currentSemester));
  const [academicYear, setAcademicYear] = useState(db.settings.currentAcademicYear);
  const [date, setDate] = useState(todayIso());
  const [hour, setHour] = useState(1);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const semesterSubjects = subjects.filter((s) => String(s.semester) === semester);
  const subject = subjects.find((s) => s.id === subjectId) ?? semesterSubjects[0];
  const students = useMemo(() => (subject ? enrolledStudents(db, subject) : []), [db, subject]);
  const existing = subject
    ? db.attendanceSessions.find((s) => s.subjectId === subject.id && s.date === date && s.hour === hour)
    : undefined;

  useEffect(() => {
    const initial: Record<string, AttendanceStatus> = {};
    students.forEach((student) => {
      initial[student.id] = "present";
    });
    setStatuses(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject?.id, date, hour]);

  useEffect(() => {
    if (semesterSubjects.length && !semesterSubjects.some((s) => s.id === subjectId)) {
      setSubjectId(semesterSubjects[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semester]);

  const counts = STATUS_ORDER.reduce((acc, status) => {
    acc[status] = students.filter((student) => statuses[student.id] === status).length;
    return acc;
  }, {} as Record<AttendanceStatus, number>);

  const setAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    students.forEach((student) => { next[student.id] = status; });
    setStatuses(next);
  };

  const submit = async () => {
    setError(null);
    if (!subject) { setError("Select an allocated subject first."); return; }
    if (!date) { setError("Choose the attendance date."); return; }
    if (date > todayIso()) { setError("Attendance cannot be recorded for a future date."); return; }
    try {
      await saveAttendance({
        subjectId: subject.id,
        date,
        hour: Number(hour),
        academicYear,
        records: students.map((student) => ({ studentId: student.id, status: statuses[student.id] ?? "present" })),
      });
      toast({ title: "Attendance submitted", description: `${students.length} records saved for ${subject.code} · hour ${hour} · ${formatDate(date)}.`, tone: "success" });
      setConfirmOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save attendance.");
      setConfirmOpen(false);
    }
  };

  if (!subjects.length) {
    return <EmptyState icon={ShieldCheck} title="No subjects allocated" description="You can only record attendance for actively allocated subjects. Contact your HOD." action={<Button onClick={() => window.history.back()}>Go back</Button>} className="rounded-2xl border border-line bg-card" />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Attendance"
        title="Record attendance"
        description="Select the class, date and scheduled hour, then mark every enrolled student. Duplicate attendance for the same subject, date and hour is rejected."
        meta={<Badge tone="blue">{students.length} enrolled students</Badge>}
        actions={<Button variant="secondary" icon={History} onClick={() => navigate("/staff/attendance/history")}>History</Button>}
      />
      <div className="grid gap-4 xl:grid-cols-4">
        <SectionCard title="Class context" description="Only your allocations are listed." className="xl:col-span-1">
          <div className="space-y-3">
            <Field label="Academic year"><Select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>{db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}</Select></Field>
            <Field label="Semester"><Select value={semester} onChange={(e) => setSemester(e.target.value)}>{Array.from(new Set(subjects.map((s) => s.semester))).sort().map((sem) => <option key={sem} value={sem}>Semester {sem}</option>)}</Select></Field>
            <Field label="Subject" required>
              <Select value={subject?.id ?? ""} onChange={(e) => setSubjectId(e.target.value)}>
                {semesterSubjects.length ? semesterSubjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>) : <option value="">No subject in this semester</option>}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date" required><Input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label="Hour" required><Select value={hour} onChange={(e) => setHour(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6, 7, 8].map((h) => <option key={h} value={h}>Hour {h}</option>)}</Select></Field>
            </div>
            {subject ? (
              <div className="rounded-xl border border-line bg-elevated p-2.5 text-[10px]">
                <p className="font-semibold text-ink">{subject.name}</p>
                <p className="mt-0.5 text-muted">Semester {subject.semester} · {subject.type} · {subject.weeklyHours}h/week</p>
                <p className="mt-0.5 text-muted">{students.length} enrolled · {academicYear}</p>
              </div>
            ) : null}
            {existing ? (
              <Alert tone="amber" title="Attendance already submitted" icon={AlertTriangle}>
                This class already has records for {formatDate(date)}, hour {hour}. Open attendance history to submit an authorized
                correction with an audit trail.
              </Alert>
            ) : null}
            <Button className="w-full" icon={Save} disabled={!subject || !!existing || !students.length} onClick={() => setConfirmOpen(true)}>Review & submit</Button>
            <AttendanceRulesLegend />
          </div>
        </SectionCard>

        <div className="space-y-4 xl:col-span-3">
          <Card className="p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11.5px] font-bold text-ink">Mark class</p>
              <div className="flex flex-wrap gap-1.5">
                {STATUS_ORDER.map((status) => (
                  <span key={status} className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[9.5px] font-semibold text-ink">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: ATTENDANCE_META[status].hex }} /> {ATTENDANCE_META[status].label} {counts[status]}
                  </span>
                ))}
              </div>
              <div className="ml-auto flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setAll("present")}>All present</Button>
                <Button size="sm" variant="ghost" onClick={() => setAll("absent")}>All absent</Button>
              </div>
            </div>
          </Card>

          <div className="grid gap-2 md:grid-cols-2">
            {students.map((student, index) => (
              <Card key={student.id} className="flex flex-wrap items-center gap-2.5 p-3">
                <span className="w-4 text-[10px] font-bold text-muted">{String(index + 1).padStart(2, "0")}</span>
                <Avatar name={student.fullName} tone="royal" size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-bold text-ink">{student.fullName}</p>
                  <p className="font-mono text-[9.5px] text-muted">{student.rollNumber}</p>
                </div>
                <div className="flex gap-1">
                  {STATUS_ORDER.map((status) => {
                    const active = (statuses[student.id] ?? "present") === status;
                    return (
                      <button
                        key={status}
                        onClick={() => setStatuses((prev) => ({ ...prev, [student.id]: status }))}
                        title={ATTENDANCE_META[status].label}
                        className={`h-6 min-w-6 rounded-md border px-1 text-[9.5px] font-bold transition ${active ? "border-transparent text-white" : "border-line bg-card text-muted hover:text-ink"}`}
                        style={active ? { background: ATTENDANCE_META[status].hex } : undefined}
                      >
                        {ATTENDANCE_META[status].short}
                      </button>
                    );
                  })}
                </div>
              </Card>
            ))}
            {!students.length ? <Card className="md:col-span-2"><EmptyState icon={Users} title="No enrolled students" description="Students enrolled in this subject's semester will appear here." /></Card> : null}
          </div>
          {error ? <Alert tone="red" title="Attendance not saved">{error}</Alert> : null}
          <div className="flex flex-wrap justify-between gap-2">
            <p className="text-[10px] text-muted">Present {counts.present} · Absent {counts.absent} · Late {counts.late} · OD {counts.od} · Leave {counts.leave}</p>
            <Button icon={ClipboardCheck} disabled={!subject || !!existing || !students.length} onClick={() => setConfirmOpen(true)}>Submit attendance</Button>
          </div>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm attendance submission"
        description="Verify the class context before saving. Attendance records are auditable."
        size="sm"
        footer={<><Button variant="secondary" onClick={() => setConfirmOpen(false)}>Go back</Button><Button icon={CheckCircle2} onClick={submit}>Confirm & save</Button></>}
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-elevated p-3 text-[11px]">
            <p className="font-bold text-ink">{subject?.code} · {subject?.name}</p>
            <p className="mt-0.5 text-muted">{formatDate(date)} · Hour {hour} · Semester {semester} · {academicYear}</p>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {STATUS_ORDER.map((status) => (
              <div key={status} className="rounded-lg border border-line p-2">
                <p className="text-base font-extrabold" style={{ color: ATTENDANCE_META[status].hex }}>{counts[status]}</p>
                <p className="text-[8px] text-muted uppercase">{ATTENDANCE_META[status].short}</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] leading-relaxed text-muted">OD and leave are recorded but not counted as present under current institution rules. Submitting stores the staff member, subject, date and hour with every student record.</p>
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------- attendance history */

export function AttendanceHistoryPage() {
  const { db, user, correctAttendance } = useApp();
  const toast = useToast();
  const staffId = user?.id ?? "";
  const subjects = staffSubjects(db, staffId);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [correcting, setCorrecting] = useState<AttendanceSession | null>(null);
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});

  const sessions = db.attendanceSessions
    .filter((s) => staffId ? s.staffProfileId === staffId : true)
    .filter((s) => subjectFilter === "all" || s.subjectId === subjectFilter)
    .sort((a, b) => `${b.date}${b.hour}`.localeCompare(`${a.date}${a.hour}`));

  const openCorrection = (session: AttendanceSession) => {
    const records = db.attendanceRecords.filter((r) => r.sessionId === session.id);
    const next: Record<string, AttendanceStatus> = {};
    records.forEach((record) => { next[record.studentId] = record.status; });
    setDraft(next);
    setCorrecting(session);
  };

  const correctionStudents = correcting
    ? db.attendanceRecords.filter((r) => r.sessionId === correcting.id).map((r) => db.students.find((s) => s.id === r.studentId)).filter((s): s is NonNullable<typeof s> => !!s)
    : [];

  const columns: DataColumn<AttendanceSession>[] = [
    { key: "date", header: "Date", render: (s) => <div><p className="text-[11px] font-semibold text-ink">{formatDate(s.date)}</p><p className="text-[9.5px] text-muted">{new Date(s.date).toLocaleDateString("en-IN", { weekday: "long" })}</p></div>, sortValue: (s) => s.date },
    { key: "subject", header: "Subject", render: (s) => { const subject = db.subjects.find((x) => x.id === s.subjectId); return <div><p className="font-mono text-[10px] font-bold text-royal">{subject?.code}</p><p className="max-w-[160px] truncate text-[10px] text-muted">{subject?.name}</p></div>; }, sortValue: (s) => db.subjects.find((x) => x.id === s.subjectId)?.code ?? "" },
    { key: "hour", header: "Hour", render: (s) => <Badge tone="slate">H{s.hour}</Badge> },
    { key: "attendance", header: "Present / class", render: (s) => { const records = db.attendanceRecords.filter((r) => r.sessionId === s.id); const present = records.filter((r) => r.status === "present" || (r.status === "late" && db.settings.lateCountsPresent)).length; return <span className="text-[11px] text-muted"><span className="font-bold text-ink">{present}</span> / {records.length}</span>; } },
    { key: "status", header: "Status", render: (s) => s.correctedAt ? <Badge tone="amber" dot>Corrected</Badge> : <Badge tone="green" dot>Submitted</Badge> },
    { key: "submitted", header: "Recorded", render: (s) => <span className="text-[10px] text-muted" title={formatDateTime(s.submittedAt)}>{relativeTime(s.submittedAt)}</span>, sortValue: (s) => s.submittedAt },
    { key: "actions", header: "", align: "right", render: (s) => <Button size="sm" variant="ghost" icon={Pencil} onClick={() => openCorrection(s)}>Correct</Button> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Attendance audit"
        title="Attendance history"
        description="Every session you submitted, with correction support. Corrections preserve the audit trail and record who changed what."
        meta={<Badge tone="blue">{sessions.length} sessions</Badge>}
        actions={
          <>
            <ExportCsvButton
              filename="git-attendance-history.csv"
              headers={["Date", "Subject", "Hour", "Present", "Absent", "Late", "OD", "Leave", "Status"]}
              rows={sessions.map((s) => {
                const records = db.attendanceRecords.filter((r) => r.sessionId === s.id);
                return [s.date, db.subjects.find((x) => x.id === s.subjectId)?.code ?? "", s.hour, records.filter((r) => r.status === "present").length, records.filter((r) => r.status === "absent").length, records.filter((r) => r.status === "late").length, records.filter((r) => r.status === "od").length, records.filter((r) => r.status === "leave").length, s.correctedAt ? "corrected" : "submitted"];
              })}
            />
            <PrintButton />
          </>
        }
      />
      <div className="mb-3"><AttendanceRulesLegend /></div>
      <DataTable
        data={sessions}
        columns={columns}
        rowKey={(s) => s.id}
        pageSize={9}
        searchText={(s) => `${s.date} ${db.subjects.find((x) => x.id === s.subjectId)?.code ?? ""}`}
        searchPlaceholder="Search by date or subject…"
        filters={<Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-9 w-[220px] text-[11.5px]"><option value="all">All allocated subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</Select>}
        emptyTitle="No attendance sessions"
        emptyDescription="Attendance you submit will appear here with full history."
      />

      <Modal
        open={!!correcting}
        onClose={() => setCorrecting(null)}
        title="Submit attendance correction"
        description={correcting ? `${formatDate(correcting.date)} · hour ${correcting.hour} · ${db.subjects.find((s) => s.id === correcting.subjectId)?.code}` : ""}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setCorrecting(null)}>Cancel</Button><Button icon={RotateCcw} onClick={async () => { if (!correcting) return; try { await correctAttendance(correcting.id, Object.entries(draft).map(([studentId, status]) => ({ studentId, status }))); toast({ title: "Correction saved", description: "Changes are visible immediately and recorded in the audit log.", tone: "success" }); setCorrecting(null); } catch (error) { toast({ title: "Correction failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" }); } }}>Save correction</Button></>}
      >
        <div className="space-y-2">
          <Alert tone="amber" title="Corrections are audited" icon={AlertTriangle}>
            Each changed record stores the correcting staff member and timestamp. Students see the corrected value immediately.
          </Alert>
          <div className="max-h-[42vh] space-y-1.5 overflow-y-auto pr-1">
            {correctionStudents.map((student) => (
              <div key={student.id} className="flex items-center gap-2 rounded-lg border border-line p-2">
                <Avatar name={student.fullName} tone="royal" size="xs" />
                <div className="min-w-0 flex-1"><p className="truncate text-[10.5px] font-semibold text-ink">{student.fullName}</p><p className="font-mono text-[9px] text-muted">{student.rollNumber}</p></div>
                <Select value={draft[student.id] ?? "present"} onChange={(e) => setDraft((prev) => ({ ...prev, [student.id]: e.target.value as AttendanceStatus }))} className="h-7 w-[102px] text-[10px]">
                  {STATUS_ORDER.map((status) => <option key={status} value={status}>{ATTENDANCE_META[status].label}</option>)}
                </Select>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((hour) => (
          <Card key={hour} className="flex items-center gap-2.5 p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-muted"><Clock className="h-4 w-4" /></span>
            <div><p className="text-[11px] font-semibold text-ink">Hour {hour} completion</p><p className="text-[9.5px] text-muted">{sessions.filter((s) => s.hour === hour).length} sessions recorded</p></div>
          </Card>
        ))}
      </div>
    </div>
  );
}
