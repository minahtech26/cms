import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type StudentInput = {
  fullName: string;
  rollNumber: string;
  dob: string;
  gender: "Male" | "Female" | "Other";
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  departmentId: string;
  admissionNumber: string;
  admissionDate: string;
  academicYear: string;
  semester: number;
  batch: string;
  course: string;
  status: "Active" | "On Leave" | "Suspended" | "Graduated";
  bloodGroup?: string;
  emergencyContact?: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashDob(dob: string, salt: string, pepper: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`${dob}:${pepper}`), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 210_000 },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

Deno.serve(async (request) => {
  const allowedOrigin = Deno.env.get("PORTAL_ALLOWED_ORIGIN") ?? "*";
  const headers = {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers });
  if (allowedOrigin !== "*" && request.headers.get("Origin") !== allowedOrigin) {
    return new Response("Origin not allowed", { status: 403, headers });
  }
  const authorization = request.headers.get("Authorization");
  if (!authorization) return new Response(JSON.stringify({ error: "Authentication required." }), { status: 401, headers });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const pepper = Deno.env.get("PORTAL_HASH_PEPPER");
  if (!url || !anonKey || !serviceRoleKey || !pepper) {
    return new Response(JSON.stringify({ error: "Student provisioning is not configured on the server." }), { status: 500, headers });
  }

  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return new Response(JSON.stringify({ error: "Authentication required." }), { status: 401, headers });

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile, error: callerProfileError } = await admin
    .from("profiles")
    .select("role, status, department_id")
    .eq("id", caller.id)
    .maybeSingle();
  if (callerProfileError) return new Response(JSON.stringify({ error: "Unable to verify access." }), { status: 500, headers });
  if (!callerProfile || callerProfile.status !== "active" ||
      (callerProfile.role !== "admin" && callerProfile.role !== "hod")) {
    return new Response(JSON.stringify({ error: "Only an active administrator or HOD can admit students." }), { status: 403, headers });
  }

  let rawInput: unknown;
  try {
    rawInput = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body." }), { status: 400, headers });
  }
  if (!rawInput || typeof rawInput !== "object") {
    return new Response(JSON.stringify({ error: "Invalid request body." }), { status: 400, headers });
  }
  const input = rawInput as StudentInput;

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const rollNumber = typeof input.rollNumber === "string" ? input.rollNumber.trim().toUpperCase() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const departmentId = typeof input.departmentId === "string" ? input.departmentId : "";
  if (
    fullName.length < 3 || fullName.length > 120 ||
    !/^[A-Za-z0-9]{6,20}$/.test(rollNumber) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.dob) ||
    !["Male", "Female", "Other"].includes(input.gender) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !departmentId || !input.admissionNumber?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(input.admissionDate) ||
    !input.academicYear?.trim() || !Number.isInteger(input.semester) || input.semester < 1 || input.semester > 8 ||
    !input.batch?.trim() || !input.course?.trim() ||
    !["Active", "On Leave", "Suspended", "Graduated"].includes(input.status)
  ) {
    return new Response(JSON.stringify({ error: "Complete every required student field with a valid value." }), { status: 400, headers });
  }
  if (callerProfile.role === "hod" && callerProfile.department_id !== departmentId) {
    return new Response(JSON.stringify({ error: "HODs can only admit students to their own department." }), { status: 403, headers });
  }

  const { data: department, error: departmentError } = await admin.from("departments").select("id").eq("id", departmentId).maybeSingle();
  if (departmentError) return new Response(JSON.stringify({ error: "Unable to verify the selected department." }), { status: 500, headers });
  if (!department) return new Response(JSON.stringify({ error: "The selected department does not exist." }), { status: 400, headers });

  const { data: createdAuth, error: authCreateError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (authCreateError || !createdAuth.user) {
    return new Response(JSON.stringify({ error: authCreateError?.message ?? "Could not create the student sign-in identity." }), { status: 400, headers });
  }
  const userId = createdAuth.user.id;

  const { error: profileError } = await admin.from("profiles").insert({
    id: userId,
    full_name: fullName,
    email,
    role: "student",
    phone: input.phone?.trim() ?? "",
    department_id: departmentId,
    status: input.status === "Suspended" || input.status === "Graduated" ? "inactive" : "active",
  });
  if (profileError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
    if (cleanupError) return new Response(JSON.stringify({ error: `Profile creation failed (${profileError.message}); Auth cleanup also failed (${cleanupError.message}).` }), { status: 500, headers });
    return new Response(JSON.stringify({ error: profileError.message }), { status: 400, headers });
  }

  const { data: student, error: studentError } = await admin.from("students").insert({
    user_id: userId,
    roll_number: rollNumber,
    full_name: fullName,
    date_of_birth: input.dob,
    gender: input.gender,
    email,
    phone: input.phone?.trim() ?? null,
    address: input.address?.trim() ?? null,
    guardian_name: input.guardianName?.trim() ?? null,
    guardian_phone: input.guardianPhone?.trim() ?? null,
    department_id: departmentId,
    admission_number: input.admissionNumber.trim(),
    admission_date: input.admissionDate,
    academic_year: input.academicYear.trim(),
    semester: input.semester,
    batch: input.batch.trim(),
    course: input.course.trim(),
    status: input.status,
    blood_group: input.bloodGroup?.trim() || null,
    emergency_contact: input.emergencyContact?.trim() || null,
  }).select("id").single();
  if (studentError || !student) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
    if (cleanupError) return new Response(JSON.stringify({ error: `Student creation failed (${studentError?.message}); Auth cleanup also failed (${cleanupError.message}).` }), { status: 500, headers });
    return new Response(JSON.stringify({ error: studentError?.message ?? "Could not create the student record." }), { status: 400, headers });
  }

  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = toHex(saltBytes);
  const dobHash = await hashDob(input.dob, salt, pepper);
  const { error: credentialError } = await admin.from("student_credentials").insert({
    student_id: student.id,
    dob_hash: dobHash,
    salt,
    hash_iterations: 210_000,
  });
  if (credentialError) {
    const { error: studentCleanupError } = await admin.from("students").delete().eq("id", student.id);
    const { error: authCleanupError } = await admin.auth.admin.deleteUser(userId);
    if (studentCleanupError || authCleanupError) {
      return new Response(JSON.stringify({
        error: `Student credential creation failed (${credentialError.message}); cleanup failed${studentCleanupError ? ` (student: ${studentCleanupError.message})` : ""}${authCleanupError ? ` (Auth: ${authCleanupError.message})` : ""}.`,
      }), { status: 500, headers });
    }
    return new Response(JSON.stringify({ error: credentialError.message }), { status: 400, headers });
  }

  return new Response(JSON.stringify({ studentId: student.id, userId }), { status: 201, headers });
});
