import type {
  Assessment,
  Assignment,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  ClassSchedule,
  Database,
  Department,
  Profile,
  StaffDetail,
  StaffSubjectAssignment,
  Student,
  StudentMark,
  StudyMaterial,
  Subject,
} from "@/types";

const iso = (offsetDays = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

const stamp = (offsetDays = 0, hour = 9): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};

const hash = (value: string): number => {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const ratio = (value: string): number => (hash(value) % 1000) / 1000;

const departmentSeed: Omit<Department, "hodId">[] = [
  {
    id: "dep_cse",
    code: "CSE",
    name: "Computer Science & Engineering",
    description:
      "Department of Computer Science & Engineering — AI, systems, networking and software engineering programmes.",
    status: "active",
    createdAt: "2019-06-12",
    established: 2008,
  },
  {
    id: "dep_ece",
    code: "ECE",
    name: "Electronics & Communication",
    description:
      "VLSI, embedded systems, signal processing and communication engineering.",
    status: "active",
    createdAt: "2019-06-12",
    established: 2009,
  },
  {
    id: "dep_me",
    code: "ME",
    name: "Mechanical Engineering",
    description:
      "Thermal engineering, robotics, design and advanced manufacturing.",
    status: "active",
    createdAt: "2019-06-12",
    established: 2010,
  },
  {
    id: "dep_ce",
    code: "CE",
    name: "Civil Engineering",
    description:
      "Structural engineering, transportation, geotechnical and environmental engineering.",
    status: "active",
    createdAt: "2019-06-12",
    established: 2011,
  },
  {
    id: "dep_it",
    code: "IT",
    name: "Information Technology",
    description:
      "Cloud computing, cyber security, data engineering and enterprise systems.",
    status: "active",
    createdAt: "2020-05-18",
    established: 2013,
  },
  {
    id: "dep_ai",
    code: "AI",
    name: "Artificial Intelligence & Data Science",
    description:
      "Machine learning, deep learning, NLP and applied data science research.",
    status: "active",
    createdAt: "2021-07-01",
    established: 2021,
  },
];

const hodSeed = [
  { slug: "cse", dep: "dep_cse", name: "Dr. Meera Krishnan", designation: "Associate Professor & HOD", qualification: "Ph.D. (Computer Science)", employee: "GIT-EMP-1001", phone: "+91 98450 22101" },
  { slug: "ece", dep: "dep_ece", name: "Dr. Rajesh Iyer", designation: "Professor & HOD", qualification: "Ph.D. (VLSI Design)", employee: "GIT-EMP-1002", phone: "+91 98450 22102" },
  { slug: "me", dep: "dep_me", name: "Dr. Sanjay Patil", designation: "Professor & HOD", qualification: "Ph.D. (Thermal Engineering)", employee: "GIT-EMP-1003", phone: "+91 98450 22103" },
  { slug: "ce", dep: "dep_ce", name: "Dr. Farah Khan", designation: "Associate Professor & HOD", qualification: "Ph.D. (Structural Engineering)", employee: "GIT-EMP-1004", phone: "+91 98450 22104" },
  { slug: "it", dep: "dep_it", name: "Dr. Arjun Menon", designation: "Associate Professor & HOD", qualification: "Ph.D. (Cloud Security)", employee: "GIT-EMP-1005", phone: "+91 98450 22105" },
  { slug: "ai", dep: "dep_ai", name: "Dr. Kavita Rao", designation: "Professor & HOD", qualification: "Ph.D. (Machine Learning)", employee: "GIT-EMP-1006", phone: "+91 98450 22106" },
];

const facultySeed = [
  { slug: "nikhil", dep: "dep_cse", name: "Prof. Nikhil Sharma", designation: "Assistant Professor", qualification: "M.Tech (Software Engineering)", employee: "GIT-EMP-1011", phone: "+91 98450 22111" },
  { slug: "sneha", dep: "dep_cse", name: "Prof. Sneha Kulkarni", designation: "Assistant Professor", qualification: "M.Tech (Data Science)", employee: "GIT-EMP-1012", phone: "+91 98450 22112" },
  { slug: "vikram", dep: "dep_ece", name: "Prof. Vikram Reddy", designation: "Assistant Professor", qualification: "M.Tech (Embedded Systems)", employee: "GIT-EMP-1013", phone: "+91 98450 22113" },
  { slug: "priya", dep: "dep_me", name: "Prof. Priya Nair", designation: "Assistant Professor", qualification: "M.E (Thermal Engineering)", employee: "GIT-EMP-1014", phone: "+91 98450 22114" },
  { slug: "aditya", dep: "dep_ce", name: "Prof. Aditya Joshi", designation: "Assistant Professor", qualification: "M.Tech (Geotechnical Engg.)", employee: "GIT-EMP-1015", phone: "+91 98450 22115" },
  { slug: "ritu", dep: "dep_it", name: "Prof. Ritu Bansal", designation: "Assistant Professor", qualification: "M.Tech (Information Security)", employee: "GIT-EMP-1016", phone: "+91 98450 22116" },
  { slug: "joseph", dep: "dep_ai", name: "Prof. Joseph Thomas", designation: "Assistant Professor", qualification: "M.Tech (Artificial Intelligence)", employee: "GIT-EMP-1017", phone: "+91 98450 22117" },
  { slug: "anjali", dep: "dep_ece", name: "Prof. Anjali Gupta", designation: "Assistant Professor", qualification: "M.Tech (Signal Processing)", employee: "GIT-EMP-1018", phone: "+91 98450 22118" },
  { slug: "kiran", dep: "dep_admin", name: "Kiran Deshpande", designation: "Academic Registrar", qualification: "M.B.A (Higher Education)", employee: "GIT-EMP-1009", phone: "+91 98450 22119" },
];

const namesByDepartment: Record<string, string[]> = {
  dep_cse: ["Aarav Sharma", "Ananya Menon", "Rohan Kapoor", "Isha Verma", "Karthik Reddy", "Diya Nair", "Aditya Rao", "Sara Sheikh"],
  dep_ece: ["Vihaan Joshi", "Meghna Pillai", "Armaan Singh", "Tanvi Desai", "Naveen Kumar", "Riya Bhatt", "Kabir Malhotra", "Isha Chawla"],
  dep_me: ["Arjun Patel", "Sneha Kuntoji", "Rahul Yadav", "Pooja Iyer", "Manav Gupta", "Nisha Rao", "Farhan Ali", "Trisha Bose"],
  dep_ce: ["Aryan Mehta", "Kavya Krishnan", "Dev Sharma", "Ayesha Khan", "Siddharth Jain", "Riya Sen", "Nikhil Das", "Anjali Verma"],
  dep_it: ["Harsh Vardhan", "Priya Sethi", "Yash Thakur", "Neha Pillai", "Rishabh Gupta", "Mitali Roy", "Aman Sinha", "Shreya Bhat"],
  dep_ai: ["Omkar Deshmukh", "Ira Saxena", "Vivaan Paul", "Naina Chopra", "Tejas Hegde", "Zoya Ahmed", "Samarth Rane", "Aditi Mishra"],
};

const subjectSeed: Record<string, { code: string; name: string; type: Subject["type"]; credits: number; hours: number; sem: number }[]> = {
  dep_cse: [
    { code: "CS501", name: "Database Management Systems", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "CS502", name: "Operating Systems", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "CS503", name: "Computer Networks", type: "Theory", credits: 3, hours: 3, sem: 5 },
    { code: "CS504", name: "Database Systems Laboratory", type: "Practical", credits: 2, hours: 4, sem: 5 },
    { code: "CS301", name: "Data Structures", type: "Theory", credits: 4, hours: 4, sem: 3 },
  ],
  dep_ece: [
    { code: "EC501", name: "Digital Signal Processing", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "EC502", name: "VLSI Design", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "EC503", name: "Communication Systems", type: "Theory", credits: 3, hours: 3, sem: 5 },
    { code: "EC504", name: "Electronics Laboratory", type: "Practical", credits: 2, hours: 4, sem: 5 },
    { code: "EC301", name: "Network Theory", type: "Theory", credits: 4, hours: 4, sem: 3 },
  ],
  dep_me: [
    { code: "ME501", name: "Thermal Engineering", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "ME502", name: "Machine Design", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "ME503", name: "Fluid Mechanics", type: "Theory", credits: 3, hours: 3, sem: 5 },
    { code: "ME504", name: "CAD Laboratory", type: "Practical", credits: 2, hours: 4, sem: 5 },
    { code: "ME301", name: "Engineering Thermodynamics", type: "Theory", credits: 4, hours: 4, sem: 3 },
  ],
  dep_ce: [
    { code: "CE501", name: "Structural Analysis", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "CE502", name: "Geotechnical Engineering", type: "Theory", credits: 3, hours: 3, sem: 5 },
    { code: "CE503", name: "Transportation Engineering", type: "Theory", credits: 3, hours: 3, sem: 5 },
    { code: "CE504", name: "Concrete Technology Lab", type: "Practical", credits: 2, hours: 4, sem: 5 },
    { code: "CE301", name: "Surveying & Geomatics", type: "Theory", credits: 4, hours: 4, sem: 3 },
  ],
  dep_it: [
    { code: "IT501", name: "Cloud Computing", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "IT502", name: "Information Security", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "IT503", name: "Web Application Development", type: "Theory", credits: 3, hours: 3, sem: 5 },
    { code: "IT504", name: "Cloud Laboratory", type: "Practical", credits: 2, hours: 4, sem: 5 },
    { code: "IT301", name: "Object Oriented Programming", type: "Theory", credits: 4, hours: 4, sem: 3 },
  ],
  dep_ai: [
    { code: "AI501", name: "Machine Learning", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "AI502", name: "Deep Learning", type: "Theory", credits: 4, hours: 4, sem: 5 },
    { code: "AI503", name: "Natural Language Processing", type: "Elective", credits: 3, hours: 3, sem: 5 },
    { code: "AI504", name: "AI Laboratory", type: "Practical", credits: 2, hours: 4, sem: 5 },
    { code: "AI301", name: "Probability & Statistics", type: "Theory", credits: 4, hours: 4, sem: 3 },
  ],
};

const slugify = (name: string): string =>
  name.toLowerCase().replace(/^(dr\.|prof\.|mr\.|ms\.)\s*/, "").replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");

export function createSeedDatabase(): Database {
  const now = new Date().toISOString();
  const currentYear = "2025-26";
  const departments: Department[] = departmentSeed.map((d) => ({
    ...d,
    hodId: `usr_hod_${hodSeed.find((h) => h.dep === d.id)?.slug ?? "cse"}`,
  }));

  const profiles: Profile[] = [
    {
      id: "usr_admin",
      fullName: "Dr. Anita Deshmukh",
      email: "admin@git.edu",
      role: "admin",
      phone: "+91 98450 22000",
      departmentId: null,
      designation: "Registrar & System Administrator",
      status: "active",
      createdAt: "2019-04-01",
      lastActive: stamp(0, 9),
      avatarTone: "royal",
    },
  ];

  const staffDetails: StaffDetail[] = [];
  hodSeed.forEach((h, i) => {
    profiles.push({
      id: `usr_hod_${h.slug}`,
      fullName: h.name,
      email: `${h.slug}@git.edu`,
      role: "hod",
      phone: h.phone,
      departmentId: h.dep,
      designation: h.designation,
      status: "active",
      createdAt: "2019-06-20",
      lastActive: stamp(-i, 10),
      avatarTone: "teal",
    });
    staffDetails.push({
      id: `stf_hod_${h.slug}`,
      profileId: `usr_hod_${h.slug}`,
      employeeId: h.employee,
      designation: h.designation,
      qualification: h.qualification,
      joiningDate: "2019-07-01",
      departmentId: h.dep,
      isHod: true,
    });
  });

  const faculty = facultySeed.filter((f) => f.dep !== "dep_admin");
  faculty.forEach((f, i) => {
    profiles.push({
      id: `usr_${f.slug}`,
      fullName: f.name,
      email: `${f.slug}@git.edu`,
      role: "staff",
      phone: f.phone,
      departmentId: f.dep,
      designation: f.designation,
      status: "active",
      createdAt: "2021-07-15",
      lastActive: stamp(-(i % 4), 11),
      avatarTone: "sky",
    });
    staffDetails.push({
      id: `stf_${f.slug}`,
      profileId: `usr_${f.slug}`,
      employeeId: f.employee,
      designation: f.designation,
      qualification: f.qualification,
      joiningDate: "2021-07-15",
      departmentId: f.dep,
      isHod: false,
    });
  });

  const adminStaff = facultySeed.find((f) => f.dep === "dep_admin")!;
  profiles.push({
    id: "usr_registrar",
    fullName: adminStaff.name,
    email: "registrar@git.edu",
    role: "staff",
    phone: adminStaff.phone,
    departmentId: null,
    designation: "Administrative Staff",
    status: "active",
    createdAt: "2020-01-10",
    lastActive: stamp(-2, 15),
    avatarTone: "amber",
  });
  staffDetails.push({
    id: "stf_registrar",
    profileId: "usr_registrar",
    employeeId: adminStaff.employee,
    designation: "Academic Registrar",
    qualification: adminStaff.qualification,
    joiningDate: "2020-01-10",
    departmentId: "dep_admin",
    isHod: false,
  });

  const students: Student[] = [];
  departmentSeed.forEach((dep) => {
    const dept = departments.find((d) => d.id === dep.id)!;
    namesByDepartment[dep.id].forEach((name, index) => {
      const number = index + 1;
      const isSenior = index < 6;
      const isDemo = dep.id === "dep_cse" && index === 0;
      const roll = `GIT2023${dept.code}${String(number).padStart(3, "0")}`;
      students.push({
        id: `std_${dep.code.toLowerCase()}_${number}`,
        rollNumber: roll,
        fullName: name,
        dob: isDemo
          ? "2004-03-14"
          : `200${3 + (index % 2)}-${String(((index * 3) % 12) + 1).padStart(2, "0")}-${String(((index * 7) % 26) + 2).padStart(2, "0")}`,
        gender: index % 3 === 0 ? "Male" : "Female",
        email: `${slugify(name)}.${dept.code.toLowerCase()}${number}@student.git.edu`,
        phone: `+91 9${String(84500000 + hash(roll) % 999999).slice(0, 8)}`,
        address: `${12 + index}, ${["Green Park", "MG Road", "Jayanagar", "Indiranagar"][index % 4]}, Bengaluru, Karnataka 5600${10 + index}`,
        guardianName: ["Rajesh", "Sunita", "Mahesh", "Lakshmi", "Prakash", "Geeta"][index % 6] + " " + name.split(" ")[1],
        guardianPhone: `+91 9${String(77450000 + hash(name) % 999999).slice(0, 8)}`,
        departmentId: dep.id,
        admissionNumber: `ADM/2023/${dept.code}/${String(number).padStart(3, "0")}`,
        admissionDate: "2023-08-01",
        academicYear: currentYear,
        semester: isSenior ? 5 : 3,
        batch: "2023–27",
        course: `B.Tech ${dep.name.split(" ")[0] === "Computer" ? "Computer Science & Engineering" : dep.name}`,
        status: index === 7 ? "On Leave" : "Active",
        bloodGroup: ["O+", "A+", "B+", "AB+", "O-"][index % 5],
        emergencyContact: `+91 9${String(66450000 + hash(name + "e") % 999999).slice(0, 8)}`,
        createdAt: stamp(-((index + 1) * 3), 10),
      });
    });
  });

  const subjects: Subject[] = [];
  departmentSeed.forEach((dep) => {
    subjectSeed[dep.id].forEach((s) => {
      subjects.push({
        id: `sub_${s.code.toLowerCase()}`,
        code: s.code,
        name: s.name,
        type: s.type,
        departmentId: dep.id,
        semester: s.sem,
        academicYear: currentYear,
        credits: s.credits,
        weeklyHours: s.hours,
        description: `${s.name} — semester ${s.sem} ${s.type.toLowerCase()} course offered by the Department of ${dep.name}.`,
        status: "active",
        createdAt: "2025-06-15",
      });
    });
  });

  const assignmentsToStaff: StaffSubjectAssignment[] = [];
  const staffByDep = (depId: string) => {
    const list = staffDetails.filter((s) => s.departmentId === depId);
    return list.length ? list : staffDetails.filter((s) => s.profileId.startsWith("usr_hod"));
  };
  subjects.forEach((subject, i) => {
    const pool = staffByDep(subject.departmentId);
    const staff = pool[i % pool.length];
    assignmentsToStaff.push({
      id: `ssa_${subject.id}`,
      staffProfileId: staff.profileId,
      subjectId: subject.id,
      departmentId: subject.departmentId,
      semester: subject.semester,
      academicYear: currentYear,
      assignedAt: "2025-07-01",
      assignedBy: "usr_admin",
      active: true,
    });
  });

  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const classSchedules: ClassSchedule[] = subjects
    .filter((s) => s.semester === 5)
    .map((s, i) => ({
      id: `cls_${s.id}`,
      subjectId: s.id,
      staffProfileId: assignmentsToStaff.find((a) => a.subjectId === s.id)?.staffProfileId ?? "usr_hod_cse",
      day: dayNames[i % dayNames.length],
      startTime: ["09:00", "10:00", "11:15", "13:30"][i % 4],
      endTime: ["09:55", "10:55", "12:10", "14:25"][i % 4],
      room: `${s.departmentId.slice(4).toUpperCase()}-${201 + (i % 4)}`,
      semester: s.semester,
    }));

  const sessionDates: string[] = [];
  for (let i = 1; sessionDates.length < 8; i += 1) {
    const day = new Date();
    day.setDate(day.getDate() - i);
    if (day.getDay() === 1 || day.getDay() === 3 || day.getDay() === 5) {
      sessionDates.push(day.toISOString().slice(0, 10));
    }
  }

  const attendanceSessions: AttendanceSession[] = [];
  const attendanceRecords: AttendanceRecord[] = [];
  subjects.forEach((subject) => {
    const enrolled = students.filter(
      (s) => s.departmentId === subject.departmentId && s.semester === subject.semester
    );
    if (!enrolled.length) return;
    const assignment = assignmentsToStaff.find((a) => a.subjectId === subject.id);
    if (!assignment) return;
    sessionDates.slice(0, 6).forEach((date, index) => {
      const sessionId = `ats_${subject.id}_${date}`;
      attendanceSessions.push({
        id: sessionId,
        subjectId: subject.id,
        staffProfileId: assignment.staffProfileId,
        departmentId: subject.departmentId,
        date,
        hour: 1 + (index % 4),
        semester: subject.semester,
        academicYear: currentYear,
        submittedAt: `${date}T${String(9 + (index % 4)).padStart(2, "0")}:45:00.000Z`,
      });
      enrolled.forEach((student) => {
        const roll = ratio(`${student.id}${subject.id}${date}`);
        const status =
          roll > 0.16 ? "present" : roll > 0.1 ? "late" : roll > 0.06 ? "od" : roll > 0.03 ? "leave" : "absent";
        attendanceRecords.push({
          id: `atr_${sessionId}_${student.id}`,
          sessionId,
          studentId: student.id,
          subjectId: subject.id,
          status,
          markedBy: assignment.staffProfileId,
          updatedAt: `${date}T10:00:00.000Z`,
        });
      });
    });
  });

  const assessments: Assessment[] = [];
  const studentMarks: StudentMark[] = [];
  subjects.forEach((subject, index) => {
    const createdBy = assignmentsToStaff.find((a) => a.subjectId === subject.id)?.staffProfileId ?? "usr_admin";
    const types: Assessment["type"][] = ["Internal Assessment", "Assignment", "Model Examination"];
    types.forEach((type, tIndex) => {
      const maxMarks = [30, 20, 100][tIndex];
      const assessment: Assessment = {
        id: `asm_${subject.id}_${tIndex + 1}`,
        name: `${type} ${tIndex + 1}`,
        type,
        subjectId: subject.id,
        maxMarks,
        passingMarks: Math.round(maxMarks * 0.4),
        date: iso(-(14 + tIndex * 10 + (index % 5))),
        academicYear: currentYear,
        semester: subject.semester,
        status: tIndex === 1 ? "draft" : "published",
        createdBy,
        createdAt: iso(-40),
      };
      assessments.push(assessment);
      const enrolled = students.filter(
        (s) => s.departmentId === subject.departmentId && s.semester === subject.semester
      );
      enrolled.forEach((student) => {
        const r = ratio(`${student.id}${assessment.id}`);
        const isAbsent = r > 0.96;
        studentMarks.push({
          id: `mrk_${assessment.id}_${student.id}`,
          assessmentId: assessment.id,
          studentId: student.id,
          subjectId: subject.id,
          marks: isAbsent ? null : Math.round(maxMarks * (0.48 + r * 0.5)),
          absent: isAbsent,
          updatedAt: assessment.createdAt,
          updatedBy: createdBy,
        });
      });
    });
  });

  const materialTitles = [
    ["DBMS Unit 3 — Normalization", "Detailed notes covering 1NF to BCNF with solved examples and practice questions."],
    ["Operating Systems Process Scheduling", "CPU scheduling algorithms, worked examples and numerical shortcuts."],
    ["Computer Networks Reference Sheet", "OSI model, TCP/IP stack and subnetting cheat sheet for internal assessment."],
    ["DSP Filter Design Notes", "Butterworth and Chebyshev filter design, pole-zero mapping and solved problems."],
    ["Thermal Engineering Formula Book", "Steam tables, cycles and heat transfer correlations for the model exam."],
    ["Structural Analysis Worked Examples", "Moment distribution and slope deflection worked examples."],
    ["Cloud Computing Lab Manual", "AWS CLI, IAM, S3 and EC2 lab exercises with screenshots."],
    ["Machine Learning Lab Dataset Guide", "Dataset preparation, train-test split and evaluation rubric."],
    ["Data Structures Revision Notes", "Trees, graphs and hashing revision notes with complexity tables."],
    ["Information Security Case Studies", "OWASP Top 10 case studies and secure code review checklist."],
  ];
  const studyMaterials: StudyMaterial[] = materialTitles.map(([title, description], i) => {
    const subject = subjects[(i * 4) % subjects.length];
    const assignment = assignmentsToStaff.find((a) => a.subjectId === subject.id);
    return {
      id: `mat_${i + 1}`,
      title,
      description,
      departmentId: subject.departmentId,
      subjectId: subject.id,
      semester: subject.semester,
      academicYear: currentYear,
      uploadedBy: assignment?.staffProfileId ?? "usr_nikhil",
      uploadDate: iso(-(i + 2)),
      fileName: `${title.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}.pdf`,
      fileSize: 184320 + i * 102400,
      fileUrl: null,
      mimeType: "application/pdf",
    };
  });

  const assignmentSeed = [
    ["DBMS — Query Optimization Case Study", "Analyse the provided execution plans, rewrite the slow queries and submit a 4-page report with before/after timings.", "sub_", 0, 7, 20],
    ["Operating Systems — Scheduler Simulation", "Implement FCFS, SJF and Round Robin scheduling in C. Include a comparison of average waiting time.", "sub_", 1, 5, 25],
    ["Networks — Subnet Design Workbook", "Design an IPv4 addressing plan for the three-campus scenario. Show VLSM calculations and a routing table.", "sub_", 2, 9, 15],
    ["Cloud Lab — Deploy a Secure S3 Portfolio", "Host a static portfolio on S3 behind CloudFront with least-privilege IAM. Submit an architecture note.", "sub_", 3, 12, 20],
    ["Machine Learning — Regression Notebook", "Train and evaluate a regression model on the housing dataset. Submit the notebook and a one-page reflection.", "sub_", 6, 6, 25],
    ["DSP — FIR Filter Design Set", "Solve the assigned filter design problems and validate responses using Python.", "sub_", 7, 8, 20],
    ["Machine Design — Gearbox Analysis", "Prepare the design calculation sheet for the two-stage reduction gearbox.", "sub_", 10, 4, 25],
    ["Structural Analysis — Portal Frame", "Compute member forces using the moment distribution method. Submit neat calculation sheets.", "sub_", 13, 10, 20],
    ["Web Development — Accessible Dashboard", "Build an accessible analytics dashboard. Submit repository link and a short a11y audit.", "sub_", 12, 3, 30],
    ["Data Structures — Graph Traversal Drill", "Complete the BFS/DFS problem set on the practice portal and submit the solution notes.", "sub_", 4, 14, 10],
    ["Information Security — Threat Model", "Create a STRIDE threat model for the hostel management system.", "sub_", 11, 7, 20],
    ["NLP — Text Classification Mini Project", "Fine-tune a classifier and report precision, recall and error analysis.", "sub_", 9, 11, 30],
  ] as const;

  const assignments: Assignment[] = assignmentSeed.map(([title, description, prefix, offset, due, max], i) => {
    const subject = subjects.find((s) => s.id.startsWith(prefix) && s.code.endsWith(String(501 + (offset % 4)))) ?? subjects[offset];
    const createdBy = assignmentsToStaff.find((a) => a.subjectId === subject.id)?.staffProfileId ?? "usr_nikhil";
    return {
      id: `asg_${i + 1}`,
      title,
      description,
      departmentId: subject.departmentId,
      subjectId: subject.id,
      semester: subject.semester,
      academicYear: currentYear,
      assignedDate: iso(-(10 + i)),
      dueDate: iso(due - 6),
      maxMarks: max,
      attachmentName: `${title.split(" — ")[0].toLowerCase().replace(/\s+/g, "-")}-brief.pdf`,
      attachmentUrl: null,
      createdBy,
      status: due > 0 ? "open" : "closed",
      createdAt: iso(-(10 + i)),
    };
  });

  const submissions = assignments.flatMap((assignment) =>
    students
      .filter((s) => s.departmentId === assignment.departmentId && s.semester === assignment.semester)
      .map((student) => {
        const r = ratio(`${assignment.id}${student.id}`);
        const status: "submitted" | "graded" | "late" = r > 0.55 ? "graded" : r > 0.3 ? "submitted" : "late";
        return {
          id: `sub_${assignment.id}_${student.id}`,
          assignmentId: assignment.id,
          studentId: student.id,
          submittedAt: r > 0.3 ? iso(-3) : null,
          status,
          marks: r > 0.55 ? Math.round(assignment.maxMarks * (0.6 + r * 0.35)) : null,
        };
      })
  );

  const auditLogs: AuditLog[] = [
    { id: "aud_1", actorId: "usr_admin", actorName: "Dr. Anita Deshmukh", actorRole: "admin", action: "Created department", entity: "departments", entityId: "dep_ai", detail: "Artificial Intelligence & Data Science (AI)", createdAt: stamp(-45, 11), ip: "10.24.8.11" },
    { id: "aud_2", actorId: "usr_hod_cse", actorName: "Dr. Meera Krishnan", actorRole: "hod", action: "Added student", entity: "students", entityId: "std_cse_8", detail: "Admitted Sara Sheikh to semester 3 CSE", createdAt: stamp(-9, 10), ip: "10.24.9.34" },
    { id: "aud_3", actorId: "usr_nikhil", actorName: "Prof. Nikhil Sharma", actorRole: "staff", action: "Submitted attendance", entity: "attendance_records", entityId: "ats_sub_cs501", detail: "48 records · Database Management Systems · hour 2", createdAt: stamp(-2, 9), ip: "10.24.11.8" },
    { id: "aud_4", actorId: "usr_meera", actorName: "Dr. Meera Krishnan", actorRole: "hod", action: "Assigned subject", entity: "staff_subject_assignments", entityId: "ssa_sub_cs502", detail: "Operating Systems assigned to Prof. Sneha Kulkarni", createdAt: stamp(-6, 14), ip: "10.24.9.34" },
    { id: "aud_5", actorId: "usr_admin", actorName: "Dr. Anita Deshmukh", actorRole: "admin", action: "Deactivated account", entity: "profiles", entityId: "usr_former", detail: "Access revoked for a former visiting faculty account", createdAt: stamp(-12, 16), ip: "10.24.8.11" },
    { id: "aud_6", actorId: "usr_sneha", actorName: "Prof. Sneha Kulkarni", actorRole: "staff", action: "Published assessment", entity: "assessments", entityId: "asm_sub_cs501_1", detail: "Internal Assessment 1 marks published for 6 students", createdAt: stamp(-4, 12), ip: "10.24.11.19" },
    { id: "aud_7", actorId: "usr_student_cse_001", actorName: "Aarav Sharma", actorRole: "student", action: "Signed in", entity: "auth", entityId: "usr_student_cse_001", detail: "Student portal sign-in via roll number", createdAt: stamp(-1, 8), ip: "10.24.30.55" },
    { id: "aud_8", actorId: "usr_hod_ai", actorName: "Dr. Kavita Rao", actorRole: "hod", action: "Edited subject", entity: "subjects", entityId: "sub_ai501", detail: "Updated weekly hours for Machine Learning", createdAt: stamp(-7, 15), ip: "10.24.13.7" },
  ];

  const notifications = [
    { id: "ntf_1", title: "New assignment posted", message: "Query Optimization Case Study is due in 7 days for DBMS (semester 5).", type: "assignment" as const, audienceRole: "student" as const, departmentId: "dep_cse", createdAt: stamp(0, 8), readBy: [] as string[], href: "/student/assignments" },
    { id: "ntf_2", title: "Internal marks published", message: "Internal Assessment 1 marks for CS501 are now visible.", type: "marks" as const, audienceRole: "student" as const, departmentId: "dep_cse", createdAt: stamp(-1, 16), readBy: [], href: "/student/marks" },
    { id: "ntf_3", title: "New study material", message: "DBMS Unit 3 — Normalization notes were uploaded.", type: "material" as const, audienceRole: "all" as const, departmentId: "dep_cse", createdAt: stamp(-2, 11), readBy: [], href: "/student/materials" },
    { id: "ntf_4", title: "Attendance correction window", message: "Submit attendance for any missed scheduled hours before Friday 5 PM.", type: "attendance" as const, audienceRole: "staff" as const, createdAt: stamp(0, 7), readBy: [], href: "/staff/attendance" },
    { id: "ntf_5", title: "Mid-semester review", message: "Department review meeting on Friday at 3 PM in the board room.", type: "announcement" as const, audienceRole: "hod" as const, createdAt: stamp(-1, 9), readBy: [], href: "/hod" },
    { id: "ntf_6", title: "Audit export ready", message: "Institution audit log export for last month is available.", type: "announcement" as const, audienceRole: "admin" as const, createdAt: stamp(-2, 13), readBy: [], href: "/admin/audit-logs" },
    { id: "ntf_7", title: "3 students on academic leave", message: "Review the leave list before the attendance report is locked.", type: "attendance" as const, audienceRole: "admin" as const, createdAt: stamp(-1, 10), readBy: [], href: "/admin/students" },
  ];

  const studentEnrollments = students.flatMap((student) =>
    subjects
      .filter((subject) =>
        subject.departmentId === student.departmentId &&
        subject.semester === student.semester &&
        subject.academicYear === currentYear &&
        (student.status === "Active" || student.status === "On Leave")
      )
      .map((subject) => ({
        id: `enr_${student.id}_${subject.id}`,
        studentId: student.id,
        subjectId: subject.id,
        departmentId: subject.departmentId,
        semester: subject.semester,
        academicYear: subject.academicYear,
        enrolledAt: now,
        status: "active" as const,
      }))
  );

  return {
    profiles,
    departments,
    staffDetails,
    students,
    academicYears: [
      { id: "ay_2023", label: "2023–24", startDate: "2023-08-01", endDate: "2024-05-31", status: "completed" },
      { id: "ay_2024", label: "2024–25", startDate: "2024-08-01", endDate: "2025-05-31", status: "completed" },
      { id: "ay_2025", label: "2025–26", startDate: "2025-08-01", endDate: "2026-05-31", status: "current" },
    ],
    subjects,
    studentEnrollments,
    staffSubjectAssignments: assignmentsToStaff,
    classSchedules,
    attendanceSessions,
    attendanceRecords,
    assessments,
    studentMarks,
    studyMaterials,
    assignments,
    assignmentSubmissions: submissions,
    notifications,
    auditLogs,
    settings: {
      institutionName: "Global Institute of Technology",
      shortName: "GIT",
      email: "office@git.edu",
      phone: "+91 80 4512 9000",
      address: "Global Knowledge Campus, Hennur Main Road, Bengaluru, Karnataka 560077",
      currentAcademicYear: currentYear,
      currentSemester: 5,
      lateCountsPresent: true,
      odCountsPresent: false,
      leaveCountsPresent: false,
      minAttendance: 75,
      gradeBands: [
        { min: 90, grade: "O" },
        { min: 80, grade: "A+" },
        { min: 70, grade: "A" },
        { min: 60, grade: "B+" },
        { min: 50, grade: "B" },
        { min: 40, grade: "C" },
        { min: 0, grade: "F" },
      ],
    },
    createdAt: now,
  } as Database;
}
