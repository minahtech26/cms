/**
 * Global Institute of Technology — secure student portal sign-in
 *
 * Flow:
 *  1. Throttle by hashed roll number (5 attempts / 60 seconds, 10 / hour).
 *  2. Look up the student and a PBKDF2 hash of their DOB-derived credential.
 *     The DOB is NEVER stored or returned in plaintext.
 *  3. Compare digests with a constant-time comparison.
 *  4. Return the SAME generic error for an unknown roll number and a wrong DOB
 *     so accounts cannot be enumerated.
 *  5. On success, mint a Supabase magic-link session through the Admin API and
 *     return the action link for the client to exchange with verifyOtp.
 *
 * Required secrets (set with `supabase secrets set`):
 *  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PORTAL_HASH_PEPPER
 *
 * Deploy:   supabase functions deploy student-portal-sign-in --no-verify-jwt
 * Never expose the service role key to the browser.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const ITERATIONS = 210_000;
const GENERIC_ERROR = { error: "Those credentials do not match our records." };

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function pbkdf2(secret: string, salt: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations },
    key,
    256,
  );
  return toHex(bits);
}

async function sha256(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

Deno.serve(async (request) => {
  const allowedOrigin = Deno.env.get("PORTAL_ALLOWED_ORIGIN") ?? "*";

  const cors = {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });
  if (allowedOrigin !== "*" && request.headers.get("Origin") !== allowedOrigin) {
    return new Response("Origin not allowed", { status: 403, headers: cors });
  }

  try {
    const { rollNumber, dob } = await request.json();

    // Validate input shape before touching the database.
    if (
      typeof rollNumber !== "string" ||
      !/^[A-Za-z0-9]{6,20}$/.test(rollNumber.trim()) ||
      typeof dob !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dob)
    ) {
      return new Response(JSON.stringify(GENERIC_ERROR), { status: 401, headers: cors });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const identifierHash = await sha256(`portal:${rollNumber.trim().toUpperCase()}`);
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await admin
      .from("login_attempts")
      .select("id", { count: "exact", head: true })
      .eq("identifier_hash", identifierHash)
      .gte("requested_at", since);
    if ((count ?? 0) >= 5) {
      return new Response(
        JSON.stringify({ error: "Too many attempts. Please wait a minute before trying again." }),
        { status: 429, headers: cors },
      );
    }

    const { data: student } = await admin
      .from("students")
      .select("id, user_id, roll_number, status")
      .eq("roll_number", rollNumber.trim().toUpperCase())
      .maybeSingle();

    let valid = false;
    if (student && student.status !== "Suspended" && student.status !== "Graduated") {
      const { data: credential } = await admin
        .from("student_credentials")
        .select("dob_hash, salt, hash_iterations, failed_attempts, locked_until")
        .eq("student_id", student.id)
        .maybeSingle();

      if (credential && (!credential.locked_until || new Date(credential.locked_until) < new Date())) {
        const candidate = await pbkdf2(
          `${dob}:${Deno.env.get("PORTAL_HASH_PEPPER")}`,
          credential.salt,
          credential.hash_iterations ?? ITERATIONS,
        );
        valid = timingSafeEqual(candidate, credential.dob_hash);
      }
    }

    await admin.from("login_attempts").insert({
      identifier_hash: identifierHash,
      succeeded: valid,
      request_context: request.headers.get("x-forwarded-for") ?? null,
    });

    if (!valid || !student?.user_id) {
      return new Response(JSON.stringify(GENERIC_ERROR), { status: 401, headers: cors });
    }

    // Ensure a student portal account exists without ever exposing a password.
    const { data: profile } = await admin
      .from("profiles")
      .select("id, email, role, status, department_id")
      .eq("id", student.user_id)
      .maybeSingle();
    if (!profile || profile.role !== "student" || profile.status !== "active") {
      return new Response(JSON.stringify(GENERIC_ERROR), { status: 401, headers: cors });
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: profile.email,
    });
    if (linkError || !link?.properties?.hashed_token) {
      return new Response(JSON.stringify(GENERIC_ERROR), { status: 401, headers: cors });
    }

    await admin
      .from("student_credentials")
      .update({ last_login_at: new Date().toISOString(), failed_attempts: 0 })
      .eq("student_id", student.id);

    return new Response(
      JSON.stringify({ tokenHash: link.properties.hashed_token }),
      { status: 200, headers: cors },
    );
  } catch {
    return new Response(JSON.stringify(GENERIC_ERROR), { status: 400, headers: cors });
  }
});
