import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  Mail,
  Phone,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/providers";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
  type DataColumn,
} from "@/components/ui";
import { ExportCsvButton } from "@/components/shared";
import { staffSchema, type StaffInput } from "@/schemas";
import { formResolver } from "@/lib/form";
import { deptCode, deptName, staffDetailFor, staffSubjectAssignments } from "@/lib/selectors";
import { formatDate, relativeTime } from "@/lib/utils";
import type { Profile } from "@/types";

export default function AdminStaffPage() {
  const { db, createStaff, updateStaff, setStaffStatus } = useApp();
  const toast = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [viewing, setViewing] = useState<Profile | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Profile | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const form = useForm<StaffInput>({
    resolver: formResolver<StaffInput>(staffSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      departmentId: db.departments[0]?.id ?? "",
      designation: "Assistant Professor",
      employeeId: "",
      qualification: "",
      joiningDate: new Date().toISOString().slice(0, 10),
      role: "staff",
    },
  });

  const staff = useMemo(
    () => db.profiles.filter((p) => p.role === "staff" || p.role === "hod"),
    [db.profiles]
  );
  const filtered = staff.filter((p) => {
    if (departmentFilter !== "all" && p.departmentId !== departmentFilter) return false;
    if (roleFilter !== "all" && p.role !== roleFilter) return false;
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setServerError(null);
    form.reset({
      fullName: "",
      email: "",
      phone: "",
      departmentId: db.departments[0]?.id ?? "",
      designation: "Assistant Professor",
      employeeId: "",
      qualification: "",
      joiningDate: new Date().toISOString().slice(0, 10),
      role: "staff",
    });
    setFormOpen(true);
  };

  const openEdit = (profile: Profile) => {
    const detail = staffDetailFor(db, profile.id);
    setEditing(profile);
    setServerError(null);
    form.reset({
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      departmentId: profile.departmentId ?? db.departments[0]?.id ?? "",
      designation: detail?.designation ?? profile.designation ?? "",
      employeeId: detail?.employeeId ?? "",
      qualification: detail?.qualification ?? "",
      joiningDate: detail?.joiningDate ?? new Date().toISOString().slice(0, 10),
      role: profile.role === "hod" ? "hod" : "staff",
    });
    setFormOpen(true);
  };

  const submit = async (values: StaffInput) => {
    setServerError(null);
    try {
      if (editing) {
        await updateStaff(editing.id, values);
        toast({ title: "Staff record updated", description: `${values.fullName}'s account and allocation were saved.`, tone: "success" });
      } else {
        await createStaff(values);
        toast({
          title: "Staff account provisioned",
          description: `${values.fullName} can now sign in. Share onboarding instructions securely.`,
          tone: "success",
        });
      }
      setFormOpen(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to save the staff account.");
    }
  };

  const columns: DataColumn<Profile>[] = [
    {
      key: "name",
      header: "Staff member",
      render: (p) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={p.fullName} tone={p.avatarTone ?? "sky"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[12px] font-bold text-ink">{p.fullName}</p>
            <p className="truncate text-[10px] text-muted">{p.email}</p>
          </div>
        </div>
      ),
      sortValue: (p) => p.fullName,
    },
    {
      key: "employee",
      header: "Employee ID",
      render: (p) => <span className="font-mono text-[10.5px] text-muted">{staffDetailFor(db, p.id)?.employeeId ?? "—"}</span>,
      sortValue: (p) => staffDetailFor(db, p.id)?.employeeId ?? "",
    },
    {
      key: "department",
      header: "Department",
      render: (p) => (
        <div>
          <Badge tone="slate">{deptCode(db, p.departmentId)}</Badge>
          <p className="mt-0.5 max-w-[150px] truncate text-[9.5px] text-muted">{deptName(db, p.departmentId)}</p>
        </div>
      ),
      sortValue: (p) => deptCode(db, p.departmentId),
    },
    {
      key: "designation",
      header: "Designation",
      render: (p) => (
        <div>
          <p className="text-[11px] text-ink/90">{staffDetailFor(db, p.id)?.designation ?? p.designation ?? "—"}</p>
          <p className="text-[9.5px] text-muted">{staffDetailFor(db, p.id)?.qualification ?? "—"}</p>
        </div>
      ),
      sortValue: (p) => p.designation ?? "",
    },
    {
      key: "role",
      header: "Role",
      render: (p) => <Badge tone={p.role === "hod" ? "teal" : "blue"}>{p.role === "hod" ? "HOD" : "Teaching staff"}</Badge>,
    },
    {
      key: "subjects",
      header: "Subjects",
      align: "center",
      render: (p) => <span className="text-[11px] font-semibold text-ink">{staffSubjectAssignments(db, p.id).length}</span>,
      sortValue: (p) => staffSubjectAssignments(db, p.id).length,
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <Badge tone={p.status === "active" ? "green" : "red"} dot>{p.status === "active" ? "Active" : "Deactivated"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (p) => (
        <div className="flex items-center justify-end gap-0.5">
          <button onClick={() => setViewing(p)} className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink" title="View profile" aria-label="View profile">
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink" title="Edit staff record" aria-label="Edit staff record">
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setToggleTarget(p)} className={`rounded-lg p-1.5 transition hover:bg-elevated ${p.status === "active" ? "text-red-500" : "text-emerald-600"}`} title={p.status === "active" ? "Deactivate account" : "Reactivate account"} aria-label={p.status === "active" ? "Deactivate account" : "Reactivate account"}>
            <CheckCircle2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const activeStaff = staff.filter((p) => p.status === "active").length;
  const hods = staff.filter((p) => p.role === "hod").length;

  return (
    <div>
      <PageHeader
        eyebrow="People & access"
        title="Staff management"
        description="Provision faculty accounts, assign departmental roles and manage access. Only administrators can create or change privileged accounts."
        meta={
          <>
            <Badge tone="blue">{staff.length} staff records</Badge>
            <Badge tone="green" dot>{activeStaff} active</Badge>
            <Badge tone="teal">{hods} HODs</Badge>
          </>
        }
        actions={
          <>
            <ExportCsvButton
              filename="git-staff-directory.csv"
              headers={["Name", "Email", "Phone", "Employee ID", "Department", "Designation", "Qualification", "Joining date", "Role", "Status"]}
              rows={staff.map((p) => [
                p.fullName,
                p.email,
                p.phone,
                staffDetailFor(db, p.id)?.employeeId ?? "",
                deptCode(db, p.departmentId),
                staffDetailFor(db, p.id)?.designation ?? "",
                staffDetailFor(db, p.id)?.qualification ?? "",
                staffDetailFor(db, p.id)?.joiningDate ?? "",
                p.role,
                p.status,
              ])}
            />
            <Button icon={UserPlus} onClick={openCreate}>Provision staff</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total staff" value={staff.length} sub="Faculty & academic staff" icon={Users} tone="blue" />
        <StatCard label="HODs" value={hods} sub={`${db.departments.filter((d) => !d.hodId).length} departments vacant`} icon={ShieldCheck} tone="teal" />
        <StatCard label="Active accounts" value={activeStaff} sub={`${staff.length - activeStaff} deactivated`} icon={BadgeCheck} tone="green" />
        <StatCard label="Departments covered" value={new Set(staff.map((p) => p.departmentId).filter(Boolean)).size} sub="Including academic staff" icon={Building2} tone="violet" />
      </div>

      <div className="mt-4">
        <SectionCard title="Staff directory" description="Search, filter and manage institutional staff access." noPadding bodyClassName="">
          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(p) => p.id}
            searchText={(p) => `${p.fullName} ${p.email} ${staffDetailFor(db, p.id)?.employeeId ?? ""} ${p.phone}`}
            searchPlaceholder="Search name, email or employee ID…"
            pageSize={8}
            initialSort={{ key: "name", direction: "asc" }}
            filters={
              <>
                <Select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} className="h-9 w-[160px] text-[11.5px]">
                  <option value="all">All departments</option>
                  {db.departments.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name.split(" ")[0]}</option>)}
                </Select>
                <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="h-9 w-[136px] text-[11.5px]">
                  <option value="all">All roles</option>
                  <option value="hod">HOD</option>
                  <option value="staff">Teaching staff</option>
                </Select>
                <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-[126px] text-[11.5px]">
                  <option value="all">Any status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Deactivated</option>
                </Select>
              </>
            }
            toolbar={<Button size="sm" variant="secondary" icon={Plus} onClick={openCreate}>Add staff</Button>}
            emptyTitle="No staff match those filters"
            emptyDescription="Clear the filters or provision a new staff account."
          />
        </SectionCard>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit staff record" : "Provision staff account"}
        description="Assign an institutional email and employee identity. Role changes take effect on the next authorization check."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={form.handleSubmit(submit)} loading={form.formState.isSubmitting}>{editing ? "Save changes" : "Create account"}</Button>
          </>
        }
      >
        <form onSubmit={form.handleSubmit(submit)} className="space-y-3.5" noValidate>
          {serverError ? <Alert tone="red" title="Account not saved">{serverError}</Alert> : null}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Full name" required error={form.formState.errors.fullName?.message}>
              <Input {...form.register("fullName")} placeholder="Prof. Nikhil Sharma" />
            </Field>
            <Field label="Institutional email" required error={form.formState.errors.email?.message}>
              <Input {...form.register("email")} type="email" placeholder="nikhil@git.edu" autoComplete="off" disabled={isSupabaseConfigured && Boolean(editing)} />
              {isSupabaseConfigured && editing ? <p className="mt-1 text-[10px] text-muted">To change a live account's email, update it through Supabase Auth so sign-in remains aligned.</p> : null}
            </Field>
            <Field label="Phone number" required error={form.formState.errors.phone?.message}>
              <Input {...form.register("phone")} placeholder="+91 98450 22111" />
            </Field>
            <Field label="Employee ID" required error={form.formState.errors.employeeId?.message}>
              <Input {...form.register("employeeId")} placeholder="GIT-EMP-1021" />
            </Field>
            <Field label="Department" required error={form.formState.errors.departmentId?.message}>
              <Select {...form.register("departmentId")}>
                <option value="">Select department…</option>
                {db.departments.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
              </Select>
            </Field>
            <Field label="Account role" required error={form.formState.errors.role?.message} hint="Privileged role changes are audited.">
              <Select {...form.register("role")}>
                <option value="staff">Teaching staff</option>
                <option value="hod">Head of Department</option>
              </Select>
            </Field>
            <Field label="Designation" required error={form.formState.errors.designation?.message}>
              <Input {...form.register("designation")} placeholder="Assistant Professor" />
            </Field>
            <Field label="Qualification" required error={form.formState.errors.qualification?.message}>
              <Input {...form.register("qualification")} placeholder="M.Tech (Computer Science)" />
            </Field>
            <Field label="Joining date" required error={form.formState.errors.joiningDate?.message}>
              <Input {...form.register("joiningDate")} type="date" />
            </Field>
          </div>
          <Alert tone="blue" icon={ShieldCheck} title="Least privilege by default">
            New staff accounts can only view the subjects and students explicitly allocated to them. HOD privileges are scoped
            to a single department.
          </Alert>
        </form>
      </Modal>

      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title="Staff profile"
        description="Institution-level staff record."
        size="md"
      >
        {viewing ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-elevated p-3.5">
              <Avatar name={viewing.fullName} tone={viewing.avatarTone ?? "sky"} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{viewing.fullName}</p>
                <p className="truncate text-[11px] text-muted">{staffDetailFor(db, viewing.id)?.designation ?? viewing.designation}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge tone={viewing.role === "hod" ? "teal" : "blue"}>{viewing.role === "hod" ? "Head of Department" : "Teaching staff"}</Badge>
                  <Badge tone={viewing.status === "active" ? "green" : "red"} dot>{viewing.status}</Badge>
                </div>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2.5 text-[11.5px]">
              {[
                { label: "Employee ID", value: staffDetailFor(db, viewing.id)?.employeeId ?? "—", icon: BadgeCheck },
                { label: "Department", value: deptName(db, viewing.departmentId), icon: Building2 },
                { label: "Email", value: viewing.email, icon: Mail },
                { label: "Phone", value: viewing.phone, icon: Phone },
                { label: "Qualification", value: staffDetailFor(db, viewing.id)?.qualification ?? "—", icon: Briefcase },
                { label: "Joined", value: formatDate(staffDetailFor(db, viewing.id)?.joiningDate), icon: Users },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-line p-2.5">
                  <dt className="flex items-center gap-1 text-[9.5px] font-bold tracking-wide text-muted uppercase"><item.icon className="h-3 w-3" />{item.label}</dt>
                  <dd className="mt-1 break-words font-semibold text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
            <div>
              <p className="mb-1.5 text-[10px] font-bold tracking-wide text-muted uppercase">Current subject allocation</p>
              {staffSubjectAssignments(db, viewing.id).length ? (
                <div className="space-y-1.5">
                  {staffSubjectAssignments(db, viewing.id).map(({ subject }) => (
                    <div key={subject.id} className="flex items-center justify-between rounded-lg border border-line px-2.5 py-2 text-[11px]">
                      <span className="font-semibold text-ink">{subject.code} · {subject.name}</span>
                      <Badge tone="slate">Sem {subject.semester}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-line p-3 text-center text-[11px] text-muted">No active allocations.</p>
              )}
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-[10px] text-muted">
              <span>Last active {relativeTime(viewing.lastActive)}</span>
              <span>Created {formatDate(viewing.createdAt)}</span>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        onConfirm={async () => {
          if (!toggleTarget) return;
          try {
            await setStaffStatus(toggleTarget.id, toggleTarget.status === "active" ? "inactive" : "active");
          } catch (error) {
            toast({ title: "Unable to update account", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
            return;
          }
          toast({
            title: toggleTarget.status === "active" ? "Account deactivated" : "Account reactivated",
            description: `${toggleTarget.fullName}'s access was updated and the action was audited.`,
            tone: toggleTarget.status === "active" ? "warning" : "success",
          });
        }}
        title={toggleTarget?.status === "active" ? "Deactivate this account?" : "Reactivate this account?"}
        message={
          toggleTarget?.status === "active"
            ? "The staff member will be signed out and cannot sign in until reactivated. Historical academic records remain intact."
            : "The staff member will regain access scoped to their department and subject allocations."
        }
        confirmLabel={toggleTarget?.status === "active" ? "Deactivate" : "Reactivate"}
        destructive={toggleTarget?.status === "active"}
      />
    </div>
  );
}
