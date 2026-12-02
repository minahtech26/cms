import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  CalendarClock,
  Download,
  FileText,
  FolderOpen,
  Library,
  NotebookPen,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/providers";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui";
import { assignmentSchema, materialSchema, type AssignmentInput, type MaterialInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import { enrolledStudents, staffSubjects } from "@/lib/selectors";
import { downloadStudyFile, filesize, formatDate, relativeTime } from "@/lib/utils";
import type { Assignment, StudyMaterial } from "@/types";

/* ------------------------------------------------------------------ notes */

export function NotesPage() {
  const { db, user, addMaterial, deleteMaterial } = useApp();
  const toast = useToast();
  const subjects = staffSubjects(db, user?.id ?? "");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<{ name: string; size: number; type: string; dataUrl: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudyMaterial | null>(null);

  const form = useForm<MaterialInput>({
    resolver: formResolver<MaterialInput>(materialSchema),
    defaultValues: { title: "", description: "", subjectId: subjects[0]?.id ?? "", semester: subjects[0]?.semester ?? 5, academicYear: db.settings.currentAcademicYear },
  });

  const materials = db.studyMaterials
    .filter((m) => subjects.some((s) => s.id === m.subjectId))
    .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));

  const onFile = (selected?: File) => {
    if (!selected) return;
    if (selected.size > 2_000_000) {
      toast({ title: "File too large", description: "Choose a PDF under 2 MB for this demonstration workspace.", tone: "warning" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setFile({ name: selected.name, size: selected.size, type: selected.type || "application/pdf", dataUrl: String(reader.result) });
    reader.readAsDataURL(selected);
  };

  const submit = async (values: MaterialInput) => {
    setError(null);
    const subject = subjects.find((s) => s.id === values.subjectId);
    if (!subject) { setError("Select an allocated subject."); return; }
    if (!file) { setError("Attach a PDF or document before publishing."); return; }
    try {
      await addMaterial({
        ...values,
        departmentId: subject.departmentId,
        academicYear: db.settings.currentAcademicYear,
        fileName: file.name,
        fileSize: file.size,
        fileUrl: file.dataUrl,
        mimeType: file.type,
      });
      toast({ title: "Material published", description: "Students in the subject class have been notified.", tone: "success" });
      setOpen(false);
      setFile(null);
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to upload the material.");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Learning resources"
        title="Notes & study materials"
        description="Share notes, reference documents and lab manuals with your classes. Students only see material for their enrolled subjects."
        meta={<><Badge tone="blue">{materials.length} materials</Badge><Badge tone="teal">{subjects.length} subjects</Badge></>}
        actions={<Button icon={Upload} onClick={() => setOpen(true)} disabled={!subjects.length}>Upload material</Button>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Materials" value={materials.length} sub="For allocated subjects" icon={Library} tone="blue" />
        <StatCard label="Storage used" value={filesize(materials.reduce((sum, m) => sum + m.fileSize, 0))} sub="Private bucket equivalent" icon={FolderOpen} tone="teal" />
        <StatCard label="Subjects covered" value={new Set(materials.map((m) => m.subjectId)).size} sub={`${subjects.length} allocated`} icon={FileText} tone="violet" />
        <StatCard label="Latest upload" value={materials[0] ? relativeTime(materials[0].uploadDate) : "—"} sub={materials[0]?.title ?? "No uploads"} icon={Upload} tone="amber" />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {materials.map((material) => {
          const subject = db.subjects.find((s) => s.id === material.subjectId);
          return (
            <Card key={material.id} className="flex flex-col p-4">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500 dark:bg-red-500/10"><FileText className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] leading-tight font-bold text-ink">{material.title}</p>
                  <p className="mt-0.5 text-[10px] text-muted">{subject?.code} · Semester {material.semester} · {formatDate(material.uploadDate)}</p>
                </div>
                <Badge tone="slate">{material.fileName.split(".").pop()?.toUpperCase()}</Badge>
              </div>
              <p className="mt-2 line-clamp-2 flex-1 text-[11px] leading-relaxed text-muted">{material.description}</p>
              <div className="mt-2 flex items-center gap-1.5 text-[9.5px] text-muted"><Paperclip className="h-3 w-3" /> {material.fileName} · {filesize(material.fileSize)}</div>
              <div className="mt-3 flex gap-2 border-t border-line pt-3">
                <Button size="sm" variant="secondary" className="flex-1" icon={Download} onClick={() => { downloadStudyFile(material.fileUrl, material.fileName, material.title, material.description); toast({ title: "Download started", description: material.fileName, tone: "info" }); }}>Download</Button>
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleteTarget(material)} aria-label="Delete material" />
              </div>
            </Card>
          );
        })}
        {!materials.length ? <Card className="col-span-full"><EmptyState icon={Library} title="No study materials yet" description="Upload notes for an allocated subject to share them with the enrolled class." action={<Button onClick={() => setOpen(true)} disabled={!subjects.length}>Upload material</Button>} /></Card> : null}
      </div>
      <div className="mt-4"><Alert tone="blue" icon={ShieldCheck} title="Private by default">In production, files live in a private Supabase Storage bucket. Downloads use short-lived signed URLs issued only to enrolled students and the assigned faculty. Public buckets are never used.</Alert></div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Upload study material"
        description="The material is published to the enrolled class of the selected subject."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={form.handleSubmit(submit)} icon={Upload} loading={form.formState.isSubmitting}>Publish material</Button></>}
      >
        <form className="space-y-3.5" onSubmit={form.handleSubmit(submit)} noValidate>
          {error ? <Alert tone="red" title="Material not published">{error}</Alert> : null}
          <Field label="Title" required error={form.formState.errors.title?.message}><Input {...form.register("title")} placeholder="Unit 3 — Normalization" /></Field>
          <Field label="Description" required error={form.formState.errors.description?.message}><Textarea {...form.register("description")} rows={3} placeholder="What does this material cover?" /></Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Subject" required error={form.formState.errors.subjectId?.message}>
              <Select {...form.register("subjectId")} onChange={(e) => { form.setValue("subjectId", e.target.value); const subject = subjects.find((s) => s.id === e.target.value); if (subject) form.setValue("semester", subject.semester); }}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
              </Select>
            </Field>
            <Field label="Semester" required error={form.formState.errors.semester?.message}><Select {...form.register("semester")}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}</Select></Field>
          </div>
          <Field label="Document" required hint="PDF, DOC or PPT · up to 2 MB in this workspace.">
            <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-elevated/60 px-4 py-5 text-center transition hover:border-royal/40">
              <Upload className="h-5 w-5 text-muted" />
              <span className="text-[11px] font-semibold text-ink">{file ? file.name : "Choose a file to upload"}</span>
              <span className="text-[9.5px] text-muted">{file ? filesize(file.size) : "Click to browse local files"}</span>
              <input type="file" className="hidden" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          </Field>
          <p className="text-[9.5px] text-muted">Uploaded by {user?.fullName} · {db.settings.currentAcademicYear} · notify enrolled students automatically.</p>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteMaterial(deleteTarget.id);
            toast({ title: "Material deleted", description: deleteTarget.title, tone: "success" });
          } catch (error) {
            toast({ title: "Delete failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
          }
        }}
        title="Delete this material?"
        message="Students will no longer be able to download this file. You can only delete material you uploaded."
        confirmLabel="Delete material"
        destructive
      />
    </div>
  );
}

/* -------------------------------------------------------------- assignments */

export function AssignmentsPage() {
  const { db, user, addAssignment, closeAssignment, deleteAssignment } = useApp();
  const toast = useToast();
  const subjects = staffSubjects(db, user?.id ?? "");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<{ name: string; dataUrl: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);
  const [viewSubmissions, setViewSubmissions] = useState<Assignment | null>(null);

  const form = useForm<AssignmentInput>({
    resolver: formResolver<AssignmentInput>(assignmentSchema),
    defaultValues: {
      title: "", description: "", subjectId: subjects[0]?.id ?? "", semester: subjects[0]?.semester ?? 5,
      academicYear: db.settings.currentAcademicYear, assignedDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), maxMarks: 20,
    },
  });

  const assignments = db.assignments
    .filter((a) => subjects.some((s) => s.id === a.subjectId))
    .sort((a, b) => b.assignedDate.localeCompare(a.assignedDate));

  const onFile = (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) { toast({ title: "Attachment too large", description: "Use a document under 2 MB.", tone: "warning" }); return; }
    const reader = new FileReader();
    reader.onload = () => setAttachment({ name: file.name, dataUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const submit = async (values: AssignmentInput) => {
    setError(null);
    const subject = subjects.find((s) => s.id === values.subjectId);
    if (!subject) { setError("Select an allocated subject."); return; }
    try {
      await addAssignment({
        ...values,
        departmentId: subject.departmentId,
        academicYear: db.settings.currentAcademicYear,
        attachmentName: attachment?.name,
        attachmentUrl: attachment?.dataUrl ?? null,
      });
      toast({ title: "Assignment published", description: "Enrolled students can now see the brief and deadline.", tone: "success" });
      setOpen(false);
      setAttachment(null);
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create the assignment.");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Coursework"
        title="Assignment management"
        description="Create assignment briefs, attach documents, set deadlines and monitor submission status for your classes."
        meta={<><Badge tone="blue">{assignments.length} assignments</Badge><Badge tone="green">{assignments.filter((a) => a.status === "open").length} open</Badge></>}
        actions={<Button icon={Plus} onClick={() => setOpen(true)} disabled={!subjects.length}>Create assignment</Button>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assignments" value={assignments.length} sub="Across allocated subjects" icon={NotebookPen} tone="blue" />
        <StatCard label="Open" value={assignments.filter((a) => a.status === "open").length} sub="Accepting submissions" icon={CalendarClock} tone="green" />
        <StatCard label="Submissions" value={db.assignmentSubmissions.filter((s) => assignments.some((a) => a.id === s.assignmentId) && s.submittedAt).length} sub="Student uploads" icon={Users} tone="violet" />
        <StatCard label="Closed" value={assignments.filter((a) => a.status === "closed").length} sub="Past deadline" icon={FileText} tone="amber" />
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {assignments.map((assignment) => {
          const subject = db.subjects.find((s) => s.id === assignment.subjectId);
          const enrolled = subject ? enrolledStudents(db, subject) : [];
          const submissions = db.assignmentSubmissions.filter((s) => s.assignmentId === assignment.id && s.submittedAt);
          const due = new Date(assignment.dueDate) < new Date();
          return (
            <SectionCard
              key={assignment.id}
              title={assignment.title}
              description={`${subject?.code} · ${assignment.academicYear} · Semester ${assignment.semester}`}
              action={<Badge tone={assignment.status === "open" && !due ? "green" : "slate"} dot>{assignment.status === "open" && !due ? "Open" : "Closed"}</Badge>}
            >
              <p className="line-clamp-2 text-[11px] leading-relaxed text-muted">{assignment.description}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-lg bg-elevated p-2"><p className="text-[13px] font-extrabold text-ink">{formatDate(assignment.dueDate)}</p><p className="text-[8.5px] text-muted uppercase">Due date</p></div>
                <div className="rounded-lg bg-elevated p-2"><p className="text-[13px] font-extrabold text-ink">{assignment.maxMarks}</p><p className="text-[8.5px] text-muted uppercase">Max marks</p></div>
                <div className="rounded-lg bg-elevated p-2"><p className="text-[13px] font-extrabold text-ink">{submissions.length}/{enrolled.length}</p><p className="text-[8.5px] text-muted uppercase">Submitted</p></div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9.5px] text-muted">
                <Paperclip className="h-3 w-3" /> {assignment.attachmentName ?? "No attachment"}
                <span>· assigned {relativeTime(assignment.assignedDate)}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <Button size="sm" variant="secondary" icon={Users} onClick={() => setViewSubmissions(assignment)}>Submissions</Button>
                {assignment.status === "open" ? <Button size="sm" variant="ghost" icon={Send} onClick={async () => { try { await closeAssignment(assignment.id); toast({ title: "Assignment closed", description: "No further submissions will be accepted.", tone: "success" }); } catch (error) { toast({ title: "Unable to close assignment", description: error instanceof Error ? error.message : "Try again.", tone: "error" }); } }}>Close</Button> : null}
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleteTarget(assignment)} aria-label="Delete assignment" />
              </div>
            </SectionCard>
          );
        })}
        {!assignments.length ? <Card className="col-span-full"><EmptyState icon={NotebookPen} title="No assignments yet" description="Create an assignment for one of your allocated subjects." action={<Button onClick={() => setOpen(true)} disabled={!subjects.length}>Create assignment</Button>} /></Card> : null}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create assignment"
        description="Set a clear brief and deadline. Students in the selected subject class receive an in-app notification."
        size="md"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={form.handleSubmit(submit)} icon={Send}>Publish assignment</Button></>}
      >
        <form className="space-y-3.5" onSubmit={form.handleSubmit(submit)} noValidate>
          {error ? <Alert tone="red" title="Assignment not saved">{error}</Alert> : null}
          <Field label="Title" required error={form.formState.errors.title?.message}><Input {...form.register("title")} placeholder="Query optimization case study" /></Field>
          <Field label="Instructions" required error={form.formState.errors.description?.message}><Textarea {...form.register("description")} rows={4} placeholder="What should students do, cite and submit?" /></Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Subject" required error={form.formState.errors.subjectId?.message}><Select {...form.register("subjectId")} onChange={(e) => { form.setValue("subjectId", e.target.value); const subject = subjects.find((s) => s.id === e.target.value); if (subject) form.setValue("semester", subject.semester); }}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</Select></Field>
            <Field label="Semester" required error={form.formState.errors.semester?.message}><Select {...form.register("semester")}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}</Select></Field>
            <Field label="Assigned date" required error={form.formState.errors.assignedDate?.message}><Input {...form.register("assignedDate")} type="date" /></Field>
            <Field label="Due date" required error={form.formState.errors.dueDate?.message}><Input {...form.register("dueDate")} type="date" /></Field>
            <Field label="Maximum marks" required error={form.formState.errors.maxMarks?.message}><Input {...form.register("maxMarks")} type="number" min={1} max={200} /></Field>
            <Field label="Academic year" required error={form.formState.errors.academicYear?.message}><Select {...form.register("academicYear")}>{db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}</Select></Field>
          </div>
          <Field label="Attachment" hint="Optional brief or dataset · up to 2 MB">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-line-strong bg-elevated/60 px-3 py-3 text-[11px] transition hover:border-royal/40">
              <span className="flex items-center gap-2"><Paperclip className="h-3.5 w-3.5 text-muted" /><span className="font-semibold text-ink">{attachment?.name ?? "Attach a document"}</span></span>
              <span className="text-[9.5px] text-muted">Browse</span>
              <input type="file" className="hidden" accept=".pdf,.doc,.docx,.zip,.txt" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          </Field>
        </form>
      </Modal>

      <Modal open={!!viewSubmissions} onClose={() => setViewSubmissions(null)} title="Submission status" description={viewSubmissions?.title} size="md">
        {viewSubmissions ? (
          <div className="space-y-2">
            {(() => {
              const subject = db.subjects.find((s) => s.id === viewSubmissions.subjectId);
              const students = subject ? enrolledStudents(db, subject) : [];
              return students.map((student) => {
                const submission = db.assignmentSubmissions.find((s) => s.assignmentId === viewSubmissions.id && s.studentId === student.id);
                return (
                  <div key={student.id} className="flex items-center gap-2 rounded-lg border border-line p-2">
                    <AvatarCell name={student.fullName} roll={student.rollNumber} />
                    <Badge tone={!submission || !submission.submittedAt ? "red" : submission.status === "graded" ? "green" : "blue"} dot>
                      {!submission || !submission.submittedAt ? "Not submitted" : submission.status}
                    </Badge>
                    <span className="ml-auto text-[9.5px] text-muted">{submission?.submittedAt ? relativeTime(submission.submittedAt) : "—"}</span>
                  </div>
                );
              });
            })()}
            <div className="mt-2 rounded-lg border border-line bg-elevated p-2.5 text-[10px] text-muted">Student submissions are visible only to the assignment creator, HOD and administrators. Marks for assignment submissions are managed through the assessment workflow.</div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try { await deleteAssignment(deleteTarget.id); toast({ title: "Assignment deleted", description: "Submissions for this assignment were removed.", tone: "success" }); }
          catch (error) { toast({ title: "Delete failed", description: error instanceof Error ? error.message : "Try again.", tone: "error" }); }
        }}
        title="Delete this assignment?"
        message="The assignment brief and all linked submission records will be removed. Consider closing the assignment instead to retain the record."
        confirmLabel="Delete assignment"
        destructive
      />
    </div>
  );
}

function AvatarCell({ name, roll }: { name: string; roll: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[9px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
        {name.split(" ").slice(0, 2).map((p) => p[0]).join("")}
      </span>
      <div className="min-w-0"><p className="truncate text-[10.5px] font-semibold text-ink">{name}</p><p className="font-mono text-[9px] text-muted">{roll}</p></div>
    </div>
  );
}
