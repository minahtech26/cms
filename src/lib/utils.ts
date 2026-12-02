import { cn } from "@/utils/cn";
import type { AttendanceStatus, InstitutionSettings, StudentStatus } from "@/types";

export { cn };

export const formatDate = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value.length > 10 ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

export const formatDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const relativeTime = (value?: string | null): string => {
  if (!value) return "—";
  const then = new Date(value).getTime();
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 60) return mins <= 0 ? "just now" : `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return formatDate(value);
};

export const initials = (name: string): string =>
  name
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export const pct = (obtained: number, maximum: number): number =>
  maximum > 0 ? Math.round((obtained / maximum) * 1000) / 10 : 0;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const filesize = (bytes: number): string => {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const gradeFor = (percentage: number, bands: InstitutionSettings["gradeBands"]): string =>
  bands.find((band) => percentage >= band.min)?.grade ?? "—";

export const attendanceCounted = (status: AttendanceStatus, settings: InstitutionSettings): boolean => {
  if (status === "present") return true;
  if (status === "late") return settings.lateCountsPresent;
  if (status === "od") return settings.odCountsPresent;
  if (status === "leave") return settings.leaveCountsPresent;
  return false;
};

export const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; short: string; tone: "green" | "red" | "amber" | "blue" | "teal"; hex: string }
> = {
  present: { label: "Present", short: "P", tone: "green", hex: "#16a34a" },
  absent: { label: "Absent", short: "A", tone: "red", hex: "#dc2626" },
  late: { label: "Late", short: "L", tone: "amber", hex: "#d97706" },
  od: { label: "On Duty", short: "OD", tone: "blue", hex: "#2563eb" },
  leave: { label: "Leave", short: "LV", tone: "teal", hex: "#0f766e" },
};

export const STUDENT_STATUS_TONE: Record<StudentStatus, "green" | "amber" | "slate" | "red"> = {
  Active: "green",
  "On Leave": "amber",
  Graduated: "slate",
  Suspended: "red",
};

export const AVATAR_TONES: Record<string, string> = {
  royal: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
};

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (value: string | number | null | undefined): string => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const content = [headers, ...rows].map((row) => row.map(escape).join(",")).join("\n");
  downloadBlob(filename, "text/csv;charset=utf-8;", content);
}

export function downloadBlob(filename: string, mime: string, content: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadStudyFile(fileUrl: string | null, fileName: string, title: string, description: string) {
  if (fileUrl) {
    const anchor = document.createElement("a");
    anchor.href = fileUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return;
  }
  downloadBlob(
    fileName.endsWith(".pdf") ? fileName : `${fileName}.txt`,
    "text/plain;charset=utf-8;",
    `GLOBAL INSTITUTE OF TECHNOLOGY\nStudy Material\n\n${title}\n\n${description}\n\nThis is a seeded demonstration document. In the Supabase deployment, this download is served from the private "study-materials" storage bucket through a short-lived signed URL issued only to enrolled students and assigned faculty.\n`
  );
}

export const todayIso = (): string => new Date().toISOString().slice(0, 10);

export const weekdayName = (value = new Date()): string =>
  new Intl.DateTimeFormat("en-IN", { weekday: "long" }).format(value);
