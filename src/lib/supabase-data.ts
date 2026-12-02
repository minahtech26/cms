import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AcademicYear,
  AppNotification,
  Assessment,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  ClassSchedule,
  Database,
  Department,
  Profile,
  StaffDetail,
  StaffSubjectAssignment,
  StudentEnrollment,
  Student,
  StudentMark,
  StudyMaterial,
  Subject,
} from "@/types";

type Result<T> = { data: T[] | null; error: { message: string } | null };
type Query<T> = PromiseLike<Result<T>>;

async function getRows<T>(query: Query<T>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

function mapDepartment(row: Record<string, unknown>): Department {
  const createdAt = String(row.created_at);
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    description: String(row.description ?? ""),
    hodId: row.hod_id ? String(row.hod_id) : null,
    status: row.status as Department["status"],
    established: Number(row.established ?? new Date(createdAt).getFullYear()),
    createdAt,
  };
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    role: row.role as Profile["role"],
    phone: String(row.phone ?? ""),
    departmentId: row.department_id ? String(row.department_id) : null,
    designation: row.designation ? String(row.designation) : undefined,
    status: row.status as Profile["status"],
    createdAt: String(row.created_at),
    lastActive: row.last_active ? String(row.last_active) : undefined,
  };
}

function mapStudent(
  row: Record<string, unknown>,
  sensitive: Record<string, unknown> | null,
  photoUrls: Map<string, string>,
): Student {
  return {
    id: String(row.id),
    rollNumber: String(row.roll_number),
    fullName: String(row.full_name),
    dob: String(sensitive?.date_of_birth ?? ""),
    gender: row.gender as Student["gender"],
    email: String(row.email),
    phone: String(sensitive?.phone ?? ""),
    address: String(sensitive?.address ?? ""),
    guardianName: String(sensitive?.guardian_name ?? ""),
    guardianPhone: String(sensitive?.guardian_phone ?? ""),
    departmentId: String(row.department_id),
    admissionNumber: String(row.admission_number),
    admissionDate: String(row.admission_date),
    academicYear: String(row.academic_year),
    semester: Number(row.semester),
    batch: String(row.batch),
    course: String(row.course),
    status: row.status as Student["status"],
    bloodGroup: sensitive?.blood_group ? String(sensitive.blood_group) : undefined,
    emergencyContact: sensitive?.emergency_contact ? String(sensitive.emergency_contact) : undefined,
    photoUrl: row.photo_path ? photoUrls.get(String(row.photo_path)) : undefined,
    createdAt: String(row.created_at),
  };
}

function mapStaffDetail(row: Record<string, unknown>): StaffDetail {
  return {
    id: String(row.id),
    profileId: String(row.profile_id),
    employeeId: String(row.employee_id),
    designation: String(row.designation),
    qualification: String(row.qualification),
    joiningDate: String(row.joining_date),
    departmentId: String(row.department_id),
    isHod: Boolean(row.is_hod),
  };
}

function mapSubject(row: Record<string, unknown>): Subject {
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    type: row.type as Subject["type"],
    departmentId: String(row.department_id),
    semester: Number(row.semester),
    academicYear: String(row.academic_year),
    credits: Number(row.credits),
    weeklyHours: Number(row.weekly_hours),
    description: String(row.description ?? ""),
    status: row.status as Subject["status"],
    createdAt: String(row.created_at),
  };
}

function mapYear(row: Record<string, unknown>): AcademicYear {
  return {
    id: String(row.id),
    label: String(row.label),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    status: row.status as AcademicYear["status"],
  };
}

export async function loadLiveDatabase(
  client: SupabaseClient,
  userId: string,
): Promise<Database> {
  const [
    departmentRows,
    profileRows,
    staffRows,
    studentRows,
    yearRows,
    subjectRows,
    enrollmentRows,
    allocationRows,
    scheduleRows,
    attendanceSessionRows,
    attendanceRows,
    assessmentRows,
    markRows,
    materialRows,
    assignmentRows,
    submissionRows,
    notificationRows,
    readRows,
    auditRows,
    settingsRows,
  ] = await Promise.all([
    getRows(client.from("departments").select("*").order("code")),
    getRows(client.from("profiles").select("*").order("full_name")),
    getRows(client.from("staff_details").select("*")),
    getRows(client.from("students").select(
      "id, user_id, roll_number, full_name, gender, email, department_id, admission_number, admission_date, academic_year, semester, batch, course, status, photo_path, created_at, updated_at",
    ).order("roll_number")),
    getRows(client.from("academic_years").select("*").order("start_date")),
    getRows(client.from("subjects").select("*").order("code")),
    getRows(client.from("student_enrollments").select("*").order("enrolled_at", { ascending: false })),
    getRows(client.from("staff_subject_assignments").select("*").order("assigned_at", { ascending: false })),
    getRows(client.from("class_schedules").select("*")),
    getRows(client.from("attendance_sessions").select("*").order("attendance_date", { ascending: false })),
    getRows(client.from("attendance_records").select("*")),
    getRows(client.from("assessments").select("*").order("assessment_date", { ascending: false })),
    getRows(client.from("student_marks").select("*")),
    getRows(client.from("study_materials").select("*").order("upload_date", { ascending: false })),
    getRows(client.from("assignments").select("*").order("created_at", { ascending: false })),
    getRows(client.from("assignment_submissions").select("*")),
    getRows(client.from("notifications").select("*").order("created_at", { ascending: false })),
    getRows(client.from("notification_reads").select("notification_id, user_id").eq("user_id", userId)),
    getRows(client.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(1000)),
    getRows(client.from("institution_settings").select("*").eq("id", true)),
  ]);

  const sensitiveStudents = await Promise.all(studentRows.map(async (row) => {
    const { data, error } = await client.rpc("get_student_sensitive", { p_student: row.id });
    if (error) throw new Error(`Unable to load authorized student details: ${error.message}`);
    return [String(row.id), (data?.[0] ?? null) as Record<string, unknown> | null] as const;
  }));
  const sensitiveByStudent = new Map(sensitiveStudents);
  const departmentRowsMapped = departmentRows.map((row) => mapDepartment(row));
  const currentSettings = settingsRows[0] as Record<string, unknown> | undefined;

  const attendanceSessions: AttendanceSession[] = attendanceSessionRows.map((row) => ({
    id: String(row.id),
    subjectId: String(row.subject_id),
    staffProfileId: String(row.staff_profile_id),
    departmentId: String(row.department_id),
    date: String(row.attendance_date),
    hour: Number(row.hour),
    semester: Number(row.semester),
    academicYear: String(row.academic_year),
    submittedAt: String(row.submitted_at),
    correctedAt: row.corrected_at ? String(row.corrected_at) : undefined,
    correctedBy: row.corrected_by ? String(row.corrected_by) : undefined,
  }));

  const storageLinks = await Promise.all(materialRows.map(async (row) => {
    const path = String(row.storage_path);
    const { data, error } = await client.storage.from("study-materials").createSignedUrl(path, 300);
    if (error) throw new Error(`Unable to create a private material link: ${error.message}`);
    return [path, data.signedUrl] as const;
  }));
  const signedUrlByPath = new Map(storageLinks);
  const assignmentLinks = await Promise.all(assignmentRows
    .filter((row) => row.attachment_path)
    .map(async (row) => {
      const path = String(row.attachment_path);
      const { data, error } = await client.storage.from("assignment-attachments").createSignedUrl(path, 300);
      if (error) throw new Error(`Unable to create a private assignment link: ${error.message}`);
      return [path, data.signedUrl] as const;
    }));
  const assignmentUrlByPath = new Map(assignmentLinks);
  const studentPhotoLinks = await Promise.all(studentRows
    .filter((row) => row.photo_path)
    .map(async (row) => {
      const path = String(row.photo_path);
      const { data, error } = await client.storage.from("student-photos").createSignedUrl(path, 300);
      if (error) throw new Error(`Unable to create a private student photo link: ${error.message}`);
      return [path, data.signedUrl] as const;
    }));
  const studentPhotoUrlByPath = new Map(studentPhotoLinks);
  const readIds = new Set(readRows.map((row) => String(row.notification_id)));

  return {
    profiles: profileRows.map((row) => mapProfile(row)),
    departments: departmentRowsMapped,
    staffDetails: staffRows.map((row) => mapStaffDetail(row)),
    students: studentRows.map((row) =>
      mapStudent(row, sensitiveByStudent.get(String(row.id)) ?? null, studentPhotoUrlByPath)
    ),
    academicYears: yearRows.map((row) => mapYear(row)),
    subjects: subjectRows.map((row) => mapSubject(row)),
    studentEnrollments: enrollmentRows.map((row): StudentEnrollment => ({
      id: String(row.id),
      studentId: String(row.student_id),
      subjectId: String(row.subject_id),
      departmentId: String(row.department_id),
      semester: Number(row.semester),
      academicYear: String(row.academic_year),
      enrolledAt: String(row.enrolled_at),
      status: row.status as StudentEnrollment["status"],
    })),
    staffSubjectAssignments: allocationRows.map((row): StaffSubjectAssignment => ({
      id: String(row.id),
      staffProfileId: String(row.staff_profile_id),
      subjectId: String(row.subject_id),
      departmentId: String(row.department_id),
      semester: Number(row.semester),
      academicYear: String(row.academic_year),
      assignedAt: String(row.assigned_at),
      assignedBy: String(row.assigned_by ?? ""),
      active: Boolean(row.active),
    })),
    classSchedules: scheduleRows.map((row): ClassSchedule => ({
      id: String(row.id),
      subjectId: String(row.subject_id),
      staffProfileId: String(row.staff_profile_id),
      day: ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][Number(row.day_of_week)] ?? "",
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      room: String(row.room),
      semester: Number(row.semester),
    })),
    attendanceSessions,
    attendanceRecords: attendanceRows.map((row): AttendanceRecord => ({
      id: String(row.id),
      sessionId: String(row.session_id),
      studentId: String(row.student_id),
      subjectId: String(row.subject_id),
      status: row.status as AttendanceRecord["status"],
      markedBy: String(row.marked_by),
      updatedAt: String(row.updated_at),
    })),
    assessments: assessmentRows.map((row): Assessment => ({
      id: String(row.id),
      name: String(row.name),
      type: row.type as Assessment["type"],
      subjectId: String(row.subject_id),
      maxMarks: Number(row.max_marks),
      passingMarks: Number(row.passing_marks),
      date: String(row.assessment_date),
      academicYear: String(row.academic_year),
      semester: Number(row.semester),
      status: row.status as Assessment["status"],
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
    })),
    studentMarks: markRows.map((row): StudentMark => ({
      id: String(row.id),
      assessmentId: String(row.assessment_id),
      studentId: String(row.student_id),
      subjectId: String(row.subject_id),
      marks: row.marks === null ? null : Number(row.marks),
      absent: Boolean(row.absent),
      updatedAt: String(row.updated_at),
      updatedBy: String(row.updated_by),
    })),
    studyMaterials: materialRows.map((row): StudyMaterial => ({
      id: String(row.id),
      title: String(row.title),
      description: String(row.description ?? ""),
      departmentId: String(row.department_id),
      subjectId: String(row.subject_id),
      semester: Number(row.semester),
      academicYear: String(row.academic_year),
      uploadedBy: String(row.uploaded_by),
      uploadDate: String(row.upload_date),
      fileName: String(row.file_name),
      fileSize: Number(row.file_size),
      fileUrl: signedUrlByPath.get(String(row.storage_path)) ?? null,
      mimeType: String(row.mime_type),
    })),
    assignments: assignmentRows.map((row): Assignment => ({
      id: String(row.id),
      title: String(row.title),
      description: String(row.description),
      departmentId: String(row.department_id),
      subjectId: String(row.subject_id),
      semester: Number(row.semester),
      academicYear: String(row.academic_year),
      assignedDate: String(row.assigned_date),
      dueDate: String(row.due_date),
      maxMarks: Number(row.max_marks),
      attachmentName: row.attachment_name ? String(row.attachment_name) : undefined,
      attachmentUrl: row.attachment_path ? assignmentUrlByPath.get(String(row.attachment_path)) ?? null : null,
      createdBy: String(row.created_by),
      status: row.status as Assignment["status"],
      createdAt: String(row.created_at),
    })),
    assignmentSubmissions: submissionRows.map((row): AssignmentSubmission => ({
      id: String(row.id),
      assignmentId: String(row.assignment_id),
      studentId: String(row.student_id),
      submittedAt: row.submitted_at ? String(row.submitted_at) : null,
      status: row.status as AssignmentSubmission["status"],
      marks: row.marks === null ? null : Number(row.marks),
      note: row.note ? String(row.note) : undefined,
    })),
    notifications: notificationRows.map((row): AppNotification => ({
      id: String(row.id),
      title: String(row.title),
      message: String(row.message),
      type: row.type as AppNotification["type"],
      audienceRole: (row.audience_role as AppNotification["audienceRole"]) ?? "all",
      userId: row.user_id ? String(row.user_id) : undefined,
      departmentId: row.department_id ? String(row.department_id) : null,
      createdAt: String(row.created_at),
      readBy: readIds.has(String(row.id)) ? [userId] : [],
      href: row.href ? String(row.href) : undefined,
    })),
    auditLogs: (auditRows as Record<string, unknown>[]).map((row): AuditLog => ({
      id: String(row.id),
      actorId: String(row.actor_id ?? ""),
      actorName: String(row.actor_name),
      actorRole: row.actor_role as AuditLog["actorRole"],
      action: String(row.action),
      entity: String(row.entity),
      entityId: String(row.entity_id),
      detail: String(row.detail ?? ""),
      createdAt: String(row.created_at),
      ip: String(row.request_context ?? "server audited"),
    })),
    settings: currentSettings
      ? {
          institutionName: String(currentSettings.institution_name),
          shortName: String(currentSettings.short_name),
          email: String(currentSettings.email),
          phone: String(currentSettings.phone ?? ""),
          address: String(currentSettings.address ?? ""),
          currentAcademicYear: String(currentSettings.current_academic_year),
          currentSemester: Number(currentSettings.current_semester),
          lateCountsPresent: Boolean(currentSettings.late_counts_present),
          odCountsPresent: Boolean(currentSettings.od_counts_present),
          leaveCountsPresent: Boolean(currentSettings.leave_counts_present),
          minAttendance: Number(currentSettings.min_attendance),
          gradeBands: (currentSettings.grade_bands ?? []) as Database["settings"]["gradeBands"],
        }
      : createMissingSettings(),
  };
}

function createMissingSettings(): Database["settings"] {
  return {
    institutionName: "Institution settings not configured",
    shortName: "",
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
  };
}
