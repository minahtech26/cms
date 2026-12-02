import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import {
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  Eye,
  FileClock,
  History,
  Megaphone,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  UserCog,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/providers";
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
  Textarea,
  Toggle,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton, PrintButton, toneForRole } from "@/components/shared";
import { academicYearSchema, announcementSchema, type AcademicYearInput, type AnnouncementInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import { formatDate, formatDateTime, relativeTime } from "@/lib/utils";
import { notificationsFor } from "@/lib/selectors";
import type { AcademicYear, AuditLog, InstitutionSettings } from "@/types";

/* --------------------------------------------------------- academic years */

export function AcademicYearsPage() {
  const { db, addAcademicYear, updateAcademicYear } = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<AcademicYearInput>({
    resolver: formResolver<AcademicYearInput>(academicYearSchema),
    defaultValues: { label: "", startDate: "", endDate: "", status: "upcoming" },
  });

  const submit = async (values: AcademicYearInput) => {
    setError(null);
    try {
      if (editing) {
        await updateAcademicYear(editing.id, values);
        toast({ title: "Academic year updated", description: `${values.label} was saved.`, tone: "success" });
      } else {
        await addAcademicYear(values);
        toast({ title: "Academic year created", description: `${values.label} is now available for enrolment.`, tone: "success" });
      }
      setOpen(false);
      setEditing(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the academic year.");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Academic calendar"
        title="Academic year management"
        description="Maintain academic years, control the active session and preserve historical progression. Existing enrolments reference their original year."
        actions={
          <Button icon={CalendarRange} onClick={() => { setEditing(null); setError(null); form.reset({ label: "", startDate: "", endDate: "", status: "upcoming" }); setOpen(true); }}>
            Add academic year
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {db.academicYears.map((year) => (
          <SectionCard
            key={year.id}
            title={year.label}
            description={`${formatDate(year.startDate)} — ${formatDate(year.endDate)}`}
            action={<Badge tone={year.status === "current" ? "green" : year.status === "upcoming" ? "blue" : "slate"} dot>{year.status}</Badge>}
          >
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-line p-2.5"><p className="text-[9px] font-bold tracking-wide text-muted uppercase">Students</p><p className="mt-0.5 text-base font-extrabold text-ink">{db.students.filter((s) => s.academicYear === year.label).length}</p></div>
              <div className="rounded-lg border border-line p-2.5"><p className="text-[9px] font-bold tracking-wide text-muted uppercase">Subjects</p><p className="mt-0.5 text-base font-extrabold text-ink">{db.subjects.filter((s) => s.academicYear === year.label).length}</p></div>
            </div>
            <div className="mt-3 flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditing(year);
                  setError(null);
                  form.reset({ label: year.label, startDate: year.startDate, endDate: year.endDate, status: year.status });
                  setOpen(true);
                }}
              >
                Edit
              </Button>
              {year.status !== "current" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={CheckCircle2}
                  onClick={async () => {
                    try {
                      await updateAcademicYear(year.id, { status: "current" });
                      toast({ title: "Active session changed", description: `${year.label} is now the current academic year.`, tone: "info" });
                    } catch (error) {
                      toast({ title: "Unable to change academic year", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
                    }
                  }}
                >
                  Make current
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600"><CheckCircle2 className="h-3 w-3" /> Active session</span>
              )}
            </div>
          </SectionCard>
        ))}
      </div>
      <div className="mt-4">
        <Alert tone="blue" icon={ShieldCheck} title="Historical integrity">
          Changing the current academic year does not alter existing attendance, marks or subject allocations. New admissions
          and attendance submissions default to the current session.
        </Alert>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit academic year" : "Add academic year"}
        size="sm"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={form.handleSubmit(submit)} loading={form.formState.isSubmitting}>Save academic year</Button></>}
      >
        <form onSubmit={form.handleSubmit(submit)} className="space-y-3.5" noValidate>
          {error ? <Alert tone="red" title="Unable to save">{error}</Alert> : null}
          <Field label="Label" required error={form.formState.errors.label?.message}><Input {...form.register("label")} placeholder="2026–27" /></Field>
          <Field label="Start date" required error={form.formState.errors.startDate?.message}><Input {...form.register("startDate")} type="date" /></Field>
          <Field label="End date" required error={form.formState.errors.endDate?.message}><Input {...form.register("endDate")} type="date" /></Field>
          <Field label="Status" error={form.formState.errors.status?.message}>
            <Select {...form.register("status")}>
              <option value="upcoming">Upcoming</option>
              <option value="current">Current</option>
              <option value="completed">Completed</option>
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}

/* --------------------------------------------------------------- settings */

export function InstitutionSettingsPage() {
  const { db, updateSettings, resetDemoData, addAnnouncement } = useApp();
  const toast = useToast();
  const [draft, setDraft] = useState<InstitutionSettings>(db.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const announcementForm = useForm<AnnouncementInput>({
    resolver: formResolver<AnnouncementInput>(announcementSchema),
    defaultValues: { title: "", message: "", audienceRole: "all" },
  });

  const pending = JSON.stringify(draft) !== JSON.stringify(db.settings);
  const update = <K extends keyof InstitutionSettings>(key: K, value: InstitutionSettings[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    if (Number(draft.currentSemester) < 1 || Number(draft.currentSemester) > 8) {
      toast({ title: "Invalid semester", description: "Semester must be between 1 and 8.", tone: "error" });
      return;
    }
    if (draft.minAttendance < 0 || draft.minAttendance > 100) {
      toast({ title: "Invalid attendance threshold", description: "Minimum attendance must be between 0 and 100.", tone: "error" });
      return;
    }
    try {
      await updateSettings({ ...draft, currentSemester: Number(draft.currentSemester), minAttendance: Number(draft.minAttendance) });
      toast({ title: "Institution settings saved", description: "Attendance rules and institutional identity were updated.", tone: "success" });
    } catch (error) {
      toast({ title: "Unable to save settings", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Governance"
        title="Institution settings"
        description="Institutional identity, active academic session and the attendance counting rules applied across every department."
        actions={
          <>
            <Button variant="secondary" icon={Megaphone} onClick={() => setAnnouncementOpen(true)}>New announcement</Button>
            <Button icon={Save} onClick={save} disabled={!pending}>Save changes</Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Institution identity" description="Shown on reports and printable records.">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Institution name"><Input value={draft.institutionName} onChange={(e) => update("institutionName", e.target.value)} /></Field>
            <Field label="Short name"><Input value={draft.shortName} onChange={(e) => update("shortName", e.target.value)} /></Field>
            <Field label="Official email"><Input value={draft.email} onChange={(e) => update("email", e.target.value)} type="email" /></Field>
            <Field label="Phone"><Input value={draft.phone} onChange={(e) => update("phone", e.target.value)} /></Field>
            <Field label="Campus address" className="sm:col-span-2"><Textarea value={draft.address} onChange={(e) => update("address", e.target.value)} rows={2} /></Field>
            <Field label="Current academic year">
              <Select value={draft.currentAcademicYear} onChange={(e) => update("currentAcademicYear", e.target.value)}>
                {db.academicYears.map((y) => <option key={y.id} value={y.label}>{y.label}</option>)}
              </Select>
            </Field>
            <Field label="Current semester"><Input type="number" min={1} max={8} value={draft.currentSemester} onChange={(e) => update("currentSemester", Number(e.target.value))} /></Field>
          </div>
        </SectionCard>

        <SectionCard title="Attendance policy" description="Rules that determine percentage calculations.">
          <div className="divide-y divide-line">
            <Toggle
              checked={draft.lateCountsPresent}
              onChange={(next) => update("lateCountsPresent", next)}
              label="Late counts as attended"
              description="When enabled, late arrivals contribute to the attendance percentage."
            />
            <Toggle
              checked={draft.odCountsPresent}
              onChange={(next) => update("odCountsPresent", next)}
              label="On Duty (OD) counts as attended"
              description="Off by default. Enabling this affects every department uniformly."
            />
            <Toggle
              checked={draft.leaveCountsPresent}
              onChange={(next) => update("leaveCountsPresent", next)}
              label="Approved leave counts as attended"
              description="Off by default; leave hours are excluded from the numerator."
            />
          </div>
          <Field label="Minimum attendance (%)" className="mt-2">
            <Input type="number" min={0} max={100} value={draft.minAttendance} onChange={(e) => update("minAttendance", Number(e.target.value))} />
          </Field>
          <div className="mt-3 rounded-lg border border-line bg-elevated p-2.5 text-[10px] leading-relaxed text-muted">
            Present always counts. Attendance percentages shown to students and staff are recalculated immediately from these
            rules — OD and leave are <span className="font-semibold text-ink">not</span> silently treated as present.
          </div>
        </SectionCard>

        <SectionCard title="Grading scheme" description="Institution-wide percentage bands." className="xl:col-span-2">
          <div className="flex flex-wrap gap-2">
            {draft.gradeBands.map((band) => (
              <div key={band.grade} className="flex-1 rounded-xl border border-line bg-elevated/50 p-3 text-center">
                <p className="text-lg font-extrabold text-ink">{band.grade}</p>
                <p className="text-[9.5px] text-muted">≥ {band.min}%</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-muted"><Sparkles className="h-3 w-3" /> Grade bands are applied to published assessment totals only.</div>
        </SectionCard>

        {!isSupabaseConfigured ? <SectionCard title="Workspace data" description="Demonstration environment controls.">
          <div className="space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between rounded-lg border border-line p-2.5">
              <span className="flex items-center gap-1.5 text-muted"><Database className="h-3.5 w-3.5" /> Repository</span>
              <Badge tone="blue">Browser demo</Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line p-2.5">
              <span className="flex items-center gap-1.5 text-muted"><UserCog className="h-3.5 w-3.5" /> Accounts</span>
              <span className="font-semibold text-ink">{db.profiles.length}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line p-2.5">
              <span className="flex items-center gap-1.5 text-muted"><ClipboardList className="h-3.5 w-3.5" /> Audit entries</span>
              <span className="font-semibold text-ink">{db.auditLogs.length}</span>
            </div>
            <Button variant="secondary" size="sm" icon={RotateCcw} className="w-full" onClick={() => setConfirmReset(true)}>
              Reset demonstration data
            </Button>
            <p className="text-[9.5px] leading-relaxed text-muted">
              Production deployments connect to Supabase Postgres. This reset only affects the local demonstration repository.
            </p>
          </div>
        </SectionCard> : null}
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          toast({ title: "Demonstration data restored", description: "All seeded records and settings were reloaded.", tone: "info" });
        }}
        title="Reset demonstration data?"
        message="Every change made in this workspace will be replaced with the original seeded records. In production this action is never available to the client."
        confirmLabel="Reset data"
        destructive
      />

      <Modal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        title="Publish announcement"
        description="Notifications are delivered to the selected audience only and are visible in their notification centre."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAnnouncementOpen(false)}>Cancel</Button>
            <Button
              icon={Megaphone}
              onClick={announcementForm.handleSubmit(async (values) => {
                try {
                  await addAnnouncement(values);
                  toast({ title: "Announcement published", description: `Delivered to ${values.audienceRole === "all" ? "all roles" : values.audienceRole}.`, tone: "success" });
                  setAnnouncementOpen(false);
                  announcementForm.reset();
                } catch (error) {
                  toast({ title: "Unable to publish", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
                }
              })}
            >
              Publish
            </Button>
          </>
        }
      >
        <form className="space-y-3.5" noValidate>
          <Field label="Title" required error={announcementForm.formState.errors.title?.message}>
            <Input {...announcementForm.register("title")} placeholder="Mid-semester examination schedule" />
          </Field>
          <Field label="Message" required error={announcementForm.formState.errors.message?.message}>
            <Textarea {...announcementForm.register("message")} rows={3} placeholder="Share the essential details and any action required." />
          </Field>
          <Field label="Audience" error={announcementForm.formState.errors.audienceRole?.message}>
            <Select {...announcementForm.register("audienceRole")}>
              <option value="all">Everyone</option>
              <option value="student">Students</option>
              <option value="staff">Teaching staff</option>
              <option value="hod">Heads of department</option>
              <option value="admin">Administrators</option>
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------- audit logs */

export function AuditLogsPage() {
  const { db } = useApp();
  const [role, setRole] = useState("all");
  const [entity, setEntity] = useState("all");
  const [detail, setDetail] = useState<AuditLog | null>(null);

  const logs = useMemo(
    () =>
      db.auditLogs.filter((log) => {
        if (role !== "all" && log.actorRole !== role) return false;
        if (entity !== "all" && log.entity !== entity) return false;
        return true;
      }),
    [db.auditLogs, entity, role]
  );

  const columns: DataColumn<AuditLog>[] = [
    { key: "action", header: "Action", render: (log) => <div><p className="text-[11.5px] font-semibold text-ink">{log.action}</p><p className="text-[9.5px] text-muted">{log.entity}</p></div>, sortValue: (log) => log.action },
    { key: "actor", header: "Actor", render: (log) => <div className="flex items-center gap-2"><span className={`flex h-6 w-6 items-center justify-center rounded-md text-[9px] font-bold ${toneForRole(log.actorRole)}`}>{log.actorName.split(" ").slice(-1)[0]?.[0]}</span><div><p className="text-[10.5px] font-semibold text-ink">{log.actorName}</p><Badge tone="slate" className="mt-0.5 px-1.5 py-0">{log.actorRole}</Badge></div></div>, sortValue: (log) => log.actorName },
    { key: "detail", header: "Detail", render: (log) => <span className="line-clamp-1 max-w-[230px] text-[10.5px] text-muted">{log.detail}</span> },
    { key: "context", header: "Request context", render: (log) => <span className="font-mono text-[9.5px] text-muted">{log.ip}</span> },
    { key: "time", header: "When", render: (log) => <span className="text-[10px] whitespace-nowrap text-muted" title={formatDateTime(log.createdAt)}>{relativeTime(log.createdAt)}</span>, sortValue: (log) => log.createdAt },
    { key: "view", header: "", align: "right", render: (log) => <Button variant="ghost" size="icon" onClick={() => setDetail(log)} aria-label="View audit entry"><Eye className="h-3.5 w-3.5" /></Button> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Accountability"
        title="Audit history"
        description="Immutable trail of sensitive actions, including account provisioning, academic records, attendance corrections and settings changes."
        meta={<><Badge tone="blue">{db.auditLogs.length} entries</Badge><span className="text-[10px] text-muted">Retained for institutional review</span></>}
        actions={<ExportCsvButton filename="git-audit-log.csv" headers={["Timestamp", "Actor", "Role", "Action", "Entity", "Entity ID", "Detail"]} rows={logs.map((l) => [l.createdAt, l.actorName, l.actorRole, l.action, l.entity, l.entityId, l.detail])} />}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total entries" value={db.auditLogs.length} sub="Across all modules" icon={History} tone="blue" />
        <StatCard label="Administrator actions" value={db.auditLogs.filter((l) => l.actorRole === "admin").length} sub="Privileged changes" icon={ShieldCheck} tone="teal" />
        <StatCard label="Academic records" value={db.auditLogs.filter((l) => ["student_marks", "attendance_sessions", "attendance_records"].includes(l.entity)).length} sub="Attendance & marks" icon={FileClock} tone="violet" />
        <StatCard label="Latest entry" value={relativeTime(db.auditLogs[0]?.createdAt)} sub={db.auditLogs[0]?.action ?? "No activity"} icon={ClipboardList} tone="amber" />
      </div>
      <div className="mt-4">
        <DataTable
          data={logs}
          columns={columns}
          rowKey={(log) => log.id}
          pageSize={10}
          searchText={(log) => `${log.actorName} ${log.action} ${log.detail} ${log.entity}`}
          searchPlaceholder="Search actor, action or detail…"
          filters={
            <>
              <Select value={role} onChange={(e) => setRole(e.target.value)} className="h-9 w-[140px] text-[11.5px]">
                <option value="all">All roles</option>
                {["admin", "hod", "staff", "student"].map((r) => <option key={r} value={r}>{r}</option>)}
              </Select>
              <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="h-9 w-[168px] text-[11.5px]">
                <option value="all">All entities</option>
                {Array.from(new Set(db.auditLogs.map((l) => l.entity))).map((value) => <option key={value} value={value}>{value}</option>)}
              </Select>
            </>
          }
          emptyTitle="No audit entries match"
          emptyDescription="Adjust the filters to review more of the institutional trail."
        />
      </div>
      <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-elevated p-3 text-[10px] leading-relaxed text-muted">
        <Download className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>Exported audit data may contain personal information. Handle exports according to your institution's data protection policy. In production, audit logs are append-only and written by trusted database functions.</p>
      </div>
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Audit entry" description="Detailed record for institutional review." size="sm">
        {detail ? (
          <div className="space-y-2 text-[11.5px]">
            {[
              ["Timestamp", formatDateTime(detail.createdAt)],
              ["Actor", `${detail.actorName} (${detail.actorRole})`],
              ["Action", detail.action],
              ["Entity", detail.entity],
              ["Record ID", detail.entityId],
              ["Detail", detail.detail],
              ["Context", detail.ip],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-line p-2.5">
                <p className="text-[9px] font-bold tracking-wide text-muted uppercase">{label}</p>
                <p className="mt-0.5 break-words font-medium text-ink">{value}</p>
              </div>
            ))}
          </div>
        ) : null}
      </Modal>
      <div className="mt-4 text-right"><PrintButton label="Print audit page" /></div>
    </div>
  );
}

/* ------------------------------------------------------- notifications page */

export function NotificationsPage() {
  const { db, session, user, student, markNotificationRead, markAllNotificationsRead } = useApp();
  const toast = useToast();
  const role = session?.role ?? "student";
  const identity = { id: session?.userId ?? "", role, departmentId: role === "student" ? student?.departmentId : user?.departmentId };
  const items = notificationsFor(db, identity);
  return (
    <div>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Role-aware academic updates. Only announcements and records within your scope are delivered here."
        actions={<Button variant="secondary" icon={CheckCircle2} onClick={async () => {
          try {
            await markAllNotificationsRead();
          } catch (error) {
            toast({ title: "Unable to update notifications", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
          }
        }}>Mark all as read</Button>}
      />
      <div className="space-y-2.5">
        {items.map((item) => {
          const unread = !item.readBy.includes(session?.userId ?? "");
          return (
            <button
              key={item.id}
              onClick={async () => {
                try {
                  await markNotificationRead(item.id);
                } catch (error) {
                  toast({ title: "Unable to update notification", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
                }
              }}
              className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition hover:border-royal/30 hover:shadow-sm ${unread ? "border-royal/25 bg-royal/[0.035]" : "border-line bg-card"}`}
            >
              <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${unread ? "bg-royal/10 text-royal" : "bg-elevated text-muted"}`}>
                <Megaphone className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-[12px] font-bold text-ink">{item.title}</p>
                  {unread ? <span className="h-1.5 w-1.5 rounded-full bg-royal" /> : null}
                  <Badge tone="slate" className="ml-auto">{item.type}</Badge>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{item.message}</p>
                <p className="mt-1 text-[9.5px] text-muted">{relativeTime(item.createdAt)}</p>
              </div>
            </button>
          );
        })}
        {!items.length ? <EmptyState icon={Megaphone} title="No notifications" description="Academic updates relevant to your role will appear here." className="rounded-2xl border border-line bg-card" /> : null}
      </div>
    </div>
  );
}


