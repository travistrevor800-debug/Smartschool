/* Smartschool engines upgrade: Results, Examinations and Lessons.
   - Results: admin-only "KNEC-aligned test results" generator. Every row it writes is flagged
     is_test_data = true, so the existing "Clear all test data" button removes it. It never edits or
     deletes genuine results, and it runs under the signed-in admin's own RLS session.
   - Examinations: staff can send the auto-marked scores of an exam to the results register.
   - Lessons: search and Upcoming/Past filter.
   Everything is additive and fails soft. It adds no database changes. */
(() => {
  "use strict";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = (m, t) => (window.smartToast ? window.smartToast(m, t) : console.log(m));
  const content = () => document.getElementById("contentPage");

  /* ---------- KNEC reference ---------- */
  const KCSE_SCALE = [["A", "80–100", 12], ["A-", "75–79", 11], ["B+", "70–74", 10], ["B", "65–69", 9], ["B-", "60–64", 8], ["C+", "55–59", 7], ["C", "45–54", 6], ["C-", "40–44", 5], ["D+", "35–39", 4], ["D", "30–34", 3], ["D-", "25–29", 2], ["E", "0–24", 1]];

  /* ---------- deterministic pseudo-random so a re-run rewrites the same marks ---------- */
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const currentTermGuess = () => { const m = new Date().getMonth(); return m < 4 ? "Term 1" : m < 8 ? "Term 2" : "Term 3"; };

  function plan({ term, year, types }) {
    const regs = new Map();
    (typeof studentSubjectEnrollments !== "undefined" ? studentSubjectEnrollments : []).forEach(e => { const s = regs.get(e.student_id) || new Set(); s.add(e.subject_id); regs.set(e.student_id, s); });
    const taughtByClass = new Map();
    (typeof teachingAssignments !== "undefined" ? teachingAssignments : []).forEach(a => { const s = taughtByClass.get(a.class_id) || new Set(); s.add(a.subject_id); taughtByClass.set(a.class_id, s); });
    const rows = [], skipped = [], perStudent = new Map();
    for (const st of students) {
      const cbe = isCbeClass({ className: st.className, grade: st.grade });
      let subjects = cbe ? (taughtByClass.get(st.classId) || new Set(subjectCatalog.map(s => s.id))) : regs.get(st.id);
      if (!subjects || !subjects.size) { skipped.push(st); continue; }
      const ability = gauss(rng(hash("ability|" + st.id)));
      for (const subjectId of subjects) {
        const flavour = gauss(rng(hash("subject|" + st.id + "|" + subjectId))) * 0.45;
        for (const type of types) {
          const noise = gauss(rng(hash([st.id, subjectId, term, year, type].join("|")))) * 0.35;
          const raw = 54 + 15 * (ability * 0.85 + flavour + noise) + (type === "exam" ? -2 : 2);
          const score = Math.max(4, Math.min(98, Math.round(raw)));
          rows.push({ student_id: st.id, subject_id: subjectId, term, academic_year: year, assessment_type: type, score, teacher_comment: generatedSubjectRemark(score, cbe), recorded_by: currentUser.id, is_test_data: true });
        }
      }
      perStudent.set(st.id, subjects.size);
    }
    const grades = {};
    rows.forEach(r => { const st = students.find(s => s.id === r.student_id); const g = letterGrade(r.score, { className: st?.className, grade: st?.grade }); grades[g] = (grades[g] || 0) + 1; });
    const kcseOver = students.filter(s => !isCbeClass({ className: s.className, grade: s.grade }) && (perStudent.get(s.id) || 0) > 9).length;
    return { rows, skipped, grades, kcseOver, students: perStudent.size };
  }

  function generatorPanel() {
    const year = new Date().getFullYear();
    const el = document.createElement("section");
    el.className = "panel"; el.id = "knecGenerator";
    el.innerHTML = `<h3>KNEC-aligned test results</h3>
      <p>Creates realistic marks for every student you can see, using the same grading as the report cards: KCSE subject grades A to E for Forms 1 to 4 (registered subjects only, so the best-seven rule works), and CBE remarks for Grades 10 to 12. Every row is flagged as <b>test data</b>. Genuine results are never changed or deleted. <b>Clear all test data</b> removes everything created here.</p>
      <div class="grade-entry-controls">
        <label>Term<select id="knecTerm">${["Term 1", "Term 2", "Term 3"].map(t => `<option ${t === currentTermGuess() ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label>Academic year<input id="knecYear" type="number" min="2000" max="2100" value="${year}"></label>
        <label class="inline-check"><input id="knecCat" type="checkbox" checked> CAT</label>
        <label class="inline-check"><input id="knecExam" type="checkbox" checked> End-term exam</label>
      </div>
      <button type="button" class="primary-button" id="knecPreview">Preview</button>
      <div id="knecOut" aria-live="polite" style="margin-top:12px"></div>
      <details style="margin-top:12px"><summary>KCSE subject grade scale used</summary><div class="table-wrapper"><table><thead><tr><th>Grade</th><th>Marks</th><th>Points</th></tr></thead><tbody>${KCSE_SCALE.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody></table></div></details>`;
    const out = el.querySelector("#knecOut");
    const opts = () => ({ term: el.querySelector("#knecTerm").value, year: Number(el.querySelector("#knecYear").value), types: [el.querySelector("#knecCat").checked && "cat", el.querySelector("#knecExam").checked && "exam"].filter(Boolean) });
    el.querySelector("#knecPreview").addEventListener("click", () => {
      const o = opts();
      if (!o.types.length) return toast("Choose at least one assessment type.", "bad");
      if (!students.length) return toast("No students are loaded.", "bad");
      const p = plan(o);
      const dist = Object.entries(p.grades).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${esc(g)}: ${n}`).join(" · ");
      out.innerHTML = `<div class="panel"><p><b>${p.rows.length}</b> test marks for <b>${p.students}</b> students (${esc(o.term)} ${o.year}).</p>
        <p>Grade spread: ${dist || "—"}</p>
        ${p.skipped.length ? `<p><b>${p.skipped.length}</b> Form 1–4 student(s) have no registered subjects and will be skipped. Register their subjects first, as KNEC requires. Example: ${esc(p.skipped.slice(0, 3).map(s => s.name).join(", "))}.</p>` : ""}
        ${p.kcseOver ? `<p>Note: ${p.kcseOver} student(s) have more than 9 subjects registered. KNEC allows a maximum of 9 for KCSE.</p>` : ""}
        <button type="button" class="primary-button" id="knecRun" ${p.rows.length ? "" : "disabled"}>Write ${p.rows.length} test marks</button></div>`;
      out.querySelector("#knecRun")?.addEventListener("click", async e => {
        if (!confirm(`Write up to ${p.rows.length} marks flagged as TEST DATA for ${o.term} ${o.year}? Earlier test marks in those slots are replaced. Any slot that already holds a genuine mark is left untouched.`)) return;
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Writing…";
        const existing = await sb.from("results").select("student_id,subject_id,assessment_type,is_test_data").eq("term", o.term).eq("academic_year", o.year);
        if (existing.error) { toast("Could not check existing marks: " + existing.error.message, "bad"); btn.disabled = false; btn.textContent = "Try again"; return; }
        const genuine = new Set((existing.data || []).filter(r => !r.is_test_data).map(r => [r.student_id, r.subject_id, r.assessment_type].join("|")));
        const safe = p.rows.filter(r => !genuine.has([r.student_id, r.subject_id, r.assessment_type].join("|")));
        let written = 0;
        for (let i = 0; i < safe.length; i += 200) {
          const { error } = await sb.from("results").upsert(safe.slice(i, i + 200), { onConflict: "student_id,subject_id,term,academic_year,assessment_type" });
          if (error) { toast(`Stopped after ${written} marks: ${error.message}`, "bad"); btn.disabled = false; btn.textContent = "Try again"; return; }
          written += Math.min(200, safe.length - i);
        }
        toast(`Wrote ${written} test marks.${safe.length < p.rows.length ? " " + (p.rows.length - safe.length) + " slot(s) with genuine marks were left untouched." : ""} Reloading the results…`, "ok");
        setTimeout(() => window.location.reload(), 1600);
      });
    });
    return el;
  }

  /* ---------- exams: send scores to results ---------- */
  async function sendExamToResults(examId, btn) {
    const t = currentTermGuess(), year = new Date().getFullYear();
    const term = prompt("Record these scores under which term? (Term 1, Term 2 or Term 3)", t);
    if (!term || !/^Term [123]$/.test(term.trim())) return term === null ? null : toast("Enter Term 1, Term 2 or Term 3.", "bad");
    const type = (prompt("Assessment type: cat, exam or test", "exam") || "").trim().toLowerCase();
    if (!["cat", "exam", "test"].includes(type)) return type ? toast("Type must be cat, exam or test.", "bad") : null;
    btn.disabled = true;
    try {
      const a = await sb.from("assessments").select("id,class_id,subject_id,title").eq("id", examId).single();
      if (a.error) throw a.error;
      const [q, at] = await Promise.all([sb.from("questions").select("marks").eq("assessment_id", examId), sb.from("attempts").select("student_id,score,submitted_at").eq("assessment_id", examId)]);
      if (q.error) throw q.error; if (at.error) throw at.error;
      const total = (q.data || []).reduce((s, r) => s + Number(r.marks || 1), 0);
      const done = (at.data || []).filter(r => r.submitted_at && r.score !== null && r.score !== undefined);
      if (!total || !done.length) { toast(total ? "No submitted attempts with a score yet." : "This exam is a question-paper upload, so it has no automatic marks to send.", "bad"); return; }
      if (!confirm(`Send ${done.length} score(s) out of ${total} to ${a.data.title} · ${term.trim()} ${year} (${type.toUpperCase()})? Scores become percentages and replace earlier marks in that slot.`)) return;
      const rows = done.map(r => {
        const st = students.find(s => s.id === r.student_id);
        const score = Math.round((Number(r.score) / total) * 1000) / 10;
        return { student_id: r.student_id, subject_id: a.data.subject_id, term: term.trim(), academic_year: year, assessment_type: type, score, teacher_comment: generatedSubjectRemark(score, isCbeClass({ className: st?.className, grade: st?.grade })), recorded_by: currentUser.id, is_test_data: false };
      });
      const { error } = await sb.from("results").upsert(rows, { onConflict: "student_id,subject_id,term,academic_year,assessment_type" });
      if (error) throw error;
      toast(`Sent ${rows.length} score(s) to the results register.`, "ok");
    } catch (err) { toast("Could not send scores: " + (err.message || err), "bad"); }
    finally { btn.disabled = false; }
  }

  /* ---------- lessons: search + upcoming/past filter ---------- */
  function enhanceLessons(host) {
    if (host.querySelector("#proLessonTools")) return;
    const first = host.querySelector(".learning-grid");
    if (!first) return;
    const bar = document.createElement("div");
    bar.id = "proLessonTools"; bar.className = "panel";
    bar.innerHTML = '<div class="grade-entry-controls"><label style="flex:1;min-width:200px">Search lessons and notes<input type="search" id="proLessonSearch" placeholder="Title, subject or class"></label><label>Show<select id="proLessonWhen"><option value="all">All</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></label></div>';
    host.querySelector(".page-header")?.after(bar);
    const apply = () => {
      const q = bar.querySelector("#proLessonSearch").value.trim().toLowerCase(), when = bar.querySelector("#proLessonWhen").value;
      host.querySelectorAll(".learning-card").forEach(card => {
        const text = card.textContent.toLowerCase();
        const lesson = (typeof lessons !== "undefined" ? lessons : []).find(l => card.querySelector("h3")?.textContent === l.title);
        const d = lesson?.scheduledAt ? new Date(lesson.scheduledAt) : null;
        const okWhen = when === "all" || !d || (when === "upcoming" ? d >= new Date() : d < new Date());
        card.style.display = (!q || text.includes(q)) && okWhen ? "" : "none";
      });
    };
    bar.addEventListener("input", apply);
  }

  /* ---------- observe page renders ---------- */
  let queued = false;
  function enhance() {
    queued = false;
    const host = content(); if (!host) return;
    try {
      if (currentUser?.role === "admin" && host.querySelector("#testResultsCleanup") && !host.querySelector("#knecGenerator")) host.querySelector("#testResultsCleanup").after(generatorPanel());
      if (["admin", "teacher", "class_teacher"].includes(currentUser?.role)) host.querySelectorAll("[data-toggle-publish]").forEach(b => {
        if (b.parentElement.querySelector("[data-pro-exam-results]")) return;
        const s = document.createElement("button"); s.type = "button"; s.className = "secondary-button"; s.textContent = "Send scores to results"; s.dataset.proExamResults = b.dataset.togglePublish;
        b.after(s);
      });
      if (host.querySelector(".page-header h2")?.textContent.startsWith("Lessons")) enhanceLessons(host);
    } catch (e) { console.error("engines-upgrade", e); }
  }
  const obs = new MutationObserver(() => { if (!queued) { queued = true; setTimeout(enhance, 60); } });
  const start = () => { const h = content(); if (h) obs.observe(h, { childList: true, subtree: true }); };
  start();
  document.addEventListener("click", e => { const b = e.target.closest("[data-pro-exam-results]"); if (b) sendExamToResults(b.dataset.proExamResults, b); });
})();
