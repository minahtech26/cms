import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createSeedDatabase } from "@/lib/seed";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { loadLiveDatabase } from "@/lib/supabase-data";
import type {
  AcademicYear,
  Assessment,
  AssessmentType,
  Assignment,
  AttendanceStatus,
  Database,
  Department,
  InstitutionSettings,
  Profile,
  Role,
  Session,
  StaffDetail,
  Status,
  Student,
  StudyMaterial,
  Subject,
  StudentMark,
} from "@/types";
import type { Session as SupabaseSession } from "@supabase/supabase-js";

const DB_KEY = "git_sms_database_v1";
const SESSION_KEY = "git_sms_session_v1";
const LOGIN_ATTEMPTS_KEY = "git_sms_login_attempts";

export const DEMO_PASSWORDS: Record<string, string> = {
  "admin@git.edu": "Admin@123",
  "cse@git.edu": "Hod@12345",
  "ece@git.edu": "Hod@12345",
  "me@git.edu": "Hod@12345",
  "ce@git.edu": "Hod@12345",
  "it@git.edu": "Hod@12345",
  "ai@git.edu": "Hod@12345",
  "nikhil@git.edu": "Staff@1234",
  "sneha@git.edu": "Staff@1234",
  "vikram@git.edu": "Staff@1234",
  "priya@git.edu": "Staff@1234",
  "aditya@git.edu": "Staff@1234",
  "ritu@git.edu": "Staff@1234",
  "joseph@git.edu": "Staff@1234",
  "anjali@git.edu": "Staff@1234",
  "registrar@git.edu": "Staff@1234",
};

export const DEMO_ACCOUNTS = [
  {
    role: "admin" as Role,
    title: "Administrator",
    name: "Dr. Anita Deshmukh",
    email: "admin@git.edu",
    password: "Admin@123",
    scope: "Institution-wide control",
  },
  {
    role: "hod" as Role,
    title: "HOD — CSE",
    name: "Dr. Meera Krishnan",
    email: "cse@git.edu",
    password: "Hod@12345",
    scope: "Computer Science department",
  },
  {
    role: "staff" as Role,
    title: "Teaching Staff",
    name: "Prof. Nikhil Sharma",
    email: "nikhil@git.edu",
    password: "Staff@1234",
    scope: "Assigned CSE subjects",
  },
];

export const DEMO_STUDENT = {
  rollNumber: "GIT2023CSE001",
  dob: "2004-03-14",
  name: "Aarav Sharma",
};

const wait = (ms = 480) => new Promise((resolve) => setTimeout(resolve, ms));

const readSession = (): Session | null => {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    const stored = raw ? (JSON.parse(raw) as Session) : null;
    if (isSupabaseConfigured && stored?.method === "demo") return null;
    return stored;
  } catch {
    return null;
  }
};

const isApplicationRole = (role: string): role is Role =>
  role === "admin" || role === "hod" || role === "staff" || role === "student";

async function functionErrorMessage(error: unknown): Promise<string> {
  if (error && typeof error === "object" && "context" in error && error.context instanceof Response) {
    try {
      const body: unknown = await error.context.clone().json();
      if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
        return body.error;
      }
    } catch {
      // Use the SDK error when the function response is not JSON.
    }
  }
  return error instanceof Error ? error.message : "The server request failed.";
}

async function loadAuthProfile(userId: string): Promise<{ profile: Profile | null; error: string | null }> {
  if (!supabase) return { profile: null, error: "Supabase is not configured." };

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, phone, department_id, designation, status, created_at, last_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) return { profile: null, error: error.message };
  if (!data) return { profile: null, error: "No CMS profile is linked to this account. Contact your administrator." };
  if (!isApplicationRole(data.role)) return { profile: null, error: "This account does not have an application role." };

  return {
    profile: {
      id: data.id,
      fullName: data.full_name,
      email: data.email,
      role: data.role,
      phone: data.phone ?? "",
      departmentId: data.department_id,
      designation: data.designation ?? undefined,
      status: data.status as Status,
      createdAt: data.created_at,
      lastActive: data.last_active ?? undefined,
    },
    error: null,
  };
}

const loadDatabase = (): Database => {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Database;
      if (parsed && Array.isArray(parsed.students) && parsed.settings) {
        if (!Array.isArray(parsed.studentEnrollments)) {
          parsed.studentEnrollments = parsed.students.flatMap((student) =>
            parsed.subjects
              .filter((subject) =>
                subject.departmentId === student.departmentId &&
                subject.semester === student.semester &&
                subject.academicYear === parsed.settings.currentAcademicYear &&
                (student.status === "Active" || student.status === "On Leave")
              )
              .map((subject) => ({
                id: `enr_${student.id}_${subject.id}`,
                studentId: student.id,
                subjectId: subject.id,
                departmentId: subject.departmentId,
                semester: subject.semester,
                academicYear: subject.academicYear,
                enrolledAt: new Date().toISOString(),
                status: "active" as const,
              }))
          );
        }
        return parsed;
      }
    }
  } catch {
    /* corrupted local cache — reseed */
  }
  return createSeedDatabase();
};

const createEmptyDatabase = (): Database => ({
  profiles: [],
  departments: [],
  staffDetails: [],
  students: [],
  academicYears: [],
  subjects: [],
  studentEnrollments: [],
  staffSubjectAssignments: [],
  classSchedules: [],
  attendanceSessions: [],
  attendanceRecords: [],
  assessments: [],
  studentMarks: [],
  studyMaterials: [],
  assignments: [],
  assignmentSubmissions: [],
  notifications: [],
  auditLogs: [],
  settings: {
    institutionName: "Connected Supabase project",
    shortName: "CMS",
    email: "",
    phone: "",
    address: "",
    currentAcademicYear: "Not configured",
    currentSemester: 1,
    lateCountsPresent: false,
    odCountsPresent: false,
    leaveCountsPresent: false,
    minAttendance: 75,
    gradeBands: [],
  },
});

const mapDepartment = (row: {
  id: string;
  code: string;
  name: string;
  description: string;
  hod_id: string | null;
  status: Status;
  established: number | null;
  created_at: string;
}): Department => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description,
  hodId: row.hod_id,
  status: row.status,
  established: row.established ?? new Date(row.created_at).getFullYear(),
  createdAt: row.created_at,
});

export const recordAudit = (
  db: Database,
  actor: { id: string; name: string; role: Role },
  action: string,
  entity: string,
  entityId: string,
  detail: string
): Database => ({
  ...db,
  auditLogs: [
    {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      entity,
      entityId,
      detail,
      createdAt: new Date().toISOString(),
      ip: "session · verified",
    },
    ...db.auditLogs,
  ].slice(0, 250),
});

interface LoginResult {
  ok: boolean;
  message?: string;
}

interface StudentSignInInput {
  rollNumber: string;
  dob: string;
}

interface NewStaffInput {
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  designation: string;
  employeeId: string;
  qualification: string;
  joiningDate: string;
  role: "staff" | "hod";
}

interface NewStudentInput {
  fullName: string;
  rollNumber: string;
  dob: string;
  gender: Student["gender"];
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
  status: Student["status"];
  bloodGroup?: string;
  emergencyContact?: string;
  photoUrl?: string;
}

interface NewSubjectInput {
  code: string;
  name: string;
  type: Subject["type"];
  departmentId: string;
  semester: number;
  academicYear: string;
  credits: number;
  weeklyHours: number;
  description: string;
}

interface NewAssessmentInput {
  name: string;
  type: AssessmentType;
  subjectId: string;
  maxMarks: number;
  passingMarks: number;
  date: string;
  academicYear: string;
  semester: number;
  publish: boolean;
}

interface StoreValue {
  db: Database;
  session: Session | null;
  user: Profile | null;
  student: Student | null;
  actor: { id: string; name: string; role: Role };
  isReady: boolean;
  liveDataError: string | null;
  signIn: (email: string, password: string) => Promise<LoginResult>;
  studentSignIn: (input: StudentSignInInput) => Promise<LoginResult>;
  signOut: () => void;
  resetDemoData: () => void;
  createDepartment: (input: Omit<Department, "id" | "createdAt" | "hodId">) => Promise<Department>;
  updateDepartment: (id: string, patch: Partial<Department>) => Promise<void>;
  setDepartmentStatus: (id: string, status: Department["status"]) => Promise<void>;
  assignHod: (departmentId: string, profileId: string) => Promise<void>;
  createStaff: (input: NewStaffInput) => Promise<void>;
  updateStaff: (profileId: string, input: Partial<NewStaffInput> & { status?: Profile["status"] }) => Promise<void>;
  setStaffStatus: (profileId: string, status: Profile["status"]) => Promise<void>;
  createStudent: (input: NewStudentInput) => Promise<void>;
  updateStudent: (id: string, patch: Partial<Student>) => Promise<void>;
  setStudentEnrollments: (studentId: string, subjectIds: string[]) => Promise<void>;
  createSubject: (input: NewSubjectInput) => Promise<Subject>;
  updateSubject: (id: string, patch: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  setSubjectStatus: (id: string, status: Subject["status"]) => Promise<void>;
  assignSubject: (subjectId: string, staffProfileId: string) => Promise<void>;
  unassignSubject: (assignmentId: string) => Promise<void>;
  saveAttendance: (input: {
    subjectId: string;
    date: string;
    hour: number;
    academicYear: string;
    records: { studentId: string; status: AttendanceStatus }[];
  }) => Promise<void>;
  correctAttendance: (sessionId: string, records: { studentId: string; status: AttendanceStatus }[]) => Promise<void>;
  createAssessment: (input: NewAssessmentInput) => Promise<void>;
  publishAssessment: (id: string) => Promise<void>;
  saveMarks: (assessmentId: string, entries: { studentId: string; marks: number | null; absent: boolean }[]) => Promise<void>;
  addMaterial: (input: Omit<StudyMaterial, "id" | "uploadedBy" | "uploadDate">) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  addAssignment: (input: Omit<Assignment, "id" | "createdBy" | "createdAt" | "status">) => Promise<Assignment>;
  closeAssignment: (id: string) => Promise<void>;
  deleteAssignment: (id: string) => Promise<void>;
  submitAssignment: (assignmentId: string, note?: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addAnnouncement: (input: { title: string; message: string; audienceRole: Role | "all"; departmentId?: string | null }) => Promise<void>;
  updateSettings: (patch: Partial<InstitutionSettings>) => Promise<void>;
  addAcademicYear: (input: Omit<AcademicYear, "id">) => Promise<void>;
  updateAcademicYear: (id: string, patch: Partial<AcademicYear>) => Promise<void>;
  canAccessDepartment: (departmentId: string) => boolean;
  canManageSubject: (subjectId: string) => boolean;
}

const StoreContext = createContext<StoreValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => isSupabaseConfigured ? createEmptyDatabase() : loadDatabase());
  const [session, setSession] = useState<Session | null>(() => readSession());
  const [authenticatedProfile, setAuthenticatedProfile] = useState<Profile | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [liveDataError, setLiveDataError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setIsReady(true);
      return;
    }

    let active = true;
    const applyAuthSession = async (authSession: SupabaseSession | null) => {
      if (!authSession?.user) {
        if (active) {
          setAuthenticatedProfile(null);
          setSession((current) => (current?.method === "supabase" ? null : current));
          setDb(createEmptyDatabase());
          setLiveDataError(null);
          setIsReady(true);
        }
        return;
      }

      setIsReady(false);
      setDb(createEmptyDatabase());
      setLiveDataError(null);
      const { profile, error } = await loadAuthProfile(authSession.user.id);
      if (!active) return;
      if (error || !profile || profile.status !== "active") {
        if (error) console.error("Unable to load the signed-in user's CMS profile:", error);
        setAuthenticatedProfile(null);
        setSession(null);
        setIsReady(true);
        void client.auth.signOut({ scope: "local" });
        return;
      }

      try {
        const liveDatabase = await loadLiveDatabase(client, profile.id);
        if (!active) return;
        setDb(liveDatabase);
        setLiveDataError(null);
      } catch (loadError) {
        if (active) {
          setDb(createEmptyDatabase());
          setLiveDataError(loadError instanceof Error ? loadError.message : "Unable to load Supabase data.");
        }
      }

      let studentId: string | undefined;
      if (profile.role === "student") {
        const { data: studentRecord, error: studentError } = await client
          .from("students")
          .select("id")
          .eq("user_id", profile.id)
          .maybeSingle();
        if (studentError || !studentRecord) {
          if (studentError) console.error("Unable to find the signed-in student's record:", studentError.message);
          setAuthenticatedProfile(null);
          setSession(null);
          setIsReady(true);
          void client.auth.signOut({ scope: "local" });
          return;
        }
        studentId = studentRecord.id;
      }

      setAuthenticatedProfile(profile);
      setSession({
        userId: profile.id,
        role: profile.role,
        studentId,
        signedInAt: authSession.user.last_sign_in_at ?? new Date().toISOString(),
        method: "supabase",
      });
      setIsReady(true);
    };

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, authSession) => {
      window.setTimeout(() => {
        if (active) void applyAuthSession(authSession);
      }, 0);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error("Unable to restore the Supabase session:", error.message);
        setIsReady(true);
        return;
      }
      void applyAuthSession(data.session);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      window.localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      /* storage unavailable — session remains in memory */
    }
  }, [db]);

  useEffect(() => {
    try {
      if (!isSupabaseConfigured && session?.method === "demo") window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else window.localStorage.removeItem(SESSION_KEY);
    } catch {
      /* noop */
    }
  }, [session]);

  const refreshLiveDatabase = useCallback(async () => {
    if (!supabase || session?.method !== "supabase") return;
    const refreshed = await loadLiveDatabase(supabase, session.userId);
    setDb(refreshed);
    setLiveDataError(null);
  }, [session]);

  const user = useMemo(() => {
    if (!session || session.role === "student") return null;
    if (session.method === "supabase") {
      return authenticatedProfile?.id === session.userId ? authenticatedProfile : null;
    }
    return db.profiles.find((p) => p.id === session.userId) ?? null;
  }, [authenticatedProfile, db.profiles, session]);

  const student = useMemo(() => {
    if (!session || session.role !== "student") return null;
    return db.students.find((s) => s.id === (session.studentId ?? session.userId)) ?? null;
  }, [db.students, session]);

  const actor = useMemo(
    () => ({
      id: session?.userId ?? "anonymous",
      name: session?.role === "student" ? student?.fullName ?? "Student" : user?.fullName ?? "Guest",
      role: (session?.role ?? "student") as Role,
    }),
    [session, student, user]
  );

  const throttle = useCallback((): LoginResult => {
    try {
      const raw = window.localStorage.getItem(LOGIN_ATTEMPTS_KEY);
      const attempts = raw ? (JSON.parse(raw) as { count: number; first: number }) : { count: 0, first: Date.now() };
      if (attempts.count >= 5 && Date.now() - attempts.first < 60_000) {
        const remaining = Math.ceil((60_000 - (Date.now() - attempts.first)) / 1000);
        return { ok: false, message: `Too many attempts. Try again in ${remaining}s.` };
      }
      return { ok: true };
    } catch {
      return { ok: true };
    }
  }, []);

  const recordFailure = useCallback(() => {
    try {
      const now = Date.now();
      const raw = window.localStorage.getItem(LOGIN_ATTEMPTS_KEY);
      const attempts = raw ? (JSON.parse(raw) as { count: number; first: number }) : { count: 0, first: now };
      const next = now - attempts.first > 60_000 ? { count: 1, first: now } : { count: attempts.count + 1, first: attempts.first };
      window.localStorage.setItem(LOGIN_ATTEMPTS_KEY, JSON.stringify(next));
    } catch {
      /* noop */
    }
  }, []);

  const clearFailures = useCallback(() => {
    try {
      window.localStorage.removeItem(LOGIN_ATTEMPTS_KEY);
    } catch {
      /* noop */
    }
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const limit = throttle();
      if (!limit.ok) return limit;
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error || !data.user) {
          recordFailure();
          return {
            ok: false,
            message: error?.message ?? "Unable to sign in. Check your institutional credentials and try again.",
          };
        }

        const { profile, error: profileError } = await loadAuthProfile(data.user.id);
        if (profileError || !profile || profile.status !== "active") {
          await supabase.auth.signOut({ scope: "local" });
          return {
            ok: false,
            message: profileError ?? "This account is deactivated. Contact the registrar for access.",
          };
        }

        clearFailures();
        setAuthenticatedProfile(profile);
        setSession({
          userId: profile.id,
          role: profile.role,
          signedInAt: data.user.last_sign_in_at ?? new Date().toISOString(),
          method: "supabase",
        });
        return { ok: true };
      }

      await wait();
      const profile = db.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
      const expected = profile
        ? DEMO_PASSWORDS[profile.email] ?? (profile.role === "admin" ? "Admin@123" : profile.role === "hod" ? "Hod@12345" : "Staff@1234")
        : undefined;
      if (!profile || !expected || expected !== password) {
        recordFailure();
        return { ok: false, message: "Unable to sign in. Check your institutional credentials and try again." };
      }
      if (profile.status !== "active") {
        return { ok: false, message: "This account is deactivated. Contact the registrar for access." };
      }
      clearFailures();
      setSession({ userId: profile.id, role: profile.role, signedInAt: new Date().toISOString(), method: "demo" });
      setDb((prev) =>
        recordAudit(prev, { id: profile.id, name: profile.fullName, role: profile.role }, "Signed in", "auth", profile.id, `${profile.role} portal sign-in`)
      );
      return { ok: true };
    },
    [clearFailures, db.profiles, recordFailure, throttle]
  );

  const studentSignIn = useCallback(
    async ({ rollNumber, dob }: StudentSignInInput): Promise<LoginResult> => {
      if (isSupabaseConfigured) {
        if (!supabase) return { ok: false, message: "Student portal authentication is not configured." };
        const { data, error } = await supabase.functions.invoke("student-portal-sign-in", {
          body: { rollNumber: rollNumber.trim(), dob },
        });
        if (error || typeof data?.tokenHash !== "string") {
          return { ok: false, message: "Those credentials do not match our records." };
        }
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: data.tokenHash,
          type: "magiclink",
        });
        if (verifyError) return { ok: false, message: "Those credentials do not match our records." };
        return {
          ok: true,
        };
      }
      const limit = throttle();
      if (!limit.ok) return limit;
      if (!/^[A-Za-z0-9]{6,20}$/.test(rollNumber.trim()) || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
        recordFailure();
        return { ok: false, message: "Those credentials do not match our records." };
      }
      await wait();
      const match = db.students.find((s) => s.rollNumber.toUpperCase() === rollNumber.trim().toUpperCase());
      const genericError = { ok: false as const, message: "Those credentials do not match our records." };
      if (!match || match.dob !== dob) {
        recordFailure();
        return genericError;
      }
      if (match.status === "Suspended" || match.status === "Graduated") {
        return { ok: false, message: "Portal access is unavailable for this academic status." };
      }
      clearFailures();
      setSession({ userId: match.id, studentId: match.id, role: "student", signedInAt: new Date().toISOString(), method: "demo" });
      setDb((prev) =>
        recordAudit(prev, { id: match.id, name: match.fullName, role: "student" }, "Signed in", "auth", match.id, "Student portal sign-in via roll number")
      );
      return { ok: true };
    },
    [clearFailures, db.students, recordFailure, throttle]
  );

  const signOut = useCallback(() => {
    if (session?.method === "supabase" && supabase) {
      void supabase.auth.signOut({ scope: "local" }).then(({ error }) => {
        if (error) console.error("Unable to sign out from Supabase:", error.message);
      });
    }
    setAuthenticatedProfile(null);
    setSession(null);
  }, [session]);

  const resetDemoData = useCallback(() => {
    if (isSupabaseConfigured) throw new Error("Demo data reset is unavailable while using Supabase.");
    setDb(createSeedDatabase());
  }, []);

  const canAccessDepartment = useCallback(
    (departmentId: string) => {
      if (!session) return false;
      if (session.role === "admin") return true;
      if (session.role === "hod") return user?.departmentId === departmentId;
      if (session.role === "staff") return user?.departmentId === departmentId;
      if (session.role === "student") return student?.departmentId === departmentId;
      return false;
    },
    [session, student, user]
  );

  const staffAssigned = useCallback(
    (subjectId: string) => {
      if (!session) return false;
      if (session.role === "admin") return true;
      if (session.role === "staff") {
        return db.staffSubjectAssignments.some(
          (a) => a.subjectId === subjectId && a.staffProfileId === session.userId && a.active
        );
      }
      if (session.role === "hod") {
        const subject = db.subjects.find((s) => s.id === subjectId);
        return !!subject && subject.departmentId === user?.departmentId;
      }
      return false;
    },
    [db.staffSubjectAssignments, db.subjects, session, user]
  );

  const createDepartment: StoreValue["createDepartment"] = useCallback(
    async (input) => {
      const code = input.code.trim().toUpperCase();
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const { data, error } = await supabase
          .from("departments")
          .insert({
            code,
            name: input.name.trim(),
            description: input.description.trim(),
            established: input.established,
            status: input.status,
          })
          .select("id, code, name, description, hod_id, status, established, created_at")
          .single();
        if (error) throw new Error(error.message);
        const department = mapDepartment(data);
        setDb((previous) => ({ ...previous, departments: [...previous.departments, department] }));
        return department;
      }
      if (db.departments.some((d) => d.code.toUpperCase() === code)) {
        throw new Error(`Department code ${code} already exists. Codes must be unique.`);
      }
      const department: Department = {
        ...input,
        code,
        name: input.name.trim(),
        id: `dep_${code.toLowerCase()}_${Math.random().toString(36).slice(2, 6)}`,
        hodId: null,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) =>
        recordAudit(
          { ...prev, departments: [department, ...prev.departments] },
          actor,
          "Created department",
          "departments",
          department.id,
          `${department.name} (${department.code})`
        )
      );
      return department;
    },
    [actor, db.departments, session]
  );

  const updateDepartment: StoreValue["updateDepartment"] = useCallback(
    async (id, patch) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const update: {
          code?: string;
          name?: string;
          description?: string;
          established?: number;
          status?: Status;
        } = {};
        if (patch.code !== undefined) update.code = patch.code.trim().toUpperCase();
        if (patch.name !== undefined) update.name = patch.name.trim();
        if (patch.description !== undefined) update.description = patch.description.trim();
        if (patch.established !== undefined) update.established = patch.established;
        if (patch.status !== undefined) update.status = patch.status;
        const { data, error } = await supabase
          .from("departments")
          .update(update)
          .eq("id", id)
          .select("id, code, name, description, hod_id, status, established, created_at")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("Department not found or you do not have permission to update it.");
        const department = mapDepartment(data);
        setDb((previous) => ({
          ...previous,
          departments: previous.departments.map((item) => item.id === id ? department : item),
        }));
        return;
      }
      if (patch.code) {
        const code = patch.code.trim().toUpperCase();
        if (db.departments.some((d) => d.id !== id && d.code.toUpperCase() === code)) {
          throw new Error("Another department already uses that code.");
        }
        patch = { ...patch, code };
      }
      setDb((prev) =>
        recordAudit(
          { ...prev, departments: prev.departments.map((d) => (d.id === id ? { ...d, ...patch } : d)) },
          actor,
          "Updated department",
          "departments",
          id,
          Object.keys(patch).join(", ")
        )
      );
    },
    [actor, db.departments, session]
  );

  const setDepartmentStatus: StoreValue["setDepartmentStatus"] = useCallback(
    async (id, status) => {
      if (isSupabaseConfigured) {
        await updateDepartment(id, { status });
        return;
      }
      setDb((prev) =>
        recordAudit(
          { ...prev, departments: prev.departments.map((d) => (d.id === id ? { ...d, status } : d)) },
          actor,
          status === "active" ? "Activated department" : "Deactivated department",
          "departments",
          id,
          `Status set to ${status}`
        )
      );
    },
    [actor, updateDepartment]
  );

  const assignHod: StoreValue["assignHod"] = useCallback(
    async (departmentId, profileId) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const { error } = await supabase.rpc("appoint_department_hod", {
          p_department_id: departmentId,
          p_profile_id: profileId,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const target = db.profiles.find((p) => p.id === profileId);
      if (!target) throw new Error("Select a valid faculty member.");
      const department = db.departments.find((d) => d.id === departmentId);
      if (!department) throw new Error("Department not found.");
      if (target.departmentId && target.departmentId !== departmentId) {
        throw new Error("The selected faculty member belongs to another department.");
      }
      const previousHod = department.hodId;
      setDb((prev) => {
        let profiles = prev.profiles.map((p) => {
          if (p.id === profileId) return { ...p, role: "hod" as Role, departmentId };
          if (p.id === previousHod && previousHod !== profileId) return { ...p, role: "staff" as Role };
          return p;
        });
        let staffDetails = prev.staffDetails.map((s) => {
          if (s.profileId === profileId) return { ...s, isHod: true, departmentId, designation: "Head of Department" };
          if (s.profileId === previousHod && previousHod !== profileId) return { ...s, isHod: false, designation: "Faculty" };
          return s;
        });
        if (!staffDetails.some((s) => s.profileId === profileId)) {
          const detail: StaffDetail = {
            id: `stf_${profileId}_${Date.now()}`,
            profileId,
            employeeId: `GIT-EMP-${Math.floor(2000 + Math.random() * 7000)}`,
            designation: "Head of Department",
            qualification: target.designation ?? "—",
            joiningDate: new Date().toISOString().slice(0, 10),
            departmentId,
            isHod: true,
          };
          staffDetails = [...staffDetails, detail];
        }
        profiles = profiles.map((p) => (p.id === previousHod ? { ...p, role: "staff", designation: "Faculty" } : p));
        return recordAudit(
          {
            ...prev,
            profiles,
            staffDetails,
            departments: prev.departments.map((d) => (d.id === departmentId ? { ...d, hodId: profileId } : d)),
          },
          actor,
          "Assigned HOD",
          "departments",
          departmentId,
          `${target.fullName} appointed as HOD`
        );
      });
    },
    [actor, db.departments, db.profiles, refreshLiveDatabase, session]
  );

  const createStaff: StoreValue["createStaff"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const { error } = await supabase.functions.invoke("provision-staff", { body: input });
        if (error) throw new Error(await functionErrorMessage(error));
        await refreshLiveDatabase();
        return;
      }
      const email = input.email.trim().toLowerCase();
      if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
        throw new Error("An account with this email already exists.");
      }
      if (db.staffDetails.some((s) => s.employeeId.toLowerCase() === input.employeeId.trim().toLowerCase())) {
        throw new Error("This employee ID is already assigned.");
      }
      const profileId = `usr_${Math.random().toString(36).slice(2, 10)}`;
      const profile: Profile = {
        id: profileId,
        fullName: input.fullName.trim(),
        email,
        phone: input.phone,
        role: input.role,
        departmentId: input.departmentId,
        designation: input.designation,
        status: "active",
        createdAt: new Date().toISOString().slice(0, 10),
        avatarTone: "sky",
      };
      const detail: StaffDetail = {
        id: `stf_${Math.random().toString(36).slice(2, 10)}`,
        profileId,
        employeeId: input.employeeId.trim(),
        designation: input.designation,
        qualification: input.qualification,
        joiningDate: input.joiningDate,
        departmentId: input.departmentId,
        isHod: input.role === "hod",
      };
      setDb((prev) => {
        let next: Database = { ...prev, profiles: [...prev.profiles, profile], staffDetails: [...prev.staffDetails, detail] };
        if (input.role === "hod") {
          next = { ...next, departments: next.departments.map((d) => (d.id === input.departmentId ? { ...d, hodId: profileId } : d)) };
        }
        return recordAudit(next, actor, "Created staff account", "profiles", profileId, `${profile.fullName} · ${input.designation}`);
      });
    },
    [actor, db.profiles, db.staffDetails, refreshLiveDatabase, session]
  );

  const updateStaff: StoreValue["updateStaff"] = useCallback(
    async (profileId, input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const current = db.profiles.find((profile) => profile.id === profileId);
        const detail = db.staffDetails.find((row) => row.profileId === profileId);
        if (!current || !detail) throw new Error("Staff record not found.");
        const { error } = await supabase.rpc("save_staff_profile", {
          p_profile_id: profileId,
          p_full_name: input.fullName?.trim() ?? current.fullName,
          p_email: input.email?.trim().toLowerCase() ?? current.email,
          p_phone: input.phone ?? current.phone,
          p_department_id: input.departmentId ?? current.departmentId,
          p_designation: input.designation ?? detail.designation,
          p_employee_id: input.employeeId?.trim() ?? detail.employeeId,
          p_qualification: input.qualification ?? detail.qualification,
          p_joining_date: input.joiningDate ?? detail.joiningDate,
          p_role: input.role ?? current.role,
          p_status: input.status ?? current.status,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      setDb((prev) => {
        const current = prev.profiles.find((p) => p.id === profileId);
        if (!current) throw new Error("Staff account not found.");
        if (input.email && prev.profiles.some((p) => p.id !== profileId && p.email.toLowerCase() === input.email!.toLowerCase())) {
          throw new Error("Another account already uses that email.");
        }
        const profiles = prev.profiles.map((p) =>
          p.id === profileId
            ? {
                ...p,
                fullName: input.fullName ?? p.fullName,
                email: input.email?.toLowerCase() ?? p.email,
                phone: input.phone ?? p.phone,
                departmentId: input.departmentId ?? p.departmentId,
                designation: input.designation ?? p.designation,
                role: input.role ?? p.role,
                status: input.status ?? p.status,
              }
            : p
        );
        const staffDetails = prev.staffDetails.map((s) =>
          s.profileId === profileId
            ? {
                ...s,
                employeeId: input.employeeId ?? s.employeeId,
                designation: input.designation ?? s.designation,
                qualification: input.qualification ?? s.qualification,
                joiningDate: input.joiningDate ?? s.joiningDate,
                departmentId: input.departmentId ?? s.departmentId,
                isHod: input.role ? input.role === "hod" : s.isHod,
              }
            : s
        );
        const departments =
          input.role === "staff"
            ? prev.departments.map((d) => (d.hodId === profileId ? { ...d, hodId: null } : d))
            : prev.departments;
        return recordAudit(
          { ...prev, profiles, staffDetails, departments },
          actor,
          "Updated staff record",
          "profiles",
          profileId,
          current.fullName
        );
      });
    },
    [actor, db.profiles, db.staffDetails, refreshLiveDatabase, session]
  );

  const setStaffStatus: StoreValue["setStaffStatus"] = useCallback(
    async (profileId, status) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const profile = db.profiles.find((item) => item.id === profileId);
        const detail = db.staffDetails.find((item) => item.profileId === profileId);
        if (!profile || !detail) throw new Error("Staff record not found.");
        if (profile.role === "hod" && status === "inactive") {
          const { error } = await supabase.rpc("save_staff_profile", {
            p_profile_id: profileId,
            p_full_name: profile.fullName,
            p_email: profile.email,
            p_phone: profile.phone,
            p_department_id: profile.departmentId,
            p_designation: detail.designation,
            p_employee_id: detail.employeeId,
            p_qualification: detail.qualification,
            p_joining_date: detail.joiningDate,
            p_role: "staff",
            p_status: status,
          });
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase.from("profiles").update({ status }).eq("id", profileId);
          if (error) throw new Error(error.message);
        }
        await refreshLiveDatabase();
        return;
      }
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            profiles: prev.profiles.map((p) => (p.id === profileId ? { ...p, status } : p)),
          },
          actor,
          status === "active" ? "Activated staff account" : "Deactivated staff account",
          "profiles",
          profileId,
          prev.profiles.find((p) => p.id === profileId)?.fullName ?? profileId
        )
      );
    },
    [actor, db.profiles, db.staffDetails, refreshLiveDatabase, session]
  );

  const createStudent: StoreValue["createStudent"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const { photoUrl, ...studentInput } = input;
        const { data, error } = await supabase.functions.invoke("provision-student", { body: studentInput });
        if (error) throw new Error(await functionErrorMessage(error));
        const studentId = data && typeof data === "object" && "studentId" in data && typeof data.studentId === "string"
          ? data.studentId
          : null;
        if (!studentId) {
          await refreshLiveDatabase();
          throw new Error("Student account was created but the server did not return its record ID.");
        }
        if (photoUrl?.startsWith("data:")) {
          const contentType = /^data:([^;,]+);base64,/i.exec(photoUrl)?.[1] ?? "image/jpeg";
          const path = `${studentId}/${crypto.randomUUID()}`;
          const blob = await fetch(photoUrl).then((response) => response.blob());
          const { error: uploadError } = await supabase.storage.from("student-photos").upload(path, blob, {
            contentType,
            upsert: false,
          });
          if (uploadError) {
            await refreshLiveDatabase();
            throw new Error(`Student account was created, but the photo upload failed: ${uploadError.message}`);
          }
          const { error: photoError } = await supabase.from("students").update({ photo_path: path }).eq("id", studentId);
          if (photoError) {
            const { error: cleanupError } = await supabase.storage.from("student-photos").remove([path]);
            await refreshLiveDatabase();
            throw new Error(
              `Student account was created, but the photo could not be saved: ${photoError.message}${cleanupError ? ` Photo cleanup also failed: ${cleanupError.message}` : ""}`,
            );
          }
        }
        await refreshLiveDatabase();
        return;
      }
      const roll = input.rollNumber.trim().toUpperCase();
      if (db.students.some((s) => s.rollNumber.toUpperCase() === roll)) {
        throw new Error(`Roll number ${roll} is already enrolled. Roll numbers must be unique.`);
      }
      if (db.students.some((s) => s.email.toLowerCase() === input.email.toLowerCase())) {
        throw new Error("A student record already uses this email address.");
      }
      const newStudent: Student = {
        ...input,
        rollNumber: roll,
        id: `std_${Math.random().toString(36).slice(2, 10)}`,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) =>
        recordAudit(
          { ...prev, students: [newStudent, ...prev.students] },
          actor,
          "Added student",
          "students",
          newStudent.id,
          `${newStudent.fullName} · ${newStudent.rollNumber} · ${newStudent.departmentId}`
        )
      );
    },
    [actor, db.students, refreshLiveDatabase, session]
  );

  const updateStudent: StoreValue["updateStudent"] = useCallback(
    async (id, patch) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const update: Record<string, unknown> = {};
        const fields: Partial<Record<keyof Student, string>> = {
          rollNumber: "roll_number", fullName: "full_name", dob: "date_of_birth", gender: "gender",
          email: "email", phone: "phone", address: "address", guardianName: "guardian_name",
          guardianPhone: "guardian_phone", departmentId: "department_id", admissionNumber: "admission_number",
          admissionDate: "admission_date", academicYear: "academic_year", semester: "semester",
          batch: "batch", course: "course", status: "status", bloodGroup: "blood_group",
          emergencyContact: "emergency_contact",
        };
        Object.entries(patch).forEach(([key, value]) => {
          const column = fields[key as keyof Student];
          if (column && key !== "id" && key !== "createdAt" && value !== undefined) update[column] = value;
        });
        let newPhotoPath: string | null = null;
        let previousPhotoPath: string | null = null;
        const photoData = typeof patch.photoUrl === "string" && patch.photoUrl.startsWith("data:") ? patch.photoUrl : null;
        if (photoData) {
          const { data: current, error: currentError } = await supabase.from("students").select("photo_path").eq("id", id).single();
          if (currentError) throw new Error(currentError.message);
          previousPhotoPath = current.photo_path;
          const contentType = /^data:([^;,]+);base64,/i.exec(photoData)?.[1] ?? "image/jpeg";
          newPhotoPath = `${id}/${crypto.randomUUID()}`;
          const blob = await fetch(photoData).then((response) => response.blob());
          const { error: uploadError } = await supabase.storage.from("student-photos").upload(newPhotoPath, blob, {
            contentType,
            upsert: false,
          });
          if (uploadError) throw new Error(uploadError.message);
          update.photo_path = newPhotoPath;
        }
        const { error } = await supabase.from("students").update(update).eq("id", id);
        if (error) {
          if (newPhotoPath) {
            const { error: cleanupError } = await supabase.storage.from("student-photos").remove([newPhotoPath]);
            throw new Error(`${error.message}${cleanupError ? ` Photo cleanup also failed: ${cleanupError.message}` : ""}`);
          }
          throw new Error(error.message);
        }
        if (newPhotoPath && previousPhotoPath && !previousPhotoPath.startsWith("data:")) {
          const { error: cleanupError } = await supabase.storage.from("student-photos").remove([previousPhotoPath]);
          if (cleanupError) {
            await refreshLiveDatabase();
            throw new Error(`Student record was updated, but the previous photo could not be removed: ${cleanupError.message}`);
          }
        }
        await refreshLiveDatabase();
        return;
      }
      if (patch.rollNumber) {
        const roll = patch.rollNumber.trim().toUpperCase();
        if (db.students.some((s) => s.id !== id && s.rollNumber.toUpperCase() === roll)) {
          throw new Error("That roll number belongs to another student.");
        }
        patch = { ...patch, rollNumber: roll };
      }
      setDb((prev) =>
        recordAudit(
          { ...prev, students: prev.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) },
          actor,
          "Updated student record",
          "students",
          id,
          prev.students.find((s) => s.id === id)?.fullName ?? id
        )
      );
    },
    [actor, db.students, refreshLiveDatabase, session]
  );

  const setStudentEnrollments: StoreValue["setStudentEnrollments"] = useCallback(
    async (studentId, subjectIds) => {
      if (isSupabaseConfigured) {
        if (!supabase) throw new Error("Supabase is not configured.");
        if (session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const { error } = await supabase.rpc("set_student_enrollments", {
          p_student_id: studentId,
          p_subject_ids: subjectIds,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }

      const target = db.students.find((student) => student.id === studentId);
      if (!target) throw new Error("Student not found.");
      if (new Set(subjectIds).size !== subjectIds.length) throw new Error("Duplicate subjects were selected.");
      if (session?.role !== "admin" &&
        !(session?.role === "hod" && target.departmentId === user?.departmentId)) {
        throw new Error("You cannot manage enrollment for this student.");
      }
      if (!subjectIds.length) throw new Error("Select at least one subject.");
      const selectedSubjects = subjectIds.map((id) => db.subjects.find((subject) => subject.id === id));
      if (selectedSubjects.some((subject) =>
        !subject ||
        subject.departmentId !== target.departmentId ||
        subject.semester !== target.semester ||
        subject.academicYear !== db.settings.currentAcademicYear ||
        subject.status !== "active"
      )) {
        throw new Error("Select only active subjects from the student's department, semester and current year.");
      }
      const selected = new Set(subjectIds);
      setDb((previous) => {
        const year = previous.settings.currentAcademicYear;
        const current = previous.studentEnrollments.filter(
          (enrollment) => enrollment.studentId === studentId && enrollment.academicYear === year,
        );
        const currentIds = new Set(current.map((enrollment) => enrollment.subjectId));
        const updated = previous.studentEnrollments.map((enrollment) =>
          enrollment.studentId === studentId && enrollment.academicYear === year
            ? { ...enrollment, status: (selected.has(enrollment.subjectId) ? "active" : "inactive") as Status }
            : enrollment
        );
        const added = selectedSubjects
          .filter((subject): subject is Subject => !!subject && !currentIds.has(subject.id))
          .map((subject) => ({
            id: `enr_${studentId}_${subject.id}_${Math.random().toString(36).slice(2, 6)}`,
            studentId,
            subjectId: subject.id,
            departmentId: subject.departmentId,
            semester: subject.semester,
            academicYear: subject.academicYear,
            enrolledAt: new Date().toISOString(),
            status: "active" as const,
          }));
        return recordAudit(
          { ...previous, studentEnrollments: [...added, ...updated] },
          actor,
          "Updated student enrollment",
          "student_enrollments",
          studentId,
          `${selected.size} subjects · ${year}`,
        );
      });
    },
    [actor, db.settings.currentAcademicYear, db.studentEnrollments, db.students, db.subjects, refreshLiveDatabase, session, user]
  );

  const createSubject: StoreValue["createSubject"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const { data, error } = await supabase.from("subjects").insert({
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          type: input.type,
          department_id: input.departmentId,
          semester: input.semester,
          academic_year: input.academicYear,
          credits: input.credits,
          weekly_hours: input.weeklyHours,
          description: input.description,
        }).select("*").single();
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return {
          id: data.id, code: data.code, name: data.name, type: data.type, departmentId: data.department_id,
          semester: data.semester, academicYear: data.academic_year, credits: data.credits,
          weeklyHours: data.weekly_hours, description: data.description, status: data.status,
          createdAt: data.created_at,
        };
      }
      const code = input.code.trim().toUpperCase();
      if (
        db.subjects.some(
          (s) =>
            s.code.toUpperCase() === code &&
            s.departmentId === input.departmentId &&
            s.academicYear === input.academicYear
        )
      ) {
        throw new Error("That subject code already exists in this department and academic year.");
      }
      const subject: Subject = {
        ...input,
        code,
        id: `sub_${code.toLowerCase()}_${Math.random().toString(36).slice(2, 5)}`,
        status: "active",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) =>
        recordAudit(
          { ...prev, subjects: [subject, ...prev.subjects] },
          actor,
          "Created subject",
          "subjects",
          subject.id,
          `${subject.code} · ${subject.name}`
        )
      );
      return subject;
    },
    [actor, db.subjects, refreshLiveDatabase, session]
  );

  const updateSubject: StoreValue["updateSubject"] = useCallback(
    async (id, patch) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const fields: Partial<Record<keyof Subject, string>> = {
          code: "code", name: "name", type: "type", departmentId: "department_id",
          semester: "semester", academicYear: "academic_year", credits: "credits",
          weeklyHours: "weekly_hours", description: "description", status: "status",
        };
        const update: Record<string, unknown> = {};
        Object.entries(patch).forEach(([key, value]) => {
          const column = fields[key as keyof Subject];
          if (column && value !== undefined) update[column] = key === "code" && typeof value === "string" ? value.trim().toUpperCase() : value;
        });
        const { error } = await supabase.from("subjects").update(update).eq("id", id);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      setDb((prev) =>
        recordAudit(
          { ...prev, subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)) },
          actor,
          "Updated subject",
          "subjects",
          id,
          prev.subjects.find((s) => s.id === id)?.name ?? id
        )
      );
    },
    [actor, refreshLiveDatabase, session]
  );

  const deleteSubject: StoreValue["deleteSubject"] = useCallback(
    async (id) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const { error } = await supabase.from("subjects").delete().eq("id", id);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const dependent =
        db.studentMarks.some((m) => m.subjectId === id) ||
        db.attendanceRecords.some((r) => r.subjectId === id) ||
        db.assessments.some((a) => a.subjectId === id) ||
        db.assignments.some((a) => a.subjectId === id) ||
        db.studyMaterials.some((m) => m.subjectId === id);
      if (dependent) {
        throw new Error("This subject has dependent attendance, marks or material records. Deactivate it instead.");
      }
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            subjects: prev.subjects.filter((s) => s.id !== id),
            staffSubjectAssignments: prev.staffSubjectAssignments.filter((a) => a.subjectId !== id),
            classSchedules: prev.classSchedules.filter((c) => c.subjectId !== id),
          },
          actor,
          "Deleted subject",
          "subjects",
          id,
          prev.subjects.find((s) => s.id === id)?.code ?? id
        )
      );
    },
    [actor, db, refreshLiveDatabase, session]
  );

  const setSubjectStatus: StoreValue["setSubjectStatus"] = useCallback(
    async (id, status) => {
      if (isSupabaseConfigured) {
        await updateSubject(id, { status });
        return;
      }
      setDb((prev) =>
        recordAudit(
          { ...prev, subjects: prev.subjects.map((s) => (s.id === id ? { ...s, status } : s)) },
          actor,
          status === "active" ? "Activated subject" : "Deactivated subject",
          "subjects",
          id,
          prev.subjects.find((s) => s.id === id)?.code ?? id
        )
      );
    },
    [actor, updateSubject]
  );

  const assignSubject: StoreValue["assignSubject"] = useCallback(
    async (subjectId, staffProfileId) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const subject = db.subjects.find((row) => row.id === subjectId);
        if (!subject) throw new Error("Subject not found.");
        const { error } = await supabase.rpc("assign_staff_subject", {
          p_staff_profile_id: staffProfileId,
          p_subject_id: subjectId,
          p_semester: subject.semester,
          p_academic_year: subject.academicYear,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const subject = db.subjects.find((s) => s.id === subjectId);
      const staffProfile = db.profiles.find((p) => p.id === staffProfileId);
      if (!subject) throw new Error("Subject not found.");
      if (!staffProfile) throw new Error("Select a faculty member.");
      if (staffProfile.departmentId !== subject.departmentId) {
        throw new Error("The faculty member must belong to the same department as the subject.");
      }
      if (session?.role === "hod" && subject.departmentId !== user?.departmentId) {
        throw new Error("You can only allocate subjects in your assigned department.");
      }
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            staffSubjectAssignments: [
              {
                id: `ssa_${Math.random().toString(36).slice(2, 9)}`,
                staffProfileId,
                subjectId,
                departmentId: subject.departmentId,
                semester: subject.semester,
                academicYear: subject.academicYear,
                assignedAt: new Date().toISOString(),
                assignedBy: actor.id,
                active: true,
              },
              ...prev.staffSubjectAssignments.map((a) =>
                a.subjectId === subjectId ? { ...a, active: false } : a
              ),
            ],
          },
          actor,
          "Assigned subject",
          "staff_subject_assignments",
          subjectId,
          `${subject.code} assigned to ${staffProfile.fullName}`
        )
      );
    },
    [actor, db.profiles, db.subjects, refreshLiveDatabase, session, user]
  );

  const unassignSubject: StoreValue["unassignSubject"] = useCallback(
    async (assignmentId) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const { error } = await supabase.from("staff_subject_assignments")
          .update({ active: false, unassigned_at: new Date().toISOString() }).eq("id", assignmentId);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            staffSubjectAssignments: prev.staffSubjectAssignments.map((a) =>
              a.id === assignmentId ? { ...a, active: false } : a
            ),
          },
          actor,
          "Revoked subject allocation",
          "staff_subject_assignments",
          assignmentId,
          "Allocation marked inactive"
        )
      );
    },
    [actor, refreshLiveDatabase, session]
  );

  const saveAttendance: StoreValue["saveAttendance"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["staff", "admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated staff, HOD or administrator session is required.");
        }
        const { error } = await supabase.rpc("submit_attendance", {
          p_subject_id: input.subjectId,
          p_attendance_date: input.date,
          p_hour: input.hour,
          p_academic_year: input.academicYear,
          p_records: input.records.map((record) => ({ studentId: record.studentId, status: record.status })),
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const subject = db.subjects.find((s) => s.id === input.subjectId);
      if (!subject) throw new Error("Select a valid subject.");
      if (!staffAssigned(input.subjectId) || session?.role === "student") {
        throw new Error("You are not authorized to record attendance for this subject.");
      }
      const duplicate = db.attendanceSessions.find(
        (s) =>
          s.subjectId === input.subjectId &&
          s.date === input.date &&
          s.hour === input.hour &&
          s.semester === subject.semester
      );
      if (duplicate) {
        throw new Error(
          "Attendance already exists for this subject, date and hour. Open attendance history to submit a correction."
        );
      }
      if (!input.records.length) throw new Error("No enrolled students found for this class.");
      const sessionId = `ats_${Math.random().toString(36).slice(2, 10)}`;
      const assignment = db.staffSubjectAssignments.find(
        (a) => a.subjectId === input.subjectId && a.staffProfileId === session?.userId
      );
      const newSession = {
        id: sessionId,
        subjectId: input.subjectId,
        staffProfileId: assignment?.staffProfileId ?? actor.id,
        departmentId: subject.departmentId,
        date: input.date,
        hour: input.hour,
        semester: subject.semester,
        academicYear: input.academicYear,
        submittedAt: new Date().toISOString(),
      };
      const newRecords = input.records.map((r) => ({
        id: `atr_${sessionId}_${r.studentId}`,
        sessionId,
        studentId: r.studentId,
        subjectId: input.subjectId,
        status: r.status,
        markedBy: actor.id,
        updatedAt: new Date().toISOString(),
      }));
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            attendanceSessions: [newSession, ...prev.attendanceSessions],
            attendanceRecords: [...newRecords, ...prev.attendanceRecords],
          },
          actor,
          "Submitted attendance",
          "attendance_sessions",
          sessionId,
          `${subject.code} · ${input.date} · hour ${input.hour} · ${newRecords.length} students`
        )
      );
    },
    [actor, db.attendanceSessions, db.staffSubjectAssignments, db.subjects, refreshLiveDatabase, session, staffAssigned]
  );

  const correctAttendance: StoreValue["correctAttendance"] = useCallback(
    async (sessionId, records) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const { error } = await supabase.rpc("correct_attendance", {
          p_session_id: sessionId,
          p_records: records.map((record) => ({ studentId: record.studentId, status: record.status })),
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const targetSession = db.attendanceSessions.find((s) => s.id === sessionId);
      if (!targetSession) throw new Error("Attendance session not found.");
      const owner =
        session?.role === "admin" ||
        targetSession.staffProfileId === session?.userId ||
        (session?.role === "hod" && targetSession.departmentId === user?.departmentId);
      if (!owner) throw new Error("Only the assigned faculty, HOD or administrator can correct this record.");
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            attendanceSessions: prev.attendanceSessions.map((s) =>
              s.id === sessionId ? { ...s, correctedAt: new Date().toISOString(), correctedBy: actor.id } : s
            ),
            attendanceRecords: prev.attendanceRecords.map((r) => {
              const patch = records.find((x) => x.studentId === r.studentId);
              return r.sessionId === sessionId && patch
                ? { ...r, status: patch.status, markedBy: actor.id, updatedAt: new Date().toISOString() }
                : r;
            }),
          },
          actor,
          "Corrected attendance",
          "attendance_sessions",
          sessionId,
          `${records.length} records adjusted with audit trail`
        )
      );
    },
    [actor, db.attendanceSessions, refreshLiveDatabase, session, user]
  );

  const createAssessment: StoreValue["createAssessment"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["staff", "admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated staff, HOD or administrator session is required.");
        }
        const { error } = await supabase.from("assessments").insert({
          name: input.name.trim(),
          type: input.type,
          subject_id: input.subjectId,
          max_marks: input.maxMarks,
          passing_marks: input.passingMarks,
          assessment_date: input.date,
          academic_year: input.academicYear,
          semester: input.semester,
          status: input.publish ? "published" : "draft",
          created_by: session.userId,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      if (!staffAssigned(input.subjectId)) throw new Error("You are not assigned to this subject.");
      if (input.passingMarks > input.maxMarks) throw new Error("Passing marks cannot exceed maximum marks.");
      const subject = db.subjects.find((s) => s.id === input.subjectId);
      if (!subject) throw new Error("Subject not found.");
      const assessment: Assessment = {
        id: `asm_${Math.random().toString(36).slice(2, 10)}`,
        name: input.name.trim(),
        type: input.type,
        subjectId: input.subjectId,
        maxMarks: input.maxMarks,
        passingMarks: input.passingMarks,
        date: input.date,
        academicYear: input.academicYear,
        semester: input.semester,
        status: input.publish ? "published" : "draft",
        createdBy: actor.id,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) =>
        recordAudit(
          { ...prev, assessments: [assessment, ...prev.assessments] },
          actor,
          "Created assessment",
          "assessments",
          assessment.id,
          `${assessment.name} · ${subject.code} · max ${assessment.maxMarks}`
        )
      );
    },
    [actor, db.subjects, refreshLiveDatabase, session, staffAssigned]
  );

  const publishAssessment: StoreValue["publishAssessment"] = useCallback(
    async (id) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const { error } = await supabase.from("assessments").update({ status: "published" }).eq("id", id);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const assessment = db.assessments.find((a) => a.id === id);
      if (!assessment) throw new Error("Assessment not found.");
      if (!staffAssigned(assessment.subjectId)) throw new Error("You are not authorized for this assessment.");
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            assessments: prev.assessments.map((a) => (a.id === id ? { ...a, status: "published" } : a)),
          },
          actor,
          "Published assessment",
          "assessments",
          id,
          "Marks released to enrolled students"
        )
      );
    },
    [actor, db.assessments, refreshLiveDatabase, session, staffAssigned]
  );

  const saveMarks: StoreValue["saveMarks"] = useCallback(
    async (assessmentId, entries) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["staff", "admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated staff, HOD or administrator session is required.");
        }
        const assessment = db.assessments.find((row) => row.id === assessmentId);
        if (!assessment) throw new Error("Assessment not found.");
        const invalid = entries.find((entry) => !entry.absent && (entry.marks === null || entry.marks < 0 || entry.marks > assessment.maxMarks));
        if (invalid) throw new Error(`Marks must be between 0 and ${assessment.maxMarks}. Use “Absent” where applicable.`);
        const { error } = await supabase.from("student_marks").upsert(
          entries.map((entry) => ({
            assessment_id: assessmentId,
            student_id: entry.studentId,
            subject_id: assessment.subjectId,
            marks: entry.absent ? null : entry.marks,
            absent: entry.absent,
            updated_by: session.userId,
          })),
          { onConflict: "assessment_id,student_id" },
        );
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      const assessment = db.assessments.find((a) => a.id === assessmentId);
      if (!assessment) throw new Error("Assessment not found.");
      if (!staffAssigned(assessment.subjectId) || session?.role === "student") {
        throw new Error("You are not authorized to enter marks for this subject.");
      }
      const invalid = entries.find(
        (e) => !e.absent && (e.marks === null || e.marks < 0 || e.marks > assessment.maxMarks)
      );
      if (invalid) {
        throw new Error(`Marks must be between 0 and ${assessment.maxMarks}. Use “Absent” where applicable.`);
      }
      setDb((prev) => {
        const now = new Date().toISOString();
        const nextMarks: StudentMark[] = [...prev.studentMarks];
        entries.forEach((entry) => {
          const index = nextMarks.findIndex(
            (m) => m.assessmentId === assessmentId && m.studentId === entry.studentId
          );
          if (index >= 0) {
            nextMarks[index] = {
              ...nextMarks[index],
              marks: entry.absent ? null : entry.marks,
              absent: entry.absent,
              updatedAt: now,
              updatedBy: actor.id,
            };
          } else {
            nextMarks.push({
              id: `mrk_${assessmentId}_${entry.studentId}`,
              assessmentId,
              studentId: entry.studentId,
              subjectId: assessment.subjectId,
              marks: entry.absent ? null : entry.marks,
              absent: entry.absent,
              updatedAt: now,
              updatedBy: actor.id,
            });
          }
        });
        return recordAudit(
          { ...prev, studentMarks: nextMarks },
          actor,
          "Saved assessment marks",
          "student_marks",
          assessmentId,
          `${entries.length} students · ${assessment.name}`
        );
      });
    },
    [actor, db.assessments, refreshLiveDatabase, session, staffAssigned]
  );

  const addMaterial: StoreValue["addMaterial"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        if (!input.fileUrl?.startsWith("data:")) throw new Error("Select the material file again before uploading.");
        const subject = db.subjects.find((row) => row.id === input.subjectId);
        if (!subject) throw new Error("Subject not found.");
        const path = `${subject.departmentId}/${subject.id}/${crypto.randomUUID()}-${input.fileName.replace(/[^\w.-]/g, "_")}`;
        const blob = await fetch(input.fileUrl).then((response) => response.blob());
        const { error: uploadError } = await supabase.storage.from("study-materials").upload(path, blob, {
          contentType: input.mimeType,
          upsert: false,
        });
        if (uploadError) throw new Error(uploadError.message);
        const { error } = await supabase.from("study_materials").insert({
          title: input.title,
          description: input.description,
          department_id: input.departmentId,
          subject_id: input.subjectId,
          semester: input.semester,
          academic_year: input.academicYear,
          uploaded_by: session.userId,
          storage_path: path,
          file_name: input.fileName,
          file_size: input.fileSize,
          mime_type: input.mimeType,
        });
        if (error) {
          const { error: cleanupError } = await supabase.storage.from("study-materials").remove([path]);
          throw new Error(`${error.message}${cleanupError ? ` File cleanup also failed: ${cleanupError.message}` : ""}`);
        }
        await refreshLiveDatabase();
        return;
      }
      if (!staffAssigned(input.subjectId)) throw new Error("You are not assigned to this subject.");
      const material: StudyMaterial = {
        ...input,
        id: `mat_${Math.random().toString(36).slice(2, 10)}`,
        uploadedBy: actor.id,
        uploadDate: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            studyMaterials: [material, ...prev.studyMaterials],
            notifications: [
              {
                id: `ntf_${Date.now()}`,
                title: "New study material uploaded",
                message: `${material.title} is now available.`,
                type: "material",
                audienceRole: "all",
                departmentId: material.departmentId,
                createdAt: new Date().toISOString(),
                readBy: [],
                href: "/student/materials",
              },
              ...prev.notifications,
            ],
          },
          actor,
          "Uploaded study material",
          "study_materials",
          material.id,
          material.title
        )
      );
    },
    [actor, db.subjects, refreshLiveDatabase, session, staffAssigned]
  );

  const deleteMaterial: StoreValue["deleteMaterial"] = useCallback(
    async (id) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const { data: row, error: readError } = await supabase.from("study_materials").select("storage_path").eq("id", id).single();
        if (readError) throw new Error(readError.message);
        const { error } = await supabase.from("study_materials").delete().eq("id", id);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        const { error: storageError } = await supabase.storage.from("study-materials").remove([row.storage_path]);
        if (storageError) throw new Error(`Material record deleted, but private-file cleanup failed: ${storageError.message}`);
        return;
      }
      const material = db.studyMaterials.find((m) => m.id === id);
      if (!material) throw new Error("Material not found.");
      const authorized =
        session?.role === "admin" ||
        material.uploadedBy === session?.userId ||
        (session?.role === "hod" && material.departmentId === user?.departmentId);
      if (!authorized) throw new Error("You can only delete material you uploaded.");
      setDb((prev) =>
        recordAudit(
          { ...prev, studyMaterials: prev.studyMaterials.filter((m) => m.id !== id) },
          actor,
          "Deleted study material",
          "study_materials",
          id,
          material.title
        )
      );
    },
    [actor, db.studyMaterials, refreshLiveDatabase, session, user]
  );

  const addAssignment: StoreValue["addAssignment"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const subject = db.subjects.find((row) => row.id === input.subjectId);
        if (!subject) throw new Error("Subject not found.");
        let attachmentPath: string | null = null;
        if (input.attachmentUrl?.startsWith("data:")) {
          attachmentPath = `${subject.departmentId}/${subject.id}/${crypto.randomUUID()}-${(input.attachmentName ?? "attachment").replace(/[^\w.-]/g, "_")}`;
          const blob = await fetch(input.attachmentUrl).then((response) => response.blob());
          const { error: uploadError } = await supabase.storage.from("assignment-attachments").upload(attachmentPath, blob, {
            upsert: false,
          });
          if (uploadError) throw new Error(uploadError.message);
        }
        const { data, error } = await supabase.from("assignments").insert({
          title: input.title,
          description: input.description,
          department_id: input.departmentId,
          subject_id: input.subjectId,
          semester: input.semester,
          academic_year: input.academicYear,
          assigned_date: input.assignedDate,
          due_date: input.dueDate,
          max_marks: input.maxMarks,
          attachment_path: attachmentPath,
          attachment_name: input.attachmentName ?? null,
          created_by: session.userId,
        }).select("*").single();
        if (error) {
          if (attachmentPath) {
            const { error: cleanupError } = await supabase.storage.from("assignment-attachments").remove([attachmentPath]);
            if (cleanupError) {
              await refreshLiveDatabase();
              throw new Error(`${error.message} Attachment cleanup also failed: ${cleanupError.message}`);
            }
          }
          throw new Error(error.message);
        }
        await refreshLiveDatabase();
        return {
          id: data.id, title: data.title, description: data.description, departmentId: data.department_id,
          subjectId: data.subject_id, semester: data.semester, academicYear: data.academic_year,
          assignedDate: data.assigned_date, dueDate: data.due_date, maxMarks: Number(data.max_marks),
          attachmentName: data.attachment_name ?? undefined, attachmentUrl: null, createdBy: data.created_by,
          status: data.status, createdAt: data.created_at,
        };
      }
      if (!staffAssigned(input.subjectId)) throw new Error("You are not assigned to this subject.");
      if (input.dueDate < input.assignedDate) throw new Error("Due date must be after the assigned date.");
      const assignment: Assignment = {
        ...input,
        id: `asg_${Math.random().toString(36).slice(2, 10)}`,
        createdBy: actor.id,
        createdAt: new Date().toISOString(),
        status: "open",
      };
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            assignments: [assignment, ...prev.assignments],
            notifications: [
              {
                id: `ntf_${Date.now()}`,
                title: "New assignment posted",
                message: `${assignment.title} — due ${assignment.dueDate}.`,
                type: "assignment",
                audienceRole: "student",
                departmentId: assignment.departmentId,
                createdAt: new Date().toISOString(),
                readBy: [],
                href: "/student/assignments",
              },
              ...prev.notifications,
            ],
          },
          actor,
          "Created assignment",
          "assignments",
          assignment.id,
          assignment.title
        )
      );
      return assignment;
    },
    [actor, db.subjects, refreshLiveDatabase, session, staffAssigned]
  );

  const closeAssignment: StoreValue["closeAssignment"] = useCallback(
    async (id) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const { error } = await supabase.from("assignments").update({ status: "closed" }).eq("id", id);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            assignments: prev.assignments.map((a) => (a.id === id ? { ...a, status: "closed" } : a)),
          },
          actor,
          "Closed assignment",
          "assignments",
          id,
          "Submissions closed"
        )
      );
    },
    [actor, refreshLiveDatabase, session]
  );

  const deleteAssignment: StoreValue["deleteAssignment"] = useCallback(
    async (id) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const { data: assignment, error: readError } = await supabase
          .from("assignments")
          .select("attachment_path")
          .eq("id", id)
          .single();
        if (readError) throw new Error(readError.message);
        const { error } = await supabase.from("assignments").delete().eq("id", id);
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        if (assignment.attachment_path) {
          const { error: storageError } = await supabase.storage.from("assignment-attachments").remove([assignment.attachment_path]);
          if (storageError) throw new Error(`Assignment deleted, but private-file cleanup failed: ${storageError.message}`);
        }
        return;
      }
      const assignment = db.assignments.find((a) => a.id === id);
      const authorized =
        session?.role === "admin" ||
        assignment?.createdBy === session?.userId ||
        (session?.role === "hod" && assignment?.departmentId === user?.departmentId);
      if (!authorized) throw new Error("You can only delete assignments you created.");
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            assignments: prev.assignments.filter((a) => a.id !== id),
            assignmentSubmissions: prev.assignmentSubmissions.filter((s) => s.assignmentId !== id),
          },
          actor,
          "Deleted assignment",
          "assignments",
          id,
          assignment?.title ?? id
        )
      );
    },
    [actor, db.assignments, refreshLiveDatabase, session, user]
  );

  const submitAssignment: StoreValue["submitAssignment"] = useCallback(
    async (assignmentId, note) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "student" || !student) {
          throw new Error("An authenticated student session is required.");
        }
        const { error } = await supabase.rpc("submit_assignment", {
          p_assignment_id: assignmentId,
          p_note: note ?? null,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      if (session?.role !== "student" || !student) {
        throw new Error("Only the enrolled student can submit this assignment.");
      }
      setDb((prev) => {
        const existing = prev.assignmentSubmissions.find(
          (s) => s.assignmentId === assignmentId && s.studentId === student.id
        );
        const updated = existing
          ? prev.assignmentSubmissions.map((s) =>
              s.id === existing.id
                ? { ...s, status: "submitted" as const, submittedAt: new Date().toISOString(), note }
                : s
            )
          : [
              ...prev.assignmentSubmissions,
              {
                id: `sub_${Math.random().toString(36).slice(2, 9)}`,
                assignmentId,
                studentId: student.id,
                submittedAt: new Date().toISOString(),
                status: "submitted" as const,
                marks: null,
                note,
              },
            ];
        return recordAudit(
          { ...prev, assignmentSubmissions: updated },
          actor,
          "Submitted assignment",
          "assignment_submissions",
          assignmentId,
          "Self-service submission from student portal"
        );
      });
    },
    [actor, refreshLiveDatabase, session, student]
  );

  const markNotificationRead: StoreValue["markNotificationRead"] = useCallback(
    async (id) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
        const { error } = await supabase.from("notification_reads").upsert({
          notification_id: id,
          user_id: session.userId,
        }, { onConflict: "notification_id,user_id" });
        if (error) throw new Error(error.message);
        setDb((previous) => ({
          ...previous,
          notifications: previous.notifications.map((notification) =>
            notification.id === id && !notification.readBy.includes(session.userId)
              ? { ...notification, readBy: [...notification.readBy, session.userId] }
              : notification
          ),
        }));
        return;
      }
      if (!actor.id) return;
      setDb((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === id && !n.readBy.includes(actor.id) ? { ...n, readBy: [...n.readBy, actor.id] } : n
        ),
      }));
    },
    [actor.id, session]
  );

  const markAllNotificationsRead: StoreValue["markAllNotificationsRead"] = useCallback(async () => {
    if (isSupabaseConfigured) {
      if (!supabase || session?.method !== "supabase") throw new Error("An authenticated session is required.");
      const unreadIds = db.notifications.filter((notification) => !notification.readBy.includes(session.userId)).map((notification) => notification.id);
      if (!unreadIds.length) return;
      const { error } = await supabase.from("notification_reads").upsert(
        unreadIds.map((notificationId) => ({ notification_id: notificationId, user_id: session.userId })),
        { onConflict: "notification_id,user_id" },
      );
      if (error) throw new Error(error.message);
      setDb((previous) => ({
        ...previous,
        notifications: previous.notifications.map((notification) =>
          unreadIds.includes(notification.id) ? { ...notification, readBy: [...notification.readBy, session.userId] } : notification
        ),
      }));
      return;
    }
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.readBy.includes(actor.id) ? n : { ...n, readBy: [...n.readBy, actor.id] }
      ),
    }));
  }, [actor.id, db.notifications, session]);

  const addAnnouncement: StoreValue["addAnnouncement"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || !["admin", "hod"].includes(session.role)) {
          throw new Error("An authenticated administrator or HOD session is required.");
        }
        const { error } = await supabase.from("notifications").insert({
          title: input.title,
          message: input.message,
          type: "announcement",
          audience_role: input.audienceRole === "all" ? null : input.audienceRole,
          department_id: input.departmentId ?? null,
          created_by: session.userId,
        });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      if (session?.role === "student") throw new Error("Students cannot publish announcements.");
      const notification = {
        id: `ntf_${Math.random().toString(36).slice(2, 9)}`,
        title: input.title,
        message: input.message,
        type: "announcement" as const,
        audienceRole: input.audienceRole,
        departmentId: input.departmentId ?? null,
        createdAt: new Date().toISOString(),
        readBy: [],
      };
      setDb((prev) =>
        recordAudit(
          { ...prev, notifications: [notification, ...prev.notifications] },
          actor,
          "Published announcement",
          "notifications",
          notification.id,
          notification.title
        )
      );
    },
    [actor, refreshLiveDatabase, session]
  );

  const updateSettings: StoreValue["updateSettings"] = useCallback(
    async (patch) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const update: Record<string, unknown> = { id: true, updated_by: session.userId };
        const fields: Partial<Record<keyof InstitutionSettings, string>> = {
          institutionName: "institution_name", shortName: "short_name", email: "email", phone: "phone",
          address: "address", currentAcademicYear: "current_academic_year", currentSemester: "current_semester",
          lateCountsPresent: "late_counts_present", odCountsPresent: "od_counts_present",
          leaveCountsPresent: "leave_counts_present", minAttendance: "min_attendance", gradeBands: "grade_bands",
        };
        Object.entries(patch).forEach(([key, value]) => {
          const column = fields[key as keyof InstitutionSettings];
          if (column && value !== undefined) update[column] = value;
        });
        const { error } = await supabase.from("institution_settings").upsert(update, { onConflict: "id" });
        if (error) throw new Error(error.message);
        await refreshLiveDatabase();
        return;
      }
      if (session?.role !== "admin") throw new Error("Only administrators can change institution settings.");
      setDb((prev) =>
        recordAudit(
          { ...prev, settings: { ...prev.settings, ...patch } },
          actor,
          "Updated institution settings",
          "institution_settings",
          "global",
          Object.keys(patch).join(", ")
        )
      );
    },
    [actor, refreshLiveDatabase, session]
  );

  const addAcademicYear: StoreValue["addAcademicYear"] = useCallback(
    async (input) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        const { data, error } = await supabase.from("academic_years").insert({
          label: input.label,
          start_date: input.startDate,
          end_date: input.endDate,
          status: input.status === "current" ? "upcoming" : input.status,
        }).select("id").single();
        if (error) throw new Error(error.message);
        if (input.status === "current") {
          const { error: currentError } = await supabase.rpc("set_current_academic_year", { p_year_id: data.id });
          if (currentError) throw new Error(currentError.message);
        }
        await refreshLiveDatabase();
        return;
      }
      if (session?.role !== "admin") throw new Error("Only administrators can create academic years.");
      if (db.academicYears.some((y) => y.label.toLowerCase() === input.label.toLowerCase())) {
        throw new Error("That academic year already exists.");
      }
      const year: AcademicYear = { ...input, id: `ay_${Math.random().toString(36).slice(2, 8)}` };
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            academicYears: [
              ...prev.academicYears.map((y) => (year.status === "current" ? { ...y, status: "completed" as const } : y)),
              year,
            ],
            settings: year.status === "current" ? { ...prev.settings, currentAcademicYear: year.label } : prev.settings,
          },
          actor,
          "Created academic year",
          "academic_years",
          year.id,
          year.label
        )
      );
    },
    [actor, db.academicYears, refreshLiveDatabase, session]
  );

  const updateAcademicYear: StoreValue["updateAcademicYear"] = useCallback(
    async (id, patch) => {
      if (isSupabaseConfigured) {
        if (!supabase || session?.method !== "supabase" || session.role !== "admin") {
          throw new Error("An authenticated administrator session is required.");
        }
        if (patch.status === "current") {
          const { error } = await supabase.rpc("set_current_academic_year", { p_year_id: id });
          if (error) throw new Error(error.message);
        }
        const update: Record<string, unknown> = {};
        if (patch.label !== undefined) update.label = patch.label;
        if (patch.startDate !== undefined) update.start_date = patch.startDate;
        if (patch.endDate !== undefined) update.end_date = patch.endDate;
        if (patch.status !== undefined && patch.status !== "current") update.status = patch.status;
        if (Object.keys(update).length) {
          const { error } = await supabase.from("academic_years").update(update).eq("id", id);
          if (error) throw new Error(error.message);
        }
        await refreshLiveDatabase();
        return;
      }
      if (session?.role !== "admin") throw new Error("Only administrators can modify academic years.");
      setDb((prev) =>
        recordAudit(
          {
            ...prev,
            academicYears: prev.academicYears.map((y) => {
              if (y.id === id) return { ...y, ...patch };
              if (patch.status === "current") return { ...y, status: "completed" as const };
              return y;
            }),
            settings:
              patch.status === "current" && patch.label
                ? { ...prev.settings, currentAcademicYear: patch.label }
                : prev.settings,
          },
          actor,
          "Updated academic year",
          "academic_years",
          id,
          patch.label ?? Object.keys(patch).join(", ")
        )
      );
    },
    [actor, refreshLiveDatabase, session]
  );

  const value = useMemo<StoreValue>(
    () => ({
      db,
      session,
      user,
      student,
      actor,
      isReady,
      liveDataError,
      signIn,
      studentSignIn,
      signOut,
      resetDemoData,
      createDepartment,
      updateDepartment,
      setDepartmentStatus,
      assignHod,
      createStaff,
      updateStaff,
      setStaffStatus,
      createStudent,
      updateStudent,
      setStudentEnrollments,
      createSubject,
      updateSubject,
      deleteSubject,
      setSubjectStatus,
      assignSubject,
      unassignSubject,
      saveAttendance,
      correctAttendance,
      createAssessment,
      publishAssessment,
      saveMarks,
      addMaterial,
      deleteMaterial,
      addAssignment,
      closeAssignment,
      deleteAssignment,
      submitAssignment,
      markNotificationRead,
      markAllNotificationsRead,
      addAnnouncement,
      updateSettings,
      addAcademicYear,
      updateAcademicYear,
      canAccessDepartment,
      canManageSubject: staffAssigned,
    }),
    [
      actor,
      addAcademicYear,
      addAnnouncement,
      addAssignment,
      addMaterial,
      assignHod,
      assignSubject,
      canAccessDepartment,
      closeAssignment,
      correctAttendance,
      createAssessment,
      createDepartment,
      createStaff,
      createStudent,
      createSubject,
      db,
      deleteAssignment,
      deleteMaterial,
      deleteSubject,
      isReady,
      liveDataError,
      markAllNotificationsRead,
      markNotificationRead,
      publishAssessment,
      resetDemoData,
      saveAttendance,
      saveMarks,
      session,
      setStudentEnrollments,
      setDepartmentStatus,
      setStaffStatus,
      setSubjectStatus,
      signIn,
      signOut,
      staffAssigned,
      student,
      studentSignIn,
      submitAssignment,
      unassignSubject,
      updateAcademicYear,
      updateDepartment,
      updateSettings,
      updateStaff,
      updateStudent,
      updateSubject,
      user,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useApp(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
