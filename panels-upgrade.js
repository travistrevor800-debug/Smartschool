/* Smartschool panel upgrade: role dashboards for Admin, Teacher, Class teacher, Parent and Developer,
   a modern app shell with a mobile bottom navigation, and non-blocking toast notifications.
   Everything here reads data that app.js has already loaded under the signed-in user's Row Level
   Security policies. It adds no new queries and never widens access. */
(() => {
  "use strict";
  const prevUpdateDashboard = window.updateDashboard;
  const prevApplyRoleAccess = window.applyRoleAccess;
  const prevShowPage = window.showPage;
  const originalDashboardHTML = document.getElementById("dashboardPage")?.innerHTML || "";
  const PRO_ROLES = ["admin", "teacher", "class_teacher", "parent"];

  /* ---------- helpers ---------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const n = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const fmtPct = v => (v === null || v === undefined ? "—" : Math.round(v) + "%");
  const clamp = v => Math.max(0, Math.min(100, n(v)));
  const kes = v => "KSh " + Math.round(n(v)).toLocaleString("en-KE");
  const arr = v => (Array.isArray(v) ? v : []);
  const go = page => window.showPage(page);
  const allowed = page => typeof hasPermission === "function" && hasPermission(page);

  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const parseDay = s => { if (!s) return null; const d = new Date(String(s).length <= 10 ? s + "T00:00:00" : s); return isNaN(d) ? null : d; };
  const daysFrom = d => Math.round((d - startOfToday()) / 86400000);
  const dayLabel = d => { const k = daysFrom(d); return k === 0 ? "Today" : k === 1 ? "Tomorrow" : k === -1 ? "Yesterday" : k < 0 ? Math.abs(k) + " days overdue" : "in " + k + " days"; };
  const shortDate = d => d.toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
  const today = () => new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const firstName = () => String(currentUser?.username || "").replace(/^(Mr|Mrs|Ms|Dr|Prof)\.?\s+/i, "").split(/\s+/)[0] || "there";

  function attendanceOf(recs) {
    const total = recs.length;
    const present = recs.filter(r => String(r.status).toLowerCase() === "present").length;
    return { total, present, absent: recs.filter(r => String(r.status).toLowerCase() === "absent").length, rate: total ? (present / total) * 100 : null };
  }
  function scoreTone(v) { return v === null ? "idle" : v >= 60 ? "ok" : v >= 40 ? "warn" : "bad"; }
  function rateTone(v) { return v === null ? "idle" : v >= 90 ? "ok" : v >= 75 ? "warn" : "bad"; }

  /* ---------- building blocks ---------- */
  const icon = (t, tone = "navy") => `<span class="pro-ic pro-ic-${tone}" aria-hidden="true">${t}</span>`;
  const kpi = (ic, label, value, sub, tone, page) => `<${page ? 'button type="button" data-pro-go="' + page + '"' : "div"} class="pro-kpi pro-tone-${tone || "navy"}">${icon(ic, tone || "navy")}<span class="pro-kpi-body"><small>${esc(label)}</small><strong>${value}</strong>${sub ? "<em>" + sub + "</em>" : ""}</span></${page ? "button" : "div"}>`;
  const card = (title, sub, body, action) => `<section class="pro-card"><header><div><h3>${esc(title)}</h3>${sub ? "<p>" + esc(sub) + "</p>" : ""}</div>${action ? '<button type="button" class="pro-link" data-pro-go="' + action[1] + '">' + esc(action[0]) + "</button>" : ""}</header>${body}</section>`;
  const bar = (v, tone) => `<div class="pro-bar" role="presentation"><span class="pro-fill-${tone || scoreTone(v)}" style="width:${clamp(v)}%"></span></div>`;
  const chip = (text, tone) => `<span class="pro-chip pro-chip-${tone || "idle"}">${esc(text)}</span>`;
  const empty = msg => `<p class="pro-empty">${esc(msg)}</p>`;
  const hero = (eyebrow, title, line, extra) => `<div class="pro-hero"><div><span class="pro-eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2><p>${esc(line)}</p></div>${extra ? '<div class="pro-hero-side">' + extra + "</div>" : ""}</div>`;

  function announcementsCard(limit = 3) {
    const list = arr(announcements).slice(0, limit);
    return card("Latest announcements", "What the school has shared recently.",
      list.length ? '<ul class="pro-list">' + list.map(a => `<li><div><b>${esc(a.title)}</b><p>${esc(String(a.message || "").slice(0, 140))}${String(a.message || "").length > 140 ? "…" : ""}</p></div><small>${esc(a.date || "")}</small></li>`).join("") + "</ul>" : empty("No announcements have been published yet."),
      ["See all", "announcements"]);
  }

  function actionGrid(items) {
    const shown = items.filter(i => allowed(i[0]));
    if (!shown.length) return "";
    return '<div class="pro-actions">' + shown.map(([page, ic, label, hint]) => `<button type="button" data-pro-go="${page}">${icon(ic)}<span><b>${esc(label)}</b><small>${esc(hint)}</small></span></button>`).join("") + "</div>";
  }

  function upcomingCard(classFilter) {
    const items = [];
    const inScope = x => !classFilter || classFilter.has(String(x.classId));
    arr(assignments).filter(inScope).forEach(a => { const d = parseDay(a.dueDate); if (d && daysFrom(d) >= -3 && daysFrom(d) <= 14) items.push({ d, t: "Assignment", title: a.title, meta: [a.subject, a.className].filter(Boolean).join(" · "), page: "assignments" }); });
    arr(lessons).filter(inScope).forEach(l => { const d = parseDay(l.scheduledAt); if (d && daysFrom(d) >= 0 && daysFrom(d) <= 14) items.push({ d, t: "Lesson", title: l.title, meta: [l.subject, l.className].filter(Boolean).join(" · "), page: "lessons" }); });
    arr(competitions).filter(inScope).forEach(c => { const d = parseDay(c.startsAt); if (d && daysFrom(d) >= 0 && daysFrom(d) <= 14) items.push({ d, t: "Contest", title: c.title, meta: [c.subject, c.className].filter(Boolean).join(" · "), page: "contests" }); });
    items.sort((a, b) => a.d - b.d);
    return card("Coming up", "Next two weeks.", items.length ? '<ul class="pro-list">' + items.slice(0, 6).map(i => `<li><div><b>${esc(i.title)}</b><p>${esc(i.meta)}</p></div><span class="pro-when ${daysFrom(i.d) < 0 ? "is-late" : ""}">${chip(i.t, i.t === "Assignment" ? "warn" : i.t === "Lesson" ? "ok" : "navy")}<small>${esc(dayLabel(i.d))}</small></span></li>`).join("") + "</ul>" : empty("Nothing scheduled in the next two weeks."));
  }

  const subjectName = id => (arr(subjectCatalog).find(s => s.id === id) || {}).name || "Subject";
  const className = id => (arr(classRecords).find(c => c.id === id) || {}).name || "Class";

  function windowsCard(pairOk) {
    const now = Date.now();
    const open = arr(resultEntryWindows).filter(w => now >= new Date(w.opens_at) && now <= new Date(w.closes_at) && (!pairOk || pairOk(w.class_id, w.subject_id)))
      .sort((a, b) => new Date(a.closes_at) - new Date(b.closes_at));
    return card("Marks entry periods", "Windows that are open right now.", open.length ? '<ul class="pro-list">' + open.slice(0, 5).map(w => {
      const left = Math.ceil((new Date(w.closes_at) - now) / 86400000);
      return `<li><div><b>${esc(subjectName(w.subject_id))} · ${esc(className(w.class_id))}</b><p>${esc(w.term || "")} ${esc(w.assessment_type || "")}</p></div>${chip(left <= 1 ? "Closes today" : left + " days left", left <= 2 ? "bad" : "ok")}</li>`;
    }).join("") + "</ul>" : empty("No marks entry period is open at the moment."), allowed("grade-entry") ? ["Enter marks", "grade-entry"] : null);
  }

  /* ---------- Admin / Developer ---------- */
  function renderAdmin() {
    const st = arr(students), rs = arr(results), at = arr(attendanceRecords), fe = arr(fees);
    const expected = fe.reduce((s, f) => s + n(f.total), 0), paid = fe.reduce((s, f) => s + n(f.paid), 0);
    const outstanding = fe.reduce((s, f) => s + Math.max(0, n(f.total) - n(f.paid)), 0);
    const collection = expected ? (paid / expected) * 100 : null;
    const att = attendanceOf(at);
    const dates = [...new Set(at.map(r => r.date))].sort().slice(-7);
    const series = dates.map(d => ({ d, ...attendanceOf(at.filter(r => r.date === d)) }));
    const latest = series[series.length - 1];
    const overall = mean(rs.map(r => n(r.marks)));

    const classRows = arr(classRecords).map(c => {
      const cs = st.filter(s => s.classId === c.id);
      const cr = rs.filter(r => r.classId === c.id);
      const ca = attendanceOf(at.filter(r => r.classId === c.id));
      return { name: c.name, count: cs.length, avg: mean(cr.map(r => n(r.marks))), att: ca.rate };
    });
    const subj = new Map();
    rs.forEach(r => { const a = subj.get(r.subject) || []; a.push(n(r.marks)); subj.set(r.subject, a); });
    const subjectRows = [...subj.entries()].map(([name, a]) => ({ name, avg: mean(a), count: a.length })).sort((a, b) => b.avg - a.avg);

    const perStudent = st.map(s => {
      const a = mean(rs.filter(r => r.studentId === s.id).map(r => n(r.marks)));
      const ar = attendanceOf(at.filter(r => r.studentId === s.id));
      const f = fe.find(x => x.admission === s.admission);
      return { s, avg: a, att: ar.rate, attN: ar.total, bal: f ? Math.max(0, n(f.total) - n(f.paid)) : 0 };
    });
    const lowScores = perStudent.filter(p => p.avg !== null && p.avg < 40).sort((a, b) => a.avg - b.avg).slice(0, 5);
    const lowAtt = perStudent.filter(p => p.att !== null && p.attN >= 3 && p.att < 75).sort((a, b) => a.att - b.att).slice(0, 5);
    const debtors = perStudent.filter(p => p.bal > 0).sort((a, b) => b.bal - a.bal).slice(0, 5);
    const topStudents = perStudent.filter(p => p.avg !== null).sort((a, b) => b.avg - a.avg).slice(0, 5);
    const attentionList = (rows, fmt) => rows.length ? '<ul class="pro-list pro-compact">' + rows.map(p => `<li><div><b>${esc(p.s.name)}</b><p>${esc(p.s.className)}</p></div>${fmt(p)}</li>`).join("") + "</ul>" : empty("Nobody to flag. Nice.");

    const kpis = `<div class="pro-kpis pro-kpis-6">
      ${kpi("🎓", "Students", st.length, esc(arr(classRecords).length + " classes"), "navy", "students")}
      ${kpi("👩‍🏫", "Teachers", arr(teachers).length, "Active staff accounts", "navy", "teachers")}
      ${kpi("📅", "Attendance", fmtPct(latest ? latest.rate : null), latest ? esc("Last marked " + shortDate(parseDay(latest.d))) : "No attendance marked yet", rateTone(latest ? latest.rate : null), "attendance")}
      ${kpi("📝", "School average", fmtPct(overall), esc(rs.length + " recorded scores"), scoreTone(overall), "results")}
      ${kpi("💰", "Fees collected", fmtPct(collection), esc(kes(paid) + " of " + kes(expected)), collection === null ? "idle" : collection >= 70 ? "ok" : collection >= 40 ? "warn" : "bad", "fees")}
      ${kpi("⚠️", "Outstanding fees", kes(outstanding), esc(debtors.length ? debtors.length + "+ accounts with a balance" : "All accounts settled"), outstanding ? "warn" : "ok", "fees")}
    </div>`;

    const feeCard = card("Fee collection", "Collected versus expected, all billed students.", expected ? `<div class="pro-meter"><div class="pro-meter-top"><strong>${fmtPct(collection)}</strong><span>${esc(kes(paid))} collected</span></div>${bar(collection, collection >= 70 ? "ok" : collection >= 40 ? "warn" : "bad")}<div class="pro-meter-foot"><span>Outstanding ${esc(kes(outstanding))}</span><span>Expected ${esc(kes(expected))}</span></div></div>` : empty("No fee balances have been set up yet."), ["Open fees", "fees"]);

    const attCard = card("Attendance, last 7 marked days", "Share of students present each day.", series.length ? `<div class="pro-spark">${series.map(p => `<div title="${esc(p.d)}: ${fmtPct(p.rate)}"><span class="pro-fill-${rateTone(p.rate)}" style="height:${Math.max(6, clamp(p.rate))}%"></span><small>${esc(shortDate(parseDay(p.d)))}</small></div>`).join("")}</div><p class="pro-foot">${att.present} present · ${att.absent} absent across all marked days.</p>` : empty("No attendance has been marked yet."), ["Open attendance", "attendance"]);

    const classCard = card("Classes at a glance", "Enrolment, average score and attendance.", classRows.length ? `<div class="table-wrapper pro-table"><table><thead><tr><th>Class</th><th>Students</th><th>Average</th><th>Attendance</th></tr></thead><tbody>${classRows.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${r.count}</td><td><div class="pro-cell">${bar(r.avg === null ? 0 : r.avg, scoreTone(r.avg))}<span>${fmtPct(r.avg)}</span></div></td><td>${chip(fmtPct(r.att), rateTone(r.att))}</td></tr>`).join("")}</tbody></table></div>` : empty("No classes have been created yet."), ["Manage classes", "classes"]);

    const subjectCard = card("Subject performance", "Average score per subject.", subjectRows.length ? '<ul class="pro-bars">' + subjectRows.slice(0, 8).map(r => `<li><div><b>${esc(r.name)}</b><span>${fmtPct(r.avg)}</span></div>${bar(r.avg)}</li>`).join("") + "</ul>" : empty("Results will show here once marks are entered."), ["Results", "results"]);

    const payments = arr(feePayments).slice(0, 5);
    const payCard = card("Recent payments", "Latest fee receipts.", payments.length ? '<ul class="pro-list pro-compact">' + payments.map(p => `<li><div><b>${esc(p.student)}</b><p>${esc(p.method || "Payment")} · ${esc(p.date)}</p></div><strong class="pro-money">${esc(kes(p.amount))}</strong></li>`).join("") + "</ul>" : empty("No payments recorded yet."), ["All fees", "fees"]);

    const attention = card("Needs attention", "Early warnings across the school.", `<div class="pro-attn"><div><h4>Low scores</h4>${attentionList(lowScores, p => chip(fmtPct(p.avg), "bad"))}</div><div><h4>Low attendance</h4>${attentionList(lowAtt, p => chip(fmtPct(p.att), "bad"))}</div><div><h4>Largest fee balances</h4>${attentionList(debtors, p => `<strong class="pro-money">${esc(kes(p.bal))}</strong>`)}</div></div>`);
    const topCard = card("Top performers", "Highest average scores.", topStudents.length ? '<ul class="pro-list pro-compact">' + topStudents.map((p, i) => `<li><div><b>${i + 1}. ${esc(p.s.name)}</b><p>${esc(p.s.className)}</p></div>${chip(fmtPct(p.avg), "ok")}</li>`).join("") + "</ul>" : empty("Top performers appear when results exist."));

    const actions = actionGrid([["students", "➕", "Add a student", "Register & manage"], ["attendance", "📅", "Attendance", "Mark or review"], ["grade-entry", "✍️", "Enter marks", "Record scores"], ["results", "📝", "Report cards", "Results & remarks"], ["fees", "💰", "Fees", "Invoices & receipts"], ["announcements", "📢", "Announce", "Notify the school"], ["teachers", "👩‍🏫", "Teachers", "Staff & assignments"], ["examinations", "🛡️", "Exams", "Secure online exams"]]);

    const dev = currentUser?.isDeveloper ? developerCard() : "";
    return hero(currentUser?.isDeveloper ? "DEVELOPER" : "ADMINISTRATOR", `${greeting()}, ${firstName()}`, today() + " · School overview", `<button type="button" class="pro-hero-btn" data-pro-go="announcements">📢 New announcement</button>`) +
      kpis + actions +
      `<div class="pro-grid pro-grid-2">${feeCard}${attCard}</div>` + attention +
      `<div class="pro-grid pro-grid-2">${classCard}${subjectCard}</div>` +
      `<div class="pro-grid pro-grid-3">${payCard}${topCard}${windowsCard()}</div>` +
      `<div class="pro-grid pro-grid-2">${upcomingCard()}${announcementsCard()}</div>` + dev;
  }

  /* ---------- Developer diagnostics (no secrets, no network calls) ---------- */
  function diagnostics() {
    return {
      time: new Date().toISOString(), online: navigator.onLine, userAgent: navigator.userAgent,
      serviceWorker: !!navigator.serviceWorker?.controller, standalone: matchMedia("(display-mode: standalone)").matches,
      scripts: [...document.scripts].map(s => (s.src || "").split("/").pop().split("?")[0]).filter(Boolean),
      loaded: { students: arr(students).length, classes: arr(classRecords).length, results: arr(results).length, attendance: arr(attendanceRecords).length, fees: arr(fees).length, payments: arr(feePayments).length, assignments: arr(assignments).length, announcements: arr(announcements).length, lessons: arr(lessons).length, teachers: arr(teachers).length },
      role: currentUser?.role, viewport: innerWidth + "x" + innerHeight
    };
  }
  function developerCard() {
    const d = diagnostics();
    const rows = Object.entries(d.loaded).map(([k, v]) => `<li><span>${esc(k)}</span><b>${v}</b></li>`).join("");
    return `<section class="pro-card pro-dev"><header><div><h3>Developer console</h3><p>Environment and data health. Contains no credentials.</p></div><span class="pro-chip pro-chip-navy">Developer</span></header>
      <div class="pro-dev-grid"><ul class="pro-kv">${rows}</ul>
      <ul class="pro-kv"><li><span>Network</span><b>${d.online ? "Online" : "Offline"}</b></li><li><span>Service worker</span><b>${d.serviceWorker ? "Active" : "Not controlling"}</b></li><li><span>Installed app</span><b>${d.standalone ? "Yes" : "Browser"}</b></li><li><span>Scripts</span><b>${d.scripts.length}</b></li><li><span>Viewport</span><b>${esc(d.viewport)}</b></li></ul></div>
      <div class="pro-dev-actions"><button type="button" class="pro-btn" data-pro-go="developer-admins">🛡️ Administrator accounts</button><button type="button" class="pro-btn pro-btn-ghost" data-pro-copy-diag>Copy diagnostics</button><button type="button" class="pro-btn pro-btn-ghost" data-pro-refresh-sw>Refresh app cache</button></div></section>`;
  }

  /* ---------- Teacher / Class teacher ---------- */
  function renderTeacher() {
    const st = arr(students), rs = arr(results), at = arr(attendanceRecords);
    const mine = typeof assignedClassIds === "function" ? assignedClassIds() : new Set();
    const isCT = currentUser.role === "class_teacher";
    const myAssign = arr(teachingAssignments).filter(a => String(a.teacher_id) === String(currentUser.id));
    const avg = mean(rs.map(r => n(r.marks)));
    const att = attendanceOf(at);
    const classCards = arr(classRecords).map(c => {
      const cs = st.filter(s => s.classId === c.id);
      const subs = [...new Set(myAssign.filter(a => a.class_id === c.id).map(a => a.subjects?.name).filter(Boolean))];
      const ca = mean(rs.filter(r => r.classId === c.id).map(r => n(r.marks)));
      const cat = attendanceOf(at.filter(r => r.classId === c.id));
      const ct = String(c.class_teacher_id || "") === String(currentUser.id);
      return `<article class="pro-class"><header><b>${esc(c.name)}</b>${ct ? chip("Class teacher", "navy") : ""}</header><p>${cs.length} students${subs.length ? " · " + esc(subs.join(", ")) : ""}</p><div class="pro-class-stats"><div><small>Average</small>${chip(fmtPct(ca), scoreTone(ca))}</div><div><small>Attendance</small>${chip(fmtPct(cat.rate), rateTone(cat.rate))}</div></div>${bar(ca === null ? 0 : ca, scoreTone(ca))}</article>`;
    });
    const per = st.map(s => ({ s, avg: mean(rs.filter(r => r.studentId === s.id).map(r => n(r.marks))), att: attendanceOf(at.filter(r => r.studentId === s.id)) }));
    const watch = per.filter(p => (p.avg !== null && p.avg < 40) || (p.att.total >= 3 && p.att.rate < 75)).sort((a, b) => (a.avg ?? 100) - (b.avg ?? 100)).slice(0, 6);
    const watchCard = card("Students to follow up", "Low scores or low attendance in your classes.", watch.length ? '<ul class="pro-list pro-compact">' + watch.map(p => `<li><div><b>${esc(p.s.name)}</b><p>${esc(p.s.className)}</p></div><span class="pro-pair">${p.avg !== null ? chip("Avg " + fmtPct(p.avg), scoreTone(p.avg)) : ""}${p.att.total ? chip("Att " + fmtPct(p.att.rate), rateTone(p.att.rate)) : ""}</span></li>`).join("") + "</ul>" : empty("Everyone is on track."));
    const pairOk = (cid, sid) => (typeof teacherCanAccessPair === "function" ? teacherCanAccessPair(cid, sid) : true);
    const kpis = `<div class="pro-kpis">
      ${kpi("🏫", "My classes", arr(classRecords).length, esc(myAssign.length + " teaching assignments"), "navy", "classes")}
      ${kpi("🎓", "My students", st.length, isCT ? "Includes your class" : "Across your classes", "navy", "students")}
      ${kpi("📝", "Average score", fmtPct(avg), esc(rs.length + " recorded scores"), scoreTone(avg), "results")}
      ${kpi("📅", "Attendance", fmtPct(att.rate), esc(att.total + " marks recorded"), rateTone(att.rate), "attendance")}
    </div>`;
    const actions = actionGrid([["attendance", "📅", "Mark attendance", "Today's register"], ["grade-entry", "✍️", "Enter marks", "Record scores"], ["results", "📝", "Results", isCT ? "Report cards & remarks" : "Class results"], ["assignments", "📚", "Assignments", "Set homework"], ["lessons", "🎓", "Lessons", "Live & recorded"], ["examinations", "🛡️", "Exams", "Online assessments"], ["announcements", "📢", "Announce", "Message parents"], ["contests", "🏆", "Contests", "Competitions"]]);
    return hero(isCT ? "CLASS TEACHER" : "TEACHER", `${greeting()}, ${firstName()}`, today() + (arr(classRecords).length ? " · " + arr(classRecords).length + " class" + (arr(classRecords).length === 1 ? "" : "es") : " · No classes assigned yet")) +
      kpis + actions +
      card("My classes", "Where you teach.", classCards.length ? '<div class="pro-class-grid">' + classCards.join("") + "</div>" : empty("You have not been assigned to a class yet. Ask the administrator to assign you.")) +
      `<div class="pro-grid pro-grid-2">${windowsCard(pairOk)}${upcomingCard(mine)}</div>` +
      `<div class="pro-grid pro-grid-2">${watchCard}${announcementsCard()}</div>`;
  }

  /* ---------- Parent ---------- */
  function renderParent() {
    const kids = arr(students);
    const rs = arr(results), at = arr(attendanceRecords), fe = arr(fees);
    const totalBal = kids.reduce((s, k) => { const f = fe.find(x => x.admission === k.admission); return s + (f ? Math.max(0, n(f.total) - n(f.paid)) : 0); }, 0);
    const cards = kids.map(k => {
      const kr = rs.filter(r => r.studentId === k.id);
      const avg = mean(kr.map(r => n(r.marks)));
      const ka = attendanceOf(at.filter(r => r.studentId === k.id));
      const f = fe.find(x => x.admission === k.admission);
      const bal = f ? Math.max(0, n(f.total) - n(f.paid)) : 0;
      const grade = avg === null ? "—" : letterGrade(avg, { className: k.className });
      const bySub = new Map(); kr.forEach(r => { const a = bySub.get(r.subject) || []; a.push(n(r.marks)); bySub.set(r.subject, a); });
      const subs = [...bySub.entries()].map(([name, a]) => ({ name, avg: mean(a) })).sort((a, b) => b.avg - a.avg).slice(0, 4);
      const due = arr(assignments).filter(a => a.classId === k.classId).map(a => ({ a, d: parseDay(a.dueDate) })).filter(x => x.d && daysFrom(x.d) >= -3).sort((x, y) => x.d - y.d).slice(0, 2);
      return `<article class="pro-child"><header><div class="pro-child-av">${esc((k.name || "?").charAt(0))}</div><div><h3>${esc(k.name)}</h3><p>${esc(k.className)} · Adm. ${esc(k.admission)}</p></div>${chip(bal ? "Balance due" : f ? "Fees cleared" : "No fee record", bal ? "warn" : f ? "ok" : "idle")}</header>
        <div class="pro-child-stats"><div><small>Average</small><strong>${fmtPct(avg)}</strong><em>Grade ${esc(grade)}</em></div><div><small>Attendance</small><strong>${fmtPct(ka.rate)}</strong><em>${ka.total ? ka.absent + " absent day(s)" : "Not marked yet"}</em></div><div><small>Fee balance</small><strong>${esc(kes(bal))}</strong><em>${f ? "of " + esc(kes(f.total)) : "—"}</em></div></div>
        ${subs.length ? '<ul class="pro-bars">' + subs.map(s => `<li><div><b>${esc(s.name)}</b><span>${fmtPct(s.avg)}</span></div>${bar(s.avg)}</li>`).join("") + "</ul>" : empty("Results will appear here when published.")}
        ${due.length ? '<div class="pro-due">' + due.map(x => `<span>${chip(dayLabel(x.d), daysFrom(x.d) < 0 ? "bad" : "warn")} ${esc(x.a.title)}</span>`).join("") + "</div>" : ""}
        <footer><button type="button" class="pro-btn pro-btn-ghost" data-pro-go="results">Results</button><button type="button" class="pro-btn pro-btn-ghost" data-pro-go="attendance">Attendance</button><button type="button" class="pro-btn pro-btn-ghost" data-pro-go="fees">Fees</button></footer></article>`;
    });
    const kpis = `<div class="pro-kpis">
      ${kpi("👨‍👩‍👧", "My children", kids.length, "Linked to your account", "navy")}
      ${kpi("💰", "Total fee balance", esc(kes(totalBal)), totalBal ? "Pay at the school or via M-Pesa" : "Everything is paid", totalBal ? "warn" : "ok", "fees")}
      ${kpi("📢", "Announcements", arr(announcements).length, "From the school", "navy", "announcements")}
    </div>`;
    return hero("PARENT", `${greeting()}, ${firstName()}`, today() + " · Your children's progress at a glance") + kpis +
      (cards.length ? '<div class="pro-child-grid">' + cards.join("") + "</div>" : card("No children linked", "", empty("No child is linked to this parent account yet. Please contact the school administrator."))) +
      actionGrid([["results", "📝", "Report cards", "Results & remarks"], ["attendance", "📅", "Attendance", "Daily register"], ["fees", "💰", "Fees & receipts", "Balances and payments"], ["documents", "📁", "Documents", "Child's file"]]) +
      `<div class="pro-grid pro-grid-2">${upcomingCard(new Set(kids.map(k => String(k.classId))))}${announcementsCard()}</div>`;
  }

  /* ---------- Toasts (replaces blocking alert()) ---------- */
  function toast(message, tone) {
    let host = document.getElementById("proToasts");
    if (!host) { host = document.createElement("div"); host.id = "proToasts"; host.setAttribute("aria-live", "polite"); host.setAttribute("role", "status"); document.body.appendChild(host); }
    const text = String(message ?? "");
    const kind = tone || (/fail|could not|couldn't|error|denied|invalid|unable|cannot|only|not allowed|restricted|please login/i.test(text) ? "bad" : /success|saved|created|deleted|updated|sent|copied|recorded|added/i.test(text) ? "ok" : "info");
    const el = document.createElement("div");
    el.className = "pro-toast pro-toast-" + kind;
    el.innerHTML = '<span class="pro-toast-msg"></span><button type="button" aria-label="Dismiss">×</button>';
    el.querySelector(".pro-toast-msg").textContent = text;
    const close = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 250); };
    el.querySelector("button").addEventListener("click", close);
    host.appendChild(el);
    while (host.children.length > 4) host.firstElementChild.remove();
    setTimeout(close, Math.min(12000, Math.max(4500, text.length * 55)));
  }
  window.smartToast = toast;
  window.alert = message => toast(message);

  /* ---------- App shell: mobile bottom nav + More sheet ---------- */
  const navPlan = {
    admin: [["dashboard", "⌂", "Home"], ["students", "🎓", "Students"], ["fees", "💰", "Fees"], ["results", "📝", "Results"]],
    teacher: [["dashboard", "⌂", "Home"], ["attendance", "📅", "Attendance"], ["grade-entry", "✍️", "Marks"], ["classes", "🏫", "Classes"]],
    class_teacher: [["dashboard", "⌂", "Home"], ["attendance", "📅", "Attendance"], ["results", "📝", "Results"], ["classes", "🏫", "Classes"]],
    parent: [["dashboard", "⌂", "Home"], ["results", "📝", "Results"], ["attendance", "📅", "Attendance"], ["fees", "💰", "Fees"]]
  };

  function buildShell() {
    const role = currentUser?.role;
    document.getElementById("proBottomNav")?.remove();
    document.getElementById("proMoreSheet")?.remove();
    if (!PRO_ROLES.includes(role)) { document.body.classList.remove("pro-shell"); return; }
    document.body.classList.add("pro-shell");
    document.body.dataset.proRole = role;
    const plan = (navPlan[role] || []).filter(([p]) => p === "dashboard" || allowed(p));
    const nav = document.createElement("nav");
    nav.id = "proBottomNav"; nav.className = "pro-bottom-nav"; nav.setAttribute("aria-label", "Main navigation");
    nav.innerHTML = plan.map(([p, ic, l]) => `<button type="button" data-pro-tab="${p}"><span>${ic}</span><small>${esc(l)}</small></button>`).join("") + '<button type="button" data-pro-more aria-haspopup="dialog"><span>☰</span><small>More</small></button>';
    document.body.appendChild(nav);

    const sheet = document.createElement("div");
    sheet.id = "proMoreSheet"; sheet.className = "pro-sheet"; sheet.hidden = true; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "All sections");
    const items = [...document.querySelectorAll(".nav-item")].filter(i => i.style.display !== "none");
    sheet.innerHTML = '<div class="pro-sheet-card"><div class="pro-sheet-head"><b>All sections</b><button type="button" data-pro-close aria-label="Close">×</button></div><div class="pro-sheet-grid">' +
      items.map(i => `<button type="button" data-pro-tab="${esc(i.dataset.page)}">${esc(i.textContent.replace(/\s+/g, " ").trim())}</button>`).join("") +
      '</div><button type="button" class="pro-sheet-logout" data-pro-logout>🚪 Log out</button></div>';
    document.body.appendChild(sheet);
  }
  const setSheet = open => { const s = document.getElementById("proMoreSheet"); if (s) s.hidden = !open; document.body.classList.toggle("pro-sheet-open", !!open); };

  function markActive(page) {
    document.querySelectorAll("[data-pro-tab]").forEach(b => b.classList.toggle("active", b.dataset.proTab === page && b.closest("#proBottomNav")));
    const inPlan = !!document.querySelector('#proBottomNav [data-pro-tab="' + page + '"]');
    document.querySelector("#proBottomNav [data-pro-more]")?.classList.toggle("active", !inPlan);
  }

  document.addEventListener("click", async ev => {
    const t = ev.target.closest("[data-pro-go],[data-pro-tab],[data-pro-more],[data-pro-close],[data-pro-logout],[data-pro-copy-diag],[data-pro-refresh-sw]");
    if (!t) { if (ev.target.classList?.contains("pro-sheet")) setSheet(false); return; }
    if (t.dataset.proGo) return go(t.dataset.proGo);
    if (t.dataset.proTab) { setSheet(false); return go(t.dataset.proTab); }
    if ("proMore" in t.dataset) return setSheet(true);
    if ("proClose" in t.dataset) return setSheet(false);
    if ("proLogout" in t.dataset) { setSheet(false); return document.getElementById("logoutButton")?.click(); }
    if ("proCopyDiag" in t.dataset) {
      try { await navigator.clipboard.writeText(JSON.stringify(diagnostics(), null, 2)); toast("Diagnostics copied to the clipboard.", "ok"); }
      catch (_) { toast("Could not copy automatically. Your browser blocked clipboard access.", "bad"); }
    }
    if ("proRefreshSw" in t.dataset) {
      try {
        const regs = await navigator.serviceWorker?.getRegistrations?.() || [];
        await Promise.all(regs.map(r => r.update()));
        const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k)));
        toast("App cache cleared. Reloading…", "ok"); setTimeout(() => location.reload(), 900);
      } catch (_) { toast("Could not refresh the cache on this browser.", "bad"); }
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") setSheet(false); });

  /* ---------- wrappers ---------- */
  window.updateDashboard = function () {
    const role = currentUser?.role;
    if (!PRO_ROLES.includes(role)) return prevUpdateDashboard?.apply(this, arguments);
    const host = document.getElementById("dashboardPage");
    if (!host) return;
    document.body.classList.remove("student-mode");
    document.getElementById("studentBottomNav")?.remove();
    try {
      host.innerHTML = '<div class="pro-dashboard">' + (role === "parent" ? renderParent() : role === "admin" ? renderAdmin() : renderTeacher()) + "</div>";
    } catch (err) {
      console.error("Dashboard upgrade failed, falling back to the classic dashboard.", err);
      host.innerHTML = originalDashboardHTML;
      return prevUpdateDashboard?.apply(this, arguments);
    }
  };

  window.applyRoleAccess = function () {
    const r = prevApplyRoleAccess?.apply(this, arguments);
    buildShell();
    return r;
  };

  window.showPage = function (page) {
    const r = prevShowPage?.apply(this, arguments);
    if (PRO_ROLES.includes(currentUser?.role)) { markActive(page); setSheet(false); }
    window.scrollTo?.({ top: 0 });
    return r;
  };

  // Signing out must not leave role chrome (bottom navs, shell classes) on top of the login page.
  document.getElementById("logoutButton")?.addEventListener("click", () => {
    document.getElementById("proBottomNav")?.remove();
    document.getElementById("proMoreSheet")?.remove();
    document.getElementById("studentBottomNav")?.remove();
    document.body.classList.remove("pro-shell", "student-mode", "pro-sheet-open");
    delete document.body.dataset.proRole;
  });

  // If a session was already restored before this script ran, upgrade it immediately.
  if (typeof currentUser !== "undefined" && currentUser && PRO_ROLES.includes(currentUser.role)) { buildShell(); window.updateDashboard(); }
})();
