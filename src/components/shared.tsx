import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarRange,
  Download,
  FileText,
  Info,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, SectionCard } from "@/components/ui";
import { useToast } from "@/components/providers";
import { useApp } from "@/lib/store";
import type { AuditLog, Role } from "@/types";
import { cn, downloadCsv, formatDate, relativeTime } from "@/lib/utils";

export function DashboardHero({
  eyebrow,
  title,
  description,
  chips,
  actions,
  aside,
}: {
  eyebrow: string;
  title: string;
  description: string;
  chips?: string[];
  actions?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <Card className="relative mb-5 overflow-hidden border-navy/20 bg-navy p-5 text-white shadow-[0_24px_60px_-32px_rgba(11,23,48,.75)] sm:p-6">
      <div className="grid-pattern absolute inset-0 opacity-30" />
      <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-royal/35 blur-[80px]" />
      <div className="absolute -bottom-32 left-1/3 h-56 w-56 rounded-full bg-teal-500/25 blur-[90px]" />
      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.07] px-2.5 py-1 text-[9.5px] font-bold tracking-[0.12em] text-sky uppercase">
            <Sparkles className="h-3 w-3" /> {eyebrow}
          </p>
          <h1 className="mt-2.5 text-[23px] leading-tight font-extrabold tracking-tight sm:text-[27px]">{title}</h1>
          <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-slate-300">{description}</p>
          {chips?.length ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {chips.map((chip) => (
                <span key={chip} className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.06] px-2 py-1 text-[10px] font-medium text-slate-200">
                  <CalendarRange className="h-2.5 w-2.5 text-sky" /> {chip}
                </span>
              ))}
            </div>
          ) : null}
          {actions ? <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
    </Card>
  );
}

export function ChartCard({
  title,
  description,
  action,
  children,
  legend,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  legend?: ReactNode;
  className?: string;
}) {
  return (
    <SectionCard title={title} description={description} action={action} className={className}>
      {children}
      {legend ? <div className="mt-3 border-t border-line pt-3 text-[10.5px] text-muted">{legend}</div> : null}
    </SectionCard>
  );
}

export function ActivityFeed({ logs, limit = 6 }: { logs: AuditLog[]; limit?: number }) {
  return (
    <div className="space-y-0">
      {logs.slice(0, limit).map((log, index) => (
        <div key={log.id} className="flex gap-3 py-2.5">
          <div className="relative flex flex-col items-center">
            <span className={cn("mt-1 flex h-6 w-6 items-center justify-center rounded-lg text-[9px] font-bold", toneForRole(log.actorRole))}>
              {log.actorName.split(" ").slice(-1)[0]?.[0] ?? "G"}
            </span>
            {index < Math.min(logs.length, limit) - 1 ? <span className="mt-1 w-px flex-1 bg-line" /> : null}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <p className="text-[11.5px] leading-snug text-ink">
              <span className="font-bold">{log.actorName}</span>{" "}
              <span className="text-muted">{log.action.toLowerCase()}</span>
            </p>
            <p className="mt-0.5 line-clamp-1 text-[10.5px] text-muted">{log.detail}</p>
          </div>
          <span className="shrink-0 pt-0.5 text-[9.5px] whitespace-nowrap text-muted">{relativeTime(log.createdAt)}</span>
        </div>
      ))}
      {logs.length === 0 ? (
        <EmptyState icon={FileText} title="No activity yet" description="Audited actions will appear here as the institution uses the workspace." />
      ) : null}
    </div>
  );
}

export function toneForRole(role: Role): string {
  if (role === "admin") return "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300";
  if (role === "hod") return "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300";
  if (role === "staff") return "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300";
  return "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300";
}

export function ExportCsvButton({
  filename,
  headers,
  rows,
  label = "Export CSV",
  variant = "secondary",
  size = "sm",
}: {
  filename: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  label?: string;
  variant?: "primary" | "secondary" | "outline" | "navy";
  size?: "sm" | "md";
}) {
  const toast = useToast();
  return (
    <Button
      variant={variant}
      size={size}
      icon={Download}
      onClick={() => {
        if (!rows.length) {
          toast({ title: "Nothing to export", description: "Adjust the filters so at least one record is in view.", tone: "warning" });
          return;
        }
        downloadCsv(filename, headers, rows);
        toast({ title: "Export ready", description: `${rows.length} records written to ${filename}.`, tone: "success" });
      }}
    >
      {label}
    </Button>
  );
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={Printer}
      onClick={() => window.print()}
      className="no-print"
    >
      {label}
    </Button>
  );
}

export function AttendanceRulesLegend() {
  const { db } = useApp();
  const { settings } = db;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-muted">
      <span className="inline-flex items-center gap-1 font-semibold text-ink">
        <Info className="h-3 w-3" /> Counting rules
      </span>
      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Present</span>
      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Late {settings.lateCountsPresent ? "(counted)" : "(not counted)"}</span>
      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> OD {settings.odCountsPresent ? "(counted)" : "(not counted)"}</span>
      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-teal-500" /> Leave {settings.leaveCountsPresent ? "(counted)" : "(not counted)"}</span>
      <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Absent</span>
    </div>
  );
}

export function RestrictedNotice({ message }: { message?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-line bg-elevated p-3">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
      <p className="text-[11px] leading-relaxed text-muted">
        {message ??
          "Sensitive personal details are restricted for your role. Only your department's authorized staff and institutional administrators can view them."}
      </p>
    </div>
  );
}

export function MiniMetric({
  label,
  value,
  tone = "blue",
}: {
  label: string;
  value: ReactNode;
  tone?: "blue" | "green" | "amber" | "violet";
}) {
  const tones = {
    blue: "border-blue-400/25 bg-white/[0.06] text-white",
    green: "border-emerald-400/25 bg-emerald-400/[0.08] text-white",
    amber: "border-amber-400/25 bg-amber-400/[0.08] text-white",
    violet: "border-violet-400/25 bg-violet-400/[0.08] text-white",
  };
  return (
    <div className={cn("min-w-[100px] rounded-xl border px-3 py-2 backdrop-blur", tones[tone])}>
      <p className="text-[9px] font-bold tracking-[0.1em] text-slate-300 uppercase">{label}</p>
      <p className="mt-0.5 text-lg leading-tight font-extrabold">{value}</p>
    </div>
  );
}

export function QuickAction({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
}) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => { onClick(); navigate; }}
      className="group flex w-full items-start gap-2.5 rounded-xl border border-line bg-card p-3 text-left transition hover:-translate-y-0.5 hover:border-royal/30 hover:shadow-md"
      type="button"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-royal/10 text-royal transition group-hover:bg-royal group-hover:text-white">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11.5px] font-bold text-ink">{title}</span>
        <span className="block text-[10px] leading-snug text-muted">{description}</span>
      </span>
    </button>
  );
}

export function TrendPill({ value, label }: { value: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
      <TrendingUp className="h-2.5 w-2.5" /> {value > 0 ? "+" : ""}{value}{label ?? "%"}
    </span>
  );
}

export function VerifiedPill() {
  return (
    <Badge tone="green" className="gap-1">
      <ShieldCheck className="h-3 w-3" /> Verified session
    </Badge>
  );
}

export function AcademicContext() {
  const { db } = useApp();
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-muted">
      <CalendarRange className="h-3 w-3" /> {db.settings.currentAcademicYear} · Semester {db.settings.currentSemester}
    </span>
  );
}

export function ExportActions({ filename, headers, rows }: { filename: string; headers: string[]; rows: (string | number | null | undefined)[][] }) {
  return (
    <>
      <ExportCsvButton filename={filename} headers={headers} rows={rows} />
      <PrintButton />
    </>
  );
}

export function DateCell({ value }: { value: string }) {
  return <span className="whitespace-nowrap text-[11.5px] text-muted">{formatDate(value)}</span>;
}
