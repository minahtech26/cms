import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { supabase } from "@/lib/supabase";

export default function SetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setChecking(false);
      return;
    }
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setHasSession(Boolean(data.session));
      setChecking(false);
    });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    if (!supabase) {
      setError("Supabase authentication is not configured.");
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    navigate("/", { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-app px-4 py-8">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Set your staff password</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Choose a password for your institutional account. Once saved, you’ll continue to your staff workspace.
        </p>
        {error ? <Alert className="mt-5" tone="red" title="Unable to set password">{error}</Alert> : null}
        {checking ? <p className="mt-5 text-sm text-muted">Verifying your invitation…</p> : null}
        {!checking && !hasSession ? (
          <div className="mt-5">
            <Alert tone="amber" title="Invitation link unavailable">
              This link may have expired or already been used. Contact the administrator to resend your invitation.
            </Alert>
            <Link to="/login" className="mt-4 inline-block"><Button variant="secondary">Go to sign in</Button></Link>
          </div>
        ) : null}
        {!checking && hasSession ? (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="New password" required hint="Use at least 8 characters.">
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
              />
            </Field>
            <Field label="Confirm password" required>
              <Input
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
                minLength={8}
              />
            </Field>
            <Button className="w-full" type="submit" loading={saving}>Save password</Button>
          </form>
        ) : null}
      </Card>
    </main>
  );
}
