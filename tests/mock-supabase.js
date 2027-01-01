/* Offline test double for supabase-js. Used ONLY by tests/panels.mjs (Playwright).
   It never talks to the network and contains synthetic data only. */
(() => {
  const role = window.__MOCK_ROLE || "admin";
  const hex = s => Array.from(new TextEncoder().encode(s)).map(b => b.toString(16).padStart(2, "0")).join("");
  const iso = (offsetDays, h = 9) => { const d = new Date(); d.setDate(d.getDate() + offsetDays); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  const day = o => iso(o).split("T")[0];

  const classes = [
    { id: "c1", name: "Form 3 East", grade: 11, stream: "East", class_teacher_id: "t-class" },
    { id: "c2", name: "Form 4 West", grade: 12, stream: "West", class_teacher_id: "t-other" },
    { id: "c3", name: "Form 2 North", grade: 10, stream: "North", class_teacher_id: null }
  ];
  const subjects = [{ id: "s1", name: "Mathematics", code: "MAT" }, { id: "s2", name: "English", code: "ENG" }, { id: "s3", name: "Biology", code: "BIO" }];
  const stu = [
    ["st1", "1001", "Amina Wanjiru", "c1"], ["st2", "1002", "Brian Otieno", "c1"], ["st3", "1003", "Cynthia Mwangi", "c2"],
    ["st4", "1004", "David Kamau", "c2"], ["st5", "1005", "Esther Njeri", "c3"], ["st6", "1006", "Felix Kiptoo", "c1"]
  ].map(([id, adm, name, cid]) => ({ id, admission_no: adm, full_name: name, class_id: cid, kcpe_score: null, kcpe_is_test_data: false, profile_id: id === "st1" ? "u-student" : null, classes: classes.find(c => c.id === cid) }));

  const mine = { student: ["st1"], parent: ["st1", "st6"] };
  const visibleStudents = mine[role] ? stu.filter(s => mine[role].includes(s.id)) : stu;
  const vis = new Set(visibleStudents.map(s => s.id));
  const sById = Object.fromEntries(stu.map(s => [s.id, s]));
  const j = id => { const s = sById[id]; return { id: s.id, admission_no: s.admission_no, full_name: s.full_name, class_id: s.class_id, classes: s.classes }; };

  const results = [];
  stu.forEach((s, si) => subjects.forEach((sub, bi) => ["cat", "exam"].forEach((t, ti) => results.push({
    score: 38 + ((si * 17 + bi * 11 + ti * 7) % 55), term: "Term 3", academic_year: "2026", assessment_type: t, teacher_comment: "", is_test_data: false,
    student_id: s.id, subject_id: sub.id, students: j(s.id), subjects: { name: sub.name }
  }))));

  const att = [];
  stu.forEach((s, si) => [0, 1, 2, 3, 4].forEach(d => att.push({
    status: (si + d) % 5 === 0 ? "absent" : "present", attendance_date: day(-d), class_id: s.class_id, students: { ...j(s.id) }
  })));

  const T = {
    students: stu, classes, subjects,
    results, student_attendance: att,
    assignments: [
      { title: "Algebra worksheet", due_at: iso(2), class_id: "c1", subject_id: "s1", classes: { name: "Form 3 East" }, subjects: { name: "Mathematics" } },
      { title: "Essay: My village", due_at: iso(-3), class_id: "c1", subject_id: "s2", classes: { name: "Form 3 East" }, subjects: { name: "English" } },
      { title: "Cell structure lab", due_at: iso(5), class_id: "c2", subject_id: "s3", classes: { name: "Form 4 West" }, subjects: { name: "Biology" } }
    ],
    announcements: [
      { id: "a1", title: "Term 3 closing date", body: "School closes on Friday.", audience: ["all"], created_by: "u-admin", created_at: iso(-1) },
      { id: "a2", title: "Parents meeting", body: "All parents are invited.", audience: ["parent"], created_by: "u-admin", created_at: iso(-4) }
    ],
    fee_balances: stu.map((s, i) => ({ student_id: s.id, total_due: 50000, total_paid: i === 2 ? 0 : 20000 + i * 5000 })),
    fee_payments: stu.slice(0, 4).map((s, i) => ({ id: "p" + i, amount: 20000 + i * 5000, method: i % 2 ? "M-Pesa" : "Bank", reference: "REF" + i, receipt_no: "R-00" + i, invoice_id: null, term: "Term 3", academic_year: "2026", paid_at: iso(-i), students: { admission_no: s.admission_no, full_name: s.full_name }, student_id: s.id })),
    fee_invoices: [], fee_schedules: [],
    profiles: [{ id: "t-class", full_name: "Mr. Class Teacher", role: "class_teacher" }, { id: "t-teach", full_name: "Ms. Subject Teacher", role: "teacher" }, { id: "t-other", full_name: "Mr. Other", role: "class_teacher" }],
    lessons: [{ id: "l1", class_id: "c1", subject_id: "s1", title: "Quadratic equations", video_url: "", scheduled_at: iso(1, 10), duration_minutes: 40, classes: { name: "Form 3 East" }, subjects: { name: "Mathematics" } }],
    revision_materials: [],
    questions: [{ assessment_id: "e1", marks: 2 }, { assessment_id: "e1", marks: 3 }],
    attempts: [{ id: "at1", assessment_id: "e1", student_id: "st1", score: 4, submitted_at: iso(-1) }, { id: "at2", assessment_id: "e1", student_id: "st2", score: 5, submitted_at: iso(-1) }],
    assessments: [{ id: "e1", class_id: "c1", subject_id: "s1", title: "Term exam", kind: "exam", starts_at: iso(-5), duration_minutes: 60, is_published: true, proctoring_enabled: false, classes: { name: "Form 3 East" }, subjects: { name: "Mathematics" } },{ id: "x1", class_id: "c1", subject_id: "s1", title: "Maths challenge", kind: "contest", starts_at: iso(3), duration_minutes: 45, is_published: true, classes: { name: "Form 3 East" }, subjects: { name: "Mathematics" } }],
    student_documents: [], report_card_comments: [],
    teacher_assignments: [
      { id: "ta1", teacher_id: "t-class", class_id: "c1", subject_id: "s1", classes: { id: "c1", name: "Form 3 East" }, subjects: { id: "s1", name: "Mathematics" } },
      { id: "ta2", teacher_id: "t-teach", class_id: "c1", subject_id: "s2", classes: { id: "c1", name: "Form 3 East" }, subjects: { id: "s2", name: "English" } },
      { id: "ta3", teacher_id: "t-teach", class_id: "c2", subject_id: "s3", classes: { id: "c2", name: "Form 4 West" }, subjects: { id: "s3", name: "Biology" } }
    ],
    student_subjects: stu.filter(s => s.id !== "st5").flatMap(s => subjects.map(x => ({ student_id: s.id, subject_id: x.id, is_test_data: false }))),
    result_entry_windows: [{ id: "w1", class_id: "c1", subject_id: "s1", term: "Term 3", academic_year: "2026", assessment_type: "exam", opens_at: iso(-2), closes_at: iso(4) }]
  };

  // Emulate row-level security for the narrow roles.
  const rls = {
    students: r => vis.has(r.id), results: r => vis.has(r.student_id), student_attendance: r => vis.has(r.students.id),
    fee_balances: r => vis.has(r.student_id), fee_payments: r => vis.has(r.student_id)
  };
  const rowsFor = table => (T[table] || []).filter(rls[table] && ["student", "parent"].includes(role) ? rls[table] : () => true);

  const ids = { admin: "u-admin", teacher: "t-teach", class_teacher: "t-class", parent: "u-parent", student: "u-student" };
  const uid = window.__MOCK_DEVELOPER ? "e3f62671-1e15-41a3-aa79-2d8539cacb25" : ids[role];
  const identity = role === "student" ? "student." + hex("1001") + "@login.smartschool.invalid" : role === "parent" ? "parent." + hex("parent@example.com") + "@login.smartschool.invalid" : role + "@example.com";
  const user = { id: uid, email: identity, app_metadata: {} };

  window.__mockWrites = [];
  const builder = table => {
    let single = false, filters = [], failure = window.__MOCK_FAIL_TABLE === table;
    const run = () => {
      if (failure) return { data: null, error: { message: "mock failure on " + table } };
      let rows = rowsFor(table);
      if (table === "profiles" && filters.some(f => f[0] === "id")) { rows = [{ id: uid, full_name: window.__MOCK_DEVELOPER ? "Dev" : { admin: "Principal Njoroge", teacher: "Ms. Subject Teacher", class_teacher: "Mr. Class Teacher", parent: "Mrs. Wanjiru", student: "Amina Wanjiru" }[role], role }]; }
      else filters.forEach(([k, v, op]) => { rows = rows.filter(r => op === "in" ? v.includes(r[k]) : r[k] === v); });
      if (single) return { data: rows[0] || null, error: null };
      return { data: rows, error: null, count: rows.length };
    };
    const b = {
      select() { return b; }, order() { return b; }, limit() { return b; }, range() { return b; },
      eq(k, v) { filters.push([k, v, "eq"]); return b; }, in(k, v) { filters.push([k, v, "in"]); return b; },
      gte() { return b; }, lte() { return b; }, neq() { return b; }, is() { return b; }, not() { return b; }, or() { return b; },
      single() { single = true; return Promise.resolve(run()); }, maybeSingle() { single = true; return Promise.resolve(run()); },
      insert(v) { window.__mockWrites.push(["insert", table, v]); return Promise.resolve({ data: null, error: null }); },
      upsert(v) { window.__mockWrites.push(["upsert", table, v]); return Promise.resolve({ data: null, error: null }); },
      update(v) { window.__mockWrites.push(["update", table, v]); return b; },
      delete() { window.__mockWrites.push(["delete", table]); return b; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); }
    };
    return b;
  };

  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user } }, error: null }),
      getUser: async () => ({ data: { user }, error: null }),
      signOut: async () => ({ error: null }),
      signInWithPassword: async () => ({ data: { user }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
    },
    from: builder,
    rpc: async () => ({ data: null, error: null }),
    functions: { invoke: async () => ({ data: null, error: null }) },
    storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: "about:blank" }, error: null }), upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {}
  };
  window.supabase = { createClient: () => client };
})();
