import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type StaffInput = {
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  designation: string;
  employeeId: string;
  qualification: string;
  joiningDate: string;
  role: "staff" | "hod";
};

const allowedOrigin = Deno.env.get("PORTAL_ALLOWED_ORIGIN") ?? "*";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (allowedOrigin !== "*" && request.headers.get("Origin") !== allowedOrigin) {
    return json({ error: "Origin not allowed." }, 403);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "Authentication required." }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const siteUrl = Deno.env.get("SITE_URL");
  if (!url || !anonKey || !serviceRoleKey || !siteUrl) {
    return json({ error: "Staff provisioning is not configured on the server." }, 500);
  }

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return json({ error: "Authentication required." }, 401);

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile, error: callerProfileError } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", caller.id)
    .maybeSingle();
  if (callerProfileError) return json({ error: "Unable to verify administrator access." }, 500);
  if (callerProfile?.role !== "admin" || callerProfile.status !== "active") {
    return json({ error: "Only an active administrator can provision staff." }, 403);
  }

  let rawInput: unknown;
  try {
    rawInput = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  if (!rawInput || typeof rawInput !== "object") return json({ error: "Invalid request body." }, 400);
  const input = rawInput as StaffInput;

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const departmentId = typeof input.departmentId === "string" ? input.departmentId : "";
  const designation = typeof input.designation === "string" ? input.designation.trim() : "";
  const employeeId = typeof input.employeeId === "string" ? input.employeeId.trim() : "";
  const qualification = typeof input.qualification === "string" ? input.qualification.trim() : "";
  const joiningDate = typeof input.joiningDate === "string" ? input.joiningDate : "";
  if (
    fullName.length < 3 || fullName.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !departmentId || !designation || !employeeId || !qualification ||
    !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) ||
    !["staff", "hod"].includes(input.role)
  ) {
    return json({ error: "Complete every required staff field with a valid value." }, 400);
  }

  const { data: department, error: departmentError } = await admin
    .from("departments")
    .select("id")
    .eq("id", departmentId)
    .maybeSingle();
  if (departmentError) return json({ error: "Unable to verify the selected department." }, 500);
  if (!department) return json({ error: "The selected department does not exist." }, 400);

  const { data: authUser, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl.replace(/\/+$/, "")}/set-password`,
    data: { full_name: fullName },
  });
  if (inviteError || !authUser.user) {
    return json({ error: inviteError?.message ?? "Could not invite this staff member." }, 400);
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: authUser.user.id,
    full_name: fullName,
    email,
    role: "staff",
    phone,
    department_id: departmentId,
    designation,
    status: "active",
  });
  if (profileError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(authUser.user.id);
    if (cleanupError) {
      return json({ error: `Profile creation failed (${profileError.message}); invited Auth user cleanup also failed (${cleanupError.message}).` }, 500);
    }
    return json({ error: profileError.message }, 400);
  }

  const { error: detailError } = await admin.from("staff_details").insert({
    profile_id: authUser.user.id,
    employee_id: employeeId,
    designation,
    qualification,
    joining_date: joiningDate,
    department_id: departmentId,
    is_hod: false,
  });
  if (detailError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(authUser.user.id);
    if (cleanupError) {
      return json({ error: `Staff details creation failed (${detailError.message}); invited Auth user cleanup also failed (${cleanupError.message}).` }, 500);
    }
    return json({ error: detailError.message }, 400);
  }

  if (input.role === "hod") {
    const { error: appointmentError } = await callerClient.rpc("appoint_department_hod", {
      p_department_id: departmentId,
      p_profile_id: authUser.user.id,
    });
    if (appointmentError) {
      const { error: cleanupError } = await admin.auth.admin.deleteUser(authUser.user.id);
      if (cleanupError) {
        return json({ error: `HOD appointment failed (${appointmentError.message}); invited Auth user cleanup also failed (${cleanupError.message}).` }, 500);
      }
      return json({ error: appointmentError.message }, 400);
    }
  }

  return json({ userId: authUser.user.id, invited: true });
});
