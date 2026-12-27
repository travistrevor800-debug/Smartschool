/* =========================================================
   KIRIMUNGE SENIOR SCHOOL MANAGEMENT SYSTEM
   ROLE BASED ACCESS CONTROL
   ========================================================= */

const loginPage = document.getElementById("loginPage");
const appPage = document.getElementById("appPage");

const loginForm = document.getElementById("loginForm");
const userRole = document.getElementById("userRole");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");

const logoutButton = document.getElementById("logoutButton");

const pageTitle = document.getElementById("pageTitle");
const welcomeMessage = document.getElementById("welcomeMessage");

const profileName = document.getElementById("profileName");
const profileRole = document.getElementById("profileRole");
const profileAvatar = document.getElementById("profileAvatar");

const dashboardPage = document.getElementById("dashboardPage");
const contentPage = document.getElementById("contentPage");

const navigationItems =
  document.querySelectorAll(".nav-item");

const quickActions =
  document.querySelectorAll(".quick-action");


/* =========================================================
   CURRENT USER
   ========================================================= */

let currentUser = null;
let subjectCatalog = [];
const DEVELOPER_ACCOUNT_ID = "e3f62671-1e15-41a3-aa79-2d8539cacb25";



/* =========================================================
   SUPABASE CONNECTION AND DATA LOADING
   Row Level Security in the database decides what each role sees.
   ========================================================= */

// Supabase session storage uses first-party cookies so the login can
// survive page reloads and (when Remember me is selected) browser restarts.
// These cookies are JavaScript-readable because this is a browser-only SPA;
// HttpOnly cookies require moving authenticated requests behind a server.
const SMARTSCHOOL_AUTH_COOKIE = "smartschool_auth_v1";
const SMARTSCHOOL_AUTH_CHUNK_SIZE = 3000;
const SMARTSCHOOL_AUTH_MAX_CHUNKS = 12;
const SMARTSCHOOL_COOKIE_MAX_AGE = 34560000; // 400 days
const SMARTSCHOOL_REMEMBER_COOKIE = "smartschool_remember_v1";
let rememberSession = document.cookie.split("; ").some(part =>
  part === SMARTSCHOOL_REMEMBER_COOKIE + "=1"
);

function smartschoolCookieAttributes(persistent = rememberSession) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  const age = persistent ? "; Max-Age=" + SMARTSCHOOL_COOKIE_MAX_AGE : "";
  return "Path=/; SameSite=Lax" + secure + age;
}
function readSmartschoolCookie(name) {
  const prefix = name + "=";
  const item = document.cookie.split("; ").find(part => part.startsWith(prefix));
  return item ? item.slice(prefix.length) : null;
}
function writeSmartschoolCookie(name, value, persistent = rememberSession) {
  document.cookie = name + "=" + value + "; " + smartschoolCookieAttributes(persistent);
}
function clearSmartschoolAuthChunks() {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  const attributes = "Path=/; Max-Age=0; SameSite=Lax" + secure;
  for (let i = 0; i < SMARTSCHOOL_AUTH_MAX_CHUNKS; i++) {
    document.cookie = SMARTSCHOOL_AUTH_COOKIE + "." + i + "=; " + attributes;
  }
  document.cookie = SMARTSCHOOL_AUTH_COOKIE + "_count=; " + attributes;
}
function setSmartschoolRememberPreference(remember) {
  rememberSession = Boolean(remember);
  writeSmartschoolCookie(
    SMARTSCHOOL_REMEMBER_COOKIE,
    rememberSession ? "1" : "0",
    rememberSession
  );
}
const smartschoolCookieStorage = {
  getItem() {
    const count = Number(readSmartschoolCookie(SMARTSCHOOL_AUTH_COOKIE + "_count"));
    if (!Number.isInteger(count) || count < 1 || count > SMARTSCHOOL_AUTH_MAX_CHUNKS) return null;
    let encoded = "";
    for (let i = 0; i < count; i++) {
      const chunk = readSmartschoolCookie(SMARTSCHOOL_AUTH_COOKIE + "." + i);
      if (chunk === null) return null;
      encoded += chunk;
    }
    try { return decodeURIComponent(encoded); } catch (_) { return null; }
  },
  setItem(_key, value) {
    clearSmartschoolAuthChunks();
    const encoded = encodeURIComponent(value);
    const chunks = encoded.match(new RegExp(".{1," + SMARTSCHOOL_AUTH_CHUNK_SIZE + "}", "g")) || [""];
    if (chunks.length > SMARTSCHOOL_AUTH_MAX_CHUNKS) {
      throw new Error("The sign-in session is too large to store safely in browser cookies.");
    }
    chunks.forEach((chunk, index) => {
      writeSmartschoolCookie(SMARTSCHOOL_AUTH_COOKIE + "." + index, chunk);
    });
    writeSmartschoolCookie(SMARTSCHOOL_AUTH_COOKIE + "_count", String(chunks.length));
  },
  removeItem() {
    clearSmartschoolAuthChunks();
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = SMARTSCHOOL_REMEMBER_COOKIE + "=; Path=/; Max-Age=0; SameSite=Lax" + secure;
    rememberSession = false;
  }
};

const sb = window.supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: smartschoolCookieStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

function toUiRole(dbRole){return dbRole||"student";}
function assignedClassIds(){if(!currentUser)return new Set();if(currentUser.role==="admin")return new Set(classRecords.map(c=>String(c.id)));const assignedByTeaching=new Set(teachingAssignments.filter(a=>String(a.teacher_id)===String(currentUser.id)).map(a=>String(a.class_id)));if(currentUser.role==="class_teacher")return new Set(classRecords.filter(c=>String(c.class_teacher_id||"")===String(currentUser.id)||assignedByTeaching.has(String(c.id))).map(c=>String(c.id)));if(currentUser.role==="teacher")return assignedByTeaching;return new Set();}
function teacherCanAccessPair(cid,sid){if(!currentUser)return false;if(currentUser.role==="admin")return true;if(currentUser.role==="class_teacher")return assignedClassIds().has(cid);return currentUser.role==="teacher"&&teachingAssignments.some(a=>a.teacher_id===currentUser.id&&a.class_id===cid&&a.subject_id===sid);}
function restrictStaffDataToAssignments(){if(!currentUser||!["teacher","class_teacher"].includes(currentUser.role))return;const ids=assignedClassIds(),allowed=(cid,sid)=>currentUser.role==="class_teacher"?ids.has(String(cid)):teacherCanAccessPair(cid,sid);classRecords=classRecords.filter(x=>ids.has(String(x.id)));classes=classRecords.map(x=>x.name);students=students.filter(x=>ids.has(String(x.classId)));results=results.filter(x=>allowed(x.classId,x.subjectId));attendanceRecords=attendanceRecords.filter(x=>ids.has(x.classId));lessons=lessons.filter(x=>allowed(x.classId,x.subjectId));revisionMaterials=revisionMaterials.filter(x=>allowed(x.classId,x.subjectId));competitions=competitions.filter(x=>allowed(x.classId,x.subjectId));assignments=assignments.filter(x=>allowed(x.classId,x.subjectId));}

function legacyLetterGrade(marks) {
  if (marks >= 80) return "A";
  if (marks >= 70) return "B";
  if (marks >= 60) return "C";
  if (marks >= 50) return "D";
  return "E";
}
function kcseSubjectGrade(marks) {
  if (marks >= 80) return "A";
  if (marks >= 75) return "A-";
  if (marks >= 70) return "B+";
  if (marks >= 65) return "B";
  if (marks >= 60) return "B-";
  if (marks >= 55) return "C+";
  if (marks >= 45) return "C";
  if (marks >= 40) return "C-";
  if (marks >= 35) return "D+";
  if (marks >= 30) return "D";
  if (marks >= 25) return "D-";
  return "E";
}
const KCSE_GRADE_POINTS = Object.freeze({A:12,"A-":11,"B+":10,B:9,"B-":8,"C+":7,C:6,"C-":5,"D+":4,D:3,"D-":2,E:1});
function kcseMeanGrade(meanPoints) {
  const normalizedAggregate = meanPoints * 7;
  if (normalizedAggregate >= 81) return "A";
  if (normalizedAggregate >= 74) return "A-";
  if (normalizedAggregate >= 67) return "B+";
  if (normalizedAggregate >= 60) return "B";
  if (normalizedAggregate >= 53) return "B-";
  if (normalizedAggregate >= 46) return "C+";
  if (normalizedAggregate >= 39) return "C";
  if (normalizedAggregate >= 32) return "C-";
  if (normalizedAggregate >= 25) return "D+";
  if (normalizedAggregate >= 18) return "D";
  if (normalizedAggregate >= 11) return "D-";
  return "E";
}
function kcseBestSeven(subjectEntries) {
  const find = predicate => subjectEntries.find(entry => predicate(entry.name));
  const mathematics = find(name => /^(mathematics|core mathematics|essential mathematics)$/.test(name));
  const english = find(name => name === "english");
  const kiswahili = find(name => /kiswahili|kenya sign language/.test(name));
  const bestLanguage = !english ? kiswahili : !kiswahili ? english : (english.points >= kiswahili.points ? english : kiswahili);
  const excluded = new Set([mathematics?.id,bestLanguage?.id].filter(Boolean));
  const bestFive = subjectEntries
    .filter(entry => !excluded.has(entry.id))
    .sort((a,b) => b.points-a.points || (b.mark??0)-(a.mark??0))
    .slice(0,5);
  const selected = [mathematics,bestLanguage,...bestFive].filter(Boolean);
  return {selected,aggregatePoints:selected.reduce((sum,entry)=>sum+entry.points,0)};
}

function letterGrade(marks, studentOrClass) {
  return isCbeClass(studentOrClass) ? legacyLetterGrade(marks) : kcseSubjectGrade(marks);
}

function isCbeClass(studentOrClass) {
  const value = String(studentOrClass?.className || studentOrClass?.name || studentOrClass || "").toLowerCase();
  if (/\bform\s*[1-4]\b/.test(value)) return false;
  if (/\bgrade\s*(10|11|12)\b|senior school|junior school/.test(value)) return true;
  const grade = Number(studentOrClass?.grade ?? studentOrClass?.classGrade);
  return [10, 11, 12].includes(grade);
}
function generatedSubjectRemark(score, cbe=false) {
  if (cbe) {
    if (score >= 90) return "Exceptional achievement; demonstrates outstanding understanding and applies competencies independently. Sustain this excellent standard.";
    if (score >= 75) return "Very strong achievement; grasps concepts quickly and applies skills confidently. Extend learning through more challenging tasks.";
    if (score >= 60) return "Good achievement; demonstrates sound understanding. Strengthen consistency and practise applying skills in new situations.";
    if (score >= 45) return "Developing achievement; some concepts are understood, but more guided practice and active participation are needed.";
    if (score >= 30) return "Approaching expectations; requires focused support, regular practice and timely completion of learning activities.";
    return "Below expectations; requires immediate support, close guidance and a structured plan to build foundational competencies.";
  }
  if (score >= 80) return "Exemplary mastery of subject concepts; keep up the outstanding work.";
  if (score >= 75) return "Very strong command of the syllabus; maintain this sharp focus and analytical depth.";
  if (score >= 70) return "Excellent performance; continue applying knowledge confidently and consistently.";
  if (score >= 65) return "Commendable work; strengthen weaker topics to attain an even higher grade.";
  if (score >= 60) return "Good understanding of the subject; maintain effort and improve examination technique.";
  if (score >= 55) return "Satisfactory progress; more consistent revision will help improve performance.";
  if (score >= 50) return "Fair performance; practise regularly and seek clarification on challenging topics.";
  if (score >= 45) return "Below the desired standard; improve revision habits and complete all assigned work.";
  if (score >= 40) return "Weak grasp of key concepts; remedial work and active class participation are essential.";
  if (score >= 30) return "Poor grasp of key concepts; remedial work and active class participation are essential.";
  if (score >= 25) return "Very weak results; urgent intervention, extra practice and closer supervision are needed.";
  return "Very weak results; rebuild foundational knowledge through urgent remedial work and close supervision.";
}
function generatedOverallRemarks(average) {
  if (average >= 75) return {classTeacher:"An exemplary term marked by discipline, focus and high academic achievement. Keep setting the pace for the class.",principal:"Outstanding all-round performance and positive leadership. Maintain this momentum into the next term."};
  if (average >= 60) return {classTeacher:"A very commendable term. With greater consistency in weaker subjects, you can reach the top tier.",principal:"Good progress and admirable conduct. Sharpen your revision timetable to maximise your potential."};
  if (average >= 45) return {classTeacher:"Satisfactory performance. Aim higher next term through disciplined personal study and regular consultation with teachers.",principal:"A fair attempt, but there is plenty of room for improvement. Double your efforts and use school resources effectively."};
  return {classTeacher:"Below expected standards. Serious commitment and immediate academic intervention are required next term.",principal:"Performance needs urgent improvement. Parents and guardians should partner closely with the school to monitor progress."};
}

function cap(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

async function loadSchoolData(role) {

  const staff = ["admin","teacher","class_teacher"].includes(role);

  const [stu, cls, res, asg, ann, bal, pay, invoices, schedules, att, tch, les, materials, contests, docs, comments, teaching, enrolments] = await Promise.all([
    sb.from("students").select("id, admission_no, full_name, class_id, kcpe_score, kcpe_is_test_data, classes(name, grade, stream)"),
    sb.from("classes").select("id, name, grade, stream, class_teacher_id").order("grade").order("name"),
    sb.from("results").select("score, term, academic_year, assessment_type, teacher_comment, is_test_data, student_id, subject_id, students(id, admission_no, full_name, class_id, classes(name, grade, stream)), subjects(name)"),
    sb.from("assignments").select("title, due_at, class_id, subject_id, classes(name), subjects(name)"),
    sb.from("announcements").select("id, title, body, audience, created_by, created_at").order("created_at", { ascending: false }),
    sb.from("fee_balances").select("student_id, total_due, total_paid"),
    sb.from("fee_payments").select("id, amount, method, reference, receipt_no, invoice_id, term, academic_year, paid_at, students(admission_no, full_name)").order("paid_at", { ascending: false }),
    sb.from("fee_invoices").select("id, student_id, term, academic_year, amount_due, due_date, invoice_no, created_at, students(admission_no, full_name)").order("created_at", { ascending: false }),
    sb.from("fee_schedules").select("id, class_id, term, academic_year, title, amount, due_date, is_active, classes(name)").order("created_at", { ascending: false }),
    sb.from("student_attendance").select("status, attendance_date, class_id, students(id, admission_no, full_name, class_id, classes(name))").order("attendance_date", { ascending: false }),
    staff ? sb.from("profiles").select("id, full_name, role").in("role", ["teacher", "class_teacher"]) : Promise.resolve({ data: [] }),
    sb.from("lessons").select("id, class_id, subject_id, title, video_url, scheduled_at, duration_minutes, classes(name), subjects(name)").order("scheduled_at"),
    sb.from("revision_materials").select("id, class_id, subject_id, title, file_url, content, classes(name), subjects(name)").order("created_at", { ascending: false }),
    sb.from("assessments").select("id, class_id, subject_id, title, kind, starts_at, duration_minutes, is_published, classes(name), subjects(name)").eq("kind", "contest").order("starts_at"),
    sb.from("student_documents").select("id, student_id, document_type, object_path, file_name, mime_type, file_size, created_at").order("created_at", { ascending: false }),
    sb.from("report_card_comments").select("id, student_id, term, academic_year, class_teacher_comment, principal_comment, closing_date, reopening_date, class_teacher_name, principal_name"),
    sb.from("teacher_assignments").select("id, teacher_id, class_id, subject_id, classes(id, name), subjects(id, name)"),
    sb.from("student_subjects").select("student_id, subject_id, is_test_data")
  ]);
  const failed = [stu, cls, res, asg, ann, bal, pay, invoices, schedules, att, tch, les, materials, contests, docs, comments, teaching, enrolments].find(r => r.error);
  if (failed) {
    throw new Error(failed.error.message);
  }
  const {data:catalog,error:catalogError}=await sb.from("subjects").select("id,name,code");
  if(catalogError) throw new Error("Could not load subject catalogue: "+catalogError.message);
  subjectCatalog=catalog||[];

  students = (stu.data || []).map(s => ({
    id: s.id,
    classId: s.class_id,
    admission: s.admission_no,
    name: s.full_name,
    kcpeScore: s.kcpe_score === null || s.kcpe_score === undefined ? null : Number(s.kcpe_score),
    kcpeIsTestData: s.kcpe_is_test_data === true,
    className: s.classes ? s.classes.name : "Unassigned",
    grade: s.classes?.grade || null,
    stream: s.classes?.stream || "",
    gender: "-"
  }));

  classRecords = cls.data || [];
  classes = classRecords.map(c => c.name);

  results = (res.data || []).map(r => ({
    studentId: r.student_id, classId: r.students?.class_id || null,
    admission: r.students?.admission_no || "", student: r.students?.full_name || "Student",
    className: r.students?.classes?.name || "Class", classGrade: r.students?.classes?.grade || null, stream: r.students?.classes?.stream || "",
    subject: r.subjects?.name || "Subject", term: r.term || "", year: r.academic_year || "",
    assessmentType: r.assessment_type || "exam", teacherComment: r.teacher_comment || "", isTestData: r.is_test_data === true, marks: Number(r.score), grade: letterGrade(Number(r.score), r.students?.classes || {}), subjectId: r.subject_id
  }));
  teachingAssignments = teaching.data || [];
  studentSubjectEnrollments = enrolments.data || [];
  studentDocuments = docs.data || [];
  reportCardComments = comments.data || [];
  lessons = (les.data || []).map(r => ({id:r.id,classId:r.class_id,subjectId:r.subject_id,title:r.title,videoUrl:r.video_url||"",scheduledAt:r.scheduled_at||"",durationMinutes:r.duration_minutes||30,className:r.classes?.name||"Class",subject:r.subjects?.name||"Subject"}));
  revisionMaterials = (materials.data || []).map(r => ({id:r.id,classId:r.class_id,subjectId:r.subject_id,title:r.title,fileUrl:r.file_url||"",content:r.content||"",className:r.classes?.name||"Class",subject:r.subjects?.name||"Subject"}));
  competitions = (contests.data || []).map(r => ({id:r.id,classId:r.class_id,subjectId:r.subject_id,title:r.title,startsAt:r.starts_at,duration:r.duration_minutes,published:!!r.is_published,className:r.classes?.name||"Class",subject:r.subjects?.name||"Subject"}));

  assignments = (asg.data || []).map(x => ({
    title: x.title, classId:x.class_id, subjectId:x.subject_id,
    subject: x.subjects ? x.subjects.name : "",
    className: x.classes ? x.classes.name : "",
    dueDate: x.due_at ? x.due_at.split("T")[0] : ""
  }));

  announcements = (ann.data || []).map(x => ({
    id: x.id, title: x.title, message: x.body, audience: x.audience || [],
    createdBy: x.created_by || "", author: x.created_by === currentUser?.id ? "You" : "School staff",
    date: x.created_at ? x.created_at.split("T")[0] : ""
  }));

  const balances = new Map((bal.data || []).map(b => [b.student_id, b]));
  fees = students
    .filter(s => balances.has(s.id))
    .map(s => ({
      admission: s.admission,
      student: s.name,
      className: s.className,
      total: Number(balances.get(s.id).total_due),
      paid: Number(balances.get(s.id).total_paid)
    }));

  feeInvoices = (invoices.data || []).map(i => ({...i, amount: Number(i.amount_due)}));
  feeSchedules = schedules.data || [];
  feePayments = (pay.data || []).map((p, i) => ({
    id: p.id, receiptNo: p.receipt_no || "Receipt", invoiceId: p.invoice_id || "", term: p.term || "", year: p.academic_year || "",
    admission: p.students?.admission_no || "",
    student: p.students?.full_name || "Student",
    amount: Number(p.amount),
    method: p.method || "",
    reference: p.reference || "",
    date: String(p.paid_at || "").split("T")[0]
  }));

  attendanceRecords = (att.data || []).map(r => ({
    admission: r.students?.admission_no || "",
    student: r.students?.full_name || "Student",
    status: cap(r.status),
    date: r.attendance_date,
    studentId: r.students?.id || "",
    classId: r.class_id || r.students?.class_id || "",
    className: r.students?.classes?.name || "Unassigned"
  }));

  teachers = (tch.data || []).map(t => ({id:t.id,name:t.full_name,subject:""}));
  await loadResultEntryWindows();
  meritSourceStudents=students.slice();
  meritSourceResults=results.slice();
  meritSourceEnrollments=studentSubjectEnrollments.slice();
  meritSourceClasses=classRecords.slice();
  restrictStaffDataToAssignments();
}

async function loadResultEntryWindows() {
  const {data,error}=await sb.from("result_entry_windows").select("id,class_id,subject_id,term,academic_year,assessment_type,opens_at,closes_at");
  if(error) throw new Error("Could not load results-entry periods: "+error.message);
  resultEntryWindows=data||[];
}

/* =========================================================
   ROLE PERMISSIONS
   ========================================================= */

const rolePermissions = {

  student: [
    "dashboard",
    "classes",
    "attendance",
    "results",
    "assignments",
    "announcements",
    "fees",
    "notifications"
  ],

  teacher: ["dashboard","students","classes","attendance","results","grade-entry","assignments","announcements","notifications","lessons","contests","examinations"],
  class_teacher: ["dashboard","students","classes","attendance","results","assignments","announcements","notifications","lessons","contests","examinations","documents"],

  parent: [
    "dashboard",
    "attendance",
    "results",
    "assignments",
    "announcements",
    "fees",
    "documents",
    "notifications"
  ],

  admin: [
    "dashboard",
    "students",
    "teachers",
    "classes",
    "attendance",
    "results",
    "grade-entry",
    "assignments",
    "announcements",
    "fees",
    "notifications",
    "developer-admins"
  ]

};

rolePermissions.student.push("lessons","contests","examinations");
rolePermissions.admin.push("lessons","contests","examinations");

/* =========================================================
   PAGE INFORMATION
   ========================================================= */

const pageInfo = {

  dashboard: {
    title: "Dashboard",
    description: "Welcome to Kirimunge Senior School."
  },

  students: {
    title: "Students",
    description: "Manage student records."
  },

  teachers: {
    title: "Teachers",
    description: "Manage teacher records."
  },

  classes: {
    title: "Classes",
    description: "View school classes."
  },

  attendance: {
    title: "Attendance",
    description: "Student attendance."
  },

  results: {
    title: "Results",
    description: "Term reports and academic performance."
  },
  "grade-entry": { title: "Enter Marks", description: "Enter assessment marks for your assigned classes and subjects." },

  lessons: { title: "Lessons", description: "Class lessons and learning materials." },
  contests: { title: "Competitions & Challenges", description: "Academic competitions and student challenges." },
  examinations: { title: "Examinations", description: "Secure, timed school examinations and assessments." },

  assignments: {
    title: "Assignments",
    description: "School assignments."
  },

  announcements: {
    title: "Announcements",
    description: "School announcements."
  },

  fees: {
    title: "Fees",
    description: "Student fees and payments."
  },

  notifications: {
    title: "Notifications",
    description: "School notifications."
  },
  "developer-admins": { title: "Administrator Accounts", description: "Create school administrator accounts. Developer-only controls." }

};


/* =========================================================
   SAMPLE DATA
   ========================================================= */

let students = [];
let meritSourceStudents = [];
let meritSourceResults = [];
let meritSourceEnrollments = [];
let meritSourceClasses = [];


let teachers = [];


let classes = [];
let classRecords = [];


let attendanceRecords = [];


let results = [];
let teachingAssignments = [];
let studentDocuments = [];
let reportCardComments = [];
let resultEntryWindows = [];
let studentSubjectEnrollments = [];
let lessons = [];
let revisionMaterials = [];
let competitions = [];

let assignments = [];


let announcements = [];


let fees = [];


let feePayments = [];
let feeInvoices = [];
let feeSchedules = [];


let notifications = [];


/* =========================================================
   UTILITY FUNCTIONS
   ========================================================= */

function money(amount) {
  return "KSh " +
    Number(amount || 0).toLocaleString("en-KE");
}


function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


function getFeeBalance(record) {
  return Math.max(
    0,
    Number(record.total) - Number(record.paid)
  );
}


function getFeeStatus(record) {

  const balance = getFeeBalance(record);

  if (balance === 0) {
    return "Paid";
  }

  if (record.paid > 0) {
    return "Partially Paid";
  }

  return "Not Paid";
}


/* =========================================================
   ROLE NAME
   ========================================================= */

function roleName(role) {

  const names = {
    student: "Student",
    teacher: "Teacher",
    class_teacher: "Class Teacher",
    parent: "Parent",
    admin: "Administrator"
  };

  return names[role] || role;
}


/* =========================================================
   CHECK PERMISSION
   ========================================================= */

function hasPermission(page) {

  if (!currentUser) {
    return false;
  }

  const allowed =
    rolePermissions[currentUser.role] || [];

  return allowed.includes(page);
}


/* =========================================================
   IMPORTANT:
   APPLY ROLE ACCESS
   ========================================================= */

function applyRoleAccess() {

  if (!currentUser) {
    return;
  }

  const allowed =
    rolePermissions[currentUser.role] || [];


  /* -------------------------------
     SIDEBAR
     ------------------------------- */

  navigationItems.forEach(item => {

    const page = item.dataset.page;

    if (allowed.includes(page) && (page !== "developer-admins" || currentUser.isDeveloper)) {

      item.style.display = "";

      item.removeAttribute("aria-hidden");

    } else {

      item.style.display = "none";

      item.setAttribute("aria-hidden", "true");

    }

  });


  /* -------------------------------
     QUICK ACTIONS
     ------------------------------- */

  quickActions.forEach(action => {

    const page = action.dataset.action;

    if (allowed.includes(page)) {

      action.style.display = "";

    } else {

      action.style.display = "none";

    }

  });


  /*
     Extra protection:
     If a student logs in, make absolutely
     sure restricted pages cannot be opened.
  */

  if (currentUser.role === "student") {

    const restricted = [
      "students",
      "teachers"
    ];

    restricted.forEach(page => {

      const button =
        document.querySelector(
          `.nav-item[data-page="${page}"]`
        );

      if (button) {
        button.style.display = "none";
      }

    });

  }

}


/* =========================================================
   LOGIN
   ========================================================= */

function admissionNumberToEmail(admissionNo) {
  const normalized = String(admissionNo || "").trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `student.${hex}@login.smartschool.invalid`;
}

function parentAdmissionToEmail(admissionNo) {
  const normalized = String(admissionNo || "").trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `parent.${hex}@login.smartschool.invalid`;
}

function updateLoginIdentityField() {
  const admissionLogin = userRole.value === "student" || userRole.value === "parent";
  usernameInput.type = admissionLogin ? "text" : "email";
  usernameInput.placeholder = admissionLogin ? "Enter your child's admission number" : "Enter your email address";
  const label = document.querySelector('label[for="username"]');
  if (label) label.textContent = admissionLogin ? "Child's admission number" : "Email address";
}
userRole.addEventListener("change", updateLoginIdentityField);
updateLoginIdentityField();

async function completeAuthenticatedLogin(user, loginIdentity, chosenRole) {
  const { data: profile, error: profileError } = await sb
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    await sb.auth.signOut();
    throw new Error("Your account has no profile. Contact the administrator.");
  }

  const role = toUiRole(profile.role);
  if (role !== chosenRole && !(chosenRole === "teacher" && role === "class_teacher")) {
    await sb.auth.signOut();
    throw new Error("This account is not registered as " + roleName(chosenRole) + ".");
  }

  await loadSchoolData(role);
  const isDeveloper = user.id === DEVELOPER_ACCOUNT_ID;
  const displayName = isDeveloper ? "Developer" : (profile.full_name || loginIdentity);
  const linkedStudent = role === "student" ? students.find(s => String(s.admission).trim().toLowerCase() === String(loginIdentity).trim().toLowerCase()) : null;
  currentUser = { username: displayName, role, id: user.id, isDeveloper, studentId: linkedStudent?.id || null };
  restrictStaffDataToAssignments();

  profileName.textContent = displayName;
  profileRole.textContent = isDeveloper ? "Developer" : roleName(role);
  profileAvatar.textContent = displayName.charAt(0).toUpperCase();
  welcomeMessage.textContent =
    `Welcome, ${displayName}. You are logged in as ${isDeveloper ? "the Developer" : "a " + roleName(role)}.`;

  const firstLoginForm = document.getElementById("firstLoginPasswordForm");
  if (firstLoginForm) firstLoginForm.remove();
  loginForm.classList.add("hidden");
  loginPage.classList.add("hidden");
  appPage.classList.remove("hidden");

  applyRoleAccess();
  updateDashboard();
  showPage("dashboard");
  window.SmartschoolAssistant?.show();
}

function showFirstLoginPasswordChange(loginIdentity, chosenRole) {
  loginForm.classList.add("hidden");
  passwordInput.value = "";

  const previous = document.getElementById("firstLoginPasswordForm");
  if (previous) previous.remove();

  const form = document.createElement("form");
  form.id = "firstLoginPasswordForm";
  form.className = "entry-form";
  form.innerHTML = `
    <h2>Secure your account</h2>
    <p>${chosenRole === "student" ? "Your temporary password is your admission number followed by the first two letters of your first name." : "The school issued a temporary password for this parent account."} Create a new password before entering Smartschool.</p>
    <label for="firstNewPassword">New password (at least 10 characters)</label>
    <input id="firstNewPassword" name="new_password" type="password" minlength="10" autocomplete="new-password" required>
    <label for="firstConfirmPassword">Confirm new password</label>
    <input id="firstConfirmPassword" name="confirm_password" type="password" minlength="10" autocomplete="new-password" required>
    <button type="submit" class="primary-button">Save new password</button>
    <button type="button" id="cancelFirstLogin" class="secondary-button">Back to login</button>
  `;
  loginForm.insertAdjacentElement("afterend", form);

  form.querySelector("#cancelFirstLogin").addEventListener("click", async () => {
    await sb.auth.signOut();
    form.remove();
    loginForm.classList.remove("hidden");
    loginForm.reset();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const newPassword = form.elements.new_password.value;
    const confirmPassword = form.elements.confirm_password.value;
    const button = form.querySelector("button[type='submit']");
    if (newPassword.length < 10) {
      alert("Choose a password with at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      alert("The two passwords do not match.");
      return;
    }
    button.disabled = true;
    try {
      const { data, error } = await sb.functions.invoke("complete-first-login", {
        body: { password: newPassword }
      });
      if (error) {
        let message = error.message || "Could not update password.";
        try {
          const detail = await error.context.json();
          if (detail && detail.error) message = detail.error;
        } catch (_) {}
        throw new Error(message);
      }
      if (data && data.error) throw new Error(data.error);

      const { data: refreshed, error: refreshError } = await sb.auth.refreshSession();
      if (refreshError || !refreshed.session) {
        throw new Error("Password changed, but your session could not be refreshed. Please sign in again with your new password.");
      }
      await completeAuthenticatedLogin(refreshed.session.user, loginIdentity, chosenRole);
    } catch (err) {
      alert(err.message || String(err));
      button.disabled = false;
    }
  });
}

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const chosenRole = userRole.value;
  const loginIdentity = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!chosenRole) {
    alert("Please select your role.");
    return;
  }
  if (!loginIdentity || !password) {
    alert(chosenRole === "student"
      ? "Please enter your admission number and password."
      : "Please enter your email and password.");
    return;
  }

  const submitButton = loginForm.querySelector("button[type='submit']");
  if (submitButton) submitButton.disabled = true;

  try {
    const email = chosenRole === "student"
      ? admissionNumberToEmail(loginIdentity)
      : chosenRole === "parent"
        ? parentAdmissionToEmail(loginIdentity)
        : loginIdentity.toLowerCase();

    setSmartschoolRememberPreference(Boolean(document.getElementById("rememberMe")?.checked));
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      alert("Invalid login ID or password.");
      return;
    }

    if (data.user.app_metadata?.must_change_password === true) {
      showFirstLoginPasswordChange(loginIdentity, chosenRole);
      return;
    }

    await completeAuthenticatedLogin(data.user, loginIdentity, chosenRole);
  } catch (err) {
    await sb.auth.signOut();
    alert("Could not load school data: " + (err.message || err));
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});


/* =========================================================
   LOGOUT
   ========================================================= */

logoutButton.addEventListener("click", async function() {
  await sb.auth.signOut();
  window.SmartschoolAssistant?.hide();
  currentUser = null;
  appPage.classList.add("hidden");
  loginPage.classList.remove("hidden");
  loginForm.classList.remove("hidden");
  loginForm.reset();

  const firstLoginForm = document.getElementById("firstLoginPasswordForm");
  if (firstLoginForm) firstLoginForm.remove();

  navigationItems.forEach(item => {
    item.style.display = "";
    item.removeAttribute("aria-hidden");
  });
  quickActions.forEach(action => { action.style.display = ""; });
  dashboardPage.classList.remove("hidden");
  contentPage.classList.add("hidden");
  updateLoginIdentityField();
});


/* =========================================================
   NAVIGATION
   ========================================================= */

navigationItems.forEach(item => {

  item.addEventListener(
    "click",
    function() {

      const page =
        item.dataset.page;

      showPage(page);

    }
  );

});


function showPage(page) {
  if (activeExamAttempt && page !== "examinations") {
    void submitActiveExam("page_exit").finally(() => { if(!activeExamAttempt)showPage(page); });
    return;
  }

  /*
     HARD PERMISSION CHECK
  */

  if (page === "developer-admins" && !currentUser?.isDeveloper) {
    alert("Developer access only.");
    return;
  }

  if (page !== "dashboard") {

    if (!currentUser) {

      alert("Please login first.");

      return;

    }


    if (!hasPermission(page)) {

      alert(
        `Access denied. ${roleName(currentUser.role)} accounts cannot access ${page}.`
      );

      return;

    }

  }


  navigationItems.forEach(item => {

    item.classList.toggle(
      "active",
      item.dataset.page === page
    );

  });


  const info =
    pageInfo[page] ||
    pageInfo.dashboard;


  pageTitle.textContent =
    info.title;

  welcomeMessage.textContent =
    info.description;


  if (page === "dashboard") {

    dashboardPage.classList.remove("hidden");

    contentPage.classList.add("hidden");

    updateDashboard();

    return;

  }


  dashboardPage.classList.add("hidden");

  contentPage.classList.remove("hidden");


  switch (page) {

    case "students":
      renderStudentsPage();
      break;

    case "teachers":
      renderTeachersPage();
      break;

    case "classes":
      renderClassesPage();
      break;

    case "attendance":
      renderAttendancePage();
      break;

    case "results":
      renderResultsPage();
      break;

    case "grade-entry":
      renderGradeEntryPage();
      break;
    case "lessons": renderLessonsPage(); break;
    case "contests": renderContestsPage(); break;
    case "examinations": renderExaminationsPage(); break;

    case "assignments":
      renderAssignmentsPage();
      break;

    case "announcements":
      renderAnnouncementsPage();
      break;

    case "fees":
      renderFeesPage();
      break;

    case "documents":
      renderParentDocumentsPage();
      break;

    case "notifications":
      renderNotificationsPage();
      break;
    case "developer-admins":
      renderDeveloperAdminPage();
      break;

  }

}


/* =========================================================
   DASHBOARD
   ========================================================= */

function updateDashboard() {

  const statValues =
    document.querySelectorAll(".stat-value");


  const totalOutstanding =
    fees.reduce(
      (sum, record) =>
        sum + getFeeBalance(record),
      0
    );


  if (statValues[0]) {
    statValues[0].textContent =
      students.length;
  }


  if (statValues[1]) {
    statValues[1].textContent =
      teachers.length;
  }


  if (statValues[2]) {
    statValues[2].textContent =
      classes.length;
  }


  if (statValues[3]) {
    statValues[3].textContent =
      money(totalOutstanding);
  }

}


/* =========================================================
   STUDENTS
   ========================================================= */

function renderParentDocumentsPage() {
  if (!currentUser || currentUser.role !== "parent" || !hasPermission("documents")) return showAccessDenied();
  const linkedChildren = students;
  contentPage.innerHTML = '<div class="page-header"><div><h2>My Child Documents</h2><p>Securely view and download documents for children linked to your parent account.</p></div></div><div class="panel">' +
    (linkedChildren.length ? linkedChildren.map(child => '<div class="parent-child-document-row"><div><strong>' + escapeHTML(child.name) + '</strong><small>Admission: ' + escapeHTML(child.admission) + ' · ' + escapeHTML(child.className) + '</small></div><button type="button" data-parent-view-child="' + escapeHTML(child.id) + '">View documents</button></div>').join("") : '<p>No child is linked to this parent account yet. Please contact the school administrator.</p>') +
    '</div><div id="studentDocumentViewer" class="student-document-viewer panel" hidden></div>';
  contentPage.querySelectorAll("[data-parent-view-child]").forEach(button => button.addEventListener("click", () => openStudentDocuments(button.dataset.parentViewChild)));
}

function renderStudentsPage() {
  if (!hasPermission("students")) { showAccessDenied(); return; }
  contentPage.innerHTML = `
    <div class="page-header"><div><h2>Students</h2><p>Search by admission number or student name, then open the student's complete document file.</p></div></div>
    ${currentUser?.role === "admin" ? `
    <div class="panel" style="margin-bottom:16px">
      <h3>Register a student</h3>
      <form id="quickStudentRegisterForm" class="entry-form">
        <label>Student full name<input name="full_name" type="text" maxlength="120" required></label>
        <label>Admission number<input name="admission_no" type="text" maxlength="40" required></label>
        <label>Class<select name="class_name"><option value="">Select class</option>${classes.map(name=>'<option value="'+escapeHTML(name)+'">'+escapeHTML(name)+'</option>').join("")}</select></label>
        <button type="submit" class="primary-button">Register student and create login</button>
      </form>
      <p class="muted">A student login is created automatically. Login ID: admission number. Temporary password: admission number + first two letters of first name.</p>
    </div>` : ""}
    <div class="panel">
      <label class="student-search-label" for="studentListSearch">Search students</label>
      <input id="studentListSearch" class="student-list-search" type="search" placeholder="Enter student name or admission number..." autocomplete="off">
      <div class="table-wrapper"><table><thead><tr><th>Admission</th><th>Name</th><th>Class</th><th>Gender</th><th>Documents</th></tr></thead>
      <tbody id="studentListRows"></tbody></table></div>
      <p id="studentSearchCount" class="muted"></p>
    </div>
    <div id="studentDocumentViewer" class="student-document-viewer panel" hidden></div>`;
  const search=document.getElementById("studentListSearch");
  const rows=document.getElementById("studentListRows");
  const count=document.getElementById("studentSearchCount");
  const draw=()=>{
    const term=(search.value||"").trim().toLowerCase();
    const found=students.filter(st=>String(st.admission).toLowerCase().includes(term)||String(st.name).toLowerCase().includes(term)||String(st.className).toLowerCase().includes(term));
    rows.innerHTML=found.map(st=>`<tr><td>${escapeHTML(st.admission)}</td><td>${escapeHTML(st.name)}</td><td>${escapeHTML(st.className)}</td><td>${escapeHTML(st.gender)}</td><td><button type="button" class="student-open-docs" data-open-student-docs="${escapeHTML(st.id)}">View documents (${studentDocuments.filter(d=>d.student_id===st.id).length})</button></td></tr>`).join("")||'<tr><td colspan="5">No matching students found.</td></tr>';
    count.textContent=found.length+" of "+students.length+" students";
    rows.querySelectorAll("[data-open-student-docs]").forEach(button=>button.addEventListener("click",()=>openStudentDocuments(button.dataset.openStudentDocs)));
  };
  search.addEventListener("input",draw);
  draw();
  const registerForm=document.getElementById("quickStudentRegisterForm");
  registerForm?.addEventListener("submit",async event=>{
    event.preventDefault();
    if(currentUser?.role!=="admin"){alert("Administrator access only.");return;}
    const button=registerForm.querySelector("button[type=submit]");
    const payload=Object.fromEntries(new FormData(registerForm).entries());
    button.disabled=true;button.textContent="Registering…";
    try{
      const {data,error}=await sb.functions.invoke("smart-assistant",{body:{task:"register_students",students:[{full_name:String(payload.full_name).trim(),admission_no:String(payload.admission_no).trim(),class_name:String(payload.class_name||"").trim()}]}});
      if(error){let message=error.message||"Registration failed.";try{const detail=await error.context.json();if(detail?.error)message=detail.error;}catch(_){}throw new Error(message);}
      if(data?.error)throw new Error(data.error);
      const credentials=data.credentials?.[0];
      if(!credentials)throw new Error("Student record was registered, but the login was not created. Contact the administrator before issuing credentials.");
      alert("Student registered and login created.\\nLogin ID: "+credentials.login+"\nTemporary password: "+credentials.initial_password+"\nShare these details privately. The student must change the password at first login.");
      registerForm.reset();
      await loadSchoolData(currentUser.role);
      showPage("students");
    }catch(err){alert("Student registration: "+(err.message||err));}
    finally{button.disabled=false;button.textContent="Register student and create login";}
  });
}

async function openStudentDocuments(studentId) {
  const parentOwnsLinkedChild = currentUser && currentUser.role === "parent" && students.some(st=>st.id===studentId);
  if (!hasPermission("students") && !parentOwnsLinkedChild) { alert("You do not have permission to view these student records."); return; }
  const student=students.find(st=>st.id===studentId);
  if(!student)return;
  const filter=document.getElementById("studentDocumentStudent");
  if(filter){filter.value=studentId;filter.dispatchEvent(new Event("change"));}
  const viewer=document.getElementById("studentDocumentViewer");
  if(!viewer)return;
  const labels={
    passport_photo:"Student passport photograph",
    kcpe_kjsea_certificate:"KCPE / KJSEA result slip or certificate",
    birth_certificate:"Student birth certificate",
    parent_id:"Parent / guardian ID"
  };
  const docs=studentDocuments.filter(d=>d.student_id===studentId);
  const byType=Object.fromEntries(Object.keys(labels).map(type=>[type,docs.filter(d=>d.document_type===type)]));
  viewer.hidden=false;
  viewer.innerHTML=`<div class="student-document-viewer-head"><div><h3>Student documents</h3><p><strong>${escapeHTML(student.name)}</strong> · Admission: ${escapeHTML(student.admission)} · ${escapeHTML(student.className)}</p></div><button type="button" class="secondary-button" id="closeStudentDocumentViewer">Close</button></div>
    <div class="student-document-categories">${Object.entries(labels).map(([type,label])=>`<section class="student-document-category"><div><strong>${label}</strong><small>${byType[type].length?byType[type].length+" file(s) uploaded":"Not uploaded yet"}</small></div>${byType[type].map(doc=>`<div class="student-document-file"><span>${escapeHTML(doc.file_name)} <small>${(Number(doc.file_size)/1024).toFixed(0)} KB · ${escapeHTML((doc.created_at||"").slice(0,10))}</small></span><div><button type="button" data-preview-student-doc="${escapeHTML(doc.id)}">View full document</button><button type="button" data-download-student-doc="${escapeHTML(doc.id)}">Download</button>${currentUser?.role==="admin"?'<button type="button" data-replace-student-doc="'+escapeHTML(doc.id)+'">Replace</button><button type="button" data-delete-student-doc="'+escapeHTML(doc.id)+'">Delete</button>':""}</div></div>`).join("")||'<p class="muted">No file has been uploaded for this document type.</p>'}</section>`).join("")}</div>
    <div id="studentDocumentPreview" class="student-document-preview"><p>Select “View full document” to open a full-size preview here.</p></div>`;
  viewer.scrollIntoView({behavior:"smooth",block:"start"});
  document.getElementById("closeStudentDocumentViewer")?.addEventListener("click",()=>{viewer.hidden=true;viewer.innerHTML="";});
  viewer.querySelectorAll("[data-preview-student-doc]").forEach(button=>button.addEventListener("click",async()=>{
    const doc=studentDocuments.find(d=>d.id===button.dataset.previewStudentDoc);
    const preview=document.getElementById("studentDocumentPreview");
    if(!doc||!preview)return;
    button.disabled=true;preview.innerHTML="<p>Opening document securely…</p>";
    try{
      const result=await sb.storage.from("student-documents").createSignedUrl(doc.object_path,300);
      if(result.error)throw result.error;
      const url=result.data.signedUrl;
      preview.innerHTML=doc.mime_type==="application/pdf"
        ?'<iframe title="Student document preview" src="'+escapeHTML(url)+'" class="student-document-frame"></iframe>'
        :doc.mime_type.startsWith("image/")
          ?'<img alt="'+escapeHTML(doc.file_name)+'" src="'+escapeHTML(url)+'" class="student-document-image">'
          :'<p>Preview is unavailable for this file type. Use Download instead.</p>';
    }catch(err){preview.innerHTML="<p>Could not open document: "+escapeHTML(err.message||err)+"</p>";}
    finally{button.disabled=false;}
  }));
  if(currentUser?.role==="admin"){
    viewer.querySelectorAll("[data-delete-student-doc]").forEach(button=>button.addEventListener("click",async()=>{
      const doc=studentDocuments.find(d=>d.id===button.dataset.deleteStudentDoc);if(!doc)return;
      if(!confirm("Permanently delete "+doc.file_name+"? This removes the file and its record."))return;
      button.disabled=true;
      try{
        const removed=await sb.storage.from("student-documents").remove([doc.object_path]);if(removed.error)throw removed.error;
        const deleted=await sb.from("student_documents").delete().eq("id",doc.id);if(deleted.error)throw deleted.error;
        await loadSchoolData(currentUser.role);openStudentDocuments(studentId);
      }catch(err){alert("Could not delete document: "+(err.message||err));button.disabled=false;}
    }));
    viewer.querySelectorAll("[data-replace-student-doc]").forEach(button=>button.addEventListener("click",()=>{
      const doc=studentDocuments.find(d=>d.id===button.dataset.replaceStudentDoc);if(!doc)return;
      const picker=document.createElement("input");picker.type="file";picker.accept=".jpg,.jpeg,.png,.webp,.pdf";
      picker.onchange=async()=>{
        const file=picker.files?.[0];if(!file)return;
        if(file.size>10*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)){alert("Choose a JPG, PNG, WEBP or PDF file up to 10 MB.");return;}
        button.disabled=true;
        const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100),newPath=studentId+"/"+doc.document_type+"/"+crypto.randomUUID()+"-"+safeName;
        try{
          const uploaded=await sb.storage.from("student-documents").upload(newPath,file,{contentType:file.type,upsert:false});if(uploaded.error)throw uploaded.error;
          const updated=await sb.from("student_documents").update({object_path:newPath,file_name:file.name,mime_type:file.type,file_size:file.size,uploaded_by:currentUser.id}).eq("id",doc.id);
          if(updated.error){await sb.storage.from("student-documents").remove([newPath]);throw updated.error;}
          const oldRemoved=await sb.storage.from("student-documents").remove([doc.object_path]);
          if(oldRemoved.error)alert("The new file is saved, but the old storage copy could not be removed. Contact the system administrator.");
          await loadSchoolData(currentUser.role);openStudentDocuments(studentId);
        }catch(err){alert("Could not replace document: "+(err.message||err));button.disabled=false;}
      };picker.click();
    }));
  }
  viewer.querySelectorAll("[data-download-student-doc]").forEach(button=>button.addEventListener("click",async()=>{
    const doc=studentDocuments.find(d=>d.id===button.dataset.downloadStudentDoc);
    if(!doc)return;
    button.disabled=true;
    try{
      const result=await sb.storage.from("student-documents").createSignedUrl(doc.object_path,60,{download:doc.file_name});
      if(result.error)throw result.error;
      const link=document.createElement("a");link.href=result.data.signedUrl;link.download=doc.file_name;link.rel="noopener";document.body.appendChild(link);link.click();link.remove();
    }catch(err){alert("Could not download document: "+(err.message||err));}
    finally{button.disabled=false;}
  }));
}


function renderDeveloperAdminPage() {
  if (!currentUser?.isDeveloper) return showAccessDenied();
  contentPage.innerHTML = `
    <div class="page-header"><div><h2>Administrator Accounts</h2><p>Create school administrator accounts. These accounts cannot access Developer controls.</p></div></div>
    <div class="panel" style="max-width:680px">
      <h3>Add an Administrator</h3>
      <form id="createSchoolAdminForm" class="entry-form">
        <label>Administrator full name<input name="full_name" type="text" autocomplete="name" required maxlength="120"></label>
        <label>Email address<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <label>Temporary password<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
        <button type="submit" class="primary-button">Create Administrator</button>
      </form>
      <p class="muted">Only this Developer account can create Administrator accounts. Each administrator signs in using their own email and password.</p>
    </div>
  `;
  const form=document.getElementById("createSchoolAdminForm");
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!currentUser?.isDeveloper){alert("Developer access only.");return;}
    const button=form.querySelector("button[type=submit]");button.disabled=true;
    const payload=Object.fromEntries(new FormData(form).entries());
    try{
      const {data,error}=await sb.functions.invoke("create-user",{body:{role:"admin",full_name:payload.full_name.trim(),email:payload.email.trim(),password:payload.password}});
      if(error)throw new Error(error.message||"Could not create administrator.");
      if(data?.error)throw new Error(data.error);
      alert("Administrator account created successfully. Share the login details securely with the administrator.");
      form.reset();
    }catch(err){alert("Administrator creation failed: "+(err.message||err));}
    finally{button.disabled=false;}
  });
}

/* =========================================================
   TEACHERS
   ========================================================= */


function renderTeachersPage() {

  if (!hasPermission("teachers")) {

    showAccessDenied();

    return;

  }


  contentPage.innerHTML = `

    <div class="page-header">

      <div>
        <h2>Teachers</h2>
        <p>Manage teacher records.</p>
      </div>

    </div>

    <div class="panel">

      <div class="table-wrapper">

        <table>

          <thead>

            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Subject</th>
            </tr>

          </thead>

          <tbody>

            ${teachers.map(teacher => `

              <tr>

                <td>${escapeHTML(teacher.id)}</td>

                <td>${escapeHTML(teacher.name)}</td>

                <td>${escapeHTML(teacher.subject)}</td>

              </tr>

            `).join("")}

          </tbody>

        </table>

      </div>

    </div>
  `;
}


/* =========================================================
   CLASSES
   ========================================================= */

function renderClassesPage() {

  if (!hasPermission("classes")) {
    showAccessDenied();
    return;
  }

  contentPage.innerHTML = `
    <div class="page-header">
      <div>
        <h2>Classes</h2>
        <p>Select a class to view its student register.</p>
      </div>
    </div>
    <div class="dashboard-grid">
      ${(classRecords || []).map(classRecord => {
        const classStudents = (students || []).filter(student =>
          String(student.classId) === String(classRecord.id)
        );
        return `
          <button type="button" class="panel class-roster-card"
            data-open-class-roster="${escapeHTML(classRecord.id)}"
            style="text-align:left;cursor:pointer;width:100%;border:1px solid #e4eaf1">
            <h3>🏫 ${escapeHTML(classRecord.name)}</h3>
            <p>Students: <strong>${classStudents.length}</strong></p>
            <span class="text-button">View class list →</span>
          </button>
        `;
      }).join("") || '<div class="panel"><p>No classes are currently available to your account.</p></div>'}
    </div>
    <p class="muted">Only classes and student records made available to your account are displayed.</p>
  `;

  contentPage.querySelectorAll("[data-open-class-roster]").forEach(button => {
    button.addEventListener("click", () => {
      const selectedClass = (classRecords || []).find(item =>
        String(item.id) === String(button.dataset.openClassRoster)
      );
      if (!selectedClass) return;
      renderClassRoster(selectedClass);
    });
  });
}

async function renderClassRoster(classRecord) {
  if (!hasPermission("classes")) { showAccessDenied(); return; }

  // Fetch the selected register on demand; Supabase RLS remains authoritative.
  contentPage.innerHTML = '<div class="panel"><p>Loading class register…</p></div>';
  const { data: rosterData, error: rosterError } = await sb
    .from("students")
    .select("id, admission_no, full_name, class_id")
    .eq("class_id", classRecord.id)
    .order("full_name", { ascending: true });

  if (rosterError) {
    contentPage.innerHTML = '<div class="panel"><h3>Could not load this class list</h3><p>' +
      escapeHTML(rosterError.message) +
      '</p><button type="button" class="secondary-button" id="backToClasses">← All classes</button></div>';
    document.getElementById("backToClasses")?.addEventListener("click", renderClassesPage);
    return;
  }

  const roster = (rosterData || []).map(student => ({
    admission: student.admission_no || "",
    name: student.full_name || ""
  }));

  contentPage.innerHTML = `
    <section id="printableClassRegister" class="class-register-print-area">
      <header class="class-register-heading">
        <h2>KIRIMUNGE SENIOR SCHOOL</h2>
        <h3>CLASS STUDENT REGISTER</h3>
        <p><strong>Class:</strong> ${escapeHTML(classRecord.name)}
          <span><strong>Academic Year:</strong> __________________</span>
          <span><strong>Term:</strong> __________________</span>
        </p>
      </header>
      <div class="class-register-toolbar no-print">
        <div><h2>${escapeHTML(classRecord.name)} — Class List</h2><p>${roster.length} student(s) in this class.</p></div>
        <div class="class-register-actions">
          <button type="button" class="secondary-button" id="backToClasses">← All classes</button>
          <button type="button" class="primary-button" id="printClassRegister">Print class list</button>
        </div>
      </div>
      <div class="class-register-filters no-print">
        <label for="classRosterSearch">Search this class</label>
        <input id="classRosterSearch" type="search" placeholder="Search by student name or admission number">
        <p id="classRosterCount" class="muted"></p>
      </div>
      <div class="table-wrapper class-register-table-wrap">
        <table class="class-register-table">
          <thead><tr>
            <th>No.</th><th>Admission No.</th><th>Student Full Name</th><th>Gender</th>
            <th>Date of Birth</th><th>Parent / Guardian Name</th><th>Parent / Guardian Contact</th>
            <th>Residence</th><th>Signature / Remarks</th>
          </tr></thead>
          <tbody id="classRosterRows"></tbody>
        </table>
      </div>
      <footer class="class-register-footer">
        <span>Class Teacher: __________________________________</span>
        <span>Signature: __________________________</span><span>Date: __________________</span>
      </footer>
    </section>
  `;

  const search = document.getElementById("classRosterSearch");
  const rows = document.getElementById("classRosterRows");
  const count = document.getElementById("classRosterCount");
  const drawRoster = () => {
    const term = search.value.trim().toLowerCase();
    const visible = roster.filter(student =>
      String(student.name).toLowerCase().includes(term) ||
      String(student.admission).toLowerCase().includes(term)
    );
    rows.innerHTML = visible.map((student, index) => `
      <tr><td>${index + 1}</td><td>${escapeHTML(student.admission)}</td>
      <td>${escapeHTML(student.name)}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
    `).join("") || '<tr><td colspan="9">No students found in this class.</td></tr>';
    count.textContent = `${visible.length} of ${roster.length} students shown`;
  };
  search.addEventListener("input", drawRoster);
  drawRoster();
  document.getElementById("backToClasses").addEventListener("click", renderClassesPage);
  document.getElementById("printClassRegister").addEventListener("click", () => window.print());
}

function renderAttendancePage() {
  if (!hasPermission("attendance")) return showAccessDenied();
  const canMark = ["admin","teacher","class_teacher"].includes(currentUser.role);
  const today = new Date().toLocaleDateString("en-CA");
  const present = students.filter(st => attendanceRecords.some(r => r.studentId === st.id && r.date === today && r.status.toLowerCase() === "present")).length;
  const absent = students.filter(st => attendanceRecords.some(r => r.studentId === st.id && r.date === today && r.status.toLowerCase() === "absent")).length;
  const late = students.filter(st => attendanceRecords.some(r => r.studentId === st.id && r.date === today && r.status.toLowerCase() === "late")).length;
  contentPage.innerHTML = `
    <div class="page-header"><div><h2>Attendance Register</h2><p>${canMark ? "Mark and review daily attendance." : "Review attendance records for your linked child."}</p></div>${canMark ? '<button type="button" class="primary-button" id="exportAttendance">Download CSV</button>' : ""}</div>
    <div class="attendance-summary-grid"><div class="panel"><small>Present today</small><strong>${present}</strong></div><div class="panel"><small>Absent today</small><strong>${absent}</strong></div><div class="panel"><small>Late today</small><strong>${late}</strong></div><div class="panel"><small>Students in view</small><strong>${students.length}</strong></div></div>
    <div class="panel"><div class="attendance-filters">
      <label>Search student<input id="attendanceSearch" type="search" placeholder="Name or admission number"></label>
      <label>Date<input id="attendanceDate" type="date" value="${today}"></label>
      <label>Status<select id="attendanceStatusFilter"><option value="">All statuses</option><option>Present</option><option>Absent</option><option>Late</option><option>Not marked</option></select></label>
    </div><div class="table-wrapper"><table><thead><tr><th>Admission</th><th>Student</th><th>Class</th><th>Date</th><th>Status ${canMark ? "/ Mark" : ""}</th></tr></thead><tbody id="attendanceRows"></tbody></table></div><p id="attendanceCount" class="muted"></p></div>`;
  const search=document.getElementById("attendanceSearch"),date=document.getElementById("attendanceDate"),status=document.getElementById("attendanceStatusFilter"),tbody=document.getElementById("attendanceRows");
  const draw=()=>{
    const day=date.value||today,term=search.value.trim().toLowerCase(),wanted=status.value;
    const visible=students.map(st=>{const record=attendanceRecords.find(r=>r.studentId===st.id&&r.date===day);return {...st,status:record?.status||"Not marked",date:day};})
      .filter(r=>(!term||r.name.toLowerCase().includes(term)||r.admission.toLowerCase().includes(term))&&(!wanted||r.status===wanted));
    tbody.innerHTML=visible.map(r=>`<tr><td>${escapeHTML(r.admission)}</td><td>${escapeHTML(r.name)}</td><td>${escapeHTML(r.className)}</td><td>${escapeHTML(r.date)}</td><td>${canMark?`<select aria-label="Attendance for ${escapeHTML(r.name)}" data-attendance-admission="${escapeHTML(r.admission)}"><option value="">Not marked</option><option value="Present" ${r.status==="Present"?"selected":""}>Present</option><option value="Absent" ${r.status==="Absent"?"selected":""}>Absent</option><option value="Late" ${r.status==="Late"?"selected":""}>Late</option></select>`:escapeHTML(r.status)}</td></tr>`).join("")||'<tr><td colspan="5">No attendance records match these filters.</td></tr>';
    document.getElementById("attendanceCount").textContent=visible.length+" students shown";
    if(canMark)tbody.querySelectorAll("[data-attendance-admission]").forEach(el=>el.addEventListener("change",async()=>{if(el.value)await setAttendance(el.dataset.attendanceAdmission,el.value,day);}));
  };
  [search,date,status].forEach(el=>el.addEventListener("input",draw));draw();
  if(canMark)document.getElementById("exportAttendance").addEventListener("click",()=>{
    const day=date.value||today,header=["Admission","Student","Class","Date","Status"];
    const data=students.map(st=>{const r=attendanceRecords.find(x=>x.studentId===st.id&&x.date===day);return [st.admission,st.name,st.className,day,r?.status||"Not marked"];});
    const csv=[header,...data].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const link=document.createElement("a");link.href=url;link.download="Kirimunge-attendance-"+day+".csv";link.click();URL.revokeObjectURL(url);
  });
}
async function setAttendance(admission,status,dateOverride) {
  if(!hasPermission("attendance")||!["admin","teacher","class_teacher"].includes(currentUser.role)){alert("Only authorised school staff can mark attendance.");return;}
  if(!status)return;
  const student=students.find(item=>item.admission===admission);if(!student)return;
  const date=dateOverride||new Date().toLocaleDateString("en-CA");
  const {error}=await sb.from("student_attendance").upsert({student_id:student.id,class_id:student.classId,attendance_date:date,status:status.toLowerCase(),marked_by:currentUser.id},{onConflict:"student_id,attendance_date"});
  if(error){alert("Could not save attendance: "+error.message);return;}
  attendanceRecords=attendanceRecords.filter(r=>!(r.admission===admission&&r.date===date));
  attendanceRecords.push({admission,student:student.name,studentId:student.id,classId:student.classId,className:student.className,status,date});
  renderAttendancePage();
}


/* =========================================================
   TEACHER GRADE ENTRY
   ========================================================= */
async function renderGradeEntryPage() {
  if (!hasPermission("grade-entry")) return showAccessDenied();
  const isAdmin = currentUser.role === "admin";
  const isTeacher = currentUser.role === "teacher";
  let pairs=[];
  if(isAdmin){
    const {data:subjectOptions,error:subjectError}=await sb.from("subjects").select("id,name").order("name");
    if(subjectError){contentPage.innerHTML='<div class="panel"><p>Could not load subjects: '+escapeHTML(subjectError.message)+'</p></div>';return;}
    pairs=classRecords.flatMap(c=>(subjectOptions||[]).map(subject=>({classId:c.id,subjectId:subject.id,className:c.name,subjectName:subject.name})));
  }else if(isTeacher){
    pairs=[...new Map(teachingAssignments.filter(a=>a.teacher_id===currentUser.id).map(a=>[a.class_id+"|"+a.subject_id,{classId:a.class_id,subjectId:a.subject_id,className:a.classes?.name||"Class",subjectName:a.subjects?.name||"Subject"}])).values()];
  }
  if (!pairs.length) {
    contentPage.innerHTML='<div class="panel"><h3>No teaching assignments found</h3><p>No class and subject combinations are available for results entry. Ask the administrator to configure teacher assignments.</p></div>';
    return;
  }
  const terms=["Term 1","Term 2","Term 3"], assessments=["cat","exam","test","contest"];
  contentPage.innerHTML='<div class="page-header"><div><h2>Enter Marks</h2><p>Results can only be entered during the administrator-approved period. The server locks each register at its deadline.</p></div></div>'+
    '<div class="grade-entry-controls panel"><label>Term<select id="gradeTerm">'+terms.map(x=>'<option>'+x+'</option>').join("")+'</select></label>'+
    '<label>Academic year<input id="gradeYear" type="number" min="2000" max="2100" value="'+new Date().getFullYear()+'"></label>'+
    '<label>Assessment type<select id="gradeAssessment">'+assessments.map(x=>'<option value="'+x+'">'+x.toUpperCase()+'</option>').join("")+'</select></label>'+(isAdmin?'<label class="inline-check"><input id="gradeTestData" type="checkbox"> Mark saved scores as test data</label>':'')+'</div>'+
    (isAdmin?'<div class="panel"><h3>Set results-entry period</h3><p>Choose a class and subject, then set when teachers may enter or amend marks. After the closing time, missing marks remain X and the register locks.</p><div class="grade-entry-controls"><label>Class and subject<select id="windowPair">'+pairs.map((p,i)=>'<option value="'+i+'">'+escapeHTML(p.className+' · '+p.subjectName)+'</option>').join("")+'</select></label><label>Opens at<input id="windowOpens" type="datetime-local"></label><label>Closes at<input id="windowCloses" type="datetime-local"></label><button type="button" class="primary-button" id="saveResultWindow">Save entry period</button></div></div>':'')+
    '<div class="grade-assignment-grid">'+pairs.map(p=>'<button type="button" class="grade-assignment-card" data-grade-class="'+escapeHTML(p.classId)+'" data-grade-subject="'+escapeHTML(p.subjectId)+'"><strong>'+escapeHTML(p.className)+'</strong><span>'+escapeHTML(p.subjectName)+'</span><small>Open class register →</small></button>').join("")+'</div><div id="gradeRegister"></div>';
  const register=document.getElementById("gradeRegister");
  if(isAdmin) document.getElementById("saveResultWindow").addEventListener("click",async()=>{
    const pair=pairs[Number(document.getElementById("windowPair").value)];
    const opens=document.getElementById("windowOpens").value, closes=document.getElementById("windowCloses").value;
    const term=document.getElementById("gradeTerm").value, year=Number(document.getElementById("gradeYear").value), assessment=document.getElementById("gradeAssessment").value;
    if(!pair||!opens||!closes||new Date(closes)<=new Date(opens)){alert("Choose a valid opening and closing time.");return;}
    const button=document.getElementById("saveResultWindow");button.disabled=true;
    const {error}=await sb.from("result_entry_windows").upsert({class_id:pair.classId,subject_id:pair.subjectId,term,academic_year:year,assessment_type:assessment,opens_at:new Date(opens).toISOString(),closes_at:new Date(closes).toISOString(),created_by:currentUser.id},{onConflict:"class_id,subject_id,term,academic_year,assessment_type"});
    button.disabled=false;
    if(error){alert("Could not save entry period: "+error.message);return;}
    await loadResultEntryWindows();alert("Results-entry period saved.");register.innerHTML="";
  });
  async function openRegister(pair) {
    const term=document.getElementById("gradeTerm").value, year=Number(document.getElementById("gradeYear").value), assessment=document.getElementById("gradeAssessment").value;
    if(!term||!Number.isInteger(year)||year<2000||year>2100){alert("Enter a valid term and academic year.");return;}
    await loadResultEntryWindows();
    const windowRow=resultEntryWindows.find(w=>w.class_id===pair.classId&&w.subject_id===pair.subjectId&&w.term===term&&Number(w.academic_year)===year&&w.assessment_type===assessment);
    const now=Date.now(), opens=windowRow?new Date(windowRow.opens_at).getTime():0, closes=windowRow?new Date(windowRow.closes_at).getTime():0;
    const open=!!windowRow&&now>=opens&&now<closes;
    const enrolledIds=new Set(studentSubjectEnrollments.filter(x=>x.subject_id===pair.subjectId).map(x=>x.student_id));
    const roster=students.filter(s=>s.classId===pair.classId&&enrolledIds.has(s.id)).sort((a,b)=>a.name.localeCompare(b.name));
    if(!roster.length){register.innerHTML='<div class="panel"><p>No students are currently listed in this class.</p></div>';return;}
    const existing=results.filter(r=>r.classId===pair.classId&&r.subjectId===pair.subjectId&&r.term===term&&Number(r.year)===year&&r.assessmentType===assessment);
    const oldByStudent=new Map(existing.map(r=>[r.studentId,r]));
    const windowLabel=!windowRow?"No entry period scheduled":now<opens?"Opens "+new Date(opens).toLocaleString():now>=closes?"Locked · closed "+new Date(closes).toLocaleString():"Open until "+new Date(closes).toLocaleString();
    register.innerHTML='<section class="panel grade-register-panel"><div class="grade-register-heading"><div><h3>'+escapeHTML(pair.className)+' · '+escapeHTML(pair.subjectName)+'</h3><p>'+escapeHTML(term)+' · '+year+' · '+escapeHTML(assessment.toUpperCase())+'</p><p><strong>Entry status:</strong> '+escapeHTML(windowLabel)+'</p></div><span>'+roster.length+' students</span></div>'+
      '<div class="table-wrapper"><table class="grade-register-table"><thead><tr><th>No.</th><th>Admission No.</th><th>Student name</th><th>Marks (0–100)</th><th>Teacher comment</th><th>Status</th></tr></thead><tbody>'+
      roster.map((student,i)=>{const old=oldByStudent.get(student.id);return '<tr><td>'+(i+1)+'</td><td>'+escapeHTML(student.admission)+'</td><td>'+escapeHTML(student.name)+'</td><td><input class="grade-mark-input" type="number" min="0" max="100" step="0.1" inputmode="decimal" data-grade-student="'+escapeHTML(student.id)+'" value="'+(old?escapeHTML(old.marks):'')+'" placeholder="—" '+(!open?'disabled':'')+'></td><td><input type="text" maxlength="500" data-grade-comment="'+escapeHTML(student.id)+'" value="'+escapeHTML(old?.teacherComment||"")+'" placeholder="Optional comment" '+(!open?'disabled':'')+'></td><td>'+(old?'Entered':(windowRow&&now>=closes?'X · Not entered':'Pending'))+'</td></tr>';}).join("")+
      '</tbody></table></div><div class="grade-register-actions"><span>Blank marks are shown as X after the entry deadline.</span><button type="button" class="primary-button" id="saveGradeRegister" '+(!open?'disabled':'')+'>Save marks</button></div></section>';
    if(!open)return;
    document.getElementById("saveGradeRegister").addEventListener("click",async event=>{
      const button=event.currentTarget, currentTerm=document.getElementById("gradeTerm").value, currentYear=Number(document.getElementById("gradeYear").value), currentAssessment=document.getElementById("gradeAssessment").value;
      const payload=[];
      for(const student of roster){
        const input=register.querySelector('[data-grade-student="'+student.id+'"]'), comment=register.querySelector('[data-grade-comment="'+student.id+'"]')?.value.trim()||"", raw=input?.value.trim()||"";
        if(raw==="")continue;
        const score=Number(raw);
        if(!Number.isFinite(score)||score<0||score>100){alert("Marks must be between 0 and 100. Check "+student.name+".");input?.focus();return;}
        payload.push({student_id:student.id,subject_id:pair.subjectId,term:currentTerm,academic_year:currentYear,assessment_type:currentAssessment,score,teacher_comment:comment||generatedSubjectRemark(score,isCbeClass(student)),recorded_by:currentUser.id,is_test_data:isAdmin&&document.getElementById("gradeTestData")?.checked===true});
      }
      if(!payload.length){alert("Enter at least one mark before saving.");return;}
      button.disabled=true;button.textContent="Saving…";
      const {error}=await sb.from("results").upsert(payload,{onConflict:"student_id,subject_id,term,academic_year,assessment_type"});
      if(error){alert("Could not save marks: "+error.message);button.disabled=false;button.textContent="Save marks";return;}
      const {data:allResults,error:refreshError}=await sb.from("results").select("score,term,academic_year,assessment_type,teacher_comment,is_test_data,student_id,subject_id,students(id,admission_no,full_name,class_id,classes(name,grade,stream)),subjects(name)");
      if(!refreshError)results=(allResults||[]).map(r=>({studentId:r.student_id,classId:r.students?.class_id||null,admission:r.students?.admission_no||"",student:r.students?.full_name||"Student",className:r.students?.classes?.name||"Class",classGrade:r.students?.classes?.grade||null,stream:r.students?.classes?.stream||"",subject:r.subjects?.name||"Subject",subjectId:r.subject_id,term:r.term||"",year:r.academic_year||"",assessmentType:r.assessment_type||"exam",teacherComment:r.teacher_comment||"",isTestData:r.is_test_data===true,marks:Number(r.score),grade:letterGrade(Number(r.score),r.students?.classes||{})}));
      if(!refreshError)meritSourceResults=results.slice();
      alert("Saved "+payload.length+" student mark record(s).");
      await openRegister(pair);
    });
  }
  contentPage.querySelectorAll("[data-grade-class]").forEach(button=>button.addEventListener("click",()=>{
    const pair=pairs.find(p=>p.classId===button.dataset.gradeClass&&p.subjectId===button.dataset.gradeSubject);
    if(pair)void openRegister(pair);
  }));
  ["gradeTerm","gradeYear","gradeAssessment"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{register.innerHTML="";}));
}

/* =========================================================
   RESULTS
   ========================================================= */

function renderResultsPage() {
  if (!hasPermission("results")) return showAccessDenied();
  const terms = [...new Set([...results.map(r => r.term), ...resultEntryWindows.map(w => w.term)].filter(Boolean))];
  const years = [...new Set([...results.map(r => String(r.year)), ...resultEntryWindows.map(w => String(w.academic_year))].filter(Boolean))];
  const availableStudents = students.filter(s => results.some(r => r.studentId === s.id) || resultEntryWindows.some(w => w.class_id === s.classId) || studentSubjectEnrollments.some(e => e.student_id === s.id));
  const visibleStudents = currentUser.role === "student" ? availableStudents.filter(s => s.id === currentUser.studentId) : availableStudents;
  const initialStudentId = currentUser.role === "student" ? (currentUser.studentId || "") : (visibleStudents[0]?.id || "");
  const canManageSubjects = ["admin","class_teacher"].includes(currentUser.role);
  contentPage.innerHTML = '<div class="page-header results-heading"><div><h2>Academic Report Cards</h2><p>Individual student performance reports, ready to print or save as PDF.</p></div><button class="primary-button" onclick="window.print()">Print / Save PDF</button></div>' + (currentUser.role === "admin" ? '<section class="panel" id="testResultsCleanup"><h3>Testing tools</h3><p>Remove temporary exam marks, test-only subject registrations/windows and temporary KCPE baseline scores. Genuine school results, genuine KCPE entries and student records are kept.</p><button type="button" class="danger-button" id="clearTestResults">Clear all test data</button><span id="testResultsCount" aria-live="polite"></span></section>' : '') +
    (canManageSubjects ? '<section class="panel subject-registration-panel"><h3>Student subject registration · 8-4-4</h3><p>Register only the subjects each student is taking. Subjects not selected remain blank and do not count toward the mean grade.</p><label>Student<select id="subjectRegistrationStudent">'+visibleStudents.map(s=>'<option value="'+escapeHTML(s.id)+'">'+escapeHTML(s.admission+' · '+s.name+' · '+s.className)+'</option>').join("")+'</select></label><div id="subjectRegistrationChecks">Loading subjects…</div></section>' : '') +
    '<div class="panel report-controls">' +
    ((currentUser.role !== "student") ? '<label>Student<select id="reportStudent">' + visibleStudents.map(s=>'<option value="' + escapeHTML(s.id) + '">' + escapeHTML(s.admission + " - " + s.name) + '</option>').join("") + '</select></label>' : '') +
    '<label>Term<select id="reportTerm">' + terms.map(t=>'<option value="' + escapeHTML(t) + '">' + escapeHTML(t) + '</option>').join("") + '</select></label>' +
    '<label>Academic year<select id="reportYear">' + years.map(y=>'<option value="' + escapeHTML(y) + '">' + escapeHTML(y) + '</option>').join("") + '</select></label></div><div id="reportCardOutput"></div>';

  if (["admin","class_teacher"].includes(currentUser.role)) {
    const accessibleForm4Ids=assignedClassIds();
    const meritClasses=[...meritSourceClasses].filter(c=>/^Form\s*4\b/i.test(c.name||"")&&(currentUser.role==="admin"||accessibleForm4Ids.has(String(c.id)))).sort((a,b)=>a.name.localeCompare(b.name));
    const meritHost=document.createElement("section");
    meritHost.className="panel results-merit-panel";
    meritHost.id="resultsMeritList";
    meritHost.innerHTML='<div class="results-merit-heading"><div><h3>Form Four Class Merit List & Value-Added Progress</h3><p>Automatically recalculated from submitted results across all Form 4 streams. No manual generation is required.</p></div><div class="results-merit-actions"><button type="button" class="secondary-button" id="downloadMeritCsv">Download CSV</button><button type="button" class="secondary-button" id="downloadMeritExcel">Download Excel</button><button type="button" class="secondary-button" id="printMeritList">Print / Save PDF</button></div></div><p id="meritDownloadStatus" class="muted" role="status" aria-live="polite"></p>'+
      '<div class="results-merit-filters"><label>Class group<select id="meritClass"><option value="__all_form4__">All Form 4 Classes (Combined)</option>'+meritClasses.map(c=>'<option value="'+escapeHTML(c.id)+'">'+escapeHTML(c.name)+'</option>').join("")+'</select></label>'+
      '<label>Term<select id="meritTerm">'+terms.map(t=>'<option value="'+escapeHTML(t)+'">'+escapeHTML(t)+'</option>').join("")+'</select></label>'+
      '<label>Academic year<select id="meritYear">'+years.map(y=>'<option value="'+escapeHTML(y)+'">'+escapeHTML(y)+'</option>').join("")+'</select></label></div>'+
      '<div id="meritListOutput" aria-live="polite"></div>';
    const cleanup=document.getElementById("testResultsCleanup");
    if(cleanup)cleanup.insertAdjacentElement("afterend",meritHost);else contentPage.prepend(meritHost);
    const allForm4Ids=new Set(meritClasses.map(c=>String(c.id)));
    if(currentUser.role==="admin"){
      const baselinePanel=document.createElement("section");
      baselinePanel.className="panel kcpe-baseline-panel";
      baselinePanel.innerHTML='<h3>KCPE Entry Baselines</h3><p>Enter each Form 4 student’s KCPE aggregate (0–500). Temporary test scores are marked and removed by Clear all test data; entering a verified score replaces the temporary value.</p><div class="kcpe-baseline-form"><label>Student<select id="kcpeBaselineStudent">'+meritSourceStudents.filter(st=>allForm4Ids.has(String(st.classId))).sort((a,b)=>a.name.localeCompare(b.name)).map(st=>'<option value="'+escapeHTML(st.id)+'">'+escapeHTML(st.admission+' · '+st.name+' · '+st.className)+'</option>').join("")+'</select></label><label>KCPE marks (out of 500)<input id="kcpeBaselineScore" type="number" min="0" max="500" step="0.01" placeholder="e.g. 401"></label><button type="button" class="primary-button" id="saveKcpeBaseline">Save KCPE baseline</button></div><p id="kcpeBaselineStatus" aria-live="polite"></p>';
      meritHost.insertAdjacentElement("beforebegin",baselinePanel);
      const baselineStudent=document.getElementById("kcpeBaselineStudent"),baselineScore=document.getElementById("kcpeBaselineScore");
      const loadBaseline=()=>{const st=meritSourceStudents.find(x=>x.id===baselineStudent.value);baselineScore.value=st?.kcpeScore??"";};
      baselineStudent?.addEventListener("change",loadBaseline);loadBaseline();
      document.getElementById("saveKcpeBaseline")?.addEventListener("click",async()=>{
        const studentId=baselineStudent.value,raw=baselineScore.value.trim(),score=Number(raw),status=document.getElementById("kcpeBaselineStatus");
        if(!studentId){status.textContent="Select a Form 4 student.";return;}
        if(raw===""||!Number.isFinite(score)||score<0||score>500){status.textContent="Enter a valid KCPE score from 0 to 500.";return;}
        const button=document.getElementById("saveKcpeBaseline");button.disabled=true;button.textContent="Saving…";
        const {error}=await sb.from("students").update({kcpe_score:score,kcpe_is_test_data:false}).eq("id",studentId);
        button.disabled=false;button.textContent="Save KCPE baseline";
        if(error){status.textContent="Could not save baseline: "+error.message;return;}
        const student=meritSourceStudents.find(x=>x.id===studentId);if(student){student.kcpeScore=score;student.kcpeIsTestData=false;}
        status.textContent="KCPE baseline saved. Merit list and VAP have been recalculated.";
        drawMeritList();
      });
    }

    const meritValue=id=>document.getElementById(id)?.value||"";
    const sourceStudents=meritSourceStudents.slice();
    const sourceResults=meritSourceResults.slice();
    const sourceEnrollments=meritSourceEnrollments.slice();
    const isAllForm4=id=>id==="__all_form4__";
    const subjectGroups=[
      {title:"GROUP I: COMPULSORY",key:"compulsory",match:n=>/^(english|kiswahili|mathematics|core mathematics|essential mathematics|kenya sign language)$/.test(n)},
      {title:"GROUP II: SCIENCES",key:"science",match:n=>/(biology|chemistry|physics)$/.test(n)},
      {title:"GROUP III: HUMANITIES",key:"humanities",match:n=>/(history|geography|christian religious education|cre|islamic religious education|ire|hindu religious education|hre)$/.test(n)},
      {title:"GROUP IV/V: APPLIED",key:"applied",match:n=>/(agriculture|business studies|computer studies|computer science|home science|art and design|aviation|woodwork|metalwork|building construction|power mechanics|electricity|drawing and design)$/.test(n)}
    ];
    const getEntries=()=>{
      const classId=meritValue("meritClass"),term=meritValue("meritTerm"),year=meritValue("meritYear");
      const selectedClasses=isAllForm4(classId)?meritClasses.filter(c=>allForm4Ids.has(String(c.id))):meritClasses.filter(c=>String(c.id)===String(classId));
      const selectedIds=new Set(selectedClasses.map(c=>String(c.id)));
      const entries=sourceStudents.filter(s=>selectedIds.has(String(s.classId))).map(student=>{
        const registered=new Set(sourceEnrollments.filter(e=>e.student_id===student.id).map(e=>e.subject_id));
        let rows=sourceResults.filter(r=>r.studentId===student.id&&selectedIds.has(String(r.classId))&&r.term===term&&String(r.year)===year&&Number.isFinite(r.marks));
        rows=rows.filter(r=>registered.size===0||registered.has(r.subjectId));
        const subjectMarks=new Map();
        rows.forEach(r=>{const values=subjectMarks.get(r.subjectId)||[];values.push(r.marks);subjectMarks.set(r.subjectId,values);});
        const averages=[...subjectMarks.entries()].map(([id,values])=>({id,mark:values.reduce((a,b)=>a+b,0)/values.length,name:(subjectCatalog.find(x=>x.id===id)?.name||"").trim(),normalized:(subjectCatalog.find(x=>x.id===id)?.name||"").trim().toLowerCase()}));
        const subjectCells={};
        averages.forEach(x=>{subjectCells[x.id]={mark:x.mark,grade:kcseSubjectGrade(x.mark),name:x.name};});
        const selected=kcseBestSeven(averages.map(x=>({id:x.id,name:x.normalized,mark:x.mark,points:KCSE_GRADE_POINTS[kcseSubjectGrade(x.mark)]||0})));
        const complete=selected?.selected?.length===7;
        const points=complete?selected.aggregatePoints:null;
        const totalMarks=complete?selected.selected.reduce((n,x)=>n+x.mark,0):null;
        const mean=complete?totalMarks/7:null;
        return {student,className:student.className||"Form 4",stream:student.stream||student.className?.replace(/^Form\s*4\s*/i,"")||"",mean,totalMarks,grade:complete?kcseMeanGrade(points/7):"X",points,meanPoints:complete?points/7:null,subjects:averages.length,subjectCells,test:rows.some(r=>r.isTestData)};
      }).filter(Boolean).sort((a,b)=>(b.mean??-1)-(a.mean??-1)||(b.points??-1)-(a.points??-1)||String(a.student?.name||"").localeCompare(String(b.student?.name||"")));
      const usedSubjectIds=[...new Set(entries.flatMap(e=>Object.keys(e.subjectCells)))];
      const subjects=usedSubjectIds.map(id=>({id,name:subjectCatalog.find(x=>x.id===id)?.name||"Subject"})).sort((a,b)=>{
        const an=a.name.trim().toLowerCase(),bn=b.name.trim().toLowerCase();
        const ag=subjectGroups.findIndex(g=>g.match(an)),bg=subjectGroups.findIndex(g=>g.match(bn));
        return (ag<0?4:ag)-(bg<0?4:bg)||an.localeCompare(bn);
      });
      return {entries,selectedClasses,term,year,subjects};
    };
    const rankEntries=entries=>{
      let previousMean=null,previousPoints=null,rank=0;
      return entries.map((entry,index)=>{
        const tied=entry.mean!==null&&previousMean!==null&&Math.abs(entry.mean-previousMean)<0.0001&&entry.points===previousPoints;
        if(!tied)rank=index+1;
        previousMean=entry.mean;previousPoints=entry.points;
        return {...entry,position:entry.mean===null?"—":rank};
      });
    };
    const subjectGroupFor=name=>subjectGroups.find(g=>g.match(String(name||"").trim().toLowerCase()))?.key||"applied";
    const csvQuote=value=>'"'+String(value??"").replace(/"/g,'""')+'"';
    const drawMeritList=()=>{
      const host=document.getElementById("meritListOutput");
      if(!host)return;
      const {entries,selectedClasses,term,year,subjects}=getEntries();
      if(!selectedClasses.length){host.innerHTML='<p class="empty-state">No Form 4 classes are available to this account.</p>';return;}
      if(!term||!year){host.innerHTML='<p class="empty-state">Select a term and academic year.</p>';return;}
      if(!entries.length){host.innerHTML='<p class="empty-state">No Form 4 results found for this term and academic year.</p>';return;}
      const ranked=rankEntries(entries);
      const completed=ranked.filter(e=>e.mean!==null);
      const classMean=completed.length?completed.reduce((n,e)=>n+e.mean,0)/completed.length:null;
      const meanPoints=completed.length?completed.reduce((n,e)=>n+e.meanPoints,0)/completed.length:null;
      const classGrade=meanPoints===null?"—":kcseMeanGrade(meanPoints);
      const directEntry=completed.filter(e=>e.grade==="A"||e.grade==="A-"||e.grade==="B+"||e.grade==="B"||e.grade==="B-"||e.grade==="C+").length;
      const baselineEntries=completed.filter(e=>e.student.kcpeScore!==null&&e.student.kcpeScore!==undefined);
      const classMeanKcpe=baselineEntries.length?baselineEntries.reduce((n,e)=>n+Number(e.student.kcpeScore),0)/baselineEntries.length:null;
      const classMeanVap=baselineEntries.length?baselineEntries.reduce((n,e)=>n+(e.meanPoints-(Number(e.student.kcpeScore)/500*12)),0)/baselineEntries.length:null;
      const totalCells=subjects.map(sub=>'<th>'+escapeHTML(sub.name.toUpperCase())+'</th>').join("");
      const groups=subjectGroups.map(group=>{
        const count=subjects.filter(sub=>subjectGroupFor(sub.name)===group.key).length;
        return count?'<th colspan="'+count+'">'+group.title+'</th>':"";
      }).join("");
      const overallCount=6;
      const rowsHtml=ranked.map(entry=>{
        const cells=subjects.map(sub=>{
          const cell=entry.subjectCells[sub.id];
          return '<td class="merit-subject-cell">'+(cell?escapeHTML(String(Math.round(cell.mark))+" "+cell.grade):"—")+'</td>';
        }).join("");
        const kcpe=entry.student.kcpeScore;
        const vap=kcpe===null||kcpe===undefined||entry.meanPoints===null?"—":(entry.meanPoints-(kcpe/500*12)).toFixed(2);
        return '<tr'+(entry.test?' class="merit-test-row"':"")+'><td>'+entry.position+'</td><td>'+escapeHTML(entry.student.admission)+'</td><td>'+escapeHTML(entry.student.name)+'</td><td>'+escapeHTML(entry.stream)+'</td><td>'+(kcpe===null||kcpe===undefined?"—":Number(kcpe).toFixed(0))+'</td>'+cells+
          '<td>'+(entry.totalMarks===null?"—":Math.round(entry.totalMarks))+'</td><td>'+(entry.mean===null?"X":entry.mean.toFixed(1)+"%")+'</td><td>'+(entry.points===null?"—":entry.points)+'</td><td>'+(entry.meanPoints===null?"—":entry.meanPoints.toFixed(2))+'</td><td><strong>'+escapeHTML(entry.grade)+'</strong></td><td>'+vap+'</td></tr>';
      }).join("");
      const groupHeader='<tr><th colspan="4">CANDIDATE INFO</th><th colspan="1">BASELINE</th>'+groups+'<th colspan="'+overallCount+'">OVERALL RESULTS &amp; VAP</th></tr>';
      const combined=isAllForm4(meritValue("meritClass"));
      const summary='<div class="merit-summary-grid">'+
        '<div><span>TOTAL CANDIDATES</span><strong>'+ranked.length+'</strong><small>Students</small></div>'+
        '<div><span>CLASS MEAN SCORE (7 SUBJ)</span><strong>'+(classMean===null?"—":classMean.toFixed(1)+"%")+'</strong></div>'+
        '<div><span>CLASS MEAN POINTS / GRADE</span><strong>'+(meanPoints===null?"—":meanPoints.toFixed(2)+" ("+classGrade+")")+'</strong></div>'+
        '<div><span>MEAN KCPE ENTRY (/500)</span><strong>'+(classMeanKcpe===null?"Not recorded":classMeanKcpe.toFixed(1))+'</strong></div>'+
        '<div><span>CLASS MEAN VAP</span><strong>'+(classMeanVap===null?"Not available":(classMeanVap>0?"+":"")+classMeanVap.toFixed(2))+'</strong></div>'+
        '<div><span>UNIVERSITY DIRECT ENTRY (C+)</span><strong>'+directEntry+' / '+ranked.length+'</strong></div></div>';
      host.innerHTML='<div class="merit-print-title"><img class="merit-school-logo" src="/assets/kirimunge-school-logo.jpg" alt="Kirimunge Mixed Day Secondary School crest"><h2>KIRIMUNGE SENIOR SCHOOL</h2><h3>FORM FOUR END-OF-TERM CLASS MERIT LIST &amp; VALUE-ADDED PROGRESS (VAP)</h3><p>'+escapeHTML(term)+' · '+escapeHTML(year)+' · KNEC 7-Subject Grading System (Max 84 Points)</p></div>'+
        summary+
        '<div class="results-merit-meta"><strong>'+(combined?'ALL FORM 4 CLASSES — COMBINED':escapeHTML(selectedClasses[0].name))+'</strong><span>'+ranked.length+' candidates · '+completed.length+' ranked with 7 subjects</span></div>'+
        '<div class="table-wrapper merit-wide-table-wrap"><table class="results-merit-table merit-reference-table"><thead>'+groupHeader+'<tr><th>Pos</th><th>Adm</th><th>Student Name</th><th>Stream</th><th>KCPE</th>'+totalCells+'<th>Tot Mk</th><th>Avg %</th><th>Tot Pts</th><th>Mn Pts</th><th>Grade</th><th>VAP</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>'+
        '<p class="results-merit-note">Positions are ranked across the selected Form 4 streams. Ties on mean score and total points share a position. VAP = KCSE mean points (out of 12) minus the KCPE baseline converted to the same scale (KCPE ÷ 500 × 12). KCPE/VAP remain blank until a verified baseline is entered. Students with fewer than seven registered subjects are shown as X and are not assigned a numeric position.</p>';
    };
    const buildMeritExportRows=()=>{
      const {entries,term,year,subjects}=getEntries();
      const ranked=rankEntries(entries);
      const headers=["Position","Admission No.","Student Name","Stream","KCPE Baseline",...subjects.map(x=>x.name+" Mark/Grade"),"Total Marks","Average %","Total Points","Mean Points","Mean Grade","VAP","Term","Academic Year","Record Type"];
      const rows=ranked.map(entry=>{
        const kcpe=entry.student.kcpeScore;
        const vap=kcpe===null||kcpe===undefined||entry.meanPoints===null?"":(entry.meanPoints-(Number(kcpe)/500*12)).toFixed(2);
        return [entry.position,entry.student.admission,entry.student.name,entry.stream,kcpe??"",...subjects.map(sub=>{const c=entry.subjectCells[sub.id];return c?Math.round(c.mark)+" "+c.grade:"";}),entry.totalMarks===null?"":Math.round(entry.totalMarks),entry.mean===null?"":entry.mean.toFixed(2),entry.points??"",entry.meanPoints===null?"":entry.meanPoints.toFixed(2),entry.grade,vap,term,year,entry.test?"TEST":"Official"];
      });
      return {headers,rows,term,year};
    };
    const publishMeritDownload=async(blob,fileName,format)=>{
      const status=document.getElementById("meritDownloadStatus");
      if(!status){alert("The download area is unavailable. Please reload the Results page and try again.");return;}
      status.replaceChildren();
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");
      link.href=url;
      link.download=fileName;
      link.className="merit-download-fallback";
      link.textContent="Download "+format+" file";
      link.setAttribute("aria-label","Download merit list "+format);
      link.setAttribute("rel","noopener");
      status.append("Your "+format+" merit list is ready. ");
      status.appendChild(link);
      status.scrollIntoView({behavior:"smooth",block:"nearest"});
      const file=typeof File==="function"?new File([blob],fileName,{type:blob.type,lastModified:Date.now()}):null;
      if(file&&navigator.share&&navigator.canShare){
        try{
          if(navigator.canShare({files:[file]})){
            status.insertBefore(document.createTextNode("Choose Save to device or a spreadsheet app in the Android share panel. "),link);
            await navigator.share({files:[file],title:"Kirimunge Form Four Merit List",text:"Form Four merit list"});
            status.insertBefore(document.createTextNode("File shared successfully. "),link);
          }
        }catch(error){
          if(error?.name!=="AbortError")status.insertBefore(document.createTextNode("Use the download link below. "),link);
        }
      }
      window.setTimeout(()=>URL.revokeObjectURL(url),10*60*1000);
    };
    const meritFileLabel=()=>{
      const term=meritValue("meritTerm"),year=meritValue("meritYear");
      const label=isAllForm4(meritValue("meritClass"))?"All-Form-4":"Form-4";
      return "Merit-List-"+label+"-"+String(term).replace(/[^a-z0-9_-]/gi,"-")+"-"+String(year).replace(/[^a-z0-9_-]/gi,"-");
    };
    const handleMeritExport=async(format,button)=>{
      const status=meritHost.querySelector("#meritDownloadStatus");
      const original=button.textContent;
      button.disabled=true;
      button.textContent="Preparing "+format+"…";
      if(status)status.textContent="Preparing your "+format+" merit list…";
      try{
        const {headers,rows}=buildMeritExportRows();
        if(!rows.length)throw new Error("No Form 4 results exist for the selected term and academic year.");
        let blob,fileName;
        if(format==="CSV"){
          const csv=[headers,...rows].map(row=>row.map(csvQuote).join(",")).join("\r\n");
          blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
          fileName=meritFileLabel()+".csv";
        }else{
          const cell=value=>"<td>"+escapeHTML(String(value??""))+"</td>";
          const table='<html><head><meta charset="utf-8"><title>Form Four Merit List</title></head><body><h2>Kirimunge Senior School — Form Four Merit List</h2><table border="1"><thead><tr>'+headers.map(x=>"<th>"+escapeHTML(x)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(row=>"<tr>"+row.map(cell).join("")+"</tr>").join("")+"</tbody></table></body></html>";
          blob=new Blob(["\uFEFF"+table],{type:"application/vnd.ms-excel;charset=utf-8;"});
          fileName=meritFileLabel()+".xls";
        }
        const url=URL.createObjectURL(blob);
        const link=document.createElement("a");
        link.href=url;
        link.download=fileName;
        link.className="merit-download-fallback";
        link.textContent="Tap here to save "+format;
        link.setAttribute("aria-label","Tap here to save merit list "+format);
        link.style.display="inline-block";
        if(status){
          status.replaceChildren(document.createTextNode("Your file is ready. If it does not save automatically, "));
          status.appendChild(link);
          status.scrollIntoView({behavior:"smooth",block:"nearest"});
        }
        // Trigger while still inside the original user click gesture.
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(()=>URL.revokeObjectURL(url),10*60*1000);
        if(status)status.insertAdjacentText("beforeend"," Check your Downloads folder.");
      }catch(error){
        console.error("Merit list export failed:",error);
        if(status)status.textContent="Could not create the merit list: "+(error?.message||"Unknown error. Please try again.");
        else alert("Could not create the merit list: "+(error?.message||"Please try again."));
      }finally{
        button.disabled=false;
        button.textContent=original;
      }
    };
    const csvDownloadButton=meritHost.querySelector("#downloadMeritCsv");
    const excelDownloadButton=meritHost.querySelector("#downloadMeritExcel");
    csvDownloadButton?.addEventListener("click",event=>{
      event.preventDefault();
      handleMeritExport("CSV",csvDownloadButton);
    });
    excelDownloadButton?.addEventListener("click",event=>{
      event.preventDefault();
      handleMeritExport("Excel",excelDownloadButton);
    });
    document.getElementById("printMeritList")?.addEventListener("click",()=>{document.body.classList.add("print-merit-list");window.print();});
    window.addEventListener("afterprint",()=>document.body.classList.remove("print-merit-list"));
    ["meritClass","meritTerm","meritYear"].forEach(id=>document.getElementById(id)?.addEventListener("change",drawMeritList));
    document.getElementById("printMeritList")?.addEventListener("click",()=>{document.body.classList.add("print-merit-list");window.print();});
    window.addEventListener("afterprint",()=>document.body.classList.remove("print-merit-list"));
    drawMeritList();
  }

  if (currentUser.role === "admin") {
    const clearButton=document.getElementById("clearTestResults");
    const countLabel=document.getElementById("testResultsCount");
    sb.from("results").select("id",{count:"exact",head:true}).eq("is_test_data",true).then(async({count,error})=>{
      const [registrations,windows]=await Promise.all([
        sb.from("student_subjects").select("id",{count:"exact",head:true}).eq("is_test_data",true),
        sb.from("result_entry_windows").select("id",{count:"exact",head:true}).eq("is_test_data",true)
      ]);
      const kcpe=await sb.from("students").select("id",{count:"exact",head:true}).eq("kcpe_is_test_data",true);
      if(countLabel)countLabel.textContent=error||registrations.error||windows.error||kcpe.error?" Test-data count unavailable.":" "+(count||0)+" test result(s), "+(registrations.count||0)+" test subject registration(s), "+(windows.count||0)+" test entry window(s), and "+(kcpe.count||0)+" temporary KCPE score(s) stored.";
    });
    clearButton?.addEventListener("click",async()=>{
      const confirmation=prompt('This permanently deletes test-marked exam results, test-only subject registrations/windows, and temporary KCPE scores. Genuine records are preserved. Type DELETE TEST RESULTS to continue.');
      if(confirmation!=="DELETE TEST RESULTS")return;
      clearButton.disabled=true;clearButton.textContent="Clearing…";
      const {data:resultsDeleted,error:resultsError}=await sb.from("results").delete().eq("is_test_data",true).select("id");
      if(resultsError){alert("Could not clear test results: "+resultsError.message);clearButton.disabled=false;clearButton.textContent="Clear all test data";return;}
      const registrations=await sb.from("student_subjects").delete().eq("is_test_data",true).select("id");
      if(registrations.error){alert("Test results were cleared, but test subject registrations could not be cleared: "+registrations.error.message);clearButton.disabled=false;clearButton.textContent="Clear all test data";return;}
      const windows=await sb.from("result_entry_windows").delete().eq("is_test_data",true).select("id");
      if(windows.error){alert("Test results and registrations were cleared, but test entry windows could not be cleared: "+windows.error.message);clearButton.disabled=false;clearButton.textContent="Clear all test data";return;}
      const kcpe=await sb.from("students").update({kcpe_score:null,kcpe_is_test_data:false}).eq("kcpe_is_test_data",true).select("id");
      if(kcpe.error){alert("Exam test data was cleared, but temporary KCPE scores could not be cleared: "+kcpe.error.message);clearButton.disabled=false;clearButton.textContent="Clear all test data";return;}
      alert("Deleted "+(resultsDeleted||[]).length+" test result(s), "+(registrations.data||[]).length+" test subject registration(s), "+(windows.data||[]).length+" test entry window(s), and "+(kcpe.data||[]).length+" temporary KCPE score(s). Genuine records were not touched.");
      setTimeout(() => window.location.reload(), 2500);
    });
  }
  const value = id => document.getElementById(id)?.value || "";
  async function loadSubjectRegistrationUI() {
    if (!canManageSubjects) return;
    const host=document.getElementById("subjectRegistrationChecks");
    const studentSelect=document.getElementById("subjectRegistrationStudent");
    if(!host||!studentSelect)return;
    const {data:subjectsData,error}=await sb.from("subjects").select("id,name").order("name");
    if(error){host.textContent="Could not load subjects: "+error.message;return;}
    const drawChecks=()=>{
      const sid=studentSelect.value;
      const enrolled=new Set(studentSubjectEnrollments.filter(x=>x.student_id===sid).map(x=>x.subject_id));
      host.innerHTML='<div class="subject-registration-grid">'+(subjectsData||[]).map(s=>'<label><input type="checkbox" data-enrol-subject="'+escapeHTML(s.id)+'" '+(enrolled.has(s.id)?"checked":"")+'><span>'+escapeHTML(s.name)+'</span></label>').join("")+'</div><button type="button" class="primary-button" id="saveStudentSubjects">Save subject registration</button>';
      document.getElementById("saveStudentSubjects")?.addEventListener("click",async event=>{
        const button=event.currentTarget;
        const selected=new Set([...host.querySelectorAll("[data-enrol-subject]:checked")].map(x=>x.dataset.enrolSubject));
        const current=new Set(studentSubjectEnrollments.filter(x=>x.student_id===sid).map(x=>x.subject_id));
        const additions=[...selected].filter(id=>!current.has(id));
        const removals=[...current].filter(id=>!selected.has(id));
        button.disabled=true;button.textContent="Saving…";
        for(const subjectId of removals){
          const {error:deleteError}=await sb.from("student_subjects").delete().eq("student_id",sid).eq("subject_id",subjectId);
          if(deleteError){alert("Could not remove a subject: "+deleteError.message);button.disabled=false;button.textContent="Save subject registration";return;}
        }
        if(additions.length){
          const {error:insertError}=await sb.from("student_subjects").insert(additions.map(subject_id=>({student_id:sid,subject_id,created_by:currentUser.id})));
          if(insertError){alert("Could not add subjects: "+insertError.message);button.disabled=false;button.textContent="Save subject registration";return;}
        }
        const {data:refreshed,error:refreshError}=await sb.from("student_subjects").select("student_id,subject_id");
        if(refreshError){alert("Saved, but subject registration could not refresh: "+refreshError.message);button.disabled=false;return;}
        studentSubjectEnrollments=refreshed||[];
        alert("Student subject registration saved.");
        drawChecks();
      });
    };
    studentSelect.addEventListener("change",drawChecks);
    drawChecks();
  }
  void loadSubjectRegistrationUI();
  const draw = async () => {
    const studentId = currentUser.role === "student" ? initialStudentId : value("reportStudent");
    const term=value("reportTerm"), year=value("reportYear"), student=students.find(s=>s.id===studentId);
    const registeredSubjectIds=new Set(studentSubjectEnrollments.filter(e=>e.student_id===studentId).map(e=>e.subject_id));
    const enteredRowsAll=results.filter(r=>r.studentId===studentId && r.term===term && String(r.year)===year);
    const enteredRows=isCbeClass(student)?enteredRowsAll:enteredRowsAll.filter(r=>registeredSubjectIds.has(r.subjectId));
    const expectedWindows=resultEntryWindows.filter(w=>student&&w.class_id===student.classId&&registeredSubjectIds.has(w.subject_id)&&w.term===term&&String(w.academic_year)===year&&Date.now()>=new Date(w.closes_at).getTime());
    const missingRows=expectedWindows.filter(w=>!enteredRows.some(r=>r.subjectId===w.subject_id&&r.assessmentType===w.assessment_type)).map(w=>({studentId,classId:student.classId,subjectId:w.subject_id,subject:teachingAssignments.find(a=>a.class_id===w.class_id&&a.subject_id===w.subject_id)?.subjects?.name||"Subject",term,year,assessmentType:w.assessment_type,marks:null,grade:"X",teacherComment:"Result not entered",isMissing:true}));
    const rows=[...enteredRows,...missingRows];
    const completedRows=enteredRows.filter(r=>Number.isFinite(r.marks));
    const classRows=results.filter(r=>r.classId===student?.classId && r.term===term && String(r.year)===year);
    const gradeRows=results.filter(r=>r.classGrade===student?.grade && r.term===term && String(r.year)===year);
    const marksBySubject=new Map();
    completedRows.forEach(r=>{const list=marksBySubject.get(r.subjectId)||[];list.push(r.marks);marksBySubject.set(r.subjectId,list);});
    const subjectAverages=new Map([...marksBySubject.entries()].map(([id,marks])=>[id,marks.reduce((a,b)=>a+b,0)/marks.length]));
    const missingSubjectIds=new Set(missingRows.filter(r=>!subjectAverages.has(r.subjectId)).map(r=>r.subjectId));
    const countedSubjectIds=new Set([...registeredSubjectIds,...subjectAverages.keys(),...missingSubjectIds]);
    const completedSubjectCount=subjectAverages.size;
    const kcseEntries=[...countedSubjectIds].map(id=>({
      id,
      name:(subjectCatalog.find(subject=>subject.id===id)?.name||"").trim().toLowerCase(),
      mark:subjectAverages.has(id)?subjectAverages.get(id):null,
      points:subjectAverages.has(id)?(KCSE_GRADE_POINTS[kcseSubjectGrade(subjectAverages.get(id))]||0):0
    }));
    const kcseSelection=isCbeClass(student)?null:kcseBestSeven(kcseEntries);
    const points=isCbeClass(student)?0:(kcseSelection?.aggregatePoints||0);
    const meanPoints=kcseSelection?.selected.length===7?points/7:null;
    const average=isCbeClass(student)
      ? (completedRows.length?completedRows.reduce((n,r)=>n+r.marks,0)/completedRows.length:null)
      : (completedSubjectCount&&kcseSelection?.selected.length===7
          ? kcseSelection.selected.reduce((n,entry)=>n+(entry.mark??0),0)/7
          : null);
    const overallGrade=average===null?"X":(isCbeClass(student)?legacyLetterGrade(average):(meanPoints===null?"X":kcseMeanGrade(meanPoints)));
    const overallRemarks=average===null?{classTeacher:"No assessment marks were entered before the deadline. The overall grade is recorded as X.",principal:"No completed assessment results are available for this reporting period. Please contact the school if an authorised correction is required."}:generatedOverallRemarks(average);
    const grouped=new Map();
    classRows.forEach(r=>{const list=grouped.get(r.studentId)||[];list.push(r.marks);grouped.set(r.studentId,list);});
    const positions=[...grouped.entries()].map(([id,marks])=>({id,average:marks.reduce((a,b)=>a+b,0)/marks.length})).sort((a,b)=>b.average-a.average);
    const canRank=["admin","class_teacher"].includes(currentUser.role);
    const position=canRank?positions.findIndex(x=>x.id===studentId)+1:0;
    const gradeGroups=new Map();
    gradeRows.forEach(r=>{const list=gradeGroups.get(r.studentId)||[];list.push(r.marks);gradeGroups.set(r.studentId,list);});
    const gradePositions=[...gradeGroups.entries()].map(([id,marks])=>({id,average:marks.reduce((a,b)=>a+b,0)/marks.length})).sort((a,b)=>b.average-a.average);
    const overallPosition=currentUser.role==="admin"?gradePositions.findIndex(x=>x.id===studentId)+1:0;
    const note=reportCardComments.find(c=>c.student_id===studentId && c.term===term && String(c.academic_year)===year);
    const photo=studentDocuments.find(d=>d.student_id===studentId && d.document_type==="passport_photo");
    let photoUrl="";
    if(photo){const signed=await sb.storage.from("student-documents").createSignedUrl(photo.object_path,300);photoUrl=signed.data?.signedUrl||"";}
    const out=document.getElementById("reportCardOutput");
    if(!student||(!rows.length&&!expectedWindows.length)){out.innerHTML='<div class="panel"><p>No results or scheduled assessments are available for this student, term and academic year.</p></div>';return;}
    const subjectRows=rows.map(r=>({row:r,rank:(r.isMissing?"—":canRank?1+classRows.filter(x=>x.subject===r.subject&&x.marks>r.marks).length:"—")}));
    out.innerHTML=(currentUser.role==="student" ? '<div class="report-download-actions"><button type="button" class="primary-button" id="downloadMyReport">Download my results (PDF)</button></div>' : '') + '<article class="report-card">' +
      '<header class="report-school-header"><div class="report-school-crest"><img src="/assets/kirimunge-school-logo.jpg" alt="Kirimunge Mixed Day Secondary School crest"></div><div><h2>KIRIMUNGE SENIOR SCHOOL</h2><p>ACADEMIC PERFORMANCE REPORT</p><strong>'+escapeHTML(term.toUpperCase())+' · '+escapeHTML(year)+'</strong></div></header>' +
      '<section class="report-student"><div class="report-photo">'+(photoUrl?'<img src="'+escapeHTML(photoUrl)+'" alt="Student passport photograph">':'<span>Student<br>Photo</span>')+'</div>' +
      '<div class="report-student-details"><h3>'+escapeHTML(student.name)+'</h3><p><b>Admission No:</b> '+escapeHTML(student.admission)+'</p><p><b>Class:</b> '+escapeHTML(student.className)+'</p><p><b>Academic year:</b> '+escapeHTML(year)+'</p></div>' +
      '<div class="report-summary"><div><small>Mean score</small><strong>'+(average===null?"X":average.toFixed(1)+"%")+'</strong></div><div><small>Overall grade</small><strong>'+overallGrade+'</strong></div><div><small>Mean points</small><strong>'+(isCbeClass(student)||meanPoints===null?"—":meanPoints.toFixed(2))+'</strong></div><div><small>Completed subjects</small><strong>'+completedSubjectCount+" / "+countedSubjectIds.size+'</strong></div><div><small>Total points</small><strong>'+(isCbeClass(student)?"—":points)+'</strong></div><div><small>Stream position</small><strong>'+(position||"—")+' / '+(positions.length||"—")+'</strong></div><div><small>Overall position</small><strong>'+(overallPosition||"—")+' / '+(gradePositions.length||"—")+'</strong></div></div></section>' +
      '<h3 class="report-section-title">SUBJECT PERFORMANCE</h3><div class="table-wrapper report-table-wrap"><table class="report-table"><thead><tr><th>Subject</th><th>Marks</th><th>Grade</th><th>Class rank</th><th>Teacher comment</th></tr></thead><tbody>' +
      subjectRows.map(x=>'<tr><td>'+escapeHTML(x.row.subject)+' · '+escapeHTML(String(x.row.assessmentType||"exam").toUpperCase())+'</td><td>'+(x.row.isMissing?"X":x.row.marks.toFixed(1)+"%")+'</td><td><b>'+escapeHTML(x.row.grade||"X")+'</b></td><td>'+x.rank+'</td><td>'+escapeHTML(x.row.teacherComment||'—')+'</td></tr>').join("") +
      '</tbody></table></div><section class="report-lower-grid"><div><h3 class="report-section-title">PERFORMANCE BY SUBJECT</h3><div class="report-chart">' +
      completedRows.map(r=>'<div class="report-bar-row"><span>'+escapeHTML(r.subject)+'</span><div><i style="width:'+Math.max(0,Math.min(100,r.marks))+'%"></i></div><b>'+r.marks.toFixed(0)+'%</b></div>').join("") +
      '</div></div><div class="report-remarks"><h3 class="report-section-title">TEACHER & PRINCIPAL REMARKS</h3><p><b>'+escapeHTML(note?.class_teacher_name||"Class Teacher")+'</b><br>'+escapeHTML(note?.class_teacher_comment||overallRemarks.classTeacher)+'</p><p><b>'+escapeHTML(note?.principal_name||"Principal")+'</b><br>'+escapeHTML(note?.principal_comment||overallRemarks.principal)+'</p></div></section>' +
      '<footer class="report-footer"><div><b>Closing date:</b> '+escapeHTML(note?.closing_date||"Not set")+'<br><b>Reopening date:</b> '+escapeHTML(note?.reopening_date||"Not set")+'</div><div class="report-signature">Class teacher signature: ____________________<br>Principal signature: ____________________</div></footer></article>' +
      (["admin","class_teacher"].includes(currentUser.role) ? '<section class="panel report-comment-editor"><h3>Edit and approve report remarks</h3><p>Generated remarks are suggestions. Review and save the approved wording for this student, term and year.</p><label>Class teacher remark<textarea id="editClassTeacherRemark" maxlength="1500" '+(currentUser.role==="class_teacher"?"":"")+'>'+escapeHTML(note?.class_teacher_comment||overallRemarks.classTeacher)+'</textarea></label>' +
      (currentUser.role==="admin" ? '<label>Principal remark<textarea id="editPrincipalRemark" maxlength="1500">'+escapeHTML(note?.principal_comment||overallRemarks.principal)+'</textarea></label>' : '') +
      '<div class="report-comment-dates"><label>Closing date<input id="editReportClosingDate" type="date" value="'+escapeHTML(note?.closing_date||"")+'"></label><label>Reopening date<input id="editReportReopeningDate" type="date" value="'+escapeHTML(note?.reopening_date||"")+'"></label></div><button type="button" class="primary-button" id="saveReportRemarks">Save approved remarks</button></section>' : '');
  };
  contentPage.addEventListener("click", async event => {
    if(event.target?.id==="downloadMyReport"){
      event.preventDefault();
      const button=event.target;
      const card=document.querySelector("#reportCardOutput .report-card");
      if(!card){alert("Your report card is not ready yet. Please wait for it to load.");return;}
      if(typeof window.html2canvas!=="function"||typeof window.jspdf?.jsPDF!=="function"){
        alert("The PDF download service has not loaded. Please refresh the page and try again.");
        return;
      }
      const original=button.textContent;
      button.disabled=true;button.textContent="Preparing PDF…";
      let stage;
      try{
        stage=document.createElement("div");
        stage.setAttribute("aria-hidden","true");
        stage.style.cssText="position:fixed;left:-20000px;top:0;width:1122px;background:#fff;z-index:-1;pointer-events:none;";
        const clone=card.cloneNode(true);
        clone.style.cssText+="width:1122px;max-width:none;margin:0;padding:28px;box-sizing:border-box;border:0;border-radius:0;box-shadow:none;background:#fff;";
        clone.querySelectorAll("img").forEach(img=>{img.crossOrigin="anonymous";});
        stage.appendChild(clone);document.body.appendChild(stage);
        await Promise.all(Array.from(clone.querySelectorAll("img")).map(img=>{
          if(img.complete)return Promise.resolve();
          return new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;setTimeout(resolve,4000);});
        }));
        const canvas=await window.html2canvas(clone,{scale:1.5,backgroundColor:"#ffffff",useCORS:true,allowTaint:false,logging:false,windowWidth:1122});
        const {jsPDF}=window.jspdf;
        const pdf=new jsPDF({orientation:"landscape",unit:"mm",format:"a4",compress:true});
        const pageW=297,pageH=210,margin=5;
        const ratio=Math.min((pageW-margin*2)/canvas.width,(pageH-margin*2)/canvas.height);
        const width=canvas.width*ratio,height=canvas.height*ratio;
        const x=(pageW-width)/2,y=(pageH-height)/2;
        pdf.addImage(canvas.toDataURL("image/jpeg",0.92),"JPEG",x,y,width,height,undefined,"FAST");
        const safeName=String(card.querySelector(".report-student-details h3")?.textContent||"Student").trim().replace(/[^a-z0-9_-]+/gi,"-");
        const term=String(card.querySelector(".report-school-header strong")?.textContent||"Results").trim().replace(/[^a-z0-9_-]+/gi,"-");
        const fileName="Kirimunge-Results-"+safeName+"-"+term+".pdf";
        const pdfBlob=pdf.output("blob");
        const pdfUrl=URL.createObjectURL(pdfBlob);
        const actions=document.querySelector(".report-download-actions");
        let downloadLink=actions?.querySelector("#studentPdfReadyLink");
        if(!downloadLink&&actions){
          downloadLink=document.createElement("a");
          downloadLink.id="studentPdfReadyLink";
          downloadLink.className="primary-button";
          downloadLink.style.cssText="display:inline-flex;align-items:center;justify-content:center;margin:8px 0;text-decoration:none;";
          downloadLink.textContent="Tap here to save your PDF";
          downloadLink.setAttribute("aria-label","Tap here to save your student results PDF");
          actions.appendChild(downloadLink);
        }
        if(downloadLink){downloadLink.href=pdfUrl;downloadLink.download=fileName;}
        const saveLink=document.createElement("a");
        saveLink.href=pdfUrl;saveLink.download=fileName;saveLink.style.position="fixed";saveLink.style.left="-10000px";
        document.body.appendChild(saveLink);
        saveLink.click();
        saveLink.remove();
        if(actions){
          let note=actions.querySelector("#studentPdfDownloadNote");
          if(!note){note=document.createElement("p");note.id="studentPdfDownloadNote";note.setAttribute("role","status");actions.appendChild(note);}
          note.textContent="Your results PDF is ready. If it did not download automatically, tap the 'Tap here to save your PDF' link.";
        }
        window.setTimeout(()=>URL.revokeObjectURL(pdfUrl),10*60*1000);
      }catch(error){
        console.error("Student PDF download failed:",error);
        alert("Could not download your results PDF. Please refresh and try again. "+(error?.message||""));
      }finally{
        stage?.remove();button.disabled=false;button.textContent=original;
      }
      return;
    }
    if (event.target?.id !== "saveReportRemarks") return;
    const button=event.target;
    const classInput=document.getElementById("editClassTeacherRemark");
    const principalInput=document.getElementById("editPrincipalRemark");
    if (!classInput) return;
    const currentNote=reportCardComments.find(x=>x.student_id===studentId && x.term===term && String(x.academic_year)===year);
    const generated=overallRemarks;
    const payload={
      student_id:studentId,term,academic_year:Number(year),
      class_teacher_comment:classInput.value.trim() || generated.classTeacher,
      principal_comment:currentUser.role==="admin" ? (principalInput?.value.trim() || generated.principal) : (currentNote?.principal_comment || null),
      class_teacher_name:currentUser.role==="class_teacher" ? (currentUser.username || "Class Teacher") : (currentNote?.class_teacher_name || "Class Teacher"),
      principal_name:currentUser.role==="admin" ? (currentUser.username || "Principal") : (currentNote?.principal_name || null),
      closing_date:document.getElementById("editReportClosingDate")?.value || null,
      reopening_date:document.getElementById("editReportReopeningDate")?.value || null,
      updated_by:currentUser.id
    };
    button.disabled=true;button.textContent="Saving…";
    const {error}=await sb.from("report_card_comments").upsert(payload,{onConflict:"student_id,term,academic_year"});
    if(error){alert("Could not save report remarks: "+error.message);button.disabled=false;button.textContent="Save approved remarks";return;}
    const {data,error:refreshError}=await sb.from("report_card_comments").select("id, student_id, term, academic_year, class_teacher_comment, principal_comment, closing_date, reopening_date, class_teacher_name, principal_name");
    if(refreshError){alert("Remarks were saved, but the report could not refresh: "+refreshError.message);return;}
    reportCardComments=data||[];
    alert("Approved report remarks saved successfully.");
    await draw();
  });
  window.addEventListener("afterprint",()=>document.body.classList.remove("print-student-report"));
  document.getElementById("reportTerm").addEventListener("change",draw);
  document.getElementById("reportYear").addEventListener("change",draw);
  document.getElementById("reportStudent")?.addEventListener("change",draw);
  draw();
}

let activeLessonSession = null;
let lessonCountdownInterval = null;
let lessonBeforeUnloadHandler = null;

async function finishLessonSession() {
  if (!activeLessonSession) return;
  const { data, error } = await sb.rpc("complete_lesson_session", { p_session: activeLessonSession.id });
  if (error) {
    if (String(error.message||"").includes("duration has not expired")) return;
    console.error("Lesson completion:", error);
    return;
  }
  activeLessonSession = null;
  clearInterval(lessonCountdownInterval);
  lessonCountdownInterval = null;
  if (lessonBeforeUnloadHandler) window.removeEventListener("beforeunload", lessonBeforeUnloadHandler);
  lessonBeforeUnloadHandler = null;
  const overlay = document.getElementById("lessonSessionOverlay");
  if (overlay) overlay.remove();
  alert("Lesson completed. Your completion has been recorded.");
}

async function openTimedLesson(lesson) {
  if (currentUser.role !== "student") return;
  const { data: session, error } = await sb.rpc("start_lesson_session", { p_lesson: lesson.id });
  if (error) { alert("Could not start lesson: " + error.message); return; }
  activeLessonSession = { id: session.id, joinedAt: session.joined_at, durationMinutes: lesson.durationMinutes };
  const overlay = document.createElement("div");
  overlay.id = "lessonSessionOverlay";
  overlay.className = "lesson-session-overlay";
  overlay.innerHTML = `
    <section class="lesson-session-panel" role="dialog" aria-modal="true" aria-labelledby="lessonSessionTitle">
      <span class="learning-tag">Timed learning session</span>
      <h2 id="lessonSessionTitle">${escapeHTML(lesson.title)}</h2>
      <p>This lesson remains active until the teacher-set duration expires. Leaving or refreshing will not reset the timer.</p>
      <div class="lesson-session-clock" id="lessonSessionClock" aria-live="polite">Loading timer…</div>
      ${lesson.videoUrl ? `<a class="lesson-session-video" href="${escapeHTML(lesson.videoUrl)}" target="_blank" rel="noopener noreferrer">Open lesson video in a new tab</a>` : "<p>Follow the lesson material provided by your teacher.</p>"}
      <p class="lesson-session-note">Keep this lesson open. Completion is confirmed by the school server when the full duration has elapsed.</p>
    </section>`;
  document.body.appendChild(overlay);
  lessonBeforeUnloadHandler = event => { event.preventDefault(); event.returnValue = ""; };
  window.addEventListener("beforeunload", lessonBeforeUnloadHandler);
  const tick = async () => {
    const endsAt = new Date(session.joined_at).getTime() + lesson.durationMinutes * 60000;
    const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    const clock = document.getElementById("lessonSessionClock");
    if (clock) clock.textContent = remaining > 0
      ? Math.floor(remaining/60).toString().padStart(2,"0") + ":" + (remaining%60).toString().padStart(2,"0")
      : "00:00";
    if (remaining <= 0) await finishLessonSession();
  };
  await tick();
  lessonCountdownInterval = setInterval(tick, 1000);
}

function renderLessonsPage() {
  if(!hasPermission("lessons")) return showAccessDenied();
  contentPage.innerHTML=`<div class="page-header"><div><h2>Lessons & Learning Centre</h2><p>Class lessons, notes and revision resources.</p></div></div>
  <div class="panel"><h3>My class lessons</h3><div class="learning-grid">${lessons.map(l=>`<article class="learning-card"><span class="learning-tag">${escapeHTML(l.subject)}</span><h3>${escapeHTML(l.title)}</h3><p><b>Class:</b> ${escapeHTML(l.className)}</p><p><b>Schedule:</b> ${l.scheduledAt?escapeHTML(new Date(l.scheduledAt).toLocaleString()):"Not scheduled"}</p><p><b>Required duration:</b> ${escapeHTML(l.durationMinutes)} minutes</p>${currentUser.role==="student"?`<button type="button" class="primary-button" data-start-lesson="${escapeHTML(l.id)}">Start lesson</button>`:l.videoUrl?`<a href="${escapeHTML(l.videoUrl)}" target="_blank" rel="noopener noreferrer">Open lesson video</a>`:"No video attached"}</article>`).join("")||"<p>No lessons available yet.</p>"}</div></div>
  <div class="panel"><h3>Notes & revision materials</h3><div class="learning-grid">${revisionMaterials.map(m=>`<article class="learning-card"><span class="learning-tag">${escapeHTML(m.subject)}</span><h3>${escapeHTML(m.title)}</h3><p><b>Class:</b> ${escapeHTML(m.className)}</p>${m.content?`<p>${escapeHTML(m.content)}</p>`:""}${m.fileUrl?`<a href="${escapeHTML(m.fileUrl)}" target="_blank" rel="noopener noreferrer">Open / download resource</a>`:""}</article>`).join("")||"<p>No revision materials available yet.</p>"}</div></div>`;
  contentPage.querySelectorAll("[data-start-lesson]").forEach(button=>button.addEventListener("click",()=>{
    const lesson=lessons.find(item=>item.id===button.dataset.startLesson);
    if(lesson) openTimedLesson(lesson);
  }));
}
function renderContestsPage() {
  if(!hasPermission("contests")) return showAccessDenied();
  contentPage.innerHTML=`<div class="page-header"><div><h2>Academic Competitions & Challenges</h2><p>Subject challenges and school-wide academic competitions.</p></div></div><div class="learning-grid">${competitions.map(c=>`<article class="learning-card"><span class="learning-tag">${escapeHTML(c.subject)}</span><h3>🏆 ${escapeHTML(c.title)}</h3><p><b>Class:</b> ${escapeHTML(c.className)}</p><p><b>Starts:</b> ${c.startsAt?escapeHTML(new Date(c.startsAt).toLocaleString()):"To be announced"}</p><p><b>Duration:</b> ${c.duration} minutes</p><span class="status-pill ${c.published?"status-live":"status-draft"}">${c.published?"Published":"Coming soon"}</span></article>`).join("")||'<div class="panel"><h3>No competitions yet</h3><p>New challenges will appear here when published.</p></div>'}</div>`;
}


/* =========================================================
   SECURE EXAMINATIONS
   ========================================================= */
let activeExamAttempt=null, activeExamAnswers={}, examTimerInterval=null, examSaveTimer=null, examSubmitting=false;
let examVisibilityHandler=null, examPagehideHandler=null, examBeforeUnloadHandler=null, examFullscreenHandler=null, examKeydownHandler=null, examSubmitRetryTimer=null, examFullscreenEnforced=false, examFullscreenExitPending=false;
function examTimeLabel(v){return v?new Date(v).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short"}):"Not scheduled";}
function stopExamGuards(){
 if(examTimerInterval)clearInterval(examTimerInterval);
 if(examSaveTimer)clearTimeout(examSaveTimer);
 if(examSubmitRetryTimer)clearTimeout(examSubmitRetryTimer);
 examTimerInterval=examSaveTimer=examSubmitRetryTimer=null;
 if(examVisibilityHandler)document.removeEventListener("visibilitychange",examVisibilityHandler);
 if(examPagehideHandler)window.removeEventListener("pagehide",examPagehideHandler);
 if(examBeforeUnloadHandler)window.removeEventListener("beforeunload",examBeforeUnloadHandler);
 if(examFullscreenHandler)document.removeEventListener("fullscreenchange",examFullscreenHandler);
 if(examKeydownHandler)document.removeEventListener("keydown",examKeydownHandler,true);
 examVisibilityHandler=examPagehideHandler=examBeforeUnloadHandler=examFullscreenHandler=examKeydownHandler=null;
 examFullscreenEnforced=false;examFullscreenExitPending=false;
}
function closeExamWorkspace(message){
 const wasFullscreen=!!document.fullscreenElement;
 stopExamGuards(); activeExamAttempt=null; examSubmitting=false;
 document.getElementById("secureExamOverlay")?.remove();
 if(wasFullscreen&&document.exitFullscreen)void document.exitFullscreen().catch(()=>{});
 window.SmartschoolAssistant?.show();
 if(message)alert(message);
}
async function submitActiveExam(reason){
 if(!activeExamAttempt||examSubmitting)return;
 examSubmitting=true;
 const status=document.getElementById("secureExamStatus");
 if(status)status.textContent="Submitting your answers securely…";
 document.getElementById("secureExamOverlay")?.querySelectorAll("input,button").forEach(control=>{control.disabled=true;});
 const {data,error}=await sb.rpc("submit_attempt",{p_attempt:activeExamAttempt.id,p_answers:activeExamAnswers,p_reason:reason||"manual"});
 if(error){
  examSubmitting=false;
  if(status)status.textContent="Submission is not yet confirmed. Stay online and keep this page open; Smartschool will retry automatically.";
  console.error("Exam submission failed:",error);
  if(!examSubmitRetryTimer)examSubmitRetryTimer=setTimeout(()=>{examSubmitRetryTimer=null;void submitActiveExam(reason||"manual");},3000);
  return;
 }
 window.SmartschoolExamProctor?.stopStudent();
 closeExamWorkspace(reason==="manual"?"Your examination has been submitted.":reason==="time_expired"?"Time is up. Your examination was submitted automatically.":reason==="fullscreen_exit"?"Exiting full-screen mode submitted your examination automatically.":"Leaving the examination tab or page submitted your answers automatically.");
 if(document.querySelector(".nav-item.active")?.dataset.page==="examinations")void renderExaminationsPage();
}
async function saveExamAnswers(){
 if(!activeExamAttempt||examSubmitting)return;
 const {error}=await sb.rpc("save_attempt_answers",{p_attempt:activeExamAttempt.id,p_answers:activeExamAnswers});
 const status=document.getElementById("secureExamStatus");
 if(status)status.textContent=error?"Connection issue: your latest answer has not yet been confirmed saved.":"All answers saved securely.";
 if(error){console.error("Exam autosave failed:",error);if(activeExamAttempt&&!examSubmitting&&!examSaveTimer)examSaveTimer=setTimeout(()=>{examSaveTimer=null;void saveExamAnswers();},2500);}
}
function queueExamSave(){
 if(examSaveTimer)clearTimeout(examSaveTimer);
 const status=document.getElementById("secureExamStatus");if(status)status.textContent="Saving answer…";
 examSaveTimer=setTimeout(()=>{examSaveTimer=null;void saveExamAnswers();},350);
}
async function recordExamIntegrityEvent(eventType){
 if(!activeExamAttempt)return;
 const {error}=await sb.rpc("record_exam_integrity_event",{p_attempt:activeExamAttempt.id,p_event_type:eventType});
 if(error)console.warn("Exam integrity event could not be recorded:",eventType,error);
}
async function openQuestionPaperFullscreen(originalPage,originalAnswer,pageIndex){
 if(document.getElementById("paperFullscreenViewer"))return;
 const viewer=document.createElement("div");viewer.id="paperFullscreenViewer";viewer.className="paper-fullscreen-viewer";viewer.setAttribute("role","dialog");viewer.setAttribute("aria-modal","true");viewer.setAttribute("aria-label","Expanded question paper");
 const header=document.createElement("header");header.className="paper-fullscreen-header";
 const heading=document.createElement("strong");heading.textContent="Question paper · Page "+(pageIndex+1)+" · Original is locked";
 const close=document.createElement("button");close.type="button";close.className="paper-fullscreen-close";close.textContent="Close ✕";close.setAttribute("aria-label","Close expanded question paper");header.append(heading,close);
 const documentPane=document.createElement("div");documentPane.className="paper-fullscreen-document";
 let enlarged;if(originalPage instanceof HTMLCanvasElement){enlarged=document.createElement("img");enlarged.src=originalPage.toDataURL("image/png");}else{enlarged=originalPage.cloneNode(true);enlarged.src=originalPage.currentSrc||originalPage.src;}
 enlarged.className="paper-fullscreen-original";enlarged.alt="Original question paper page "+(pageIndex+1)+" (read only)";enlarged.draggable=false;documentPane.appendChild(enlarged);
 const answerPane=document.createElement("section");answerPane.className="paper-fullscreen-answer";
 const answerTitle=document.createElement("label");answerTitle.textContent="Your answer · blue ink";answerTitle.htmlFor="paperFullscreenAnswer";
 const answer=document.createElement("textarea");answer.id="paperFullscreenAnswer";answer.value=originalAnswer.value;answer.placeholder="Write your answer here. Your work saves automatically.";answer.setAttribute("aria-label","Your answer for page "+(pageIndex+1));
 answer.addEventListener("input",()=>{originalAnswer.value=answer.value;originalAnswer.dispatchEvent(new Event("input",{bubbles:true}));});
 answerPane.append(answerTitle,answer);viewer.append(header,documentPane,answerPane);document.body.appendChild(viewer);
 const closeViewer=()=>{viewer.remove();document.removeEventListener("keydown",onKeyDown);originalAnswer.focus({preventScroll:true});};
 const onKeyDown=e=>{if(e.key==="Escape")closeViewer();};
 close.addEventListener("click",closeViewer);document.addEventListener("keydown",onKeyDown);answer.focus({preventScroll:true});
}
async function renderImmutableQuestionPaper(host,url,mimeType,answers){
 host.innerHTML='<div class="paper-workspace"><div class="paper-locked-banner">🔒 Original question paper · Read only <span>Answers are written in blue and saved separately.</span></div><div class="paper-pages" id="paperPages"></div></div>';
 const pages=host.querySelector("#paperPages");
 const addAnswerLayer=(page,index)=>{
  page.classList.add("paper-original");
  const wrap=document.createElement("section");wrap.className="paper-page";
  const expand=document.createElement("button");expand.type="button";expand.className="paper-expand-button";expand.textContent="⛶ Expand paper";expand.setAttribute("aria-label","Open question paper page "+(index+1)+" full screen");
  const label=document.createElement("label");label.className="paper-answer-label";label.textContent="Your answer · Page "+(index+1);
  const answer=document.createElement("textarea");answer.className="paper-answer-layer";answer.dataset.paperAnswer="paper_page_"+index;answer.placeholder="Write your answers for this page here…";answer.value=String(answers["paper_page_"+index]||"");
  const openViewer=()=>openQuestionPaperFullscreen(page,answer,index);
  expand.addEventListener("click",openViewer);page.addEventListener("click",openViewer);
  wrap.append(page,expand,label,answer);pages.appendChild(wrap);
 };
 if(mimeType==="application/pdf"){if(!window.pdfjsLib)throw new Error("PDF reader could not load. Refresh the page and try again.");window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";const pdf=await window.pdfjsLib.getDocument({url}).promise;for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),base=page.getViewport({scale:1.35}),maxWidth=Math.min(960,Math.max(320,(host.clientWidth||window.innerWidth)-36)),scale=Math.min(1.35,maxWidth/base.width),viewport=page.getViewport({scale}),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width="100%";canvas.style.height="auto";await page.render({canvasContext:ctx,viewport}).promise;addAnswerLayer(canvas,n-1);}}else{const image=document.createElement("img");image.alt="Original examination question paper (read only)";image.src=url;image.draggable=false;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("The uploaded question paper image could not be displayed."));});addAnswerLayer(image,0);}
}
async function openSecureExam(assessment,existingAttempt){
 if(currentUser?.role!=="student")return;
 const proctorConsent = assessment.proctoring_enabled ? await window.SmartschoolExamProctor?.requestConsent() : null;
 if (assessment.proctoring_enabled && !proctorConsent) return;
 examFullscreenExitPending=false;
 if(document.documentElement.requestFullscreen){
  examFullscreenEnforced=true;
  examFullscreenHandler=()=>{
   if(!examFullscreenEnforced||document.fullscreenElement)return;
   if(activeExamAttempt){void recordExamIntegrityEvent("fullscreen_exit");void submitActiveExam("fullscreen_exit");}
   else examFullscreenExitPending=true;
  };
  document.addEventListener("fullscreenchange",examFullscreenHandler);
  try{
   const request=document.documentElement.requestFullscreen();
   if(request&&typeof request.catch==="function")request.catch(()=>{examFullscreenEnforced=false;examFullscreenExitPending=false;if(examFullscreenHandler)document.removeEventListener("fullscreenchange",examFullscreenHandler);examFullscreenHandler=null;});
  }catch(_){examFullscreenEnforced=false;examFullscreenExitPending=false;if(examFullscreenHandler)document.removeEventListener("fullscreenchange",examFullscreenHandler);examFullscreenHandler=null;}
 }
 let attempt=existingAttempt;
 if(!attempt){const result=await sb.rpc("start_attempt",{p_assessment:assessment.id});if(result.error){stopExamGuards();if(document.fullscreenElement&&document.exitFullscreen)void document.exitFullscreen().catch(()=>{});alert("This examination cannot be started: "+result.error.message);return;}attempt=result.data;}
 if(attempt.submitted_at){stopExamGuards();if(document.fullscreenElement&&document.exitFullscreen)void document.exitFullscreen().catch(()=>{});alert("This examination has already been submitted.");return;}
 activeExamAttempt={id:attempt.id,deadlineAt:attempt.deadline_at};activeExamAnswers={...(attempt.answers||{})};
 if(examFullscreenExitPending){void recordExamIntegrityEvent("fullscreen_exit");void submitActiveExam("fullscreen_exit");return;}
 const loaded=await sb.rpc("get_attempt_questions",{p_attempt:attempt.id});
 if(!activeExamAttempt||activeExamAttempt.id!==attempt.id)return;
 if(loaded.error){activeExamAttempt=null;stopExamGuards();if(document.fullscreenElement&&document.exitFullscreen)void document.exitFullscreen().catch(()=>{});alert("Could not load examination questions: "+loaded.error.message);return;}
 if(!loaded.data?.length&&!assessment.question_paper_path){await submitActiveExam("time_expired");return;}
 window.SmartschoolAssistant?.hide();
 const overlay=document.createElement("div");overlay.id="secureExamOverlay";overlay.className="secure-exam-overlay";
 overlay.innerHTML='<section class="secure-exam-panel" role="dialog" aria-modal="true"><header class="secure-exam-header"><div><span>OFFICIAL ASSESSMENT</span><h2>'+escapeHTML(assessment.title)+'</h2><small>'+escapeHTML(assessment.subjects?.name||"School examination")+' · '+escapeHTML(assessment.classes?.name||"")+'</small></div><div class="secure-exam-clock" id="secureExamClock">--:--</div></header><p class="secure-exam-rules">Your answers save automatically. Leaving this tab, switching apps, exiting full-screen mode, or navigating away submits the examination. Copying, pasting, right-clicking and common browser shortcuts are disabled. Examination integrity events are recorded. The school assistant is disabled.</p><div id="examProctorVideo" class="exam-proctor-consent"></div><div id="secureExamQuestions" class="secure-exam-questions"></div><footer class="secure-exam-footer"><span id="secureExamStatus" aria-live="polite">Preparing secure examination…</span><button type="button" id="secureExamSubmit" class="primary-button">Submit examination</button></footer></section>';
 document.body.appendChild(overlay);
 if (assessment.proctoring_enabled) {
  try { await window.SmartschoolExamProctor.startStudent(attempt.id, proctorConsent, overlay.querySelector("#examProctorVideo")); }
  catch (error) { alert("Live exam camera could not start: " + (error.message || error)); overlay.remove(); activeExamAttempt=null; stopExamGuards(); return; }
 }
 const questionHost=overlay.querySelector("#secureExamQuestions");
 if(assessment.question_paper_path){const signed=await sb.storage.from("exam-papers").createSignedUrl(assessment.question_paper_path,3600);if(signed.error){alert("The original question paper could not be opened: "+signed.error.message);closeExamWorkspace("The question paper could not be loaded. Reopen the examination to try again.");return;}try{await renderImmutableQuestionPaper(questionHost,signed.data.signedUrl,assessment.question_paper_mime_type||"application/pdf",activeExamAnswers);}catch(error){alert(error.message||"Could not display the question paper.");closeExamWorkspace("The question paper could not be loaded. Reopen the examination to try again.");return;}questionHost.querySelectorAll("[data-paper-answer]").forEach(input=>input.addEventListener("input",()=>{activeExamAnswers[input.dataset.paperAnswer]=input.value;queueExamSave();}));}else{
 questionHost.innerHTML=loaded.data.map((q,index)=>{
  const options=Array.isArray(q.options)?q.options:[];
  const optionHtml=options.map((o,i)=>{
   const value=typeof o==="string"?o:String(o.value??o.label??o.text??(i+1));
   const label=typeof o==="string"?o:String(o.label??o.text??o.value??(i+1));
   return '<label class="secure-exam-option"><input type="radio" name="exam-'+q.id+'" value="'+escapeHTML(value)+'" '+(activeExamAnswers[q.id]===value?"checked":"")+'><span>'+escapeHTML(label)+'</span></label>';
  }).join("");
  return '<article class="secure-exam-question"><div><b>Question '+(index+1)+'</b><span>'+escapeHTML(q.marks)+' mark(s)</span></div><p>'+escapeHTML(q.prompt)+'</p><div class="secure-exam-options">'+(optionHtml||'<label>Answer<input type="text" data-exam-answer="'+q.id+'" value="'+escapeHTML(activeExamAnswers[q.id]||"")+'"></label>')+'</div></article>';
 }).join("");
 }
 questionHost.querySelectorAll('input[type="radio"]').forEach(input=>input.addEventListener("change",()=>{
  const id=input.name.slice(5);activeExamAnswers[id]=input.value;queueExamSave();
 }));
 questionHost.querySelectorAll("[data-exam-answer]").forEach(input=>input.addEventListener("input",()=>{
  activeExamAnswers[input.dataset.examAnswer]=input.value;queueExamSave();
 }));
 overlay.querySelector("#secureExamSubmit").addEventListener("click",()=>{
  if(confirm("Submit your examination now? You will not be able to change your answers afterwards."))void submitActiveExam("manual");
 });
 const blockedEvents=[["copy","copy_blocked"],["cut","cut_blocked"],["paste","paste_blocked"],["contextmenu","context_menu_blocked"]];
 blockedEvents.forEach(([eventName,eventType])=>overlay.addEventListener(eventName,event=>{event.preventDefault();void recordExamIntegrityEvent(eventType);},true));
 overlay.addEventListener("dragstart",event=>event.preventDefault(),true);
 overlay.addEventListener("selectstart",event=>{if(!event.target.closest("input,textarea,[contenteditable=true]"))event.preventDefault();},true);
 examKeydownHandler=event=>{
  if(!activeExamAttempt||!document.getElementById("secureExamOverlay"))return;
  const key=String(event.key||"").toLowerCase(),mod=event.ctrlKey||event.metaKey;
  const blocked=(mod&&["a","c","x","v","p","s","u"].includes(key))||event.key==="F12"||(mod&&event.shiftKey&&["i","j","c"].includes(key));
  if(event.key==="PrintScreen"){void recordExamIntegrityEvent("print_screen_key");return;}
  if(blocked){event.preventDefault();event.stopPropagation();void recordExamIntegrityEvent("shortcut_blocked");}
 };
 document.addEventListener("keydown",examKeydownHandler,true);
 const tick=()=>{
  if(!activeExamAttempt)return;
  const remaining=Math.max(0,Math.ceil((new Date(activeExamAttempt.deadlineAt).getTime()-Date.now())/1000));
  const clock=document.getElementById("secureExamClock");
  if(clock)clock.textContent=Math.floor(remaining/60).toString().padStart(2,"0")+":"+String(remaining%60).padStart(2,"0");
  if(remaining<=0)void submitActiveExam("time_expired");
 };
 examVisibilityHandler=()=>{if(document.visibilityState==="hidden"&&activeExamAttempt){void recordExamIntegrityEvent("tab_hidden");void submitActiveExam("tab_hidden");}};
 examPagehideHandler=()=>{if(activeExamAttempt&&!examSubmitting){void recordExamIntegrityEvent("page_exit");void submitActiveExam("page_exit");}};
 examBeforeUnloadHandler=event=>{if(!activeExamAttempt)return;void recordExamIntegrityEvent("page_exit");void submitActiveExam("page_exit");event.preventDefault();event.returnValue="";};
 document.addEventListener("visibilitychange",examVisibilityHandler);
 window.addEventListener("pagehide",examPagehideHandler);
 window.addEventListener("beforeunload",examBeforeUnloadHandler);
 tick();examTimerInterval=setInterval(tick,1000);

}
async function renderExaminationsPage(){
 if(!hasPermission("examinations"))return showAccessDenied();
 const isStaff=["admin","teacher","class_teacher"].includes(currentUser.role);
 contentPage.innerHTML='<div class="page-header"><div><h2>Examinations & Tests</h2><p>Timed assessments with automatic saving and submission.</p></div></div><div id="examWorkspace"><div class="panel">Loading examinations…</div></div>';
 const host=document.getElementById("examWorkspace");
 try{
  const result=await sb.from("assessments").select("id,title,kind,starts_at,duration_minutes,is_published,proctoring_enabled,proctor_room_name,question_paper_path,question_paper_mime_type,question_paper_file_name,class_id,subject_id,classes(name),subjects(name)").in("kind",["exam","test","cat"]).order("starts_at",{ascending:true});
  if(result.error)throw result.error;
  const rows=(result.data||[]).filter(r=>currentUser.role==="admin" || (currentUser.role==="class_teacher" ? assignedClassIds().has(r.class_id) : currentUser.role==="teacher" ? teacherCanAccessPair(r.class_id,r.subject_id) : true));let attempts=[];
  if(!isStaff&&rows.length){
   const ar=await sb.from("attempts").select("id,assessment_id,started_at,deadline_at,submitted_at,auto_submitted,answers,score").in("assessment_id",rows.map(r=>r.id));
   if(ar.error)throw ar.error;attempts=ar.data||[];
  }
  const cards=rows.filter(r=>isStaff||r.is_published).map(row=>{
   const attempt=attempts.find(a=>a.assessment_id===row.id),now=Date.now(),start=new Date(row.starts_at).getTime(),end=start+Number(row.duration_minutes)*60000;
   const state=attempt?.submitted_at?"Submitted":attempt?"In progress":now<start?"Scheduled":now>end?"Closed":"Available";
   return '<article class="learning-card"><span class="learning-tag">'+escapeHTML(row.subjects?.name||"Subject")+'</span><h3>'+escapeHTML(row.title)+'</h3><p><b>Class:</b> '+escapeHTML(row.classes?.name||"Class")+'</p><p><b>Starts:</b> '+escapeHTML(examTimeLabel(row.starts_at))+'</p><p><b>Duration:</b> '+escapeHTML(row.duration_minutes)+' minutes</p><span class="status-pill '+(["Available","In progress"].includes(state)?"status-live":"status-draft")+'">'+state+'</span>'+
    (isStaff?'<p class="exam-publication-state"><b>Publication:</b> <span class="status-pill '+(row.is_published?"status-live":"status-draft")+'">'+(row.is_published?"Published":"Draft · not visible to students")+'</span></p><button type="button" class="secondary-button" data-toggle-publish="'+row.id+'">'+(row.is_published?"Unpublish examination":"Publish examination")+"</button><button type=\"button\" class=\"secondary-button\" data-toggle-proctor=\""+row.id+"\">"+(row.proctoring_enabled?"Disable live camera monitoring":"Enable live camera monitoring")+"</button>":"")+
    (!isStaff&&row.is_published&&!attempt&&state==="Available"?'<button type="button" class="primary-button" data-begin-exam="'+row.id+'">Start examination</button>':"")+
    (!isStaff&&attempt&&!attempt.submitted_at?'<button type="button" class="primary-button" data-resume-exam="'+row.id+'">Resume examination</button>':"")+
    (attempt?.submitted_at?'<p><b>Score:</b> '+escapeHTML(attempt.score??"Pending")+(attempt.auto_submitted?" · Automatically submitted":"")+'</p>':"")+'</article>';
  }).join("");
  let staffForm="";
  if(isStaff){
   const [classRows,subjectRows]=await Promise.all([sb.from("classes").select("id,name").order("name"),sb.from("subjects").select("id,name").order("name")]);
   if(classRows.error||subjectRows.error)throw classRows.error||subjectRows.error;
   staffForm='<form id="createSecureExam" class="panel entry-form exam-create-form"><h3>➕ Create an examination</h3><input name="title" maxlength="140" placeholder="Examination title" required><div class="smart-assignment-fields"><select name="class_id" required><option value="">Choose class</option>'+classRows.data.filter(c=>currentUser.role==="admin"||assignedClassIds().has(c.id)).map(c=>'<option value="'+c.id+'">'+escapeHTML(c.name)+'</option>').join("")+'</select><select name="subject_id" required><option value="">Choose subject</option>'+subjectRows.data.filter(s=>currentUser.role==="admin"||currentUser.role==="class_teacher"||teachingAssignments.some(a=>a.teacher_id===currentUser.id&&a.subject_id===s.id)).map(s=>'<option value="'+s.id+'">'+escapeHTML(s.name)+'</option>').join("")+'</select><label>Start date and time<input type="datetime-local" name="starts_at" required></label><label>Duration in minutes<input type="number" name="duration_minutes" min="1" max="600" value="60" required></label></div><div class="exam-paper-upload"><h4>Question paper (recommended)</h4><p>Upload a PDF or a clear image. Students see the original locked, with a separate blue answer layer.</p><label>Upload question paper<input type="file" name="question_paper" accept="application/pdf,image/png,image/jpeg,image/webp"></label><small>PDF, PNG, JPG or WEBP · maximum 20 MB</small></div><details class="exam-manual-questions"><summary>Or enter interactive questions manually</summary><label>Questions (JSON array)<textarea name="questions" rows="7" placeholder="Enter JSON question array here"></textarea></label></details><label class="exam-publish-choice"><input type="checkbox" name="is_published" checked> Publish when saved</label><label class="exam-publish-choice"><input type="checkbox" name="proctoring_enabled"> Enable live webcam proctoring (camera consent required; microphone optional)</label><button type="submit" class="primary-button">Create examination</button></form>';
  }
  host.innerHTML=staffForm+'<div class="learning-grid">'+(cards||'<div class="panel"><h3>No examinations available</h3><p>Published examinations will appear here.</p></div>')+'</div>';
  if (isStaff && window.SmartschoolExamProctor) await window.SmartschoolExamProctor.renderDashboard(host, rows);
  host.querySelectorAll("[data-begin-exam]").forEach(b=>b.addEventListener("click",()=>void openSecureExam(rows.find(r=>r.id===b.dataset.beginExam),null)));
  host.querySelectorAll("[data-resume-exam]").forEach(b=>b.addEventListener("click",()=>void openSecureExam(rows.find(r=>r.id===b.dataset.resumeExam),attempts.find(a=>a.assessment_id===b.dataset.resumeExam))));
  host.querySelectorAll("[data-toggle-publish]").forEach(button=>button.addEventListener("click",async()=>{const exam=rows.find(r=>r.id===button.dataset.togglePublish);if(!exam)return;const publish=!exam.is_published;if(!confirm((publish?"Publish":"Unpublish")+" "+exam.title+"? "+(publish?"Students in "+(exam.classes?.name||"the assigned class")+" will be able to see it.":"Students will no longer see it.")))return;button.disabled=true;const {error}=await sb.from("assessments").update({is_published:publish}).eq("id",exam.id);if(error){alert("Could not update publication: "+error.message);button.disabled=false;return;}await renderExaminationsPage();}));
  host.querySelectorAll("[data-toggle-proctor]").forEach(button=>button.addEventListener("click",async()=>{const exam=rows.find(r=>r.id===button.dataset.toggleProctor);if(!exam)return;const enabled=!exam.proctoring_enabled;if(!confirm((enabled?"Enable":"Disable")+" live camera monitoring for "+exam.title+"? "+(enabled?"Students must consent to camera sharing before starting or resuming.":"New students will not be asked to share their camera.")))return;button.disabled=true;const {error}=await sb.from("assessments").update({proctoring_enabled:enabled}).eq("id",exam.id);if(error){alert("Could not update monitoring: "+error.message);button.disabled=false;return;}await renderExaminationsPage();}));
  const form=host.querySelector("#createSecureExam");
  if(form)form.addEventListener("submit",async event=>{
   event.preventDefault();const button=form.querySelector("button[type=submit]");button.disabled=true;
   try{
    const v=Object.fromEntries(new FormData(form).entries()),paperFile=form.elements.question_paper.files[0],rawQuestions=String(v.questions||"").trim();let questions=[];if(rawQuestions){try{questions=JSON.parse(rawQuestions);}catch(_){throw new Error("Manual questions must be a valid JSON array.");}}
    if(!teacherCanAccessPair(v.class_id,v.subject_id))throw new Error("You can only create an examination for a class and subject assigned to your account.");
    if(paperFile&&(paperFile.size>20*1024*1024||!["application/pdf","image/png","image/jpeg","image/webp"].includes(paperFile.type)))throw new Error("Upload a PDF, PNG, JPG or WEBP file no larger than 20 MB.");
    if((!Array.isArray(questions)||!questions.length)&&!paperFile)throw new Error("Upload a question paper or enter at least one question.");
    if(paperFile&&questions.length)throw new Error("Use either an uploaded question paper or manual questions, not both in the same examination.");
    questions.forEach((q,i)=>{
     if(!q.prompt||!Array.isArray(q.options)||!q.options.length||!q.correct_answer)throw new Error("Question "+(i+1)+" needs a prompt, options and correct_answer.");
     const opts=q.options.map(o=>typeof o==="string"?o:String(o.value??o.label??o.text??""));
     if(!opts.includes(String(q.correct_answer)))throw new Error("Question "+(i+1)+" correct_answer must exactly match an option.");
    });
    const created=await sb.from("assessments").insert({class_id:v.class_id,subject_id:v.subject_id,kind:"exam",title:v.title.trim(),starts_at:new Date(v.starts_at).toISOString(),duration_minutes:Number(v.duration_minutes),is_published:form.querySelector('input[name="is_published"]').checked,proctoring_enabled:form.elements.proctoring_enabled.checked,created_by:currentUser.id}).select("id").single();
    if(created.error)throw created.error;
    if(paperFile){const safeName=paperFile.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120)||"question-paper",objectPath=currentUser.id+"/"+created.data.id+"/"+safeName;const uploaded=await sb.storage.from("exam-papers").upload(objectPath,paperFile,{contentType:paperFile.type,upsert:false});if(uploaded.error){await sb.from("assessments").delete().eq("id",created.data.id);throw uploaded.error;}const saved=await sb.from("assessments").update({question_paper_path:objectPath,question_paper_mime_type:paperFile.type,question_paper_file_name:paperFile.name}).eq("id",created.data.id);if(saved.error){await sb.storage.from("exam-papers").remove([objectPath]);await sb.from("assessments").delete().eq("id",created.data.id);throw saved.error;}}
    if(questions.length){const inserted=await sb.from("questions").insert(questions.map((q,i)=>({assessment_id:created.data.id,position:i+1,prompt:q.prompt,options:q.options,correct_answer:String(q.correct_answer),marks:Number(q.marks||1)})));if(inserted.error){await sb.from("assessments").delete().eq("id",created.data.id);throw inserted.error;}}
    alert("Examination created successfully.");await renderExaminationsPage();
   }catch(error){alert(error.message||String(error));button.disabled=false;}
  });
 }catch(error){host.innerHTML='<div class="panel"><h3>Examinations could not load</h3><p>'+escapeHTML(error.message||String(error))+'</p></div>';}
}

/* =========================================================
   ASSIGNMENTS
   ========================================================= */

async function renderAssignmentsPage() {
  if (!hasPermission("assignments")) { showAccessDenied(); return; }

  const role = currentUser.role;
  const isStaff = role === "admin" || role === "teacher" || role === "class_teacher";
  contentPage.innerHTML = `
    <div class="page-header"><div><h2>Assignments & Homework</h2><p>Publish work, submit answers and track progress.</p></div></div>
    <div id="assignmentWorkspace"><div class="panel">Loading your assignments…</div></div>`;

  const workspace = document.getElementById("assignmentWorkspace");
  try {
    const [{ data: rows, error }, { data: classRows }, { data: subjectRows }] = await Promise.all([
      sb.from("assignments").select("id,title,instructions,due_at,class_id,subject_id,created_by,classes(name),subjects(name)").order("due_at",{ascending:true}),
      isStaff ? sb.from("classes").select("id,name").order("name") : Promise.resolve({data:[]}),
      isStaff ? sb.from("subjects").select("id,name").order("name") : Promise.resolve({data:[]})
    ]);
    if (error) throw error;

    let myStudentId = null;
    if (role === "student") {
      const {data: student, error: studentError} = await sb.from("students").select("id").eq("profile_id",currentUser.id).maybeSingle();
      if (studentError) throw studentError;
      myStudentId = student?.id || null;
    }

    const permittedRows = (rows || []).filter(item => role === "admin" || (role === "class_teacher" ? assignedClassIds().has(item.class_id) : role === "teacher" ? teacherCanAccessPair(item.class_id,item.subject_id) : true));
    const ids = permittedRows.map(x=>x.id);
    let submissions = [];
    if (ids.length) {
      const {data, error: subError} = await sb.from("assignment_submissions")
        .select("id,assignment_id,student_id,content,file_url,score,submitted_at,students(full_name,admission_no)")
        .in("assignment_id",ids);
      if (subError) throw subError;
      submissions = data || [];
    }

    const escape = value => escapeHTML(String(value ?? ""));
    const localDate = value => value ? new Date(value).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short"}) : "No deadline";
    const cards = permittedRows.map(item => {
      const mine = submissions.find(s=>s.assignment_id===item.id && s.student_id===myStudentId);
      const related = submissions.filter(s=>s.assignment_id===item.id);
      const due = item.due_at ? new Date(item.due_at) : null;
      const overdue = due && due < new Date() && !mine?.submitted_at;
      return `
        <article class="panel smart-assignment-card">
          <div class="smart-assignment-top"><div><h3>📘 ${escape(item.title)}</h3><p>${escape(item.subjects?.name || "Subject")} · ${escape(item.classes?.name || "Class")}</p></div>
          <span class="smart-assignment-status ${overdue?"is-overdue":mine?.submitted_at?"is-submitted":"is-pending"}">${overdue?"Overdue":mine?.submitted_at?"Submitted":"Assigned"}</span></div>
          <p class="smart-assignment-instructions">${escape(item.instructions || "No extra instructions provided.")}</p>
          <p><strong>Due:</strong> ${escape(localDate(item.due_at))}</p>
          ${role==="student" ? `
            <div class="smart-assignment-submit">
              <label for="answer-${item.id}">Your answer</label>
              <textarea id="answer-${item.id}" rows="3" placeholder="Write your answer here…">${escape(mine?.content || "")}</textarea>
              <button type="button" data-submit-assignment="${item.id}" ${!myStudentId?"disabled":""}>${mine?.submitted_at?"Update submission":"Submit assignment"}</button>
              ${mine?.submitted_at?`<small>Submitted ${escape(localDate(mine.submitted_at))} · ${mine.score===null?"Awaiting marking":"Score: "+escape(mine.score)}</small>`:""}
            </div>` : ""}
          ${isStaff ? `
            <div class="smart-assignment-submissions"><strong>Submissions (${related.length})</strong>
              ${related.length ? related.map(s=>`
                <div class="smart-assignment-submission">
                  <span><b>${escape(s.students?.full_name || "Student")}</b><small>${escape(s.students?.admission_no || "")} · ${escape(localDate(s.submitted_at))}</small></span>
                  <span>${s.score===null?"Not marked":"Score: "+escape(s.score)}</span>
                  <button type="button" class="secondary-button" data-view-submission="${s.id}">Review</button>
                </div>`).join("") : "<p>No submissions yet.</p>"}
            </div>` : ""}
        </article>`;
    }).join("");

    workspace.innerHTML = `
      ${isStaff ? `
      <form id="createAssignmentForm" class="panel entry-form smart-assignment-create">
        <h3>➕ Publish a new assignment</h3>
        <input name="title" maxlength="140" placeholder="Assignment title" required>
        <textarea name="instructions" rows="3" maxlength="6000" placeholder="Instructions, questions and resources"></textarea>
        <div class="smart-assignment-fields">
          <select name="class_id" required><option value="">Choose class</option>${(classRows||[]).filter(c=>role==="admin"||assignedClassIds().has(c.id)).map(c=>`<option value="${c.id}">${escape(c.name)}</option>`).join("")}</select>
          <select name="subject_id" required><option value="">Choose subject</option>${(subjectRows||[]).filter(s=>role==="admin"||role==="class_teacher"||teachingAssignments.some(a=>a.teacher_id===currentUser.id&&a.subject_id===s.id)).map(s=>`<option value="${s.id}">${escape(s.name)}</option>`).join("")}</select>
          <label>Due date and time<input type="datetime-local" name="due_at" required></label>
        </div>
        <button type="submit">Publish assignment</button>
      </form>` : ""}
      <div class="smart-assignment-list">${cards || '<div class="panel">No assignments have been published for your account yet.</div>'}</div>`;

    const createForm = document.getElementById("createAssignmentForm");
    createForm?.addEventListener("submit", async event => {
      event.preventDefault();
      const button=createForm.querySelector('button[type="submit"]'); button.disabled=true;
      const data=Object.fromEntries(new FormData(createForm).entries());
      if(role!=="admin"&&!teacherCanAccessPair(data.class_id,data.subject_id)){alert("You can only publish assignments for your assigned class and subject.");button.disabled=false;return;}
      const {error:insertError}=await sb.from("assignments").insert({
        title:data.title.trim(), instructions:data.instructions.trim(), class_id:data.class_id,
        subject_id:data.subject_id, due_at:new Date(data.due_at).toISOString(), created_by:currentUser.id
      });
      if(insertError){alert("Could not publish assignment: "+insertError.message);button.disabled=false;return;}
      alert("Assignment published for the selected class."); await renderAssignmentsPage();
    });

    workspace.querySelectorAll("[data-submit-assignment]").forEach(button=>button.addEventListener("click",async()=>{
      const assignmentId=button.dataset.submitAssignment;
      const content=document.getElementById("answer-"+assignmentId)?.value.trim() || "";
      if(!content){alert("Write your answer before submitting.");return;}
      if(!myStudentId){alert("Your student profile is not linked. Ask the school administrator to check your account.");return;}
      button.disabled=true;
      const existing=submissions.find(s=>s.assignment_id===assignmentId && s.student_id===myStudentId);
      const payload={assignment_id:assignmentId,student_id:myStudentId,content,submitted_at:new Date().toISOString()};
      const result=existing
        ? await sb.from("assignment_submissions").update(payload).eq("id",existing.id)
        : await sb.from("assignment_submissions").insert(payload);
      if(result.error){alert("Submission failed: "+result.error.message);button.disabled=false;return;}
      alert("Your assignment has been submitted."); await renderAssignmentsPage();
    }));

    workspace.querySelectorAll("[data-view-submission]").forEach(button=>button.addEventListener("click",async()=>{
      const submission=submissions.find(s=>s.id===button.dataset.viewSubmission); if(!submission)return;
      const answer=prompt("Student answer:\n\n"+(submission.content||"No written answer."),submission.content||"");
      if(answer===null)return;
      const raw=prompt("Enter the mark/score for this submission (leave blank to save without changing the mark):",submission.score??"");
      if(raw===null)return;
      const update={content:answer};
      if(raw.trim()!==""){const score=Number(raw);if(!Number.isFinite(score)||score<0){alert("Enter a valid non-negative mark.");return;}update.score=score;}
      const {error:updateError}=await sb.from("assignment_submissions").update(update).eq("id",submission.id);
      if(updateError){alert("Could not save review: "+updateError.message);return;}
      alert("Submission review saved."); await renderAssignmentsPage();
    }));
  } catch (error) {
    console.error("Assignment centre:",error);
    workspace.innerHTML='<div class="panel"><h3>Assignments could not be loaded</h3><p>Please refresh and try again. If the problem continues, contact the school administrator.</p></div>';
  }
}


/* =========================================================
   ANNOUNCEMENTS
   ========================================================= */

function announcementAudienceLabel(audience) {
  const roles=audience||[];
  if(["admin","teacher","class_teacher","parent","student"].every(r=>roles.includes(r))) return "Everyone";
  if(roles.includes("student")&&roles.includes("parent")&&roles.length===2)return "Students & parents";
  if(roles.length===1&&roles[0]==="student")return "Students";
  if(roles.length===1&&roles[0]==="parent")return "Parents";
  if(roles.includes("teacher")||roles.includes("class_teacher"))return "Teachers / staff";
  return roles.map(r=>r.replace("_"," ")).join(", ")||"School community";
}
async function shareAnnouncement(id) {
  const item=announcements.find(a=>a.id===id); if(!item)return alert("Announcement not found. Refresh and try again.");
  const text=item.title+"\\n\\n"+item.message+"\\n\\nKirimunge Senior School";
  try {
    if(navigator.share) await navigator.share({title:item.title,text,url:window.location.href});
    else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text+"\\n"+window.location.href);alert("Announcement copied. Paste it into WhatsApp or another app to share.");}
    else window.prompt("Copy this announcement to share:",text+"\\n"+window.location.href);
  } catch(err){if(err.name!=="AbortError")alert("Sharing was not completed. Please copy the announcement text manually.");}
}
window.shareAnnouncement=shareAnnouncement;
function renderAnnouncementsPage() {
  if(!hasPermission("announcements"))return showAccessDenied();
  const staff=currentUser&&["admin","teacher"].includes(currentUser.role);
  contentPage.innerHTML=`
    <div class="page-header"><div><h2>School Announcements</h2><p>Official notices and updates from Kirimunge Senior School.</p></div></div>
    <div class="announcement-feed">
    ${announcements.map(a=>`<article class="panel announcement-card"><div class="announcement-card-heading"><div><h3>📢 ${escapeHTML(a.title)}</h3><small>${escapeHTML(a.author)} · ${escapeHTML(a.date)} · For: ${escapeHTML(announcementAudienceLabel(a.audience))}</small></div></div><p class="announcement-message">${escapeHTML(a.message)}</p><div class="announcement-actions"><button type="button" onclick="shareAnnouncement('${escapeHTML(a.id)}')">↗ Share</button>${staff&&(currentUser.role==="admin"||a.createdBy===currentUser.id)?`<button type="button" data-edit-announcement="${escapeHTML(a.id)}">Edit</button><button type="button" class="danger-button" data-delete-announcement="${escapeHTML(a.id)}">Delete</button>`:""}</div></article>`).join("")||'<div class="panel"><h3>No announcements yet</h3><p>New school announcements will appear here.</p></div>'}
    </div>`;
  contentPage.querySelectorAll("[data-edit-announcement]").forEach(button=>button.addEventListener("click",async()=>{
    const item=announcements.find(a=>a.id===button.dataset.editAnnouncement);if(!item)return;
    const title=prompt("Edit announcement title:",item.title);if(title===null)return;
    const message=prompt("Edit announcement message:",item.message);if(message===null)return;
    if(!title.trim()||!message.trim())return alert("Title and message cannot be empty.");
    button.disabled=true;const {error}=await sb.from("announcements").update({title:title.trim(),body:message.trim()}).eq("id",item.id);
    if(error){alert("Could not update announcement: "+error.message);button.disabled=false;return;}
    await loadSchoolData(currentUser.role);showPage("announcements");alert("Announcement updated.");
  }));
  contentPage.querySelectorAll("[data-delete-announcement]").forEach(button=>button.addEventListener("click",async()=>{
    const item=announcements.find(a=>a.id===button.dataset.deleteAnnouncement);if(!item)return;
    if(!confirm("Delete this announcement? This cannot be undone."))return;
    button.disabled=true;const {error}=await sb.from("announcements").delete().eq("id",item.id);
    if(error){alert("Could not delete announcement: "+error.message);button.disabled=false;return;}
    await loadSchoolData(currentUser.role);showPage("announcements");alert("Announcement deleted.");
  }));
}

function renderFeesPage(searchTerm = "") {

  if (!hasPermission("fees")) {

    showAccessDenied();

    return;

  }


  const search =
    searchTerm.toLowerCase().trim();


  const filteredFees =
    fees.filter(record =>

      record.student
        .toLowerCase()
        .includes(search) ||

      record.admission
        .toLowerCase()
        .includes(search) ||

      record.className
        .toLowerCase()
        .includes(search)

    );


  const totalExpected =
    fees.reduce(
      (sum, record) =>
        sum + record.total,
      0
    );


  const totalCollected =
    fees.reduce(
      (sum, record) =>
        sum + record.paid,
      0
    );


  const outstanding =
    totalExpected - totalCollected;


  contentPage.innerHTML = `

    <div class="page-header">

      <div>
        <h2>Fees Management</h2>
        <p>Manage school fees and payments.</p>
      </div>

    </div>


    <div class="stats-grid">

      <div class="stat-card">
        <div class="stat-icon">💵</div>

        <div>
          <span>Total Expected</span>
          <strong>${money(totalExpected)}</strong>
        </div>
      </div>


      <div class="stat-card">
        <div class="stat-icon">💳</div>

        <div>
          <span>Total Collected</span>
          <strong>${money(totalCollected)}</strong>
        </div>
      </div>


      <div class="stat-card">
        <div class="stat-icon">⚠️</div>

        <div>
          <span>Outstanding</span>
          <strong>${money(outstanding)}</strong>
        </div>
      </div>

    </div>


    <div class="panel">

      <h3>Student Fees</h3>

      <input
        type="search"
        placeholder="Search student..."
        value="${escapeHTML(searchTerm)}"
        oninput="renderFeesPage(this.value)"
        style="
          width:100%;
          padding:12px;
          margin:20px 0;
          border:1px solid #e5e7eb;
          border-radius:8px;
        "
      >


      <div class="table-wrapper">

        <table>

          <thead>

            <tr>
              <th>Admission</th>
              <th>Student</th>
              <th>Class</th>
              <th>Total</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Status</th>
            </tr>

          </thead>


          <tbody>

            ${filteredFees.map(record => `

              <tr>

                <td>
                  ${escapeHTML(record.admission)}
                </td>

                <td>
                  ${escapeHTML(record.student)}
                </td>

                <td>
                  ${escapeHTML(record.className)}
                </td>

                <td>
                  ${money(record.total)}
                </td>

                <td>
                  ${money(record.paid)}
                </td>

                <td>
                  ${money(getFeeBalance(record))}
                </td>

                <td>
                  ${escapeHTML(getFeeStatus(record))}
                </td>

              </tr>

            `).join("")}

          </tbody>

        </table>

      </div>

    </div>
  `;

  const invoicePanel = document.createElement("div");
  invoicePanel.className = "panel";
  invoicePanel.innerHTML = "<h3>Fee invoices</h3>" + (feeInvoices.length ? feeInvoices.map(inv => {
    const paid = feePayments.filter(p => p.invoiceId === inv.id).reduce((n,p)=>n+p.amount,0);
    const balance = Math.max(0, Number(inv.amount)-paid);
    const overdue = balance>0 && inv.due_date && inv.due_date < new Date().toISOString().slice(0,10);
    return "<p><strong>"+escapeHTML(inv.invoice_no)+"</strong> · "+escapeHTML(inv.term)+" "+escapeHTML(inv.academic_year)+" · "+money(inv.amount)+" · Balance "+money(balance)+" · Due "+escapeHTML(inv.due_date||"-")+" · "+(overdue?"OVERDUE":balance===0?"PAID":"PENDING")+(currentUser.role==="admin"&&balance>0?" <button data-reminder=\""+escapeHTML(inv.id)+"\">Share reminder</button>":"")+"</p>";
  }).join("") : "<p>No invoices issued yet.</p>");
  contentPage.appendChild(invoicePanel);
  invoicePanel.querySelectorAll("[data-reminder]").forEach(button => button.addEventListener("click", () => shareFeeReminder(button.dataset.reminder)));

  const paymentPanel = document.createElement("div");
  paymentPanel.className = "panel";
  paymentPanel.innerHTML = "<h3>Payment receipts</h3>" + (feePayments.length ? feePayments.map(p => "<p>"+escapeHTML(p.receiptNo)+" · "+escapeHTML(p.date)+" · "+money(p.amount)+" · "+escapeHTML(p.method||"-")+" <button type='button' onclick=\"printFeeReceipt('"+escapeHTML(p.id)+"')\">Print receipt</button></p>").join("") : "<p>No payments recorded yet.</p>");
  contentPage.appendChild(paymentPanel);

}



function shareFeeReminder(invoiceId) {
  const invoice=feeInvoices.find(x=>x.id===invoiceId); if(!invoice)return;
  const student=invoice.students||{};
  const paid=feePayments.filter(p=>p.invoiceId===invoice.id).reduce((n,p)=>n+p.amount,0);
  const balance=Math.max(0,invoice.amount-paid);
  const message=["Kirimunge Senior School fee reminder","Student: "+(student.full_name||"Student"),"Admission: "+(student.admission_no||""),"Invoice: "+invoice.invoice_no,"Term: "+invoice.term+" "+invoice.academic_year,"Outstanding: "+money(balance),"Due date: "+(invoice.due_date||"Please contact the school office"),"Please contact the school office if you have already paid. Thank you."].join("\n");
  window.open("https://wa.me/?text="+encodeURIComponent(message),"_blank");
}

function printFeeReceipt(paymentId) {
  const p = feePayments.find(x => x.id === paymentId);
  if (!p) { alert("Receipt not found."); return; }
  const w = window.open("", "_blank", "width=700,height=800");
  if (!w) { alert("Allow pop-ups to print the receipt."); return; }
  w.document.write("<html><head><title>"+escapeHTML(p.receiptNo)+"</title><style>body{font-family:Arial;padding:30px}h1{text-align:center}table{width:100%;border-collapse:collapse}td{padding:12px;border-bottom:1px solid #ddd}</style></head><body><h1>Kirimunge Senior School</h1><h2>OFFICIAL FEE RECEIPT</h2><p>Receipt: "+escapeHTML(p.receiptNo)+"</p><table><tr><td>Student</td><td>"+escapeHTML(p.student)+"</td></tr><tr><td>Admission</td><td>"+escapeHTML(p.admission)+"</td></tr><tr><td>Date</td><td>"+escapeHTML(p.date)+"</td></tr><tr><td>Amount</td><td>"+money(p.amount)+"</td></tr><tr><td>Method</td><td>"+escapeHTML(p.method||"-")+"</td></tr><tr><td>Reference</td><td>"+escapeHTML(p.reference||"-")+"</td></tr></table><script>window.onload=()=>window.print()<\\/script></body></html>");
  w.document.close();
}

/* =========================================================
   NOTIFICATIONS
   ========================================================= */

function renderNotificationsPage() {

  if (!hasPermission("notifications")) {

    showAccessDenied();

    return;

  }


  let visibleNotifications =
    notifications;


  if (currentUser.role !== "admin") {

    visibleNotifications =
      notifications.filter(
        notification => {

          return (
            notification.audience === "All" ||
            notification.audience.toLowerCase() ===
            roleName(currentUser.role).toLowerCase() + "s"
          );

        }
      );

  }


  contentPage.innerHTML = `

    <div class="page-header">

      <div>
        <h2>Notifications</h2>
        <p>Your school notifications.</p>
      </div>

    </div>


    ${
      visibleNotifications.length === 0

      ? `

        <div class="panel">

          <h3>No notifications</h3>

          <p>
            You currently have no notifications.
          </p>

        </div>

      `

      :

      visibleNotifications.map(notification => `

        <div
          class="panel"
          style="
            margin-bottom:15px;
            border-left:4px solid
            ${notification.read ? "#d1d5db" : "#2563eb"};
          "
        >

          <h3>
            🔔 ${escapeHTML(notification.title)}
          </h3>

          <p>
            ${escapeHTML(notification.message)}
          </p>

          <small>
            ${escapeHTML(notification.date)}
          </small>

        </div>

      `).join("")

    }

  `;
}


/* =========================================================
   ACCESS DENIED PAGE
   ========================================================= */

function showAccessDenied() {

  contentPage.innerHTML = `

    <div class="panel">

      <div style="
        text-align:center;
        padding:50px 20px;
      ">

        <div style="font-size:60px;">
          🔒
        </div>

        <h2>
          Access Restricted
        </h2>

        <p>
          Your account does not have permission
          to access this section.
        </p>

        <button
          class="primary-button"
          onclick="showPage('dashboard')"
        >
          Return to Dashboard
        </button>

      </div>

    </div>

  `;

}


/* =========================================================
   QUICK ACTIONS
   ========================================================= */

quickActions.forEach(action => {

  action.addEventListener(
    "click",
    function() {

      const page =
        action.dataset.action;

      if (!hasPermission(page)) {

        alert("Access denied.");

        return;

      }

      showPage(page);

    }
  );

});


/* =========================================================
   INITIALIZE
   ========================================================= */

function initializeApp() {

  loginPage.classList.remove("hidden");

  appPage.classList.add("hidden");

  dashboardPage.classList.remove("hidden");

  contentPage.classList.add("hidden");


  /*
    Make sure all navigation starts visible
    before a user logs in.
  */

  navigationItems.forEach(item => {
    item.style.display = "";
  });


  quickActions.forEach(action => {
    action.style.display = "";
  });

}



initializeApp();

function recoverLoginIdentity(user, role) {
  const email = String(user?.email || "");
  const match = email.match(/^(student|parent)\.([0-9a-f]+)@login\.smartschool\.invalid$/i);
  if (!match || match[2].length % 2 !== 0) return email;
  try {
    const bytes = new Uint8Array(match[2].match(/.{2}/g).map(pair => parseInt(pair, 16)));
    return new TextDecoder().decode(bytes);
  } catch (_) {
    return email;
  }
}

async function restoreCookieSession() {
  try {
    const { data: sessionData, error: sessionError } = await sb.auth.getSession();
    if (sessionError || !sessionData?.session) return;

    // getSession reads local cookie storage; getUser verifies the identity with Auth.
    const { data: userData, error: userError } = await sb.auth.getUser();
    if (userError || !userData?.user) {
      console.warn("Smartschool could not verify the saved session.", userError);
      return;
    }

    const user = userData.user;
    const { data: profile, error: profileError } = await sb
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile?.role) {
      console.warn("Smartschool could not load the account role.", profileError);
      return;
    }

    const role = toUiRole(profile.role);
    const loginIdentity = recoverLoginIdentity(user, role);
    if (user.app_metadata?.must_change_password === true) {
      showFirstLoginPasswordChange(loginIdentity, role);
      return;
    }

    await completeAuthenticatedLogin(user, loginIdentity, role);
  } catch (error) {
    // A temporary network failure should not erase a still-valid saved session.
    console.warn("Automatic Smartschool sign-in could not complete.", error);
  }
}

void restoreCookieSession();
