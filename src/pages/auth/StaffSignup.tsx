import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { ArrowLeft, BriefcaseBusiness, CheckCircle2, GraduationCap, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { staffApplicationSchema, type StaffApplicationInput } from "@/schemas";

async function getFunctionError(error: unknown): Promise<string> {
  if (error && typeof error === "object" && "context" in error && error.context instanceof Response) {
    try {
      const body: unknown = await error.context.clone().json();
      if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
        return body.error;
      }
    } catch {
      // Fall back to the SDK error when the response is not JSON.
    }
  }
  return error instanceof Error ? error.message : "Unable to submit your application.";
}

export default function StaffSignupPage() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<StaffApplicationInput>({
    resolver: zodResolver(staffApplicationSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      employeeId: "",
      requestedDepartment: "",
      designation: "",
      qualification: "",
      joiningDate: new Date().toISOString().slice(0, 10),
    },
  });

  const submit = async (values: StaffApplicationInput) => {
    setServerError(null);
    if (!isSupabaseConfigured || !supabase) {
      setServerError("Staff applications are currently unavailable. Please contact the institution administrator.");
      return;
    }
    try {
      const { error } = await supabase.functions.invoke("submit-staff-application", { body: values });
      if (error) {
        setServerError(await getFunctionError(error));
        return;
      }
      setSubmitted(true);
    } catch (error) {
      setServerError(await getFunctionError(error));
    }
  };

  return (
    <main className="min-h-screen bg-app px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link to="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-royal to-sky text-white">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-extrabold tracking-[0.12em] text-ink">GLOBAL INSTITUTE OF TECHNOLOGY</p>
            <p className="text-xs text-muted">Teaching staff application</p>
          </div>
        </div>

        <Card className="p-5 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h1 className="mt-4 text-2xl font-extrabold text-ink">Application submitted</h1>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
                The administrator will review your details and assign your department. If approved, you’ll receive an
                invitation at your email address to set up your sign-in. You won’t have staff portal access before approval.
              </p>
              <Link to="/login" className="mt-6 inline-block">
                <Button variant="secondary">Return to sign in</Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <p className="flex items-center gap-2 text-xs font-bold tracking-widest text-royal uppercase">
                  <BriefcaseBusiness className="h-4 w-4" /> Staff registration
                </p>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">Apply to join our faculty</h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Submit your professional details for administrator review. Department assignment and staff access are
                  granted only after approval.
                </p>
              </div>

              {serverError ? <Alert className="mb-5" tone="red" title="Application not submitted">{serverError}</Alert> : null}
              {!isSupabaseConfigured ? (
                <Alert className="mb-5" tone="amber" title="Applications are not configured">
                  This site must be connected to the institution’s Supabase project before applications can be accepted.
                </Alert>
              ) : null}

              <form onSubmit={form.handleSubmit(submit)} className="space-y-5" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" required error={form.formState.errors.fullName?.message}>
                    <Input {...form.register("fullName")} autoComplete="name" placeholder="Your full legal name" />
                  </Field>
                  <Field label="Email address" required error={form.formState.errors.email?.message} hint="An invitation will be sent here after approval.">
                    <Input {...form.register("email")} type="email" autoComplete="email" placeholder="you@example.com" />
                  </Field>
                  <Field label="Phone number" required error={form.formState.errors.phone?.message}>
                    <Input {...form.register("phone")} type="tel" autoComplete="tel" placeholder="+91 98765 43210" />
                  </Field>
                  <Field label="Employee ID" required error={form.formState.errors.employeeId?.message}>
                    <Input {...form.register("employeeId")} placeholder="Your institutional employee ID" />
                  </Field>
                  <Field label="Designation" required error={form.formState.errors.designation?.message}>
                    <Input {...form.register("designation")} placeholder="Assistant Professor" />
                  </Field>
                  <Field label="Qualification" required error={form.formState.errors.qualification?.message}>
                    <Input {...form.register("qualification")} placeholder="M.Tech, Ph.D., etc." />
                  </Field>
                  <Field label="Joining date" required error={form.formState.errors.joiningDate?.message}>
                    <Input {...form.register("joiningDate")} type="date" />
                  </Field>
                  <Field label="Preferred department" error={form.formState.errors.requestedDepartment?.message} hint="Optional preference; the administrator makes the final assignment.">
                    <Input {...form.register("requestedDepartment")} placeholder="For example, Computer Science" />
                  </Field>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-relaxed text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200">
                  <p className="flex items-center gap-2 font-bold"><ShieldCheck className="h-4 w-4" /> Approval required</p>
                  <p className="mt-1">This form does not create an account or grant access. If approved, the administrator will assign your department and email you a secure invitation to set your password.</p>
                </div>
                <div className="flex flex-wrap justify-end gap-3">
                  <Link to="/login"><Button type="button" variant="secondary">Cancel</Button></Link>
                  <Button type="submit" loading={form.formState.isSubmitting} disabled={!isSupabaseConfigured}>Submit application</Button>
                </div>
              </form>
            </>
          )}
        </Card>
      </div>
    </main>
  );
}
