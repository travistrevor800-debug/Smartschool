(function () {
  "use strict";
  let studentApi = null;
  let teacherApi = null;
  let heartbeatTimer = null;
  let dashboardTimer = null;
  let jitsiLoader = null;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const getSessionToken = async () => {
    const { data, error } = await sb.auth.getSession();
    if (error || !data?.session?.access_token) throw new Error("Please sign in again to continue.");
    return data.session.access_token;
  };
  async function tokenFor(attemptId, moderator) {
    const response = await fetch("/api/jaas-token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await getSessionToken() },
      body: JSON.stringify({ attemptId, moderator: !!moderator })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Secure video room could not be authorised.");
    return data;
  }
  async function loadJitsi(appId) {
    if (window.JitsiMeetExternalAPI) return;
    if (jitsiLoader) return jitsiLoader;
    jitsiLoader = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://8x8.vc/" + encodeURIComponent(appId) + "/external_api.js";
      script.async = true;
      script.onload = () => window.JitsiMeetExternalAPI ? resolve() : reject(new Error("JaaS video API did not load."));
      script.onerror = () => reject(new Error("Could not load the secure video service. Check your connection."));
      document.head.appendChild(script);
    });
    return jitsiLoader;
  }
  function dispose(api) { try { api?.dispose(); } catch (_) {} }

  async function requestConsent() {
    const camera = window.confirm("LIVE EXAM CAMERA CONSENT\n\nThis examination requires your webcam to be active so the authorised invigilator can see you during the exam. Your browser will show its camera permission prompt. Continue and allow camera access?");
    if (!camera) {
      alert("Camera consent is required for this proctored examination. The examination has not been started.");
      return null;
    }
    const microphone = window.confirm("OPTIONAL MICROPHONE\n\nWould you also like to allow microphone audio? If you choose No, your microphone stays unavailable to the invigilator. You can keep it muted even if you allow it.");
    return { camera: true, microphone };
  }

  async function startStudent(attemptId, consent, mount) {
    if (!consent?.camera) throw new Error("Camera consent is required.");
    const { error } = await sb.rpc("set_exam_proctor_consent", {
      p_attempt: attemptId, p_camera: true, p_microphone: !!consent.microphone
    });
    if (error) throw error;
    const room = await tokenFor(attemptId, false);
    await loadJitsi(room.appId);
    mount.innerHTML = '<div class="exam-proctor-status" role="status">Connecting to the examination invigilator…</div><div class="exam-proctor-frame"></div><small class="exam-proctor-note">Camera sharing is active. Your microphone starts muted. Use the meeting microphone control only if you granted microphone permission.</small>';
    const frame = mount.querySelector(".exam-proctor-frame");
    studentApi = new window.JitsiMeetExternalAPI("8x8.vc", {
      roomName: room.roomName, jwt: room.token, parentNode: frame, width: "100%", height: "100%",
      userInfo: { displayName: room.displayName || currentUser?.full_name || "Student" },
      configOverwrite: {
        prejoinPageEnabled: false, startWithAudioMuted: true, startWithVideoMuted: false,
        disableDeepLinking: true, disableInviteFunctions: true,
        toolbarButtons: consent.microphone ? ["camera","microphone","hangup","tileview"] : ["camera","hangup","tileview"]
      },
      interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, SHOW_WATERMARK_FOR_GUESTS: false }
    });
    studentApi.addEventListener("videoConferenceJoined", () => {
      const status = mount.querySelector(".exam-proctor-status");
      if (status) status.textContent = "Proctor session connected · Invigilator room joined";
    });
    studentApi.addEventListener("cameraError", () => {
      const status = mount.querySelector(".exam-proctor-status");
      if (status) status.textContent = "Camera access failed. Check browser permissions and reconnect.";
    });
    const heartbeat = () => { void sb.rpc("touch_exam_proctor_heartbeat", { p_attempt: attemptId }); };
    heartbeat();
    heartbeatTimer = window.setInterval(heartbeat, 10000);
  }

  function stopStudent() {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    dispose(studentApi);
    studentApi = null;
  }

  async function openTeacherRoom(attemptId, examTitle) {
    if (teacherApi) { alert("A monitoring room is already open. Close it before opening another."); return; }
    const room = await tokenFor(attemptId, true);
    await loadJitsi(room.appId);
    const overlay = document.createElement("div");
    overlay.className = "exam-proctor-modal";
    overlay.innerHTML = '<section class="exam-proctor-modal-panel"><header><div><b>LIVE EXAM MONITORING</b><h2></h2><p>Only students who have consented to camera sharing can join.</p></div><button type="button" class="exam-proctor-close">Close monitoring</button></header><div class="exam-proctor-teacher-frame"></div></section>';
    overlay.querySelector("h2").textContent = examTitle || "Examination";
    document.body.appendChild(overlay);
    teacherApi = new window.JitsiMeetExternalAPI("8x8.vc", {
      roomName: room.roomName, jwt: room.token, parentNode: overlay.querySelector(".exam-proctor-teacher-frame"),
      width: "100%", height: "100%", userInfo: { displayName: room.displayName || "Invigilator" },
      configOverwrite: { prejoinPageEnabled: false, startWithAudioMuted: true, startWithVideoMuted: true, disableDeepLinking: true, disableInviteFunctions: true },
      interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, SHOW_WATERMARK_FOR_GUESTS: false }
    });
    teacherApi.addEventListener("videoConferenceJoined", () => {
      try { teacherApi.executeCommand("setTileView", true); } catch (_) {}
    });
    teacherApi.addEventListener("participantJoined", () => {
      try { teacherApi.executeCommand("setTileView", true); } catch (_) {}
    });
    overlay.querySelector(".exam-proctor-close").addEventListener("click", () => {
      dispose(teacherApi); teacherApi = null; overlay.remove();
    });
    teacherApi.addEventListener("readyToClose", () => {
      dispose(teacherApi); teacherApi = null; overlay.remove();
    });
  }

  async function renderDashboard(host, assessments) {
    if (dashboardTimer) clearInterval(dashboardTimer);
    const eligible = (assessments || []).filter(a => a.proctoring_enabled);
    const section = document.createElement("section");
    section.className = "panel exam-proctor-dashboard";
    section.innerHTML = '<div class="exam-proctor-dashboard-head"><div><h3>Live exam monitoring</h3><p>Live attendance, camera consent, connection heartbeat and integrity events.</p></div><span class="exam-proctor-provider-status">Checking secure video service…</span></div><div class="exam-proctor-exam-list"></div>';
    const anchor = host.querySelector(".learning-grid");
    if (anchor) host.insertBefore(section, anchor);
    else host.appendChild(section);
    const provider = await fetch("/api/jaas-token").then(r => r.json()).catch(() => ({ configured: false }));
    const providerStatus = section.querySelector(".exam-proctor-provider-status");
    providerStatus.textContent = provider.configured ? "Secure video service ready" : "Secure video service needs configuration";
    providerStatus.classList.toggle("is-ready", !!provider.configured);
    const list = section.querySelector(".exam-proctor-exam-list");
    if (!eligible.length) {
      list.innerHTML = '<p class="exam-proctor-empty">No examinations have live camera proctoring enabled. Enable it when creating an examination.</p>';
      return;
    }
    const ids = eligible.map(a => a.id);
    const refresh = async () => {
      const { data, error } = await sb.from("attempts")
        .select("id,assessment_id,started_at,deadline_at,submitted_at,auto_submitted,proctor_last_seen_at,students(full_name,admission_no),exam_proctor_consents(consent_granted,camera_consented,microphone_consented,updated_at),integrity_events(event_type,occurred_at)")
        .in("assessment_id", ids).order("started_at", { ascending: false });
      if (error) {
        list.innerHTML = '<p class="exam-proctor-empty">Monitoring data could not be loaded: ' + esc(error.message) + '</p>';
        return;
      }
      const rows = data || [];
      list.innerHTML = eligible.map(exam => {
        const attempts = rows.filter(a => a.assessment_id === exam.id);
        const active = attempts.filter(a => !a.submitted_at);
        const live = active.filter(a => a.proctor_last_seen_at && Date.now() - new Date(a.proctor_last_seen_at).getTime() < 45000);
        const students = attempts.map(a => {
          const consent = Array.isArray(a.exam_proctor_consents) ? a.exam_proctor_consents[0] : a.exam_proctor_consents;
          const student = Array.isArray(a.students) ? a.students[0] : a.students;
          const events = a.integrity_events || [];
          const lastEvent = events.slice().sort((x,y)=>new Date(y.occurred_at)-new Date(x.occurred_at))[0];
          const online = !a.submitted_at && a.proctor_last_seen_at && Date.now()-new Date(a.proctor_last_seen_at).getTime()<45000;
          const state = a.submitted_at ? "Submitted" : online ? "Proctor session online" : consent?.camera_consented ? "Offline / reconnecting" : "Consent pending";
          return '<div class="exam-proctor-student"><div><b>'+esc(student?.full_name||"Student")+'</b><small>'+esc(student?.admission_no||"")+'</small></div><span class="exam-proctor-state '+(online?"online":a.submitted_at?"submitted":"pending")+'">'+state+'</span><small>Mic: '+(consent?.microphone_consented?"Allowed (starts muted)":"Not allowed")+'</small><small>'+events.length+' integrity event(s)'+(lastEvent?" · Last: "+esc(lastEvent.event_type.replaceAll("_"," ")):"")+'</small></div>';
        }).join("");
        const firstAttempt = active[0] || attempts[0];
        const canOpen = !!provider.configured && !!firstAttempt;
        return '<article class="exam-proctor-exam"><div class="exam-proctor-exam-title"><div><b>'+esc(exam.title)+'</b><small>'+esc(exam.classes?.name||"Class")+' · '+esc(exam.subjects?.name||"Subject")+'</small></div><span>'+live.length+' live / '+active.length+' active</span></div><div class="exam-proctor-students">'+(students||'<p class="exam-proctor-empty">No students have started this examination.</p>')+'</div><button type="button" class="primary-button exam-proctor-open-room" data-proctor-attempt="'+(firstAttempt?.id||"")+'" data-proctor-title="'+esc(exam.title)+'" '+(canOpen?"":"disabled")+'>Open live webcam monitoring</button></article>';
      }).join("");
    };
    await refresh();
    list.addEventListener("click", event => {
      const button = event.target.closest("[data-proctor-attempt]");
      if (!button || button.disabled) return;
      openTeacherRoom(button.dataset.proctorAttempt, button.dataset.proctorTitle).catch(error => alert(error.message || "Could not open the monitoring room."));
    });
    dashboardTimer = window.setInterval(() => { if (document.body.contains(section)) void refresh(); else { clearInterval(dashboardTimer); dashboardTimer = null; } }, 10000);
    if (!provider.configured) {
      const note = document.createElement("p");
      note.className = "exam-proctor-setup-note";
      note.textContent = "Before live video can start, add the JaaS App ID, API Key ID and RSA private key to Vercel as JAAS_APP_ID, JAAS_KEY_ID and JAAS_PRIVATE_KEY. Video monitoring stays disabled until these credentials are valid.";
      section.appendChild(note);
    }
  }

  window.SmartschoolExamProctor = { requestConsent, startStudent, stopStudent, renderDashboard };
  const style = document.createElement("style");
  style.textContent = `
    .exam-proctor-dashboard{margin:18px 0}.exam-proctor-dashboard-head,.exam-proctor-exam-title{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.exam-proctor-dashboard-head h3{margin:0}.exam-proctor-dashboard-head p,.exam-proctor-exam-title small{display:block;color:var(--muted,#667085);margin:5px 0}.exam-proctor-provider-status{font-size:12px;padding:6px 9px;border-radius:20px;background:#fff3cd;color:#8a5a00}.exam-proctor-provider-status.is-ready{background:#dcfce7;color:#166534}.exam-proctor-exam{border:1px solid var(--border,#e5e7eb);border-radius:12px;padding:14px;margin-top:12px}.exam-proctor-exam-title>span{font-size:12px;font-weight:700}.exam-proctor-students{display:grid;gap:8px;margin:12px 0}.exam-proctor-student{display:grid;grid-template-columns:minmax(100px,1fr) auto auto;gap:8px;align-items:center;padding:9px;background:var(--surface,#f8fafc);border-radius:8px;font-size:12px}.exam-proctor-student b,.exam-proctor-student small{display:block}.exam-proctor-student small{color:var(--muted,#667085);font-size:11px;margin-top:3px}.exam-proctor-state{font-weight:700}.exam-proctor-state.online{color:#15803d}.exam-proctor-state.submitted{color:#2563eb}.exam-proctor-state.pending{color:#a16207}.exam-proctor-empty,.exam-proctor-setup-note{font-size:13px;color:var(--muted,#667085)}.exam-proctor-setup-note{padding:10px;border-radius:8px;background:#fff7ed;color:#9a3412}.exam-proctor-open-room{margin-top:8px}.exam-proctor-modal{position:fixed;inset:0;z-index:100000;background:#050b16;padding:0;display:grid;place-items:stretch}.exam-proctor-modal-panel{height:100dvh;background:#0b1220;color:white;display:flex;flex-direction:column;padding:12px;box-sizing:border-box}.exam-proctor-modal-panel header{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.exam-proctor-modal-panel h2{margin:4px 0}.exam-proctor-modal-panel p{margin:4px 0;color:#cbd5e1;font-size:12px}.exam-proctor-modal-panel header button{border:0;border-radius:8px;padding:10px 14px;background:#b42318;color:white;font-weight:700}.exam-proctor-teacher-frame{flex:1;min-height:0;margin-top:10px;border-radius:10px;overflow:hidden}.exam-proctor-frame{height:190px;min-height:150px;border-radius:8px;overflow:hidden;background:#101828;margin-top:8px}.exam-proctor-status{font-size:12px;font-weight:700}.exam-proctor-note{display:block;margin-top:6px;font-size:11px;color:var(--muted,#667085)}.exam-proctor-consent{border:1px solid #dbeafe;background:#eff6ff;border-radius:10px;padding:10px;margin:8px 0}.exam-proctor-consent strong{display:block;margin-bottom:4px}.exam-proctor-consent p{font-size:12px;margin:0;color:#1e3a8a}@media(max-width:600px){.exam-proctor-student{grid-template-columns:1fr 1fr}.exam-proctor-student>small:last-child{grid-column:1/-1}.exam-proctor-frame{height:150px}}`;
  document.head.appendChild(style);
})();