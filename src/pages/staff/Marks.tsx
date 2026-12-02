import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Award,
  CheckCircle2,
  ClipboardList,
  FileDown,
  Plus,
  Save,
  Send,
  ShieldCheck,
  TrendingUp,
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
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Progress,
  SectionCard,
  Select,
  StatCard,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton, PrintButton } from "@/components/shared";
import { assessmentSchema, type AssessmentInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import { enrolledStudents, staffSubjects, subjectStaff } from "@/lib/selectors";
import { formatDate, gradeFor, pct } from "@/lib/utils";
import type { Assessment, AssessmentType } from "@/types";

const assessmentTypes: AssessmentType[] = [
  "Internal Assessment",
  "Assignment",
  "Model Examination",
  "Practical Examination",
  "Unit Test",
  "Other",
];

/* ------------------------------------------------------------- assessments */

export function AssessmentsPage() {
  const { db, user, createAssessment, publishAssessment } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const staffId = user?.id ?? "";
  const subjects = staffSubjects(db, staffId);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishTarget, setPublishTarget] = useState<Assessment | null>(null);

  const form = useForm<AssessmentInput>({
    resolver: formResolver<AssessmentInput>(assessmentSchema),
    defaultValues: {
      name: "", type: "Internal Assessment", subjectId: subjects[0]?.id ?? "", maxMarks: 30, passingMarks: 12,
      date: new Date().toISOString().slice(0, 10), academicYear: db.settings.currentAcademicYear,
      semester: subjects[0]?.semester ?? db.settings.currentSemester, publish: false,
    },
  });

  const assessments = db.assessments
    .filter((a) => subjects.some((s) => s.id === a.subjectId))
    .sort((a, b) => b.date.localeCompare(a.date));

  const submit = async (values: AssessmentInput) => {
    setError(null);
    try {
      await createAssessment(values);
      toast({
        title: "Assessment created",
        description: `${values.name} is ready for marks entry${values.publish ? " and was published to students." : " as a private draft."}`,
        tone: "success",
      });
      setOpen(false);
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create the assessment.");
    }
  };

  const columns: DataColumn<Assessment>[] = [
    { key: "name", header: "Assessment", render: (a) => { const subject = db.subjects.find((s) => s.id === a.subjectId); return <div><p className="text-[11.5px] font-bold text-ink">{a.name}</p><p className="text-[9.5px] text-muted">{subject?.code} · {a.type}</p></div>; }, sortValue: (a) => a.name },
    { key: "sem", header: "Semester", render: (a) => <Badge tone="slate">Sem {a.semester}</Badge>, sortValue: (a) => a.semester },
    { key: "marks", header: "Max / pass", render: (a) => <span className="text-[11px] text-muted">{a.maxMarks} / {a.passingMarks}</span> },
    { key: "date", header: "Date", render: (a) => <span className="text-[10.5px] whitespace-nowrap text-muted">{formatDate(a.date)}</span>, sortValue: (a) => a.date },
    { key: "entries", header: "Entries", render: (a) => { const subject = db.subjects.find((s) => s.id === a.subjectId); const enrolled = subject ? enrolledStudents(db, subject).length : 0; const entered = db.studentMarks.filter((m) => m.assessmentId === a.id).length; return <div className="min-w-[70px]"><p className="text-[10.5px] font-semibold text-ink">{entered} / {enrolled}</p><Progress value={enrolled ? (entered / enrolled) * 100 : 0} className="mt-1" tone={entered === enrolled ? "green" : "amber"} /></div>; } },
    { key: "status", header: "Status", render: (a) => <Badge tone={a.status === "published" ? "green" : "amber"} dot>{a.status}</Badge> },
    { key: "actions", header: "", align: "right", render: (a) => <div className="flex justify-end gap-1"><Button size="sm" variant="secondary" onClick={() => navigate(`/staff/marks?assessment=${a.id}`)}>Marks</Button>{a.status === "draft" ? <Button size="sm" variant="ghost" icon={Send} onClick={() => setPublishTarget(a)}>Publish</Button> : null}</div> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Assessment lifecycle"
        title="Assessments"
        description="Create assessments for your allocated subjects, record marks and publish results to enrolled students."
        meta={<><Badge tone="blue">{assessments.length} assessments</Badge><Badge tone="amber">{assessments.filter((a) => a.status === "draft").length} drafts</Badge></>}
        actions={
          <>
            <ExportCsvButton filename="git-assessments.csv" headers={["Assessment", "Subject", "Type", "Semester", "Max marks", "Passing", "Date", "Status"]} rows={assessments.map((a) => [a.name, db.subjects.find((s) => s.id === a.subjectId)?.code ?? "", a.type, a.semester, a.maxMarks, a.passingMarks, a.date, a.status])} />
            <Button icon={Plus} onClick={() => { setError(null); form.reset({ name: "", type: "Internal Assessment", subjectId: subjects[0]?.id ?? "", maxMarks: 30, passingMarks: 12, date: new Date().toISOString().slice(0, 10), academicYear: db.settings.currentAcademicYear, semester: subjects[0]?.semester ?? 5, publish: false }); setOpen(true); }} disabled={!subjects.length}>Create assessment</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assessments" value={assessments.length} sub="Across allocated subjects" icon={ClipboardList} tone="blue" />
        <StatCard label="Published" value={assessments.filter((a) => a.status === "published").length} sub="Visible to students" icon={CheckCircle2} tone="green" />
        <StatCard label="Drafts" value={assessments.filter((a) => a.status === "draft").length} sub="Private until published" icon={ShieldCheck} tone="amber" />
        <StatCard label="Marks entered" value={db.studentMarks.filter((m) => subjects.some((s) => s.id === m.subjectId)).length} sub="All assessments" icon={Award} tone="violet" />
      </div>
      <div className="mt-4">
        <DataTable
          data={assessments}
          columns={columns}
          rowKey={(a) => a.id}
          pageSize={8}
          searchText={(a) => `${a.name} ${a.type} ${db.subjects.find((s) => s.id === a.subjectId)?.code ?? ""}`}
          searchPlaceholder="Search assessment or subject…"
          emptyTitle="No assessments yet"
          emptyDescription={subjects.length ? "Create your first assessment to begin entering marks." : "You need an allocated subject before creating assessments."}
        />
      </div>
      <div className="mt-4"><Alert tone="blue" icon={ShieldCheck} title="Publication control">Draft assessments and their marks are visible only to you, your HOD and administrators. Publishing releases marks to enrolled students and cannot be undone from this workspace.</Alert></div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create assessment"
        description="Marks entry is validated against the maximum. Publishing immediately shares results with enrolled students."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={form.handleSubmit(submit)} icon={Save} loading={form.formState.isSubmitting}>Create assessment</Button></>}
      >
        <form onSubmit={form.handleSubmit(submit)} className="space-y-3.5" noValidate>
          {error ? <Alert tone="red" title="Unable to create">{error}</Alert> : null}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Assessment name" required error={form.formState.errors.name?.message} className="sm:col-span-2"><Input {...form.register("name")} placeholder="Internal Assessment II" /></Field>
            <Field label="Assessment type" required error={form.formState.errors.type?.message}><Select {...form.register("type")}>{assessmentTypes.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
            <Field label="Subject" required error={form.formState.errors.subjectId?.message}>
              <Select {...form.register("subjectId")} onChange={(e) => { form.setValue("subjectId", e.target.value); const subject = subjects.find((s) => s.id === e.target.value); if (subject) form.setValue("semester", subject.semester); }}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
              </Select>
            </Field>
            <Field label="Maximum marks" required error={form.formState.errors.maxMarks?.message}><Input {...form.register("maxMarks")} type="number" min={1} /></Field>
            <Field label="Passing marks" required error={form.formState.errors.passingMarks?.message}><Input {...form.register("passingMarks")} type="number" min={0} /></Field>
            <Field label="Assessment date" required error={form.formState.errors.date?.message}><Input {...form.register("date")} type="date" /></Field>
            <Field label="Semester" required error={form.formState.errors.semester?.message}><Select {...form.register("semester")}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}</Select></Field>
            <Field label="Academic year" required error={form.formState.errors.academicYear?.message} className="sm:col-span-2"><Select {...form.register("academicYear")}>{db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}</Select></Field>
          </div>
          <label className="flex items-start gap-2 rounded-xl border border-line bg-elevated p-3 text-[11px]">
            <input type="checkbox" {...form.register("publish")} className="mt-0.5 h-3.5 w-3.5 rounded border-line accent-royal" />
            <span><span className="block font-semibold text-ink">Publish immediately</span><span className="text-muted">Students will see this assessment once marks are saved. Leave unchecked to keep it private.</span></span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!publishTarget}
        onClose={() => setPublishTarget(null)}
        onConfirm={async () => {
          if (!publishTarget) return;
          try {
            await publishAssessment(publishTarget.id);
            toast({ title: "Assessment published", description: "Enrolled students can now view their marks.", tone: "success" });
          } catch (error) {
            toast({ title: "Publish failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
          }
        }}
        title="Publish assessment marks?"
        message="Enrolled students will immediately be able to view this assessment and their scores. Draft marks become read-only results for students."
        confirmLabel="Publish results"
      />
    </div>
  );
}

/* -------------------------------------------------------------- marks entry */

export function MarksEntryPage() {
  const { db, user, saveMarks, publishAssessment } = useApp();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const staffId = user?.id ?? "";
  const subjects = staffSubjects(db, staffId);
  const assessments = db.assessments
    .filter((a) => subjects.some((s) => s.id === a.subjectId))
    .sort((a, b) => b.date.localeCompare(a.date));
  const [selectedId, setSelectedId] = useState(params.get("assessment") ?? assessments[0]?.id ?? "");
  const assessment = assessments.find((a) => a.id === selectedId);
  const subject = assessment ? db.subjects.find((s) => s.id === assessment.subjectId) : undefined;
  const students = useMemo(() => (subject ? enrolledStudents(db, subject) : []), [db, subject]);
  const [entries, setEntries] = useState<Record<string, { marks: string; absent: boolean }>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);

  useEffect(() => {
    if (!assessment) return;
    const next: Record<string, { marks: string; absent: boolean }> = {};
    students.forEach((student) => {
      const existing = db.studentMarks.find((m) => m.assessmentId === assessment.id && m.studentId === student.id);
      next[student.id] = { marks: existing?.marks !== null && existing?.marks !== undefined ? String(existing.marks) : "", absent: existing?.absent ?? false };
    });
    setEntries(next);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment?.id, students.length]);

  const stats = (() => {
    if (!assessment) return { entered: 0, absent: 0, average: 0, highest: 0, passed: 0, attempts: 0 };
    const rows = students.map((s) => entries[s.id]).filter(Boolean);
    const present = rows.filter((r) => !r.absent && r.marks !== "");
    const values = present.map((r) => Number(r.marks)).filter((n) => !Number.isNaN(n));
    const average = values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0;
    return {
      entered: rows.filter((r) => r.absent || r.marks !== "").length,
      absent: rows.filter((r) => r.absent).length,
      average,
      highest: values.length ? Math.max(...values) : 0,
      passed: values.filter((v) => v >= assessment.passingMarks).length,
      attempts: values.length,
    };
  })();

  const save = async (): Promise<boolean> => {
    if (!assessment) return false;
    setError(null);
    const payload: { studentId: string; marks: number | null; absent: boolean }[] = [];
    for (const student of students) {
      const entry = entries[student.id];
      if (!entry) continue;
      if (entry.absent) { payload.push({ studentId: student.id, marks: null, absent: true }); continue; }
      if (entry.marks === "") continue;
      const numeric = Number(entry.marks);
      if (Number.isNaN(numeric) || numeric < 0 || numeric > assessment.maxMarks) {
        setError(`Invalid marks for ${student.fullName}. Enter a value between 0 and ${assessment.maxMarks}.`);
        return false;
      }
      payload.push({ studentId: student.id, marks: numeric, absent: false });
    }
    if (!payload.length) { setError("Enter marks or mark at least one student absent before saving."); return false; }
    try {
      await saveMarks(assessment.id, payload);
      toast({ title: "Marks saved", description: `${payload.length} records saved for ${assessment.name}. Duplicate rows update the existing entry with an audit trail.`, tone: "success" });
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save marks.");
      return false;
    }
  };

  if (!subjects.length) {
    return <EmptyState icon={ShieldCheck} title="No subjects allocated" description="Marks entry is limited to your actively allocated subjects." className="rounded-2xl border border-line bg-card" />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Academic records"
        title="Marks entry"
        description="Record marks for enrolled students. Values are validated against the assessment maximum; absent students are stored explicitly."
        meta={assessment ? <><Badge tone="blue">{assessment.type}</Badge><Badge tone={assessment.status === "published" ? "green" : "amber"} dot>{assessment.status}</Badge></> : undefined}
        actions={
          <>
            {assessment && assessment.status === "draft" ? (
              <Button variant="secondary" icon={Send} onClick={async () => { if (await save()) setConfirmPublish(true); }}>Save & publish</Button>
            ) : null}
            <Button icon={Save} onClick={save} disabled={!assessment}>Save marks</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Maximum marks" value={assessment?.maxMarks ?? "—"} sub={`Passing ${assessment?.passingMarks ?? "—"}`} icon={Award} tone="blue" />
        <StatCard label="Entries" value={`${stats.entered}/${students.length}`} sub={`${stats.absent} marked absent`} icon={Users} tone="violet" />
        <StatCard label="Class average" value={stats.average ? `${stats.average} (${pct(stats.average, assessment?.maxMarks ?? 1)}%)` : "—"} sub="Present students" icon={TrendingUp} tone="teal" />
        <StatCard label="Passing" value={stats.attempts ? `${stats.passed}/${stats.attempts}` : "—"} sub={assessment ? `Grade band ${gradeFor(pct(stats.average, assessment.maxMarks), db.settings.gradeBands)}` : "Select assessment"} icon={CheckCircle2} tone="green" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-4">
        <SectionCard title="Assessment context" description="Choose from your allocated assessments.">
          <div className="space-y-3">
            <Field label="Assessment" required>
              <Select value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setParams({ assessment: e.target.value }); }}>
                {assessments.map((a) => <option key={a.id} value={a.id}>{a.name} · {db.subjects.find((s) => s.id === a.subjectId)?.code}</option>)}
                {!assessments.length ? <option value="">No assessments</option> : null}
              </Select>
            </Field>
            {assessment && subject ? (
              <div className="space-y-2 rounded-xl border border-line bg-elevated p-2.5 text-[10.5px]">
                <p className="font-semibold text-ink">{subject.code} · {subject.name}</p>
                <div className="flex justify-between text-muted"><span>Semester</span><span className="font-semibold text-ink">{assessment.semester}</span></div>
                <div className="flex justify-between text-muted"><span>Academic year</span><span className="font-semibold text-ink">{assessment.academicYear}</span></div>
                <div className="flex justify-between text-muted"><span>Assessment date</span><span className="font-semibold text-ink">{formatDate(assessment.date)}</span></div>
                <div className="flex justify-between text-muted"><span>Faculty</span><span className="max-w-[110px] truncate font-semibold text-ink">{subjectStaff(db, subject.id)?.profile?.fullName}</span></div>
                <div className="flex justify-between text-muted"><span>Enrolled</span><span className="font-semibold text-ink">{students.length} students</span></div>
              </div>
            ) : null}
            {error ? <Alert tone="red" title="Marks not saved">{error}</Alert> : null}
            <div className="rounded-lg border border-line p-2.5 text-[9.5px] leading-relaxed text-muted">
              <p className="mb-1 flex items-center gap-1 font-bold text-ink"><FileDown className="h-3 w-3" /> Mark modification history</p>
              Each entry stores the faculty member and timestamp. Re-saving a student's marks updates the record instead of creating a duplicate.
            </div>
          </div>
        </SectionCard>

        <div className="xl:col-span-3">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3">
              <div><p className="text-[12px] font-bold text-ink">{assessment?.name ?? "Select an assessment"}</p><p className="text-[10px] text-muted">{assessment ? `${students.length} enrolled · max ${assessment.maxMarks} marks` : "No assessment selected"}</p></div>
              <div className="flex gap-2">
                <ExportCsvButton
                  filename="git-marksheet.csv"
                  headers={["Roll", "Student", "Marks", "Max", "Percentage", "Result"]}
                  rows={students.map((s) => { const entry = entries[s.id]; const value = entry?.absent ? 0 : Number(entry?.marks ?? 0); return [s.rollNumber, s.fullName, entry?.absent ? "Absent" : entry?.marks || "", assessment?.maxMarks ?? 0, entry?.marks ? pct(value, assessment?.maxMarks ?? 1) : "", entry?.marks && value >= (assessment?.passingMarks ?? 0) ? "Pass" : entry?.marks ? "Fail" : "—"]; })}
                  label="Marksheet"
                />
                <PrintButton label="Print" />
              </div>
            </div>
            <div className="scroll-thin max-h-[520px] overflow-auto">
              <table className="w-full min-w-[520px]">
                <thead className="sticky top-0 z-10"><tr className="bg-elevated text-left">{["#", "Student", "Marks", "Absent", "Percentage"].map((h) => <th key={h} className="border-b border-line px-3 py-2.5 text-[10px] font-bold tracking-wide text-muted uppercase">{h}</th>)}</tr></thead>
                <tbody>
                  {students.map((student, index) => {
                    const entry = entries[student.id] ?? { marks: "", absent: false };
                    const numeric = Number(entry.marks);
                    const invalid = !entry.absent && entry.marks !== "" && (Number.isNaN(numeric) || numeric < 0 || numeric > (assessment?.maxMarks ?? 0));
                    return (
                      <tr key={student.id} className="border-b border-line/60">
                        <td className="px-3 py-2 text-[10px] text-muted">{String(index + 1).padStart(2, "0")}</td>
                        <td className="px-3 py-2"><div className="flex items-center gap-2"><Avatar name={student.fullName} tone="sky" size="xs" /><div><p className="text-[11px] font-semibold text-ink">{student.fullName}</p><p className="font-mono text-[9px] text-muted">{student.rollNumber}</p></div></div></td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            max={assessment?.maxMarks}
                            disabled={entry.absent}
                            value={entry.marks}
                            onChange={(e) => setEntries((prev) => ({ ...prev, [student.id]: { ...entry, marks: e.target.value } }))}
                            placeholder={`0–${assessment?.maxMarks ?? 0}`}
                            className={`h-8 w-20 rounded-lg border bg-card px-2 text-[11px] font-semibold text-ink outline-none focus:ring-4 disabled:bg-elevated disabled:text-muted ${invalid ? "border-red-400 focus:border-red-500 focus:ring-red-100" : "border-line focus:border-royal focus:ring-royal/10"}`}
                          />
                          {invalid ? <span className="ml-1 text-[9px] font-semibold text-red-500">0–{assessment?.maxMarks}</span> : null}
                        </td>
                        <td className="px-3 py-2">
                          <button onClick={() => setEntries((prev) => ({ ...prev, [student.id]: { marks: "", absent: !entry.absent } }))} className={`rounded-md border px-2 py-1 text-[9.5px] font-bold transition ${entry.absent ? "border-red-500 bg-red-500 text-white" : "border-line bg-card text-muted hover:text-ink"}`}>ABSENT</button>
                        </td>
                        <td className="px-3 py-2 text-[10.5px] text-muted">{entry.absent ? "—" : entry.marks !== "" && !Number.isNaN(numeric) && assessment?.maxMarks ? `${pct(numeric, assessment.maxMarks)}%` : "—"}</td>
                      </tr>
                    );
                  })}
                  {!students.length ? <tr><td colSpan={5}><EmptyState icon={Users} title="No enrolled students" description="Enrolment for this subject and semester is required before marks entry." /></td></tr> : null}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
              <p className="text-[10px] text-muted">Marks must be 0–{assessment?.maxMarks ?? 0}. Absent entries are excluded from averages.</p>
              <Button icon={Save} onClick={save} disabled={!assessment}>Save {stats.entered ? `${stats.entered} entries` : "marks"}</Button>
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
        onConfirm={async () => {
          if (!assessment) return;
          try {
            await publishAssessment(assessment.id);
            toast({ title: "Assessment published", description: "Students can now view their results.", tone: "success" });
          } catch (error) {
            toast({ title: "Publish failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
          }
        }}
        title="Publish these marks?"
        message="Results become visible to enrolled students. Confirm that all entries are accurate — corrections remain auditable."
        confirmLabel="Publish results"
      />
    </div>
  );
}
