export type Role = "admin" | "hod" | "staff" | "student";

export type Status = "active" | "inactive";

export type StudentStatus = "Active" | "On Leave" | "Graduated" | "Suspended";

export type AttendanceStatus = "present" | "absent" | "late" | "od" | "leave";

export type AssessmentType =
  | "Internal Assessment"
  | "Assignment"
  | "Model Examination"
  | "Practical Examination"
  | "Unit Test"
  | "Other";

export type SubjectType = "Theory" | "Practical" | "Elective";

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  phone: string;
  departmentId: string | null;
  designation?: string;
  status: Status;
  createdAt: string;
  lastActive?: string;
  avatarTone?: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  hodId: string | null;
  status: Status;
  createdAt: string;
  established: number;
}

export interface StaffDetail {
  id: string;
  profileId: string;
  employeeId: string;
  designation: string;
  qualification: string;
  joiningDate: string;
  departmentId: string;
  isHod: boolean;
}

export interface StaffApplication {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  employee_id: string;
  requested_department: string;
  designation: string;
  qualification: string;
  joining_date: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface Student {
  id: string;
  rollNumber: string;
  fullName: string;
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
  status: StudentStatus;
  bloodGroup?: string;
  emergencyContact?: string;
  photoUrl?: string;
  createdAt: string;
}

export interface AcademicYear {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  status: "current" | "completed" | "upcoming";
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  type: SubjectType;
  departmentId: string;
  semester: number;
  academicYear: string;
  credits: number;
  weeklyHours: number;
  description: string;
  status: Status;
  createdAt: string;
}

export interface StaffSubjectAssignment {
  id: string;
  staffProfileId: string;
  subjectId: string;
  departmentId: string;
  semester: number;
  academicYear: string;
  assignedAt: string;
  assignedBy: string;
  active: boolean;
}

export interface ClassSchedule {
  id: string;
  subjectId: string;
  staffProfileId: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  semester: number;
}

export interface AttendanceSession {
  id: string;
  subjectId: string;
  staffProfileId: string;
  departmentId: string;
  date: string;
  hour: number;
  semester: number;
  academicYear: string;
  submittedAt: string;
  correctedAt?: string;
  correctedBy?: string;
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  studentId: string;
  subjectId: string;
  status: AttendanceStatus;
  markedBy: string;
  updatedAt: string;
}

export interface Assessment {
  id: string;
  name: string;
  type: AssessmentType;
  subjectId: string;
  maxMarks: number;
  passingMarks: number;
  date: string;
  academicYear: string;
  semester: number;
  status: "draft" | "published";
  createdBy: string;
  createdAt: string;
}

export interface StudentMark {
  id: string;
  assessmentId: string;
  studentId: string;
  subjectId: string;
  marks: number | null;
  absent: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface StudentEnrollment {
  id: string;
  studentId: string;
  subjectId: string;
  departmentId: string;
  semester: number;
  academicYear: string;
  enrolledAt: string;
  status: Status;
}

export interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  departmentId: string;
  subjectId: string;
  semester: number;
  academicYear: string;
  uploadedBy: string;
  uploadDate: string;
  fileName: string;
  fileSize: number;
  fileUrl: string | null;
  mimeType: string;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  departmentId: string;
  subjectId: string;
  semester: number;
  academicYear: string;
  assignedDate: string;
  dueDate: string;
  maxMarks: number;
  attachmentName?: string;
  attachmentUrl?: string | null;
  createdBy: string;
  status: "open" | "closed";
  createdAt: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submittedAt: string | null;
  status: "submitted" | "graded" | "late";
  marks: number | null;
  note?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: "assignment" | "material" | "attendance" | "marks" | "announcement";
  audienceRole: Role | "all";
  userId?: string;
  departmentId?: string | null;
  createdAt: string;
  readBy: string[];
  href?: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  createdAt: string;
  ip: string;
}

export interface InstitutionSettings {
  institutionName: string;
  shortName: string;
  email: string;
  phone: string;
  address: string;
  currentAcademicYear: string;
  currentSemester: number;
  lateCountsPresent: boolean;
  odCountsPresent: boolean;
  leaveCountsPresent: boolean;
  minAttendance: number;
  gradeBands: { min: number; grade: string }[];
}

export interface Database {
  profiles: Profile[];
  departments: Department[];
  staffDetails: StaffDetail[];
  students: Student[];
  academicYears: AcademicYear[];
  subjects: Subject[];
  studentEnrollments: StudentEnrollment[];
  staffSubjectAssignments: StaffSubjectAssignment[];
  classSchedules: ClassSchedule[];
  attendanceSessions: AttendanceSession[];
  attendanceRecords: AttendanceRecord[];
  assessments: Assessment[];
  studentMarks: StudentMark[];
  studyMaterials: StudyMaterial[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  settings: InstitutionSettings;
}

export interface Session {
  userId: string;
  role: Role;
  studentId?: string;
  signedInAt: string;
  method: "demo" | "supabase";
}

export interface EnrolledSubject extends Subject {
  staffProfileId: string | null;
  staffName: string;
  attended: number;
  held: number;
  percentage: number;
}

export interface StudentPerformance {
  subject: Subject;
  obtained: number;
  maximum: number;
  percentage: number;
  absent: number;
}
