import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Command,
  FileBarChart,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  History,
  Home,
  Info,
  LayoutDashboard,
  Layers,
  Library,
  LifeBuoy,
  LogOut,
  Menu as MenuIcon,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  UserCheck,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "@/lib/store";
import { useTheme, useToast } from "@/components/providers";
import { Avatar, Badge, Button, Modal, Menu, MenuItem } from "@/components/ui";
import { notificationsFor, deptCode } from "@/lib/selectors";
import { relativeTime, cn } from "@/lib/utils";
import type { Role } from "@/types";
import { isSupabaseConfigured } from "@/lib/supabase";

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navByRole: Record<Role, NavGroup[]> = {
  admin: [
    {
      label: "Overview",
      items: [{ label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true }],
    },
    {
      label: "Institution",
      items: [
        { label: "Departments", to: "/admin/departments", icon: Building2 },
        { label: "Staff & faculty", to: "/admin/staff", icon: UserCog },
        { label: "Student directory", to: "/admin/students", icon: GraduationCap },
        { label: "Academic years", to: "/admin/academic-years", icon: CalendarRange },
      ],
    },
    {
      label: "Governance",
      items: [
        { label: "Reports & analytics", to: "/admin/reports", icon: FileBarChart },
        { label: "Audit logs", to: "/admin/audit-logs", icon: History },
        { label: "Institution settings", to: "/admin/settings", icon: Settings },
        { label: "Notifications", to: "/admin/notifications", icon: Bell },
      ],
    },
  ],
  hod: [
    {
      label: "Overview",
      items: [{ label: "Dashboard", to: "/hod", icon: LayoutDashboard, end: true }],
    },
    {
      label: "My department",
      items: [
        { label: "Students", to: "/hod/students", icon: GraduationCap },
        { label: "Add student", to: "/hod/students/new", icon: UserCheck },
        { label: "Faculty directory", to: "/hod/staff", icon: Users },
        { label: "Subject management", to: "/hod/subjects", icon: BookOpen },
        { label: "Subject allocations", to: "/hod/allocations", icon: Layers },
      ],
    },
    {
      label: "Review",
      items: [
        { label: "Reports", to: "/hod/reports", icon: BarChart3 },
        { label: "Notifications", to: "/hod/notifications", icon: Bell },
      ],
    },
  ],
  staff: [
    {
      label: "Overview",
      items: [{ label: "Dashboard", to: "/staff", icon: LayoutDashboard, end: true }],
    },
    {
      label: "Teaching",
      items: [
        { label: "My subjects", to: "/staff/subjects", icon: BookOpen },
        { label: "My classes", to: "/staff/classes", icon: CalendarDays },
        { label: "Attendance", to: "/staff/attendance", icon: ClipboardCheck, end: true },
        { label: "Attendance history", to: "/staff/attendance/history", icon: History },
        { label: "Assessments", to: "/staff/assessments", icon: ClipboardList },
        { label: "Marks entry", to: "/staff/marks", icon: Award },
      ],
    },
    {
      label: "Resources",
      items: [
        { label: "Notes & materials", to: "/staff/notes", icon: Library },
        { label: "Assignments", to: "/staff/assignments", icon: FileText },
        { label: "Reports", to: "/staff/reports", icon: FileBarChart },
        { label: "Notifications", to: "/staff/notifications", icon: Bell },
      ],
    },
  ],
  student: [
    {
      label: "Overview",
      items: [{ label: "Dashboard", to: "/student", icon: LayoutDashboard, end: true }],
    },
    {
      label: "My academics",
      items: [
        { label: "My attendance", to: "/student/attendance", icon: ClipboardCheck },
        { label: "My marks", to: "/student/marks", icon: Award },
        { label: "My assignments", to: "/student/assignments", icon: NotebookPen },
        { label: "Study materials", to: "/student/materials", icon: Library },
      ],
    },
    {
      label: "Account",
      items: [
        { label: "My profile", to: "/student/profile", icon: User },
        { label: "Notifications", to: "/student/notifications", icon: Bell },
      ],
    },
  ],
};

function navigationForRole(role: Role): NavGroup[] {
  if (!isSupabaseConfigured) return navByRole[role];
  if (role !== "admin") return [];
  return [{
    label: "Institution",
    items: [{ label: "Departments", to: "/admin/departments", icon: Building2 }],
  }];
}

const roleMeta: Record<Role, { label: string; short: string; tone: "blue" | "teal" | "violet" | "amber" }> = {
  admin: { label: "Administrator", short: "Admin", tone: "blue" },
  hod: { label: "Head of Department", short: "HOD", tone: "teal" },
  staff: { label: "Teaching Faculty", short: "Faculty", tone: "violet" },
  student: { label: "Student", short: "Student", tone: "amber" },
};

const iconByType = {
  assignment: NotebookPen,
  material: FolderOpen,
  attendance: ClipboardCheck,
  marks: Award,
  announcement: Info,
};

function isItemActive(pathname: string, item: NavItem, items: NavItem[]) {
  if (item.end) return pathname === item.to;
  if (pathname === item.to) return true;
  const longerMatch = items.some(
    (other) => other.to !== item.to && other.to.length > item.to.length && (pathname === other.to || pathname.startsWith(`${other.to}/`))
  );
  return pathname.startsWith(`${item.to}/`) && !longerMatch;
}

function SidebarContent({
  collapsed,
  onNavigate,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onToggleCollapse: () => void;
}) {
  const { session, user, student, db } = useApp();
  const role = (session?.role ?? "student") as Role;
  const groups = navigationForRole(role);
  const location = useLocation();
  const meta = roleMeta[role];
  const scope =
    role === "admin"
      ? "Institution-wide access"
      : role === "hod"
        ? `${deptCode(db, user?.departmentId)} · ${deptCode(db, user?.departmentId)} department`
        : role === "staff"
          ? `${db.staffSubjectAssignments.filter((a) => a.staffProfileId === user?.id && a.active).length} assigned subjects`
          : `${student?.rollNumber ?? ""} · Semester ${student?.semester ?? "—"}`;

  return (
    <div className="flex h-full flex-col bg-navy text-slate-300">
      <div className={cn("flex items-center gap-2.5 px-4 pt-5 pb-4", collapsed && "justify-center px-2")}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal to-sky shadow-lg shadow-blue-900/40">
          <GraduationCap className="h-5 w-5 text-white" strokeWidth={2.2} />
        </div>
        {!collapsed ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] leading-tight font-extrabold tracking-[0.08em] text-white">GLOBAL</p>
            <p className="truncate text-[9.5px] font-medium tracking-[0.14em] text-slate-400 uppercase">Institute of Technology</p>
          </div>
        ) : null}
        <button
          onClick={onToggleCollapse}
          className={cn(
            "hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:block",
            collapsed && "absolute top-6 left-16 z-10 bg-navy shadow"
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed ? (
        <div className="mx-3 mb-3 rounded-xl border border-white/10 bg-white/[0.045] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold tracking-[0.12em] text-slate-400 uppercase">Workspace</span>
            <span className="rounded-full bg-sky/15 px-1.5 py-0.5 text-[9px] font-bold text-sky">{meta.short}</span>
          </div>
          <p className="mt-1 truncate text-[11.5px] font-semibold text-white">{meta.label}</p>
          <p className="truncate text-[10px] text-slate-400">{scope}</p>
        </div>
      ) : null}

      <nav className={cn("scroll-thin flex-1 overflow-y-auto px-2.5 pb-4", collapsed && "px-2")}>
        {groups.map((group) => (
          <div key={group.label} className="mb-3">
            {!collapsed ? (
              <p className="px-2.5 pt-2 pb-1.5 text-[9px] font-bold tracking-[0.14em] text-slate-500 uppercase">{group.label}</p>
            ) : (
              <div className="mx-auto my-2 h-px w-7 bg-white/10" />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isItemActive(location.pathname, item, group.items);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] font-medium transition-all",
                      collapsed && "justify-center px-0 py-2.5",
                      active ? "bg-white/[0.1] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.08)]" : "text-slate-400 hover:bg-white/[0.055] hover:text-white"
                    )}
                  >
                    {active ? <span className="absolute top-1/2 left-0 h-4 w-[2.5px] -translate-y-1/2 rounded-r bg-sky" /> : null}
                    <Icon className={cn("h-[16px] w-[16px] shrink-0", active ? "text-sky" : "text-slate-500 group-hover:text-slate-300")} strokeWidth={2} />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    {!collapsed && active ? <span className="ml-auto h-1 w-1 rounded-full bg-sky" /> : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!collapsed ? (
        <div className="mt-auto space-y-2 px-3 pb-4">
          <div className="rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-transparent p-3">
            <div className="flex items-center gap-1.5 text-[9.5px] font-bold tracking-wide text-sky uppercase">
              <CalendarRange className="h-3 w-3" /> Academic year
            </div>
            <p className="mt-1 text-[12px] font-bold text-white">{db.settings.currentAcademicYear}</p>
            <p className="text-[10px] text-slate-400">
              Semester {db.settings.currentSemester} · Odd term
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-400">
              <ShieldCheck className="h-3 w-3 text-emerald-400" /> RLS policy in effect
            </div>
          </div>
          <a
            href="mailto:support@git.edu?subject=SMS%20support%20request"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11.5px] font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <LifeBuoy className="h-4 w-4" /> Help & support
          </a>
        </div>
      ) : null}
    </div>
  );
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, session, user, student } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const role = (session?.role ?? "student") as Role;

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const results = useMemo(() => {
    const pages = navigationForRole(role).flatMap((group) =>
      group.items.map((item) => ({
        group: "Navigate",
        label: item.label,
        subtitle: group.label,
        to: item.to,
        icon: item.icon,
      }))
    );
    const q = query.trim().toLowerCase();
    const studentResults =
      role === "admin" || role === "hod"
        ? db.students
            .filter((s) => {
              if (role === "hod" && s.departmentId !== user?.departmentId) return false;
              return !q || s.fullName.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q);
            })
            .slice(0, 5)
            .map((s) => ({
              group: "Students",
              label: s.fullName,
              subtitle: `${s.rollNumber} · Sem ${s.semester} · ${deptCode(db, s.departmentId)}`,
              to: `/${role}/students/${s.id}`,
              icon: GraduationCap,
            }))
        : [];
    const subjectResults = db.subjects
      .filter((s) => {
        if (role === "hod" || role === "staff") return s.departmentId === user?.departmentId;
        if (role === "student") return s.departmentId === student?.departmentId && s.semester === student?.semester;
        return true;
      })
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      .slice(0, 4)
      .map((s) => ({
        group: "Subjects",
        label: `${s.code} · ${s.name}`,
        subtitle: `Semester ${s.semester} · ${deptCode(db, s.departmentId)}`,
        to: role === "admin" ? "/admin/reports" : role === "student" ? "/student/materials" : role === "hod" ? "/hod/subjects" : "/staff/subjects",
        icon: BookOpen,
      }));
    const staffResults =
      role === "admin" || role === "hod"
        ? db.profiles
            .filter((p) => p.role !== "student" && p.role !== "admin")
            .filter((p) => (role === "hod" ? p.departmentId === user?.departmentId : true))
            .filter((p) => !q || p.fullName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
            .slice(0, 4)
            .map((p) => ({
              group: "Faculty",
              label: p.fullName,
              subtitle: `${p.designation ?? "Faculty"} · ${deptCode(db, p.departmentId)}`,
              to: role === "admin" ? "/admin/staff" : "/hod/staff",
              icon: UserCog,
            }))
        : [];
    const pageResults = q ? pages.filter((p) => p.label.toLowerCase().includes(q)) : pages.slice(0, 6);
    return [...studentResults, ...subjectResults, ...staffResults, ...pageResults].slice(0, 12);
  }, [db, query, role, student, user]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[8vh] sm:pt-[12vh]">
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-navy-deep/60 backdrop-blur-sm"
            aria-label="Close search"
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-card shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && results[0]) {
                    navigate(results[0].to);
                    onClose();
                  }
                  if (event.key === "Escape") onClose();
                }}
                placeholder="Search students, faculty, subjects or modules…"
                className="h-12 flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-muted"
              />
              <kbd className="rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[10px] font-semibold text-muted">ESC</kbd>
            </div>
            <div className="scroll-thin max-h-[54vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-muted">No matches found. Try a roll number, name or subject code.</div>
              ) : (
                results.map((result, index) => {
                  const Icon = result.icon;
                  return (
                    <button
                      key={`${result.group}-${result.label}-${index}`}
                      onClick={() => {
                        navigate(result.to);
                        onClose();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-elevated"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-elevated text-muted">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-semibold text-ink">{result.label}</span>
                        <span className="block truncate text-[10.5px] text-muted">{result.subtitle}</span>
                      </span>
                      <span className="shrink-0 text-[9.5px] font-bold tracking-wide text-muted uppercase">{result.group}</span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t border-line bg-elevated/50 px-4 py-2 text-[10px] text-muted">
              <span className="flex items-center gap-1.5"><Command className="h-3 w-3" /> K to search</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> Results scoped to your role</span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

function AccessModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, session, user, student } = useApp();
  const role = session?.role ?? "student";
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Workspace & access"
      description="Session details and the authorization boundary applied to this workspace."
      size="md"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-line bg-elevated p-3">
          <Avatar name={role === "student" ? student?.fullName ?? "Student" : user?.fullName ?? "User"} tone="royal" size="md" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-ink">{role === "student" ? student?.fullName : user?.fullName}</p>
            <p className="truncate text-[11px] text-muted">{role === "student" ? student?.rollNumber : user?.email}</p>
          </div>
          <Badge tone="blue" className="ml-auto">{roleMeta[role].label}</Badge>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-[12px]">
          <div className="rounded-lg border border-line p-3">
            <dt className="text-[10px] font-bold tracking-wide text-muted uppercase">Scope</dt>
            <dd className="mt-1 font-semibold text-ink">
              {role === "admin" ? "Institution-wide" : role === "student" ? "Own records only" : `${deptCode(db, user?.departmentId)} department`}
            </dd>
          </div>
          <div className="rounded-lg border border-line p-3">
            <dt className="text-[10px] font-bold tracking-wide text-muted uppercase">Signed in</dt>
            <dd className="mt-1 font-semibold text-ink">{relativeTime(session?.signedInAt)}</dd>
          </div>
          <div className="rounded-lg border border-line p-3">
            <dt className="text-[10px] font-bold tracking-wide text-muted uppercase">Academic year</dt>
            <dd className="mt-1 font-semibold text-ink">{db.settings.currentAcademicYear}</dd>
          </div>
          <div className="rounded-lg border border-line p-3">
            <dt className="text-[10px] font-bold tracking-wide text-muted uppercase">Auth method</dt>
            <dd className="mt-1 font-semibold text-ink">Verified password session</dd>
          </div>
        </dl>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-[11.5px] leading-relaxed text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200">
          <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="h-3.5 w-3.5" /> Access boundary</p>
          <p className="mt-1">
            This workspace enforces role checks on every route and on every write operation. In production the same rules
            are declared in PostgreSQL Row Level Security policies under <code className="rounded bg-blue-100 px-1 dark:bg-blue-500/20">/supabase/migrations</code> and cannot be bypassed from the client.
          </p>
        </div>
        <p className="text-[10.5px] leading-relaxed text-muted">
          {isSupabaseConfigured
            ? "Live mode: department directory data is read from Supabase. Other academic workflows are unavailable and do not use demo records."
            : "Demonstration workspace: data is stored in the browser repository so academic workflows can be exercised end-to-end. Set the Supabase environment variables documented in the README to connect the hosted backend."}
        </p>
      </div>
    </Modal>
  );
}

export function AppShell() {
  const { db, session, user, student, signOut, markNotificationRead, markAllNotificationsRead, liveDataError } = useApp();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem("git_sms_sidebar") === "collapsed";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);

  const role = (session?.role ?? "student") as Role;
  const meta = roleMeta[role];
  const navItems = navigationForRole(role).flatMap((group) => group.items);
  const notifications = notificationsFor(db, {
    id: session?.userId ?? "",
    role,
    departmentId: role === "student" ? student?.departmentId : user?.departmentId,
  });
  const unread = notifications.filter((n) => !n.readBy.includes(session?.userId ?? "")).length;
  const displayName = role === "student" ? student?.fullName ?? "Student" : user?.fullName ?? "User";
  const email = role === "student" ? `${student?.rollNumber ?? ""}@student.git.edu` : user?.email ?? "";

  const current = useMemo(() => {
    const exact = navItems.find((item) => item.to === location.pathname);
    if (exact) return exact.label;
    const longest = navItems
      .filter((item) => location.pathname.startsWith(`${item.to}/`))
      .sort((a, b) => b.to.length - a.to.length)[0];
    return longest?.label ?? "Overview";
  }, [location.pathname, navItems]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("git_sms_sidebar", next ? "collapsed" : "expanded");
      } catch {
        /* noop */
      }
      return next;
    });
  };

  const handleNotification = async (id: string, href?: string) => {
    try {
      await markNotificationRead(id);
      const ownPrefix = `/${role}`;
      if (href && (href.startsWith(ownPrefix) || role === "admin")) navigate(href);
      else navigate(`/${role}/notifications`);
    } catch (error) {
      toast({ title: "Unable to update notification", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
    }
  };

  return (
    <div className="min-h-screen bg-app">
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-40 hidden border-r border-white/5 transition-[width] duration-300 lg:block",
          collapsed ? "w-[76px]" : "w-[264px]"
        )}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={toggleCollapse} />
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="no-print fixed inset-0 z-50 lg:hidden">
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-navy-deep/60 backdrop-blur-sm"
              aria-label="Close navigation"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              className="relative h-full w-[268px] shadow-2xl"
            >
              <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} onToggleCollapse={toggleCollapse} />
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute top-4 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <div className={cn("flex min-h-screen flex-col transition-[padding] duration-300", collapsed ? "lg:pl-[76px]" : "lg:pl-[264px]")}>
        <header className="no-print sticky top-0 z-30 border-b border-line bg-card/85 backdrop-blur-xl">
          <div className="flex h-[62px] items-center gap-2 px-3 sm:px-5 lg:px-7">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <MenuIcon className="h-5 w-5" />
            </Button>
            <div className="hidden min-w-0 items-center gap-1.5 text-[11.5px] sm:flex">
              <Link to={`/${role}`} className="flex items-center gap-1.5 text-muted transition hover:text-ink">
                <Home className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{meta.short}</span>
              </Link>
              <ChevronRight className="h-3 w-3 text-muted/60" />
              <span className="max-w-[160px] truncate font-semibold text-ink">{current}</span>
            </div>
            <button
              onClick={() => setSearchOpen(true)}
              className="group ml-auto flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-elevated text-muted transition hover:border-line-strong hover:text-ink sm:ml-auto sm:w-[268px] sm:justify-start sm:gap-2.5 sm:px-3"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden flex-1 truncate text-left text-[12px] sm:inline">Search workspace…</span>
              <kbd className="hidden rounded border border-line bg-card px-1.5 py-0.5 text-[9.5px] font-semibold text-muted sm:inline">⌘K</kbd>
            </button>
            <div className="ml-1 flex items-center gap-1 sm:gap-1.5">
              <div className="mr-1 hidden items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[11px] font-semibold text-muted xl:flex">
                <CalendarRange className="h-3.5 w-3.5" />
                {db.settings.currentAcademicYear}
              </div>
              <Button variant="ghost" size="icon" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              <Menu
                className="w-[340px] p-0"
                trigger={
                  <button
                    className="relative flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-elevated hover:text-ink"
                    aria-label="Notifications"
                  >
                    <Bell className="h-[18px] w-[18px]" />
                    {unread > 0 ? (
                      <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-royal px-1 text-[9px] font-bold text-white ring-2 ring-card">
                        {unread > 9 ? "9+" : unread}
                      </span>
                    ) : null}
                  </button>
                }
              >
                <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
                  <div>
                    <p className="text-[12.5px] font-bold text-ink">Notifications</p>
                    <p className="text-[10px] text-muted">{unread} unread · scoped to your role</p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await markAllNotificationsRead();
                      } catch (error) {
                        toast({ title: "Unable to update notifications", description: error instanceof Error ? error.message : "Try again.", tone: "error" });
                      }
                    }}
                    className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-royal hover:bg-royal/10"
                  >
                    <CheckCheck className="h-3 w-3" /> Mark all
                  </button>
                </div>
                <div className="scroll-thin max-h-[340px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[11.5px] text-muted">You're all caught up.</p>
                  ) : (
                    notifications.slice(0, 6).map((item) => {
                      const Icon = iconByType[item.type] ?? Info;
                      const isUnread = !item.readBy.includes(session?.userId ?? "");
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleNotification(item.id, item.href)}
                          className={cn(
                            "flex w-full items-start gap-2.5 border-b border-line/70 px-3.5 py-2.5 text-left transition hover:bg-elevated",
                            isUnread && "bg-royal/[0.035]"
                          )}
                        >
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-elevated text-muted">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-[11.5px] font-bold text-ink">{item.title}</span>
                              {isUnread ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-royal" /> : null}
                            </span>
                            <span className="mt-0.5 block line-clamp-2 text-[10.5px] leading-relaxed text-muted">{item.message}</span>
                            <span className="mt-0.5 block text-[9.5px] text-muted/80">{relativeTime(item.createdAt)}</span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
                <button
                  onClick={() => navigate(`/${role}/notifications`)}
                  className="flex w-full items-center justify-center gap-1 px-3 py-2.5 text-[11px] font-semibold text-royal hover:bg-royal/5"
                >
                  View all notifications <ArrowUpRight className="h-3 w-3" />
                </button>
              </Menu>
              <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
              <Menu
                className="w-[248px]"
                trigger={
                  <button className="flex items-center gap-2 rounded-xl p-1 pr-1.5 transition hover:bg-elevated" aria-label="Account menu">
                    <Avatar name={displayName} tone={user?.avatarTone ?? "royal"} size="sm" />
                    <span className="hidden min-w-0 text-left md:block">
                      <span className="block max-w-[132px] truncate text-[11.5px] font-bold text-ink">{displayName}</span>
                      <span className="block text-[9.5px] font-medium text-muted">{meta.label}</span>
                    </span>
                    <ChevronRight className="hidden h-3 w-3 rotate-90 text-muted md:block" />
                  </button>
                }
              >
                <div className="mb-1 flex items-center gap-2 border-b border-line px-2 py-2">
                  <Avatar name={displayName} tone={user?.avatarTone ?? "royal"} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-bold text-ink">{displayName}</p>
                    <p className="truncate text-[10px] text-muted">{email}</p>
                  </div>
                </div>
                <MenuItem icon={User} onClick={() => navigate(role === "student" ? "/student/profile" : `/${role}`)}>
                  {role === "student" ? "My profile" : "My workspace"}
                </MenuItem>
                <MenuItem icon={Bell} onClick={() => navigate(`/${role}/notifications`)}>Notifications</MenuItem>
                <MenuItem icon={ShieldCheck} onClick={() => setAccessOpen(true)}>Workspace & access</MenuItem>
                <MenuItem icon={HelpCircle} onClick={() => toast({ title: "Support desk", description: "Email support@git.edu — the registrar's office responds within one working day.", tone: "info" })}>
                  Help & support
                </MenuItem>
                <div className="my-1 h-px bg-line" />
                <MenuItem icon={LogOut} destructive onClick={() => { signOut(); navigate("/login"); }}>
                  Sign out
                </MenuItem>
              </Menu>
            </div>
          </div>
        </header>

        <main className="print-full flex-1 px-3.5 py-5 sm:px-5 lg:px-7 lg:py-6">
          <div className="mx-auto w-full max-w-[1400px]">
            {session?.method === "supabase" ? (
              <div className="mb-4 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                Live Supabase mode is active. Only the RLS-protected department directory (list, create, edit and activate)
                is connected. Other academic workflows are intentionally unavailable and never fall back to demo data.
                {liveDataError ? <span className="mt-1 block font-semibold">Department data could not be loaded: {liveDataError}</span> : null}
              </div>
            ) : null}
            <Outlet />
          </div>
        </main>

        <footer className="no-print border-t border-line px-4 py-3.5 sm:px-6">
          <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-2 text-[10.5px] text-muted sm:flex-row">
            <p>© {new Date().getFullYear()} Global Institute of Technology · Student Management System</p>
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              {roleMeta[role].label} session · {db.settings.currentAcademicYear} · {db.settings.institutionName.split(" ").slice(0, 2).join(" ")}
            </p>
          </div>
        </footer>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <AccessModal open={accessOpen} onClose={() => setAccessOpen(false)} />
    </div>
  );
}
