import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type ReviewInput = {
  applicationId?: unknown;
  action?: unknown;
  departmentId?: unknown;
};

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
  if (!allowedOrigin) return new Response("Application review is not configured.", { status: 500 });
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

  const authorization = request.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const siteUrl = Deno.env.get("SITE_URL");
  if (!authorization || !url || !anonKey || !serviceRoleKey || !siteUrl) {
    return response({ error: "Application review is not configured or you are not signed in." }, 401, allowedOrigin);
  }

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return response({ error: "Authentication required." }, 401, allowedOrigin);

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile, error: callerProfileError } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", caller.id)
    .maybeSingle();
  if (callerProfileError) return response({ error: "Unable to verify administrator access." }, 500, allowedOrigin);
  if (callerProfile?.role !== "admin" || callerProfile.status !== "active") {
    return response({ error: "Only an active administrator can review staff applications." }, 403, allowedOrigin);
  }

  let input: ReviewInput;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response({ error: "Invalid request body." }, 400, allowedOrigin);
    }
    input = body as ReviewInput;
  } catch {
    return response({ error: "Invalid request body." }, 400, allowedOrigin);
  }
  if (typeof input.applicationId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.applicationId) ||
      !["approve", "reject"].includes(String(input.action))) {
    return response({ error: "Select a valid application and review action." }, 400, allowedOrigin);
  }

  const { data: application, error: applicationError } = await admin
    .from("staff_applications")
    .select("*")
    .eq("id", input.applicationId)
    .eq("status", "pending")
    .maybeSingle();
  if (applicationError) return response({ error: "Unable to load the pending application." }, 500, allowedOrigin);
  if (!application) return response({ error: "This application has already been reviewed or does not exist." }, 404, allowedOrigin);

  if (input.action === "reject") {
    const { data: reviewed, error } = await admin.from("staff_applications")
      .update({ status: "rejected", reviewed_by: caller.id, reviewed_at: new Date().toISOString() })
      .eq("id", application.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (error) return response({ error: "Unable to reject this application." }, 500, allowedOrigin);
    if (!reviewed) return response({ error: "This application has already been reviewed." }, 409, allowedOrigin);
    return response({ reviewed: true, status: "rejected" }, 200, allowedOrigin);
  }

  if (typeof input.departmentId !== "string") {
    return response({ error: "Choose a department before approving this application." }, 400, allowedOrigin);
  }
  const { data: department, error: departmentError } = await admin
    .from("departments")
    .select("id")
    .eq("id", input.departmentId)
    .eq("status", "active")
    .maybeSingle();
  if (departmentError) return response({ error: "Unable to verify the selected department." }, 500, allowedOrigin);
  if (!department) return response({ error: "Choose an active department." }, 400, allowedOrigin);

  const { data: existingProfile, error: existingProfileError } = await admin
    .from("profiles").select("id").ilike("email", application.email).maybeSingle();
  if (existingProfileError) return response({ error: "Unable to verify the applicant's email." }, 500, allowedOrigin);
  if (existingProfile) return response({ error: "An account already uses this email. Resolve the duplicate before approval." }, 409, allowedOrigin);
  const { data: existingEmployee, error: existingEmployeeError } = await admin
    .from("staff_details").select("id").ilike("employee_id", application.employee_id).maybeSingle();
  if (existingEmployeeError) return response({ error: "Unable to verify the employee ID." }, 500, allowedOrigin);
  if (existingEmployee) return response({ error: "This employee ID is already assigned. Resolve the duplicate before approval." }, 409, allowedOrigin);

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(application.email, {
    redirectTo: `${siteUrl.replace(/\/+$/, "")}/set-password`,
    data: { full_name: application.full_name },
  });
  if (inviteError || !invited.user) {
    return response({ error: inviteError?.message ?? "Could not invite the applicant." }, 400, allowedOrigin);
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: invited.user.id,
    full_name: application.full_name,
    email: application.email,
    role: "staff",
    phone: application.phone,
    department_id: department.id,
    designation: application.designation,
    status: "active",
  });
  if (profileError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invited.user.id);
    return response({
      error: `Staff profile creation failed (${profileError.message})${cleanupError ? `; invited Auth user cleanup also failed (${cleanupError.message})` : ""}.`,
    }, cleanupError ? 500 : 400, allowedOrigin);
  }

  const { error: detailsError } = await admin.from("staff_details").insert({
    profile_id: invited.user.id,
    employee_id: application.employee_id,
    designation: application.designation,
    qualification: application.qualification,
    joining_date: application.joining_date,
    department_id: department.id,
    is_hod: false,
  });
  if (detailsError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invited.user.id);
    return response({
      error: `Staff details creation failed (${detailsError.message})${cleanupError ? `; invited Auth user cleanup also failed (${cleanupError.message})` : ""}.`,
    }, cleanupError ? 500 : 400, allowedOrigin);
  }

  const { data: reviewed, error: reviewError } = await admin.from("staff_applications")
    .update({
      status: "approved",
      department_id: department.id,
      profile_id: invited.user.id,
      reviewed_by: caller.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", application.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (reviewError || !reviewed) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invited.user.id);
    return response({
      error: `Application approval did not complete${reviewError ? ` (${reviewError.message})` : ""}${cleanupError ? `; invited account cleanup also failed (${cleanupError.message})` : ""}.`,
    }, 500, allowedOrigin);
  }

  return response({ reviewed: true, status: "approved", invited: true }, 200, allowedOrigin);
});
