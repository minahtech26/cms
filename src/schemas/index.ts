import { z } from "zod";

const required = (label: string) => `${label} is required`;
const email = z.string().min(1, required("Email")).email("Enter a valid email address");

export const loginSchema = z.object({
  email: email,
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const studentLoginSchema = z.object({
  rollNumber: z
    .string()
    .min(6, "Enter your full roll number")
    .regex(/^[A-Za-z0-9]+$/, "Roll numbers contain letters and numbers only"),
  dob: z.string().min(1, "Date of birth is required"),
});
export type StudentLoginInput = z.infer<typeof studentLoginSchema>;

export const forgotPasswordSchema = z.object({ email: email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const departmentSchema = z.object({
  name: z.string().min(4, "Department name must be at least 4 characters"),
  code: z
    .string()
    .min(2, "Code must be at least 2 characters")
    .max(6, "Code must be 6 characters or fewer")
    .regex(/^[A-Za-z]+$/, "Use letters only for the department code"),
  description: z.string().min(12, "Add a short departmental description (12+ characters)"),
  established: z.coerce.number().min(1950, "Year must be 1950 or later").max(new Date().getFullYear(), "Year cannot be in the future"),
  status: z.enum(["active", "inactive"]),
});
export type DepartmentInput = z.infer<typeof departmentSchema>;

export const staffSchema = z
  .object({
    fullName: z.string().min(3, "Full name is required"),
    email: email,
    phone: z.string().min(10, "Enter a valid phone number").max(18),
    departmentId: z.string().min(1, "Select a department"),
    designation: z.string().min(2, "Designation is required"),
    employeeId: z.string().min(3, "Employee ID is required"),
    qualification: z.string().min(2, "Qualification is required"),
    joiningDate: z.string().min(1, "Joining date is required"),
    role: z.enum(["staff", "hod"]),
  })
  .refine((data) => data.role !== "hod" || !!data.departmentId, {
    message: "HODs must be assigned to a department",
    path: ["departmentId"],
  });
export type StaffInput = z.infer<typeof staffSchema>;

export const staffApplicationSchema = z.object({
  fullName: z.string().trim().min(3, "Enter your full name").max(120),
  email: email,
  phone: z.string().trim().regex(/^[+]?[\d\s().-]{7,24}$/, "Enter a valid phone number"),
  employeeId: z.string().trim().min(3, "Enter your employee ID").max(40),
  requestedDepartment: z.string().trim().max(120),
  designation: z.string().trim().min(2, "Enter your designation").max(100),
  qualification: z.string().trim().min(2, "Enter your qualification").max(160),
  joiningDate: z.string().min(1, "Enter your joining date"),
});
export type StaffApplicationInput = z.infer<typeof staffApplicationSchema>;

export const studentSchema = z.object({
  fullName: z.string().min(3, "Full name is required"),
  rollNumber: z
    .string()
    .min(6, "Roll number must be at least 6 characters")
    .regex(/^[A-Za-z0-9]+$/, "Use letters and numbers only"),
  dob: z
    .string()
    .min(1, "Date of birth is required")
    .refine((value) => new Date(value) < new Date(), "Date of birth cannot be in the future"),
  gender: z.enum(["Male", "Female", "Other"]),
  email: email,
  phone: z.string().min(10, "Enter a valid mobile number").max(18),
  address: z.string().min(10, "Full address is required"),
  guardianName: z.string().min(3, "Parent/guardian name is required"),
  guardianPhone: z.string().min(10, "Parent/guardian contact is required").max(18),
  departmentId: z.string().min(1, "Select a department"),
  admissionNumber: z.string().min(3, "Admission number is required"),
  admissionDate: z.string().min(1, "Admission date is required"),
  academicYear: z.string().min(4, "Select an academic year"),
  semester: z.coerce.number().min(1, "Semester must be 1–8").max(8, "Semester must be 1–8"),
  batch: z.string().min(4, "Batch is required (e.g. 2023–27)"),
  course: z.string().min(3, "Course/programme is required"),
  status: z.enum(["Active", "On Leave", "Graduated", "Suspended"]),
  bloodGroup: z.string().optional(),
  emergencyContact: z.string().optional(),
});
export type StudentInput = z.infer<typeof studentSchema>;

export const subjectSchema = z.object({
  code: z.string().min(3, "Subject code is required").max(12, "Subject code is too long").regex(/^[A-Za-z0-9]+$/, "Letters and numbers only"),
  name: z.string().min(3, "Subject name is required"),
  type: z.enum(["Theory", "Practical", "Elective"]),
  departmentId: z.string().min(1, "Select a department"),
  semester: z.coerce.number().min(1, "Semester must be 1–8").max(8, "Semester must be 1–8"),
  academicYear: z.string().min(4, "Academic year is required"),
  credits: z.coerce.number().min(1, "Credits must be at least 1").max(10, "Credits cannot exceed 10"),
  weeklyHours: z.coerce.number().min(1, "Weekly hours must be at least 1").max(12, "Weekly hours cannot exceed 12"),
  description: z.string().min(10, "Add a short subject description"),
});
export type SubjectInput = z.infer<typeof subjectSchema>;

export const assessmentSchema = z
  .object({
    name: z.string().min(3, "Assessment name is required"),
    type: z.enum(["Internal Assessment", "Assignment", "Model Examination", "Practical Examination", "Unit Test", "Other"]),
    subjectId: z.string().min(1, "Select a subject"),
    maxMarks: z.coerce.number().min(1, "Maximum marks must be greater than 0").max(500, "Maximum marks is too high"),
    passingMarks: z.coerce.number().min(0, "Passing marks cannot be negative"),
    date: z.string().min(1, "Assessment date is required"),
    academicYear: z.string().min(4, "Academic year is required"),
    semester: z.coerce.number().min(1).max(8),
    publish: z.boolean(),
  })
  .refine((data) => data.passingMarks <= data.maxMarks, {
    message: "Passing marks cannot exceed maximum marks",
    path: ["passingMarks"],
  });
export type AssessmentInput = z.infer<typeof assessmentSchema>;

export const markEntrySchema = z.object({
  marks: z.union([z.coerce.number().min(0, "Marks cannot be negative"), z.null()]),
  absent: z.boolean(),
});

export const materialSchema = z.object({
  title: z.string().min(3, "Title is required"),
  description: z.string().min(10, "Add a short description"),
  subjectId: z.string().min(1, "Select a subject"),
  semester: z.coerce.number().min(1).max(8),
  academicYear: z.string().min(4),
});
export type MaterialInput = z.infer<typeof materialSchema>;

export const assignmentSchema = z.object({
  title: z.string().min(3, "Assignment title is required"),
  description: z.string().min(15, "Provide instructions for students (15+ characters)"),
  subjectId: z.string().min(1, "Select a subject"),
  semester: z.coerce.number().min(1).max(8),
  academicYear: z.string().min(4),
  assignedDate: z.string().min(1, "Assigned date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  maxMarks: z.coerce.number().min(1, "Maximum marks must be greater than 0").max(200),
});
export type AssignmentInput = z.infer<typeof assignmentSchema>;

export const academicYearSchema = z
  .object({
    label: z.string().min(4, "Use a label such as 2026–27"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    status: z.enum(["current", "completed", "upcoming"]),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after the start date",
    path: ["endDate"],
  });
export type AcademicYearInput = z.infer<typeof academicYearSchema>;

export const announcementSchema = z.object({
  title: z.string().min(3, "Title is required"),
  message: z.string().min(10, "Message must be at least 10 characters"),
  audienceRole: z.enum(["admin", "hod", "staff", "student", "all"]),
});
export type AnnouncementInput = z.infer<typeof announcementSchema>;
