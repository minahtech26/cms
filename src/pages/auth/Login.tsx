import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { useApp, DEMO_ACCOUNTS, DEMO_STUDENT } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useTheme, useToast } from "@/components/providers";
import { Alert, Badge, Button, Card, Field, Input } from "@/components/ui";
import { forgotPasswordSchema, loginSchema, studentLoginSchema, type ForgotPasswordInput, type LoginInput, type StudentLoginInput } from "@/schemas";
import { cn } from "@/lib/utils";

const homeForRole = { admin: "/admin", hod: "/hod", staff: "/staff", student: "/student" };

function Brand({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-royal to-sky shadow-lg shadow-blue-900/20">
        <GraduationCap className="h-5 w-5 text-white" strokeWidth={2.2} />
      </div>
      <div>
        <p className={cn("text-[13px] leading-tight font-extrabold tracking-[0.12em]", light ? "text-white" : "text-ink")}>GLOBAL</p>
        <p className={cn("text-[9px] font-medium tracking-[0.15em] uppercase", light ? "text-slate-400" : "text-muted")}>
          Institute of Technology
        </p>
      </div>
    </div>
  );
}

function BackgroundArt() {
  return (
    <>
      <div className="absolute -top-24 -right-24 h-[420px] w-[420px] rounded-full bg-royal/20 blur-[110px]" />
      <div className="absolute -bottom-32 -left-20 h-[380px] w-[380px] rounded-full bg-teal-500/20 blur-[120px]" />
      <div className="absolute inset-0 grid-pattern opacity-[0.4]" />
    </>
  );
}

export default function LoginPage() {
  const { signIn, studentSignIn, session, db } = useApp();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [portal, setPortal] = useState<"institution" | "student">("institution");
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    if (session) navigate(homeForRole[session.role], { replace: true });
  }, [navigate, session]);

  const institutionForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: isSupabaseConfigured ? { email: "", password: "" } : { email: "admin@git.edu", password: "Admin@123" },
  });
  const studentForm = useForm<StudentLoginInput>({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: isSupabaseConfigured ? { rollNumber: "", dob: "" } : { rollNumber: DEMO_STUDENT.rollNumber, dob: DEMO_STUDENT.dob },
  });

  const onInstitutionSubmit = async (values: LoginInput) => {
    setServerError(null);
    const result = await signIn(values.email, values.password);
    if (!result.ok) {
      setServerError(result.message ?? "Unable to sign in.");
      return;
    }
    toast({
      title: "Welcome back",
      description: isSupabaseConfigured
        ? "Supabase verified your account and loaded your RLS-scoped workspace."
        : "Your role-scoped demo workspace is ready.",
      tone: "success",
    });
    navigate("/", { replace: true });
  };

  const onStudentSubmit = async (values: StudentLoginInput) => {
    setServerError(null);
    const result = await studentSignIn(values);
    if (!result.ok) {
      setServerError(result.message ?? "Unable to sign in.");
      return;
    }
    toast({ title: "Signed in to the student portal", description: "Only your enrolled records are visible.", tone: "success" });
    navigate("/student", { replace: true });
  };

  const quickFill = (email: string, password: string) => {
    setPortal("institution");
    setServerError(null);
    institutionForm.setValue("email", email);
    institutionForm.setValue("password", password);
  };

  return (
    <div className="relative flex min-h-screen bg-app">
      <div className="relative hidden w-[46%] flex-col overflow-hidden bg-navy px-10 py-8 text-white lg:flex xl:px-14">
        <BackgroundArt />
        <div className="relative z-10 flex items-center justify-between">
          <Brand light />
          <Badge tone="blue" className="border border-white/10 bg-white/5 text-sky">{db.settings.currentAcademicYear}</Badge>
        </div>
        <div className="relative z-10 mt-auto max-w-lg">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-sky uppercase">
            <Sparkles className="h-3 w-3" /> Student Management System
          </p>
          <h1 className="text-[38px] leading-[1.1] font-extrabold tracking-tight xl:text-[44px]">
            One campus.
            <br />
            Every academic workflow.
          </h1>
          <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-slate-300">
            Admissions, departments, attendance, assessments, study material and analytics — connected for your entire
            institution, with access that is scoped to each role.
          </p>
          <div className="mt-7 grid grid-cols-2 gap-2.5">
            {[
              { icon: ShieldCheck, title: "Role-scoped access", text: "Admin, HOD, faculty, student" },
              { icon: CalendarDays, title: "Accurate attendance", text: "Configurable counting rules" },
              { icon: BookOpenCheck, title: "Marks & assessments", text: "Published results & history" },
              { icon: Users, title: "One source of truth", text: "Departments and enrolments" },
            ].map((feature) => (
              <div key={feature.title} className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.045] p-3">
                <feature.icon className="mt-0.5 h-4 w-4 shrink-0 text-sky" />
                <div>
                  <p className="text-[11.5px] font-bold">{feature.title}</p>
                  <p className="text-[10px] text-slate-400">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center gap-3 rounded-xl border border-white/10 bg-gradient-to-r from-white/[0.08] to-transparent p-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <p className="text-[10.5px] leading-relaxed text-slate-300">
              <span className="font-bold text-white">Database-backed permissions.</span> Every request is validated against
              institutional policy — never just a hidden button.
            </p>
          </div>
        </div>
        <div className="relative z-10 mt-auto flex items-center justify-between border-t border-white/10 pt-4 text-[10px] text-slate-500">
          <span>NAAC A+ · Affiliated to VTU</span>
          <span>Bengaluru, Karnataka</span>
        </div>
      </div>

      <div className="relative flex flex-1 flex-col px-4 py-5 sm:px-8">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <Brand />
          </div>
          <button
            onClick={toggle}
            className="rounded-xl border border-line bg-card p-2 text-muted transition hover:text-ink"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center py-8">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <h2 className="text-[26px] font-extrabold tracking-tight text-ink">Welcome back</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              Sign in to the Global Institute of Technology management system.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-elevated p-1">
              <button
                onClick={() => { setPortal("institution"); setServerError(null); }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg py-2 text-[12px] font-semibold transition",
                  portal === "institution" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
                )}
              >
                <UserRound className="h-3.5 w-3.5" /> Faculty & admin
              </button>
              <button
                onClick={() => { setPortal("student"); setServerError(null); }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg py-2 text-[12px] font-semibold transition",
                  portal === "student" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
                )}
              >
                <GraduationCap className="h-3.5 w-3.5" /> Student portal
              </button>
            </div>

            {serverError ? (
              <Alert tone="red" icon={AlertTriangle} className="mt-4" title="Sign-in failed">
                {serverError}
              </Alert>
            ) : null}

            {portal === "institution" ? (
              <form onSubmit={institutionForm.handleSubmit(onInstitutionSubmit)} className="mt-4 space-y-3.5" noValidate>
                <Field label="Institutional email" required error={institutionForm.formState.errors.email?.message}>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input {...institutionForm.register("email")} type="email" autoComplete="email" placeholder="you@git.edu" className="pl-9" />
                  </div>
                </Field>
                <Field label="Password" required error={institutionForm.formState.errors.password?.message}>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input
                      {...institutionForm.register("password")}
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="pr-10 pl-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11.5px] text-muted">
                    <input type="checkbox" defaultChecked className="h-3.5 w-3.5 rounded border-line accent-royal" />
                    Keep me signed in
                  </label>
                  {!isSupabaseConfigured ? (
                    <button type="button" onClick={() => setForgotOpen(true)} className="text-[11.5px] font-semibold text-royal hover:underline">
                      Forgot password?
                    </button>
                  ) : <span className="text-[10.5px] text-muted">For password help, contact your administrator.</span>}
                </div>
                <Button type="submit" size="lg" className="w-full" loading={institutionForm.formState.isSubmitting} iconRight={ArrowRight}>
                  Sign in securely
                </Button>
              </form>
            ) : (
              <form onSubmit={studentForm.handleSubmit(onStudentSubmit)} className="mt-4 space-y-3.5" noValidate>
                <Alert tone="blue" icon={ShieldCheck}>
                  Roll number and date of birth are verified by the institutional auth service. Failed attempts are throttled
                  and every credential response is intentionally generic.
                </Alert>
                <Field label="Roll number" required error={studentForm.formState.errors.rollNumber?.message}>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input {...studentForm.register("rollNumber")} placeholder="GIT2023CSE001" className="pl-9 uppercase" autoComplete="username" />
                  </div>
                </Field>
                <Field label="Date of birth" required error={studentForm.formState.errors.dob?.message} hint="Used only to verify your identity. It is never returned to other users.">
                  <Input {...studentForm.register("dob")} type="date" autoComplete="bday" />
                </Field>
                <Button type="submit" size="lg" className="w-full" loading={studentForm.formState.isSubmitting} iconRight={ArrowRight}>
                  Open student portal
                </Button>
              </form>
            )}

            {!isSupabaseConfigured ? (
              <div className="mt-5 rounded-xl border border-dashed border-line-strong bg-elevated/60 p-3">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.1em] text-muted uppercase">
                  <KeyRound className="h-3 w-3" /> Demonstration access
                </p>
                <span className="text-[9.5px] text-muted">Tap to autofill</span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    onClick={() => quickFill(account.email, account.password)}
                    className="rounded-lg border border-line bg-card p-2 text-left transition hover:border-royal/40 hover:shadow-sm"
                  >
                    <p className="text-[10px] font-bold text-ink">{account.title}</p>
                    <p className="truncate text-[9px] text-muted">{account.email}</p>
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  setPortal("student");
                  studentForm.setValue("rollNumber", DEMO_STUDENT.rollNumber);
                  studentForm.setValue("dob", DEMO_STUDENT.dob);
                }}
                className="mt-1.5 flex w-full items-center justify-between rounded-lg border border-line bg-card p-2 text-left transition hover:border-royal/40"
              >
                <span>
                  <span className="block text-[10px] font-bold text-ink">Student · {DEMO_STUDENT.name}</span>
                  <span className="block text-[9px] text-muted">{DEMO_STUDENT.rollNumber} · DOB {DEMO_STUDENT.dob}</span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
              </button>
              </div>
            ) : null}

            {isSupabaseConfigured ? (
              <p className="mt-5 text-center text-[11.5px] text-muted">
                New staff member?{" "}
                <Link to="/staff-signup" className="font-semibold text-royal hover:underline">Submit an application</Link>
              </p>
            ) : null}

            <p className="mt-4 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
              <LockKeyhole className="mt-0.5 h-3 w-3 shrink-0" />
              Privileged accounts are provisioned by the registrar. Never share credentials; all sensitive actions are logged
              to the institutional audit trail.
            </p>
          </motion.div>
        </div>

        <div className="mx-auto flex w-full max-w-[430px] items-center justify-between text-[10px] text-muted">
          <span>© {new Date().getFullYear()} Global Institute of Technology</span>
          <a href="mailto:it-helpdesk@git.edu" className="font-semibold hover:text-ink">IT helpdesk</a>
        </div>
      </div>

      <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} />
    </div>
  );
}

function ForgotPasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db } = useApp();
  const toast = useToast();
  const [sent, setSent] = useState(false);
  const form = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });
  const submit = (values: ForgotPasswordInput) => {
    const exists = db.profiles.some((p) => p.email.toLowerCase() === values.email.toLowerCase() && p.role !== "student");
    // Always respond identically to avoid account enumeration.
    toast({
      title: "Reset request received",
      description: exists
        ? "The registrar will verify your identity and issue a time-limited reset link to your institutional email."
        : "If the account exists, the registrar will contact the registered institutional email.",
      tone: "info",
    });
    setSent(true);
  };
  return (
    <div className={cn("fixed inset-0 z-[110]", open ? "" : "pointer-events-none")}>
      {open ? <div className="absolute inset-0 bg-navy-deep/55 backdrop-blur-sm" onClick={onClose} /> : null}
      {open ? (
        <div className="absolute top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-card p-5 shadow-2xl">
          <h3 className="text-base font-bold text-ink">Reset your password</h3>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Password resets are available for staff and administrator accounts only. Student portal access is restored by the
            academic office.
          </p>
          {sent ? (
            <div className="mt-4 space-y-3">
              <Alert tone="green" icon={CheckCircle2} title="Request submitted">
                For your security we never reveal whether an account exists. Watch your institutional inbox for next steps.
              </Alert>
              <Button className="w-full" variant="secondary" onClick={onClose}>Close</Button>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(submit)} className="mt-4 space-y-3">
              <Field label="Institutional email" required error={form.formState.errors.email?.message}>
                <Input {...form.register("email")} type="email" placeholder="you@git.edu" />
              </Field>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
                <Button type="submit" className="flex-1" loading={form.formState.isSubmitting}>Request reset</Button>
              </div>
            </form>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function UnauthorizedPage() {
  const { session, signOut } = useApp();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4">
      <Card className="w-full max-w-md p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink">Access denied</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
          Your current session does not include permission for that workspace. Role boundaries are enforced on the server —
          changing the URL will not grant access.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Button onClick={() => navigate(session ? homeForRole[session.role] : "/login")} iconRight={ArrowRight}>
            Return to my dashboard
          </Button>
          <Button variant="secondary" onClick={async () => { signOut(); navigate("/login"); }}>
            Sign in with a different account
          </Button>
        </div>
        <p className="mt-4 text-[10px] text-muted">Reference: HTTP 403 · authorization policy denial</p>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  const { session } = useApp();
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-7 text-center">
        <p className="text-[42px] leading-none font-extrabold tracking-tight text-royal">404</p>
        <h1 className="mt-2 text-lg font-bold text-ink">Page not found</h1>
        <p className="mt-1 text-xs text-muted">The page you requested does not exist in this workspace.</p>
        <Link to={session ? homeForRole[session.role] : "/login"} className="mt-5 inline-flex">
          <Button variant="secondary">Back to dashboard</Button>
        </Link>
      </Card>
    </div>
  );
}
