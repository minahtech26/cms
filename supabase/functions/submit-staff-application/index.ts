import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type ApplicationInput = {
  fullName?: unknown;
  email?: unknown;
  phone?: unknown;
  employeeId?: unknown;
  requestedDepartment?: unknown;
  designation?: unknown;
  qualification?: unknown;
  joiningDate?: unknown;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashKey(value: string, pepper: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${pepper}:${value}`));
  return toHex(new Uint8Array(digest));
}

function response(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (request) => {
  const allowedOrigin = Deno.env.get("PORTAL_ALLOWED_ORIGIN");
  if (!allowedOrigin) return new Response("Application service is not configured.", { status: 500 });
  const origin = request.headers.get("Origin") ?? "";
  if (origin !== allowedOrigin) return response({ error: "Origin not allowed." }, 403, allowedOrigin);
  if (request.method === "OPTIONS") return new Response("ok", {
    headers: {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
  if (request.method !== "POST") return response({ error: "Method not allowed." }, 405, allowedOrigin);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const pepper = Deno.env.get("PORTAL_HASH_PEPPER");
  if (!url || !serviceRoleKey || !pepper) return response({ error: "Application service is not configured." }, 500, allowedOrigin);

  let input: ApplicationInput;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response({ error: "Invalid request body." }, 400, allowedOrigin);
    }
    input = body as ApplicationInput;
  } catch {
    return response({ error: "Invalid request body." }, 400, allowedOrigin);
  }

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const employeeId = typeof input.employeeId === "string" ? input.employeeId.trim() : "";
  const requestedDepartment = typeof input.requestedDepartment === "string" ? input.requestedDepartment.trim() : "";
  const designation = typeof input.designation === "string" ? input.designation.trim() : "";
  const qualification = typeof input.qualification === "string" ? input.qualification.trim() : "";
  const joiningDate = typeof input.joiningDate === "string" ? input.joiningDate : "";
  if (
    fullName.length < 3 || fullName.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !/^[+]?[\d\s().-]{7,24}$/.test(phone) ||
    employeeId.length < 3 || employeeId.length > 40 ||
    requestedDepartment.length > 120 ||
    designation.length < 2 || designation.length > 100 ||
    qualification.length < 2 || qualification.length > 160 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) ||
    Number.isNaN(Date.parse(`${joiningDate}T00:00:00Z`)) ||
    new Date(`${joiningDate}T00:00:00Z`).toISOString().slice(0, 10) !== joiningDate
  ) {
    return response({ error: "Enter valid values for all required staff application fields." }, 400, allowedOrigin);
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || "unknown";
  const rateChecks = [
    { key: `ip:${forwardedIp}`, limit: 10, windowSeconds: 900 },
    { key: `email:${email}`, limit: 3, windowSeconds: 86400 },
  ];
  for (const check of rateChecks) {
    const { data: allowed, error } = await admin.rpc("consume_staff_application_rate_limit", {
      p_key_hash: await hashKey(check.key, pepper),
      p_limit: check.limit,
      p_window_seconds: check.windowSeconds,
    });
    if (error) return response({ error: "Unable to submit the application right now. Please try again later." }, 500, allowedOrigin);
    if (!allowed) return response({ error: "Too many application attempts. Please try again later." }, 429, allowedOrigin);
  }

  const { error: cleanupError } = await admin.from("staff_application_rate_limits")
    .delete()
    .lt("window_started_at", new Date(Date.now() - 86400000).toISOString());
  if (cleanupError) {
    return response({ error: "Unable to submit the application right now. Please try again later." }, 500, allowedOrigin);
  }

  const { data: existingProfile, error: profileError } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", email)
    .maybeSingle();
  if (profileError) return response({ error: "Unable to verify the email address." }, 500, allowedOrigin);
  if (existingProfile) return response({ error: "An account already uses this email. Contact the administrator." }, 409, allowedOrigin);

  const { data: existingEmployee, error: employeeError } = await admin
    .from("staff_details")
    .select("id")
    .ilike("employee_id", employeeId)
    .maybeSingle();
  if (employeeError) return response({ error: "Unable to verify the employee ID." }, 500, allowedOrigin);
  if (existingEmployee) return response({ error: "This employee ID is already registered." }, 409, allowedOrigin);

  const { error: insertError } = await admin.from("staff_applications").insert({
    full_name: fullName,
    email,
    phone,
    employee_id: employeeId,
    requested_department: requestedDepartment,
    designation,
    qualification,
    joining_date: joiningDate,
  });
  if (insertError?.code === "23505") {
    return response({ error: "A pending application already uses this email address or employee ID." }, 409, allowedOrigin);
  }
  if (insertError) return response({ error: "Unable to submit the application. Please try again later." }, 500, allowedOrigin);
  return response({ submitted: true }, 201, allowedOrigin);
});
