import type {
  AttendanceStatus,
  Database,
  EnrolledSubject,
  Role,
  Student,
  StudentPerformance,
  Subject,
} from "@/types";
import { attendanceCounted, pct } from "@/lib/utils";

export const deptById = (db: Database, id?: string | null) => db.departments.find((d) => d.id === id);
export const deptName = (db: Database, id?: string | null) => deptById(db, id)?.name ?? "Unassigned";
export const deptCode = (db: Database, id?: string | null) => deptById(db, id)?.code ?? "—";
export const profileById = (db: Database, id?: string | null) => db.profiles.find((p) => p.id === id);
export const profileName = (db: Database, id?: string | null) => profileById(db, id)?.fullName ?? "Unassigned";
export const studentById = (db: Database, id?: string | null) => db.students.find((s) => s.id === id);
export const subjectById = (db: Database, id?: string | null) => db.subjects.find((s) => s.id === id);
export const staffDetailFor = (db: Database, profileId?: string | null) =>
  db.staffDetails.find((s) => s.profileId === profileId);

export const hodName = (db: Database, departmentId: string): string => {
  const department = deptById(db, departmentId);
  return department?.hodId ? profileName(db, department.hodId) : "Not assigned";
};

export const enrolledStudents = (db: Database, subject: Subject): Student[] =>
  db.studentEnrollments
    .filter((enrollment) =>
      enrollment.subjectId === subject.id &&
      enrollment.academicYear === subject.academicYear &&
      enrollment.status === "active"
    )
    .map((enrollment) => studentById(db, enrollment.studentId))
    .filter((student): student is Student => !!student &&
      (student.status === "Active" || student.status === "On Leave"))
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));

export const studentsForClass = (db: Database, departmentId: string, semester: number): Student[] =>
  db.students
    .filter((s) => s.departmentId === departmentId && s.semester === semester && (s.status === "Active" || s.status === "On Leave"))
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));

export const subjectStaff = (db: Database, subjectId: string) => {
  const assignment = db.staffSubjectAssignments.find((a) => a.subjectId === subjectId && a.active);
  if (!assignment) return null;
  return { assignment, profile: profileById(db, assignment.staffProfileId) };
};

export const staffSubjectAssignments = (db: Database, staffProfileId: string) =>
  db.staffSubjectAssignments
    .filter((a) => a.staffProfileId === staffProfileId && a.active)
    .map((a) => ({ assignment: a, subject: subjectById(db, a.subjectId) }))
    .filter((row): row is { assignment: typeof row.assignment; subject: Subject } => !!row.subject);

export const staffSubjects = (db: Database, staffProfileId: string): Subject[] =>
  staffSubjectAssignments(db, staffProfileId).map((row) => row.subject);

export const subjectsForStudent = (db: Database, student: Student): Subject[] =>
  db.studentEnrollments
    .filter((enrollment) =>
      enrollment.studentId === student.id &&
      enrollment.status === "active" &&
      enrollment.academicYear === db.settings.currentAcademicYear
    )
    .map((enrollment) => subjectById(db, enrollment.subjectId))
    .filter((subject): subject is Subject => !!subject);

interface AttendanceScope {
  studentId?: string;
  subjectId?: string;
  departmentId?: string;
  semester?: number;
  academicYear?: string;
}

export interface AttendanceSummary {
  held: number;
  attended: number;
  percentage: number;
  present: number;
  absent: number;
  late: number;
  od: number;
  leave: number;
}

export const attendanceSummary = (db: Database, scope: AttendanceScope = {}): AttendanceSummary => {
  const sessions = db.attendanceSessions.filter((s) => {
    if (scope.subjectId && s.subjectId !== scope.subjectId) return false;
    if (scope.departmentId && s.departmentId !== scope.departmentId) return false;
    if (scope.semester && s.semester !== scope.semester) return false;
    if (scope.academicYear && s.academicYear !== scope.academicYear) return false;
    return true;
  });
  const sessionIds = new Set(sessions.map((s) => s.id));
  const records = db.attendanceRecords.filter(
    (r) => sessionIds.has(r.sessionId) && (!scope.studentId || r.studentId === scope.studentId)
  );
  const counts: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, od: 0, leave: 0 };
  records.forEach((r) => {
    counts[r.status] += 1;
  });
  const attended = records.filter((r) => attendanceCounted(r.status, db.settings)).length;
  return {
    held: records.length,
    attended,
    percentage: pct(attended, records.length),
    ...counts,
  };
};

export const studentSubjectAttendance = (db: Database, student: Student): EnrolledSubject[] =>
  subjectsForStudent(db, student).map((subject) => {
    const summary = attendanceSummary(db, { studentId: student.id, subjectId: subject.id });
    const staff = subjectStaff(db, subject.id);
    return {
      ...subject,
      staffProfileId: staff?.assignment.staffProfileId ?? null,
      staffName: staff?.profile?.fullName ?? "Not allocated",
      attended: summary.attended,
      held: summary.held,
      percentage: summary.percentage,
    };
  });

export const subjectAttendance = (db: Database, subjectId: string): AttendanceSummary =>
  attendanceSummary(db, { subjectId });

export const studentPerformance = (db: Database, studentId: string): StudentPerformance[] => {
  const student = studentById(db, studentId);
  if (!student) return [];
  const subjects = subjectsForStudent(db, student);
  return subjects.map((subject) => {
    const relevant = db.assessments.filter(
      (a) => a.subjectId === subject.id && a.status === "published"
    );
    const assessmentsIds = new Set(relevant.map((a) => a.id));
    const marks = db.studentMarks.filter((m) => m.studentId === studentId && assessmentsIds.has(m.assessmentId));
    const obtained = marks.reduce((sum, m) => sum + (m.absent ? 0 : m.marks ?? 0), 0);
    const maximum = marks.reduce((sum, m) => {
      const assessment = relevant.find((a) => a.id === m.assessmentId);
      return sum + (assessment?.maxMarks ?? 0);
    }, 0);
    return {
      subject,
      obtained,
      maximum,
      percentage: pct(obtained, maximum),
      absent: marks.filter((m) => m.absent).length,
    };
  });
};

export const overallPerformance = (db: Database, studentId: string) => {
  const rows = studentPerformance(db, studentId);
  const obtained = rows.reduce((sum, r) => sum + r.obtained, 0);
  const maximum = rows.reduce((sum, r) => sum + r.maximum, 0);
  return { obtained, maximum, percentage: pct(obtained, maximum), rows };
};

export const departmentMetrics = (db: Database, departmentId: string) => {
  const students = db.students.filter((s) => s.departmentId === departmentId);
  const staff = db.profiles.filter((p) => p.departmentId === departmentId && (p.role === "staff" || p.role === "hod"));
  const subjects = db.subjects.filter((s) => s.departmentId === departmentId);
  const attendance = attendanceSummary(db, { departmentId });
  const publishedIds = new Set(
    db.assessments.filter((a) => a.status === "published").map((a) => a.id)
  );
  const studentIds = new Set(students.map((s) => s.id));
  const marks = db.studentMarks.filter((m) => studentIds.has(m.studentId) && publishedIds.has(m.assessmentId));
  const obtained = marks.reduce((sum, m) => sum + (m.absent ? 0 : m.marks ?? 0), 0);
  const maximum = marks.reduce((sum, m) => {
    const assessment = db.assessments.find((a) => a.id === m.assessmentId);
    return sum + (assessment?.maxMarks ?? 0);
  }, 0);
  return {
    students: students.length,
    activeStudents: students.filter((s) => s.status === "Active").length,
    staff: staff.length,
    hod: hodName(db, departmentId),
    subjects: subjects.length,
    attendance: attendance.percentage,
    performance: pct(obtained, maximum),
    attendanceSummary: attendance,
  };
};

export const institutionOverview = (db: Database) => {
  const publishedIds = new Set(db.assessments.filter((a) => a.status === "published").map((a) => a.id));
  const marks = db.studentMarks.filter((m) => publishedIds.has(m.assessmentId));
  const obtained = marks.reduce((sum, m) => sum + (m.absent ? 0 : m.marks ?? 0), 0);
  const maximum = marks.reduce((sum, m) => {
    const assessment = db.assessments.find((a) => a.id === m.assessmentId);
    return sum + (assessment?.maxMarks ?? 0);
  }, 0);
  return {
    departments: db.departments.filter((d) => d.status === "active").length,
    students: db.students.length,
    staff: db.profiles.filter((p) => p.role === "staff").length,
    hods: db.profiles.filter((p) => p.role === "hod").length,
    subjects: db.subjects.filter((s) => s.status === "active").length,
    attendance: attendanceSummary(db).percentage,
    performance: pct(obtained, maximum),
  };
};

export const departmentBreakdown = (db: Database) =>
  db.departments.map((department) => {
    const metrics = departmentMetrics(db, department.id);
    return {
      id: department.id,
      code: department.code,
      name: department.code,
      fullName: department.name,
      students: metrics.students,
      staff: metrics.staff,
      subjects: metrics.subjects,
      attendance: metrics.attendance,
      performance: metrics.performance,
      status: department.status,
    };
  });

export const attendanceTrend = (db: Database, departmentId?: string) => {
  const sessions = db.attendanceSessions.filter((s) => !departmentId || s.departmentId === departmentId);
  const byDate = new Map<string, { held: number; attended: number }>();
  sessions.forEach((session) => {
    const records = db.attendanceRecords.filter((r) => r.sessionId === session.id);
    const attended = records.filter((r) => attendanceCounted(r.status, db.settings)).length;
    const current = byDate.get(session.date) ?? { held: 0, attended: 0 };
    byDate.set(session.date, { held: current.held + records.length, attended: current.attended + attended });
  });
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-9)
    .map(([date, value]) => ({
      date,
      label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(new Date(date)),
      attendance: pct(value.attended, value.held),
      held: value.held,
    }));
};

export const performanceTrend = (db: Database) => {
  const assessments = [...db.assessments]
    .filter((a) => a.status === "published")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-8);
  return assessments.map((assessment) => {
    const marks = db.studentMarks.filter((m) => m.assessmentId === assessment.id);
    const obtained = marks.reduce((sum, m) => sum + (m.absent ? 0 : m.marks ?? 0), 0);
    const maximum = marks.length * assessment.maxMarks;
    const subject = subjectById(db, assessment.subjectId);
    return {
      label: subject?.code ?? assessment.name,
      name: assessment.name,
      percentage: pct(obtained, maximum),
      maxMarks: assessment.maxMarks,
    };
  });
};

export const notificationsFor = (
  db: Database,
  identity: { id: string; role: Role; departmentId?: string | null }
) =>
  db.notifications
    .filter((n) => {
      if (n.userId && n.userId !== identity.id) return false;
      if (n.audienceRole !== "all" && n.audienceRole !== identity.role) return false;
      if (identity.role === "hod" || identity.role === "staff" || identity.role === "student") {
        return !n.departmentId || n.departmentId === identity.departmentId;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const studentAssignments = (db: Database, student: Student) =>
  db.assignments
    .filter(
      (a) =>
        a.departmentId === student.departmentId &&
        a.semester === student.semester &&
        a.academicYear === db.settings.currentAcademicYear
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

export const submissionFor = (db: Database, assignmentId: string, studentId: string) =>
  db.assignmentSubmissions.find((s) => s.assignmentId === assignmentId && s.studentId === studentId);

export const studentMaterials = (db: Database, student: Student) =>
  db.studyMaterials
    .filter(
      (m) =>
        m.departmentId === student.departmentId &&
        m.semester === student.semester &&
        m.academicYear === db.settings.currentAcademicYear
    )
    .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));

export const monthlyAttendance = (db: Database, studentId: string) => {
  const records = db.attendanceRecords.filter((r) => r.studentId === studentId);
  const sessions = new Map(db.attendanceSessions.map((s) => [s.id, s]));
  const buckets = new Map<string, { held: number; attended: number }>();
  records.forEach((record) => {
    const session = sessions.get(record.sessionId);
    if (!session) return;
    const month = session.date.slice(0, 7);
    const current = buckets.get(month) ?? { held: 0, attended: 0 };
    buckets.set(month, {
      held: current.held + 1,
      attended: current.attended + (attendanceCounted(record.status, db.settings) ? 1 : 0),
    });
  });
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, value]) => ({
      month,
      label: new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(new Date(`${month}-01T00:00:00`)),
      percentage: pct(value.attended, value.held),
      held: value.held,
      attended: value.attended,
    }));
};

export const recentActivity = (db: Database, role?: Role, departmentId?: string | null, limit = 6) =>
  db.auditLogs
    .filter((log) => (role && role !== "admin" ? log.actorRole === role : true))
    .filter((log) => (departmentId ? log.detail.includes(deptCode(db, departmentId)) || log.actorId.includes(departmentId) : true))
    .slice(0, limit);
