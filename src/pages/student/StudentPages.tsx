import { useState } from "react";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  NotebookPen,
  Paperclip,
  Phone,
  Search,
  ShieldCheck,
  Upload,
  UserRound,
  XCircle,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/providers";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Progress,
  ProgressRing,
  SectionCard,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui";
import { ExportCsvButton, PrintButton, AttendanceRulesLegend, AttendanceRulesLegend as Rules } from "@/components/shared";
import { AreaTrend, HorizontalBars } from "@/components/charts";
import {
  deptName,
  monthlyAttendance,
  overallPerformance,
  studentAssignments,
  studentMaterials,
  studentSubjectAttendance,
  subjectById,
  subjectStaff,
  submissionFor,
} from "@/lib/selectors";
import {
  ATTENDANCE_META,
  downloadStudyFile,
  formatDate,
  filesize,
  gradeFor,
  pct,
  relativeTime,
} from "@/lib/utils";
import type { AttendanceStatus } from "@/types";

function EmptyStudent() {
  return <EmptyState icon={GraduationCap} title="Student record unavailable" description="Your portal is not linked to an active student record. Contact the academic office." />;
}

/* -------------------------------------------------------------- attendance */

export function MyAttendancePage() {
  const { db, student } = useApp();
  const [subjectFilter, setSubjectFilter] = useState("all");
  if (!student) return <EmptyStudent />;
  const subjects = studentSubjectAttendance(db, student);
  const monthly = monthlyAttendance(db, student.id);
  const records = db.attendanceRecords
    .filter((record) => record.studentId === student.id)
    .map((record) => ({ record, session: db.attendanceSessions.find((s) => s.id === record.sessionId) }))
    .filter((row) => row.session && (subjectFilter === "all" || row.record.subjectId === subjectFilter))
    .sort((a, b) => (b.session!.date ?? "").localeCompare(a.session!.date ?? ""));
  const totals = subjects.reduce((acc, s) => ({ attended: acc.attended + s.attended, held: acc.held + s.held }), { attended: 0, held: 0 });
  const percentage = totals.held ? Math.round((totals.attended / totals.held) * 1000) / 10 : 0;

  return (
    <div>
      <PageHeader
        eyebrow="My academics"
        title="My attendance"
        description="Read-only view of your attendance. Percentages follow institution counting rules; OD and leave are not silently treated as present."
        meta={<><Badge tone="blue">{student.rollNumber}</Badge><Badge tone={percentage >= db.settings.minAttendance ? "green" : "amber"} dot>{percentage}% overall</Badge></>}
        actions={
          <>
            <ExportCsvButton filename={`attendance-${student.rollNumber}.csv`} headers={["Date", "Hour", "Subject", "Status"]} rows={records.map(({ record, session }) => [session!.date, session!.hour, subjectById(db, record.subjectId)?.code ?? "", record.status])} />
            <PrintButton label="Print" />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Overall attendance" value={`${percentage}%`} sub={`${totals.attended} of ${totals.held} hours`} icon={ClipboardCheck} tone="blue" />
        <StatCard label="Present hours" value={records.filter(({ record }) => record.status === "present").length} sub="Counted as present" icon={CheckCircle2} tone="green" />
        <StatCard label="Absent hours" value={records.filter(({ record }) => record.status === "absent").length} sub="Not counted" icon={XCircle} tone="amber" />
        <StatCard label="OD / Leave" value={`${records.filter(({ record }) => record.status === "od").length} / ${records.filter(({ record }) => record.status === "leave").length}`} sub={db.settings.odCountsPresent || db.settings.leaveCountsPresent ? "Partially counted" : "Not counted as present"} icon={CalendarClock} tone="violet" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Monthly attendance summary" description="Your recorded attendance percentage by month.">
          <AreaTrend data={monthly} height={235} />
          <div className="mt-3 border-t border-line pt-3"><AttendanceRulesLegend /></div>
        </SectionCard>
        <Card className="flex flex-col items-center justify-center p-5">
          <ProgressRing value={percentage} size={148} stroke={12} label={`${percentage}%`} sublabel="Attendance" />
          <p className="mt-3 text-[11.5px] font-bold text-ink">{percentage >= db.settings.minAttendance ? "Meeting requirements" : "Below institutional minimum"}</p>
          <p className="mt-0.5 text-center text-[10px] leading-relaxed text-muted">Minimum requirement is {db.settings.minAttendance}%. Speak to your faculty early if you need support.</p>
          <div className="mt-3 grid w-full grid-cols-3 gap-1.5 text-center">
            {(["present", "absent", "late"] as AttendanceStatus[]).map((status) => (
              <div key={status} className="rounded-lg bg-elevated p-2"><p className="text-sm font-extrabold" style={{ color: ATTENDANCE_META[status].hex }}>{records.filter(({ record }) => record.status === status).length}</p><p className="text-[8px] text-muted uppercase">{ATTENDANCE_META[status].label}</p></div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <SectionCard title="Subject-wise attendance" description="Hours counted per subject.">
          <div className="space-y-3">
            {subjects.map((subject) => (
              <div key={subject.id} className="rounded-xl border border-line p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><p className="truncate text-[11px] font-bold text-ink">{subject.code} · {subject.name}</p><p className="text-[9.5px] text-muted">{subject.staffName} · {subject.attended}/{subject.held} hours</p></div>
                  <Badge tone={subject.percentage >= db.settings.minAttendance ? "green" : "amber"}>{subject.held ? `${subject.percentage}%` : "No data"}</Badge>
                </div>
                <Progress value={subject.percentage} className="mt-2" tone={subject.percentage >= db.settings.minAttendance ? "green" : "amber"} />
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Daily attendance history" description="Most recent recorded classes." noPadding action={<Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-8 w-[160px] text-[11px]"><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}</Select>}>
          <div className="scroll-thin max-h-[360px] overflow-y-auto">
            {records.slice(0, 30).map(({ record, session }) => {
              const meta = ATTENDANCE_META[record.status];
              const subject = subjectById(db, record.subjectId);
              return (
                <div key={record.id} className="flex items-center gap-2 border-b border-line/60 px-4 py-2 last:border-0">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: meta.hex }} />
                  <div className="min-w-0 flex-1"><p className="truncate text-[10.5px] font-semibold text-ink">{subject?.code} · {subject?.name}</p><p className="text-[9px] text-muted">{formatDate(session!.date)} · hour {session!.hour}</p></div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>
              );
            })}
            {!records.length ? <p className="px-4 py-8 text-center text-[11px] text-muted">No attendance records yet.</p> : null}
          </div>
        </SectionCard>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[9.5px] text-muted"><Lock className="h-3 w-3" /> Attendance is read-only for students. Corrections must be requested from your faculty or department office.</div>
    </div>
  );
}

/* ------------------------------------------------------------------- marks */

export function MyMarksPage() {
  const { db, student } = useApp();
  if (!student) return <EmptyStudent />;
  const performance = overallPerformance(db, student.id);
  const subjects = studentSubjectAttendance(db, student);
  const grade = gradeFor(performance.percentage, db.settings.gradeBands);
  const rows = performance.rows.flatMap((row) =>
    db.assessments
      .filter((a) => a.subjectId === row.subject.id && a.status === "published")
      .map((assessment) => {
        const mark = db.studentMarks.find((m) => m.assessmentId === assessment.id && m.studentId === student.id);
        return { assessment, mark, subject: row.subject };
      })
  ).sort((a, b) => b.assessment.date.localeCompare(a.assessment.date));

  return (
    <div>
      <PageHeader
        eyebrow="My academics"
        title="My marks"
        description="Published internal assessments, assignments, model and practical examination results. Your record is read-only."
        meta={<><Badge tone="blue">{student.rollNumber}</Badge><Badge tone="violet">Grade {grade}</Badge></>}
        actions={<><ExportCsvButton filename={`marks-${student.rollNumber}.csv`} headers={["Subject", "Assessment", "Type", "Max", "Marks", "Percentage", "Result"]} rows={rows.map(({ assessment, mark, subject }) => [subject.code, assessment.name, assessment.type, assessment.maxMarks, mark?.absent ? "Absent" : mark?.marks ?? "", mark?.marks ? pct(mark.marks, assessment.maxMarks) : "", mark?.absent ? "Absent" : mark?.marks && mark.marks >= assessment.passingMarks ? "Pass" : "Fail"])} /><PrintButton /></>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Overall performance" value={performance.maximum ? `${performance.percentage}%` : "—"} sub={`${performance.obtained} of ${performance.maximum} marks`} icon={Award} tone="blue" />
        <StatCard label="Grade band" value={grade} sub="Based on published results" icon={GraduationCap} tone="violet" />
        <StatCard label="Assessments" value={rows.length} sub="Published results" icon={NotebookPen} tone="teal" />
        <StatCard label="Subjects" value={subjects.length} sub={`Semester ${student.semester}`} icon={BookOpen} tone="amber" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="flex flex-col items-center justify-center p-5 xl:col-span-1">
          <ProgressRing value={performance.percentage} size={150} stroke={12} label={performance.maximum ? `${performance.percentage}%` : "—"} sublabel="Published marks" />
          <p className="mt-3 text-[11.5px] font-bold text-ink">Grade {grade}</p>
          <p className="mt-0.5 text-center text-[10px] text-muted">Institution grading bands are applied to all published assessment marks.</p>
          <div className="mt-3 w-full space-y-1.5">
            {subjects.map((subject) => {
              const row = performance.rows.find((r) => r.subject.id === subject.id);
              return (
                <div key={subject.id} className="flex items-center justify-between text-[10px]"><span className="text-muted">{subject.code}</span><span className="font-semibold text-ink">{row?.maximum ? `${row.percentage}%` : "Pending"}</span></div>
              );
            })}
          </div>
        </Card>
        <SectionCard className="xl:col-span-2" title="Subject-wise performance" description="Marks obtained in published assessments.">
          <HorizontalBars data={performance.rows.map((r) => ({ label: r.subject.code, value: r.percentage }))} height={Math.max(170, performance.rows.length * 34)} />
          <div className="mt-2 space-y-2">
            {performance.rows.map((row) => (
              <div key={row.subject.id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-2.5 py-2 text-[10.5px]">
                <span className="min-w-0 truncate font-semibold text-ink">{row.subject.code} · {row.subject.name}</span>
                <span className="shrink-0 text-muted">{row.obtained}/{row.maximum} · <span className="font-bold text-ink">{row.maximum ? `${row.percentage}%` : "No data"}</span></span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
      <div className="mt-4">
        <SectionCard title="Assessment results" description="Only assessments published by your faculty appear here." noPadding>
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead><tr className="bg-elevated/60 text-left">{["Assessment", "Subject", "Type", "Marks", "Percentage", "Result", "Date"].map((h) => <th key={h} className="px-4 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(({ assessment, mark, subject }) => {
                  const absent = mark?.absent ?? false;
                  const percent = !absent && mark?.marks !== null && mark?.marks !== undefined ? pct(mark.marks, assessment.maxMarks) : 0;
                  const passed = !absent && mark?.marks !== null && mark?.marks !== undefined ? mark.marks >= assessment.passingMarks : false;
                  return (
                    <tr key={`${assessment.id}-${subject.id}`} className="border-t border-line/70">
                      <td className="px-4 py-2.5"><p className="text-[11px] font-semibold text-ink">{assessment.name}</p><p className="text-[9px] text-muted">max {assessment.maxMarks} · pass {assessment.passingMarks}</p></td>
                      <td className="px-4 py-2.5"><Badge tone="slate">{subject.code}</Badge></td>
                      <td className="px-4 py-2.5 text-[10px] text-muted">{assessment.type}</td>
                      <td className="px-4 py-2.5 text-[11px] font-semibold text-ink">{absent || mark?.marks === undefined || mark?.marks === null ? "Absent" : mark.marks}</td>
                      <td className="px-4 py-2.5 text-[10.5px] text-muted">{absent || mark?.marks === null || mark?.marks === undefined ? "—" : `${percent}%`}</td>
                      <td className="px-4 py-2.5">{mark ? <Badge tone={absent ? "red" : passed ? "green" : "amber"} dot>{absent ? "Absent" : passed ? "Pass" : "Re-attempt"}</Badge> : <span className="text-[10px] text-muted">Not entered</span>}</td>
                      <td className="px-4 py-2.5 text-[10px] text-muted">{formatDate(assessment.date)}</td>
                    </tr>
                  );
                })}
                {!rows.length ? <tr><td colSpan={7}><EmptyState icon={Award} title="No published results" description="Published marks will appear here after your faculty completes assessment entry." /></td></tr> : null}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
      <div className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-elevated p-3 text-[10px] leading-relaxed text-muted"><Lock className="mt-0.5 h-3 w-3 shrink-0" /> Marks are read-only. If you believe a result is incorrect, contact the subject faculty or your HOD. All mark modifications are recorded in the audit log.</div>
    </div>
  );
}

/* ------------------------------------------------------------- assignments */

export function MyAssignmentsPage() {
  const { db, student, submitAssignment } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<"all" | "pending" | "submitted">("all");
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  if (!student) return <EmptyStudent />;
  const assignments = studentAssignments(db, student);
  const withStatus = assignments.map((assignment) => ({ assignment, submission: submissionFor(db, assignment.id, student.id) }));
  const filtered = withStatus.filter(({ submission }) => tab === "all" || (tab === "pending" ? !submission?.submittedAt : !!submission?.submittedAt));
  const overdue = withStatus.filter(({ assignment, submission }) => !submission?.submittedAt && assignment.status === "open" && new Date(assignment.dueDate) < new Date());

  return (
    <div>
      <PageHeader
        eyebrow="Coursework"
        title="My assignments"
        description="Assignment briefs, attached documents and deadlines for your enrolled subjects. Submit your work before the deadline."
        meta={<><Badge tone="blue">{assignments.length} assignments</Badge><Badge tone="amber">{withStatus.filter(({ submission }) => !submission?.submittedAt).length} pending</Badge>{overdue.length ? <Badge tone="red" dot>{overdue.length} overdue</Badge> : null}</>}
      />
      <div className="mb-4 flex gap-1 rounded-xl border border-line bg-elevated p-1 sm:w-fit">
        {(["all", "pending", "submitted"] as const).map((value) => (
          <button key={value} onClick={() => setTab(value)} className={`rounded-lg px-3 py-1.5 text-[11.5px] font-semibold capitalize transition ${tab === value ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{value}</button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {filtered.map(({ assignment, submission }) => {
          const subject = subjectById(db, assignment.subjectId);
          const isSubmitted = !!submission?.submittedAt;
          const isOverdue = !isSubmitted && assignment.status === "open" && new Date(assignment.dueDate) < new Date();
          return (
            <Card key={assignment.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-ink">{assignment.title}</p>
                  <p className="mt-0.5 text-[10px] text-muted">{subject?.code} · {subject?.name} · {subjectStaff(db, assignment.subjectId)?.profile?.fullName}</p>
                </div>
                <Badge tone={isSubmitted ? "green" : isOverdue ? "red" : assignment.status === "closed" ? "slate" : "amber"} dot>{isSubmitted ? submission?.status : isOverdue ? "Overdue" : assignment.status === "closed" ? "Closed" : "Pending"}</Badge>
              </div>
              <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-muted">{assignment.description}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-lg bg-elevated p-2"><p className="text-[11px] font-bold text-ink">{formatDate(assignment.dueDate)}</p><p className="text-[8px] text-muted uppercase">Due</p></div>
                <div className="rounded-lg bg-elevated p-2"><p className="text-[11px] font-bold text-ink">{assignment.maxMarks}</p><p className="text-[8px] text-muted uppercase">Marks</p></div>
                <div className="rounded-lg bg-elevated p-2"><p className="text-[11px] font-bold text-ink">{submission?.marks ?? "—"}</p><p className="text-[8px] text-muted uppercase">Score</p></div>
              </div>
              {assignment.attachmentName ? (
                <button onClick={() => downloadStudyFile(assignment.attachmentUrl ?? null, assignment.attachmentName ?? "brief.pdf", assignment.title, assignment.description)} className="mt-2 flex w-full items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-left text-[10px] font-medium text-ink transition hover:border-royal/30">
                  <Paperclip className="h-3 w-3 text-muted" /> {assignment.attachmentName} <Download className="ml-auto h-3 w-3 text-muted" />
                </button>
              ) : null}
              <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2.5">
                <span className="text-[9.5px] text-muted">{isSubmitted ? `Submitted ${relativeTime(submission!.submittedAt)}` : `Assigned ${formatDate(assignment.assignedDate)}`}</span>
                {isSubmitted ? (
                  <Badge tone="green" dot>Submission recorded</Badge>
                ) : assignment.status === "open" ? (
                  <Button size="sm" icon={Upload} onClick={() => { setSubmitting(assignment.id); setNote(""); }}>Submit work</Button>
                ) : (
                  <span className="text-[9.5px] font-semibold text-muted">Submissions closed</span>
                )}
              </div>
            </Card>
          );
        })}
        {!filtered.length ? <Card className="col-span-full"><EmptyState icon={NotebookPen} title="Nothing here" description={tab === "pending" ? "You have no pending assignments." : "No assignments match this view."} /></Card> : null}
      </div>

      <Modal
        open={!!submitting}
        onClose={() => setSubmitting(null)}
        title="Submit assignment"
        description={assignments.find((a) => a.id === submitting)?.title}
        size="sm"
        footer={<><Button variant="secondary" onClick={() => setSubmitting(null)}>Cancel</Button><Button icon={Upload} onClick={async () => { if (!submitting) return; try { await submitAssignment(submitting, note); toast({ title: "Submission recorded", description: "Your faculty can now see that you submitted this assignment.", tone: "success" }); setSubmitting(null); } catch (error) { toast({ title: "Submission failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" }); } }}>Confirm submission</Button></>}
      >
        <div className="space-y-3">
          <Alert tone="blue" icon={ShieldCheck}>Only you can create or update your own submission record. Your note is shared with the assignment faculty.</Alert>
          <Field label="Submission note" hint="Summarise what you completed or add a repository/drive reference."><Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Completed all sections; code repository linked in the report." /></Field>
          <div className="rounded-lg border border-line bg-elevated p-2.5 text-[10px] text-muted">The in-app demonstration records submission status and your note. In production, private Storage attachments are uploaded to an authorized bucket path.</div>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------------------------------------------------------- materials */

export function MyMaterialsPage() {
  const { db, student } = useApp();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  if (!student) return <EmptyStudent />;
  const materials = studentMaterials(db, student).filter((material) => {
    if (subjectFilter !== "all" && material.subjectId !== subjectFilter) return false;
    if (search.trim() && !`${material.title} ${material.description}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });
  const subjects = studentSubjectAttendance(db, student);

  return (
    <div>
      <PageHeader
        eyebrow="Learning resources"
        title="Study materials"
        description="Notes and reference documents shared by your faculty. Only materials for your enrolled subjects are accessible."
        meta={<><Badge tone="blue">{materials.length} materials</Badge><Badge tone="slate">{subjects.length} subjects</Badge></>}
        actions={<ExportCsvButton filename={`materials-${student.rollNumber}.csv`} headers={["Title", "Subject", "Semester", "Uploaded", "File"]} rows={materials.map((m) => [m.title, subjectById(db, m.subjectId)?.code ?? "", m.semester, m.uploadDate, m.fileName])} label="Export list" />}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes…" className="h-9 w-full rounded-xl border border-line bg-card pl-9 text-[12px] text-ink outline-none focus:border-royal focus:ring-4 focus:ring-royal/10" />
        </div>
        <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-9 w-[200px] text-[11.5px]"><option value="all">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</Select>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {materials.map((material) => {
          const subject = subjectById(db, material.subjectId);
          return (
            <Card key={material.id} className="flex flex-col p-4">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300"><FileText className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><p className="text-[12px] leading-tight font-bold text-ink">{material.title}</p><p className="mt-0.5 text-[9.5px] text-muted">{subject?.code} · Semester {material.semester} · {formatDate(material.uploadDate)}</p></div>
              </div>
              <p className="mt-2 line-clamp-3 flex-1 text-[11px] leading-relaxed text-muted">{material.description}</p>
              <p className="mt-2 text-[9px] text-muted">Uploaded by {db.profiles.find((p) => p.id === material.uploadedBy)?.fullName ?? "Faculty"} · {filesize(material.fileSize)}</p>
              <Button size="sm" variant="secondary" icon={Download} className="mt-3" onClick={() => { downloadStudyFile(material.fileUrl, material.fileName, material.title, material.description); toast({ title: "Download started", description: material.fileName, tone: "info" }); }}>Download material</Button>
            </Card>
          );
        })}
        {!materials.length ? <Card className="col-span-full"><EmptyState icon={BookOpen} title="No materials found" description="Try another subject or search term. Your faculty uploads notes throughout the semester." /></Card> : null}
      </div>
      <div className="mt-4"><Alert tone="blue" icon={Lock} title="Protected downloads">Files are served through short-lived signed links issued only to students enrolled in the subject. Do not share download links outside your class.</Alert></div>
    </div>
  );
}

/* ------------------------------------------------------------------ profile */

export function MyProfilePage() {
  const { db, student } = useApp();
  if (!student) return <EmptyStudent />;
  const subjects = studentSubjectAttendance(db, student);
  const performance = overallPerformance(db, student.id);
  const attendance = subjects.reduce((acc, s) => ({ attended: acc.attended + s.attended, held: acc.held + s.held }), { attended: 0, held: 0 });
  const percentage = attendance.held ? Math.round((attendance.attended / attendance.held) * 1000) / 10 : 0;

  return (
    <div>
      <PageHeader eyebrow="My account" title="My profile" description="Your enrolled student record. Sensitive personal data is visible only to you and authorized institutional staff." />
      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Student record" description="Maintained by the academic office.">
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-elevated/60 p-4 sm:flex-row sm:items-center">
            <Avatar name={student.fullName} tone="royal" size="xl" />
            <div className="min-w-0">
              <p className="text-lg font-extrabold tracking-tight text-ink">{student.fullName}</p>
              <p className="font-mono text-[11px] font-semibold text-muted">{student.rollNumber}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5"><Badge tone="blue">{deptName(db, student.departmentId)}</Badge><Badge tone="slate">Semester {student.semester}</Badge><Badge tone="green" dot>{student.status}</Badge></div>
            </div>
            <div className="sm:ml-auto sm:text-right">
              <p className="text-[9px] font-bold tracking-wide text-muted uppercase">Academic year</p>
              <p className="font-semibold text-ink">{student.academicYear}</p>
              <p className="mt-1 text-[9px] font-bold tracking-wide text-muted uppercase">Batch</p>
              <p className="font-semibold text-ink">{student.batch}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {[
              { icon: UserRound, label: "Date of birth", value: formatDate(student.dob) },
              { icon: GraduationCap, label: "Course", value: student.course },
              { icon: Mail, label: "Email", value: student.email },
              { icon: Phone, label: "Mobile", value: student.phone },
              { icon: ClipboardCheck, label: "Admission number", value: student.admissionNumber },
              { icon: CalendarClock, label: "Admission date", value: formatDate(student.admissionDate) },
              { icon: MapPin, label: "Address", value: student.address },
              { icon: ShieldCheck, label: "Emergency contact", value: student.emergencyContact ?? "Not provided" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line p-2.5">
                <p className="flex items-center gap-1 text-[9px] font-bold tracking-wide text-muted uppercase"><item.icon className="h-3 w-3" /> {item.label}</p>
                <p className="mt-1 break-words text-[11px] font-semibold text-ink">{item.value}</p>
              </div>
            ))}
          </div>
        </SectionCard>
        <div className="space-y-4">
          <SectionCard title="Academic summary">
            <div className="flex flex-col items-center">
              <ProgressRing value={percentage} size={130} label={`${percentage}%`} sublabel="Attendance" />
              <div className="mt-3 grid w-full grid-cols-2 gap-2 text-center">
                <div className="rounded-lg border border-line p-2"><p className="text-[9px] text-muted uppercase">Grade</p><p className="text-base font-extrabold text-ink">{gradeFor(performance.percentage, db.settings.gradeBands)}</p></div>
                <div className="rounded-lg border border-line p-2"><p className="text-[9px] text-muted uppercase">Performance</p><p className="text-base font-extrabold text-ink">{performance.maximum ? `${performance.percentage}%` : "—"}</p></div>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Guardian details">
            <div className="space-y-2 text-[11px]">
              <div className="flex justify-between"><span className="text-muted">Guardian</span><span className="font-semibold text-ink">{student.guardianName}</span></div>
              <div className="flex justify-between"><span className="text-muted">Contact</span><span className="font-semibold text-ink">{student.guardianPhone}</span></div>
              <div className="flex justify-between"><span className="text-muted">Blood group</span><span className="font-semibold text-ink">{student.bloodGroup ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Status</span><Badge tone="green" dot>{student.status}</Badge></div>
            </div>
          </SectionCard>
          <div className="rounded-xl border border-line bg-elevated p-3 text-[10px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5 font-bold text-ink"><Lock className="h-3 w-3" /> Changes are controlled</p>
            <p className="mt-1">Students cannot edit their academic record. To correct personal details, contact the academic office.</p>
            <a href={`mailto:office@git.edu?subject=Profile%20correction%20request%20-%20${student.rollNumber}`} className="mt-2 inline-flex"><Button size="sm" variant="secondary" icon={Mail}>Request a correction</Button></a>
          </div>
        </div>
      </div>
      <div className="mt-4"><Rules /></div>
    </div>
  );
}
