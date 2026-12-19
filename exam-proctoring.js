/* Smartschool exam camera/microphone proctoring.
 * Student media is OFF until the student explicitly opts in.
 * Every participant receives a short-lived, room-scoped JaaS JWT from the
 * server after the server verifies their authenticated role and exam access.
 */
(function () {
  "use strict";

  const JITSI_DOMAIN = "8x8.vc";
  let apiScriptPromise = null;
  let studentApi = null;
  let teacherApi = null;
  let studentAttemptId = null;
  let studentConsent = false;
  let teacherOverlay = null;
  let teacherRosterTimer = null;

  function loadApi() {
    if (window.JitsiMeetExternalAPI) return Promise.resolve();
    if (apiScriptPromise) return apiScriptPromise;
    apiScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://" + JITSI_DOMAIN + "/external_api.js";
      script.async = true;
      script.onload = () => window.JitsiMeetExternalAPI ? resolve() : reject(new Error("The video meeting service did not initialize."));
      script.onerror = () => reject(new Error("Could not load the camera and microphone service. Check your internet connection."));
      document.head.appendChild(script);
    });
    return apiScriptPromise;
  }

  function displayName() {
    return currentUser?.full_name || currentUser?.fullName || currentUser?.username || currentUser?.name || currentUser?.email || "Smartschool participant";
  }

  async function makeApi(container, assessmentId, attemptId, isTeacher, expectedRoomName) {
    const { data: sessionData, error: sessionError } = await sb.auth.getSession();
    if (sessionError || !sessionData?.session?.access_token) {
      throw new Error("Your Smartschool session has expired. Sign in again.");
    }
    const response = await fetch("/api/exam-proctor-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + sessionData.session.access_token
      },
      body: JSON.stringify({ assessmentId, attemptId: attemptId || null })
    });
    const tokenData = await response.json().catch(() => ({}));
    if (!response.ok || !tokenData.jwt) {
      throw new Error(tokenData.error || "The secure examination session could not be authorized.");
    }
    if (expectedRoomName && tokenData.roomName !== expectedRoomName) {
      throw new Error("The authorized examination room did not match this assessment.");
    }
    await loadApi();
    return new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
      roomName: tokenData.roomName,
      jwt: tokenData.jwt,
      parentNode: container,
      width: "100%",
      height: "100%",
      lang: "en",
      userInfo: { displayName: displayName() },
      configOverwrite: {
        prejoinPageEnabled: false,
        startWithAudioMuted: !!isTeacher,
        startWithVideoMuted: !!isTeacher,
        disableDeepLinking: true,
        disableInviteFunctions: true,
        doNotStoreRoom: true,
        recordingService: { enabled: false },
        liveStreaming: { enabled: false }
      },
      interfaceConfigOverwrite: {
        TOOLBAR_BUTTONS: ["microphone", "camera", "hangup", "tileview", "fullscreen", "settings", "raisehand"]
      }
    });
  }

  async function setConsent(attemptId, granted) {
    if (!attemptId) return;
    const { error } = await sb.rpc("set_exam_proctor_consent", {
      p_attempt: attemptId,
      p_granted: !!granted
    });
    if (error) throw error;
  }

  function stopStudentMeeting() {
    if (studentApi) {
      try { studentApi.dispose(); } catch (_) {}
      studentApi = null;
    }
  }

  async function stopStudent() {
    const attemptId = studentAttemptId;
    const hadConsent = studentConsent;
    stopStudentMeeting();
    studentAttemptId = null;
    studentConsent = false;
    if (attemptId) { try { await setConsent(attemptId, false); } catch (error) { console.warn("Could not revoke exam media consent:", error); } }
  }

  function attachStudent(assessment, attemptId, examOverlay) {
    if (!examOverlay || !assessment?.proctor_room_name || !attemptId) return;
    studentAttemptId = attemptId;

    const panel = document.createElement("section");
    panel.className = "exam-proctor-student-panel";
    panel.setAttribute("aria-label", "Examination camera and microphone settings");
    panel.innerHTML = `
      <div class="exam-proctor-student-copy">
        <strong>Live examination supervision</strong>
        <span>Your camera and microphone are OFF by default. If you choose to enable them, your authorized examination supervisor can see and hear you during this examination. You may stop sharing at any time.</span>
      </div>
      <div class="exam-proctor-student-actions">
        <button type="button" class="primary-button" data-proctor-enable>Enable camera &amp; microphone</button>
        <button type="button" class="text-button" data-proctor-decline>Continue without media</button>
        <button type="button" class="text-button" data-proctor-stop hidden>Stop sharing</button>
      </div>
      <p class="exam-proctor-student-status" aria-live="polite">No camera or microphone is being shared.</p>
      <div class="exam-proctor-student-video" hidden></div>`;
    const header = examOverlay.querySelector(".secure-exam-header");
    if (header?.nextSibling) header.parentNode.insertBefore(panel, header.nextSibling);
    else examOverlay.querySelector(".secure-exam-panel")?.prepend(panel);

    const enable = panel.querySelector("[data-proctor-enable]");
    const decline = panel.querySelector("[data-proctor-decline]");
    const stop = panel.querySelector("[data-proctor-stop]");
    const status = panel.querySelector(".exam-proctor-student-status");
    const video = panel.querySelector(".exam-proctor-student-video");

    decline.addEventListener("click", async () => {
      await stopStudent();
      await setConsent(attemptId, false);
      status.textContent = "Camera and microphone remain off. Your examination can continue.";
      stop.hidden = true;
      enable.disabled = true;
      decline.disabled = true;
    });

    enable.addEventListener("click", async () => {
      if (studentApi) return;
      enable.disabled = true;
      decline.disabled = true;
      status.textContent = "Requesting camera and microphone permission…";
      video.hidden = false;
      try {
        // This action is only invoked after the student's explicit click.
        studentApi = await makeApi(video, assessment.id, attemptId, false, assessment.proctor_room_name);
        studentConsent = true;
        studentAttemptId = attemptId;
        await setConsent(attemptId, true);
        status.textContent = "Camera and microphone session started. Use the meeting controls to mute or turn off your camera at any time, or stop sharing below.";
        stop.hidden = false;
        studentApi.addEventListener("cameraError", () => { status.textContent = "Camera access is unavailable. Check browser permission settings; the teacher may not see your video."; });
        studentApi.addEventListener("micError", () => { status.textContent = "Microphone access is unavailable. Check browser permission settings; the teacher may not hear you."; });
        studentApi.addEventListener("readyToClose", () => { void stopStudent(); status.textContent = "Camera and microphone session ended."; stop.hidden = true; });
      } catch (error) {
        stopStudentMeeting();
        studentConsent = false;
        status.textContent = (error?.message || "The camera and microphone could not be started.") + " Check browser permissions or continue without media.";
        video.hidden = true;
        enable.disabled = false;
        decline.disabled = false;
      }
    });
    stop.addEventListener("click", async () => {
      await stopStudent();
      status.textContent = "You stopped sharing your camera and microphone. Your examination can continue.";
      stop.hidden = true;
      enable.disabled = true;
      decline.disabled = true;
    });
  }

  async function openTeacher(assessmentId, button) {
    if (!currentUser || !["admin", "teacher", "class_teacher"].includes(currentUser.role)) {
      alert("Only an administrator or assigned teacher can supervise this examination.");
      return;
    }
    if (teacherApi) {
      alert("An examination supervision room is already open. Close it before opening another.");
      return;
    }
    button.disabled = true;
    try {
      // The assessments RLS policies limit this lookup to administrators
      // and teachers assigned to the relevant class/subject.
      const { data, error } = await sb.from("assessments")
        .select("id,title,class_id,subject_id,proctor_room_name,starts_at,duration_minutes,classes(name),subjects(name)")
        .eq("id", assessmentId)
        .single();
      if (error) throw error;
      if (!data?.proctor_room_name) throw new Error("This examination does not have a supervision room.");
      const examStart = new Date(data.starts_at).getTime();
      const examEnd = examStart + Number(data.duration_minutes) * 60000;
      if (Date.now() < examStart - 15 * 60000 || Date.now() > examEnd + 5 * 60000) {
        throw new Error("Live supervision is available from 15 minutes before the examination until 5 minutes after its scheduled end.");
      }
      if (currentUser.role === "teacher" && typeof teacherCanAccessPair === "function" && !teacherCanAccessPair(data.class_id, data.subject_id)) {
        throw new Error("You are not assigned to supervise this class and subject.");
      }
      if (currentUser.role === "class_teacher" && typeof assignedClassIds === "function" && !assignedClassIds().has(data.class_id)) {
        throw new Error("You are not assigned to supervise this class.");
      }

      teacherOverlay = document.createElement("div");
      teacherOverlay.className = "exam-proctor-teacher-overlay";
      teacherOverlay.innerHTML = `
        <section class="exam-proctor-teacher-panel" role="dialog" aria-modal="true" aria-labelledby="examProctorTitle">
          <header class="exam-proctor-teacher-header">
            <div><span>LIVE EXAM SUPERVISION</span><h2 id="examProctorTitle"></h2><p class="exam-proctor-teacher-meta"></p></div>
            <button type="button" data-proctor-close>Close supervision</button>
          </header>
          <p class="exam-proctor-teacher-notice">Student camera and microphone streams appear only after each student explicitly enables them. Your own microphone and camera start OFF.</p>
          <div class="exam-proctor-roster" aria-label="Candidate consent status">Loading candidate status…</div>
          <div class="exam-proctor-teacher-frame" aria-label="Live student camera and microphone conference"></div>
          <p class="exam-proctor-teacher-status" aria-live="polite">Waiting for students to join and enable their media…</p>
        </section>`;
      teacherOverlay.querySelector("#examProctorTitle").textContent = data.title;
      teacherOverlay.querySelector(".exam-proctor-teacher-meta").textContent =
        (data.classes?.name || "Class") + " • " + (data.subjects?.name || "Subject");
      document.body.appendChild(teacherOverlay);
      teacherOverlay.querySelector("[data-proctor-close]").addEventListener("click", closeTeacher);

      const frame = teacherOverlay.querySelector(".exam-proctor-teacher-frame");
      teacherApi = await makeApi(frame, data.id, null, true, data.proctor_room_name);
      const roster = teacherOverlay.querySelector(".exam-proctor-roster");
      const refresh = () => refreshRoster(data.id, roster);
      void refresh();
      teacherRosterTimer = window.setInterval(refresh, 5000);
      teacherApi.addEventListener("participantJoined", () => updateParticipantCount());
      teacherApi.addEventListener("participantLeft", () => updateParticipantCount());
      teacherApi.addEventListener("videoConferenceJoined", () => {
        const status = teacherOverlay?.querySelector(".exam-proctor-teacher-status");
        if (status) status.textContent = "Connected. Students who have opted in will appear here.";
        try { teacherApi.executeCommand("toggleTileView"); } catch (_) {}
      });
      teacherApi.addEventListener("readyToClose", closeTeacher);
    } catch (error) {
      closeTeacher();
      alert(error?.message || "Could not open examination supervision.");
    } finally {
      button.disabled = false;
    }
  }

  async function refreshRoster(assessmentId, host) {
    if (!host || !teacherOverlay) return;
    try {
      const { data: attempts, error } = await sb.from("attempts")
        .select("id,student_id,submitted_at,students(full_name,admission_no)")
        .eq("assessment_id", assessmentId)
        .order("started_at", { ascending: true });
      if (error) throw error;
      if (!attempts?.length) { host.textContent = "No students have started this examination yet."; return; }
      const ids = attempts.map(row => row.id);
      const { data: consents, error: consentError } = await sb.from("exam_proctor_consents")
        .select("attempt_id,consent_granted,updated_at")
        .in("attempt_id", ids);
      if (consentError) throw consentError;
      const consentMap = new Map((consents || []).map(row => [row.attempt_id, row]));
      host.innerHTML = attempts.map(row => {
        const student = row.students || {};
        const consent = consentMap.get(row.id);
        const state = row.submitted_at ? "Submitted" : consent?.consent_granted ? "Consent granted" : "Media not shared";
        return '<div class="exam-proctor-roster-row"><span><b>' + escapeHTML(student.full_name || "Student") + '</b><small>' + escapeHTML(student.admission_no || "") + '</small></span><span>' + state + '</span></div>';
      }).join("");
    } catch (error) {
      host.textContent = "Candidate consent status is unavailable. Live participants will still appear in the video panel.";
      console.warn("Exam proctor roster could not be refreshed:", error);
    }
  }

  function updateParticipantCount() {
    if (!teacherApi || !teacherOverlay) return;
    try {
      const count = teacherApi.getNumberOfParticipants();
      const status = teacherOverlay.querySelector(".exam-proctor-teacher-status");
      if (status) status.textContent = Math.max(0, count - 1) + " other participant(s) in the supervision room. Students must enable their own media to be seen or heard.";
    } catch (_) {}
  }

  function closeTeacher() {
    if (teacherRosterTimer) window.clearInterval(teacherRosterTimer);
    teacherRosterTimer = null;
    if (teacherApi) {
      try { teacherApi.dispose(); } catch (_) {}
      teacherApi = null;
    }
    teacherOverlay?.remove();
    teacherOverlay = null;
  }

  const style = document.createElement("style");
  style.textContent = `
    .exam-proctor-student-panel{display:grid;gap:9px;padding:12px 16px;background:#edf6ff;border-bottom:1px solid #c9ddf2;color:#17365b}
    .exam-proctor-student-copy{display:grid;gap:4px}.exam-proctor-student-copy span,.exam-proctor-student-status{font-size:.82rem;line-height:1.4}
    .exam-proctor-student-actions{display:flex;gap:9px;flex-wrap:wrap;align-items:center}
    .exam-proctor-student-status{margin:0;color:#38577f}
    .exam-proctor-student-video{width:100%;height:min(32vh,300px);min-height:180px;background:#101828;border-radius:9px;overflow:hidden}
    .exam-proctor-student-video iframe{width:100%!important;height:100%!important;border:0!important}
    .exam-proctor-teacher-overlay{position:fixed;inset:0;z-index:25000;background:#050b16;display:grid;place-items:stretch;color:#172b4d}
    .exam-proctor-teacher-panel{height:100dvh;width:100vw;display:flex;flex-direction:column;background:#fff;overflow:hidden}
    .exam-proctor-teacher-header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 18px;background:#14284b;color:#fff}
    .exam-proctor-teacher-header span{font-size:.7rem;letter-spacing:.12em;font-weight:800;color:#f1c75b}
    .exam-proctor-teacher-header h2{margin:4px 0;color:#fff;font-size:1.15rem}
    .exam-proctor-teacher-header p{margin:0;color:#d7e0ed;font-size:.82rem}
    .exam-proctor-teacher-header button{border:0;border-radius:8px;padding:10px 14px;background:#b42318;color:#fff;font-weight:700}
    .exam-proctor-teacher-notice{margin:0;padding:10px 16px;background:#fff5dc;color:#755116;font-size:.82rem}
    .exam-proctor-roster{max-height:120px;overflow:auto;padding:6px 14px;background:#f8fafc;border-bottom:1px solid #e3e8ef;font-size:.78rem}.exam-proctor-roster-row{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px solid #e6ebf2}.exam-proctor-roster-row small{display:block;color:#667085}.exam-proctor-teacher-frame{flex:1;min-height:0;width:100%;background:#101828}
    .exam-proctor-teacher-frame iframe{width:100%!important;height:100%!important;border:0!important}
    .exam-proctor-teacher-status{margin:0;padding:8px 14px;font-size:.8rem;color:#53647b;background:#f8fafc}
    @media(max-width:600px){.exam-proctor-student-actions{align-items:stretch;flex-direction:column}.exam-proctor-student-actions button{width:100%}.exam-proctor-teacher-header{padding:9px}.exam-proctor-teacher-header h2{font-size:1rem}.exam-proctor-teacher-header button{padding:8px;font-size:.75rem}}
  `;
  document.head.appendChild(style);

  if (contentPage && !contentPage.dataset.examProctorHandler) {
    contentPage.dataset.examProctorHandler = "1";
    contentPage.addEventListener("click", event => {
      const button = event.target.closest("[data-exam-proctor]");
      if (button) void openTeacher(button.dataset.examProctor, button);
    });
  }

  window.SmartschoolExamProctor = { attachStudent, stopStudent, openTeacher, closeTeacher };
})();