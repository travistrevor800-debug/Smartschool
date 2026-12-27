/* Student experience upgrade: reference-style learning shell + Smartschool extras. */
(() => {
  const originalDashboardHTML = document.getElementById("dashboardPage")?.innerHTML || "";
  const originalUpdateDashboard = window.updateDashboard;
  const originalApplyRoleAccess = window.applyRoleAccess;
  const originalShowPage = window.showPage;

  const studentPages = [
    ["dashboard","⌂","Home"],
    ["assignments","▤","Work"],
    ["lessons","▶","Learn"],
    ["progress","★","Progress"],
    ["examinations","▣","Exams"]
  ];

  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));

  let resolvedStudentRecord = null;
  let resolvedStudentUserId = null;

  function currentStudent() {
    if (resolvedStudentUserId === currentUser?.id) return resolvedStudentRecord;
    return (students || []).find(s => s.profileId === currentUser?.id) ||
      (students || []).find(s => s.id && s.profile_id === currentUser?.id) || null;
  }

  async function resolveStudent() {
    const userId = currentUser?.id;
    if (!userId) return null;
    if (resolvedStudentUserId !== userId) {
      resolvedStudentRecord = null;
      resolvedStudentUserId = userId;
    }
    if (resolvedStudentRecord) return resolvedStudentRecord;
    const local = (students || []).find(s => s.profileId === userId) ||
      (students || []).find(s => s.id && s.profile_id === userId) || null;
    if (local) {
      resolvedStudentRecord = local;
      return local;
    }
    const {data,error}=await sb.from("students")
      .select("id,admission_no,full_name,class_id,classes(name,grade,stream)")
      .eq("profile_id",userId).maybeSingle();
    if(error) throw error;
    if(currentUser?.id !== userId) return null;
    if(!data) return null;
    resolvedStudentRecord = {
      id:data.id, admission:data.admission_no, name:data.full_name,
      classId:data.class_id, className:data.classes?.name || "Class",
      grade:data.classes?.grade || null, stream:data.classes?.stream || ""
    };
    return resolvedStudentRecord;
  }

  function ensureBottomNav() {
    let nav=document.getElementById("studentBottomNav");
    if(!nav) {
      nav=document.createElement("nav");
      nav.id="studentBottomNav";
      nav.className="student-bottom-nav";
      nav.setAttribute("aria-label","Student navigation");
      document.body.appendChild(nav);
    }
    nav.innerHTML=studentPages.map(([page,icon,label]) =>
      '<button type="button" data-student-page="'+page+'" aria-label="'+label+'"><span>'+icon+'</span><small>'+label+'</small></button>'
    ).join("");
    nav.querySelectorAll("[data-student-page]").forEach(btn=>{
      btn.addEventListener("click",()=>window.showPage(btn.dataset.studentPage));
    });
  }

  async function renderStudentHome() {
    const host=document.getElementById("dashboardPage");
    if(!host || currentUser?.role!=="student") return;
    const student=await resolveStudent();
    const ownResults=(results||[]).filter(r=>student && r.studentId===student.id);
    const ownAttendance=(attendanceRecords||[]).filter(r=>student && r.studentId===student.id);
    const ownFees=(fees||[]).filter(r=>student && r.admission===student.admission);
    const average=ownResults.length ? ownResults.reduce((n,r)=>n+Number(r.marks||0),0)/ownResults.length : null;
    const present=ownAttendance.filter(r=>String(r.status).toLowerCase()==="present").length;
    const attendanceRate=ownAttendance.length ? Math.round(present/ownAttendance.length*100) : null;
    const todayStart=new Date();todayStart.setHours(0,0,0,0);
    const dueItems=(assignments||[]).map(a=>({a,d:a.dueDate?new Date(a.dueDate+"T00:00:00"):null})).filter(x=>!x.d||x.d>=todayStart).sort((x,y)=>(x.d||1e15)-(y.d||1e15));
    const pending=dueItems.length;
    const nextLesson=(lessons||[]).filter(l=>l.scheduledAt&&new Date(l.scheduledAt)>=new Date()).sort((x,y)=>new Date(x.scheduledAt)-new Date(y.scheduledAt))[0];
    const when=d=>{const k=Math.round((d-todayStart)/86400000);return k===0?"Due today":k===1?"Due tomorrow":"Due in "+k+" days";};
    const announcementList=(announcements||[]).slice(0,3);
    const balance=ownFees.reduce((n,f)=>n+Math.max(0,Number(f.total||0)-Number(f.paid||0)),0);
    host.innerHTML=`
      <div class="student-welcome-banner">
        <div><span class="student-eyebrow">KIRIMUNGE SENIOR SCHOOL</span>
          <h2>Hello, ${esc(student?.name || currentUser.username)} 👋</h2>
          <p>${esc(student?.className || "Your learning space")} · Your school day, in one place.</p>
        </div><div class="student-welcome-mark">✦</div>
      </div>
      <div class="student-stat-grid">
        <article><small>My average</small><strong>${average===null?"—":average.toFixed(1)+"%"}</strong><span>Across recorded results</span></article>
        <article><small>Attendance</small><strong>${attendanceRate===null?"—":attendanceRate+"%"}</strong><span>Based on marked days</span></article>
        <article><small>Assignments</small><strong>${pending}</strong><span>Still open</span></article>
        <article><small>Fee balance</small><strong>${balance.toLocaleString("en-KE",{style:"currency",currency:"KES",maximumFractionDigits:0})}</strong><span>Private student account</span></article>
      </div>
      <section class="student-section">
        <div class="student-section-heading"><div><h3>Up next</h3><p>Your nearest deadlines and lesson.</p></div><button class="student-link" data-student-go="assignments">All work</button></div>
        <div class="student-announcement-list">${(nextLesson?'<article><b>▶ '+esc(nextLesson.title)+'</b><p>'+esc(nextLesson.subject)+' lesson</p><small>'+esc(new Date(nextLesson.scheduledAt).toLocaleString("en-KE",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))+'</small></article>':'')+dueItems.slice(0,3).map(x=>'<article><b>✎ '+esc(x.a.title)+'</b><p>'+esc(x.a.subject||"Assignment")+'</p><small>'+(x.d?when(x.d):"No due date")+'</small></article>').join("")||'<p class="student-empty">Nothing due. Enjoy the break!</p>'}</div>
      </section>
      <section class="student-section">
        <div class="student-section-heading"><div><h3>Continue learning</h3><p>Pick up where you left off.</p></div></div>
        <div class="student-action-grid">
          <button data-student-go="lessons"><span>▶</span><b>Let's Learn</b><small>Lessons & revision</small></button>
          <button data-student-go="examinations"><span>▣</span><b>Test Out</b><small>Timed exams & CATs</small></button>
          <button data-student-go="assignments"><span>✎</span><b>My Work</b><small>Homework & submissions</small></button>
          <button data-student-go="results"><span>▥</span><b>Report Cards</b><small>Results & teacher remarks</small></button>
        </div>
      </section>
      <section class="student-section">
        <div class="student-section-heading"><div><h3>My Smartschool</h3><p>More than the learning features in the reference.</p></div></div>
        <div class="student-feature-list">
          <button data-student-go="attendance"><span>📅</span><div><b>Attendance</b><small>Daily attendance history</small></div><i>›</i></button>
          <button data-student-go="fees"><span>💳</span><div><b>Fees & receipts</b><small>View your fee balance and payments</small></div><i>›</i></button>
          <button data-student-go="announcements"><span>📢</span><div><b>School announcements</b><small>Important notices from staff</small></div><i>›</i></button>
          <button data-student-go="documents"><span>📁</span><div><b>My documents</b><small>Secure school documents</small></div><i>›</i></button>
          <button data-student-go="notifications"><span>🔔</span><div><b>Notifications</b><small>School updates</small></div><i>›</i></button>
          <button data-student-go="contests"><span>🏆</span><div><b>Competitions</b><small>Academic challenges</small></div><i>›</i></button>
        </div>
      </section>
      <section class="student-section">
        <div class="student-section-heading"><div><h3>Latest announcements</h3><p>Updates shared with students.</p></div><button class="student-link" data-student-go="announcements">See all</button></div>
        <div class="student-announcement-list">${announcementList.map(a=>'<article><b>'+esc(a.title)+'</b><p>'+esc(a.message)+'</p><small>'+esc(a.date||"School update")+'</small></article>').join("") || '<p class="student-empty">No announcements have been published yet.</p>'}</div>
      </section>
      <p class="student-home-footnote">Your grades, attendance, fees and documents are shown according to your student account permissions.</p>`;
    host.querySelectorAll("[data-student-go]").forEach(btn=>btn.addEventListener("click",()=>window.showPage(btn.dataset.studentGo)));
    ensureBottomNav();
    document.body.classList.add("student-mode");
  }

  async function renderStudentProgress() {
    if(currentUser?.role!=="student") return;
    const student=await resolveStudent();
    const own=(results||[]).filter(r=>student && r.studentId===student.id);
    const bySubject=new Map();
    own.forEach(r=>{
      const arr=bySubject.get(r.subject)||[];
      arr.push(Number(r.marks||0)); bySubject.set(r.subject,arr);
    });
    const subjectRows=[...bySubject.entries()].map(([name,marks])=>({
      name,average:marks.reduce((a,b)=>a+b,0)/marks.length,count:marks.length
    })).sort((a,b)=>a.name.localeCompare(b.name));
    const average=own.length?own.reduce((n,r)=>n+Number(r.marks||0),0)/own.length:null;
    contentPage.innerHTML=`
      <div class="page-header"><div><h2>My learning progress</h2><p>Your own academic performance and milestones.</p></div></div>
      <div class="student-progress-hero"><small>OVERALL RECORDED AVERAGE</small><strong>${average===null?"—":average.toFixed(1)+"%"}</strong><p>${own.length} result entries recorded</p></div>
      <div class="panel"><h3>Performance by subject</h3>${subjectRows.length?'<div class="student-progress-list">'+subjectRows.map(row=>'<div><div><b>'+esc(row.name)+'</b><strong>'+row.average.toFixed(1)+'%</strong></div><div class="student-progress-track"><span style="width:'+Math.max(0,Math.min(100,row.average))+'%"></span></div><small>'+row.count+' recorded assessment(s)</small></div>').join("")+'</div>':'<p class="muted">Your subject progress will appear here when results are published.</p>'}</div>
      <div class="panel"><h3>My recent results</h3><div class="table-wrapper"><table><thead><tr><th>Subject</th><th>Assessment</th><th>Term</th><th>Score</th><th>Grade</th></tr></thead><tbody>${own.slice().sort((a,b)=>String(b.year).localeCompare(String(a.year))).slice(0,12).map(r=>'<tr><td>'+esc(r.subject)+'</td><td>'+esc(r.assessmentType)+'</td><td>'+esc(r.term)+'</td><td>'+Number(r.marks).toFixed(1)+'%</td><td>'+esc(r.grade)+'</td></tr>').join("")||'<tr><td colspan="5">No results published yet.</td></tr>'}</tbody></table></div></div>
      <div class="student-progress-note">Class and regional rankings are not fabricated. A verified leaderboard can be enabled when the school publishes an approved ranking dataset.</div>`;
  }

  async function renderStudentDocuments() {
    const student=await resolveStudent();
    if(!student) {
      contentPage.innerHTML='<div class="panel"><h3>Student record not linked</h3><p>Please ask the school administrator to link your student profile before viewing documents.</p></div>';
      return;
    }
    const labels={passport_photo:"Passport photograph",kcpe_kjsea_certificate:"KCPE / KJSEA result slip or certificate",birth_certificate:"Birth certificate",parent_id:"Parent / guardian ID"};
    const docs=(studentDocuments||[]).filter(d=>d.student_id===student.id);
    contentPage.innerHTML='<div class="page-header"><div><h2>My documents</h2><p>View and download documents linked to your student record.</p></div></div><div class="student-doc-grid">'+Object.entries(labels).map(([type,label])=>{
      const matches=docs.filter(d=>d.document_type===type);
      return '<section class="panel"><h3>'+label+'</h3>'+(matches.length?matches.map(d=>'<div class="student-doc-row"><span>'+esc(d.file_name)+'</span><button type="button" data-student-doc="'+esc(d.id)+'">Open / download</button></div>').join(""):'<p class="muted">Not uploaded yet.</p>')+'</section>';
    }).join("")+'</div><div id="studentOwnDocPreview" class="panel" hidden></div>';
    contentPage.querySelectorAll("[data-student-doc]").forEach(btn=>btn.addEventListener("click",async()=>{
      const doc=docs.find(d=>d.id===btn.dataset.studentDoc); if(!doc)return;
      btn.disabled=true;
      try {
        const {data,error}=await sb.storage.from("student-documents").createSignedUrl(doc.object_path,300);
        if(error)throw error;
        const preview=document.getElementById("studentOwnDocPreview");
        preview.hidden=false;
        preview.innerHTML='<h3>'+esc(doc.file_name)+'</h3><p><a href="'+esc(data.signedUrl)+'" target="_blank" rel="noopener">Open secure document</a></p>';
        window.open(data.signedUrl,"_blank","noopener");
      } catch(e) { alert("Could not open this document: "+e.message); }
      finally {btn.disabled=false;}
    }));
  }

  window.updateDashboard=function() {
    if(currentUser?.role==="student") return renderStudentHome();
    document.body.classList.remove("student-mode");
    document.getElementById("studentBottomNav")?.remove();
    return originalUpdateDashboard?.();
  };

  window.applyRoleAccess=function() {
    originalApplyRoleAccess?.();
    if(currentUser?.role==="student") {
      document.body.classList.add("student-mode");
      ensureBottomNav();
    } else {
      document.body.classList.remove("student-mode");
      document.getElementById("studentBottomNav")?.remove();
    }
  };

  window.showPage=function(page) {
    if(currentUser?.role==="student" && page==="progress") {
      document.getElementById("dashboardPage").classList.add("hidden");
      document.getElementById("contentPage").classList.remove("hidden");
      document.querySelectorAll(".nav-item").forEach(item=>item.classList.remove("active"));
      document.getElementById("pageTitle").textContent="My progress";
      document.getElementById("welcomeMessage").textContent="Track your learning journey.";
      void renderStudentProgress().catch(error => {
        console.error("Could not load student progress:", error);
        contentPage.innerHTML='<div class="panel"><h3>Progress unavailable</h3><p>Your student record could not be verified. Please contact the school administrator.</p></div>';
      });
      return;
    }
    if(currentUser?.role==="student" && page==="documents") {
      document.getElementById("dashboardPage").classList.add("hidden");
      document.getElementById("contentPage").classList.remove("hidden");
      document.querySelectorAll(".nav-item").forEach(item=>item.classList.remove("active"));
      document.getElementById("pageTitle").textContent="My documents";
      document.getElementById("welcomeMessage").textContent="Your secure student document file.";
      void renderStudentDocuments();
      return;
    }
    const result=originalShowPage?.(page);
    if(currentUser?.role==="student") {
      document.body.classList.add("student-mode");
      document.querySelectorAll("[data-student-page]").forEach(btn=>btn.classList.toggle("active",btn.dataset.studentPage===page));
    }
    return result;
  };

  // Student-only access to personal documents and the student progress view.
  if(window.rolePermissions?.student) {
    if(!rolePermissions.student.includes("documents")) rolePermissions.student.push("documents");
  }
  document.addEventListener("DOMContentLoaded",()=>{if(currentUser?.role==="student")void renderStudentHome();});
})();