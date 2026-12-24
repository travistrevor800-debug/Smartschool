/* Smartschool live lessons powered by the Jitsi Meet IFrame API.
   Public meet.jit.si is for pilot/testing; use Jitsi as a Service or a
   school-managed Jitsi deployment before production rollout. */
(function () {
  "use strict";

  const JITSI_DOMAIN = "meet.jit.si";
  let jitsiScriptPromise = null;
  let studentApi = null;
  let teacherApi = null;
  let teacherTimer = null;

  function loadJitsiApi() {
    if (window.JitsiMeetExternalAPI) return Promise.resolve();
    if (jitsiScriptPromise) return jitsiScriptPromise;
    jitsiScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://" + JITSI_DOMAIN + "/external_api.js";
      script.async = true;
      script.onload = () => window.JitsiMeetExternalAPI ? resolve() : reject(new Error("Jitsi API did not initialize."));
      script.onerror = () => reject(new Error("Could not load the live classroom service. Check your internet connection."));
      document.head.appendChild(script);
    });
    return jitsiScriptPromise;
  }

  async function getLessonRoom(lesson) {
    const { data, error } = await sb.from("lessons")
      .select("live_room_name")
      .eq("id", lesson.id)
      .single();
    if (error) throw error;
    if (!data || !data.live_room_name) throw new Error("This lesson does not have a live classroom yet. Ask an administrator to refresh the lesson.");
    return data.live_room_name;
  }

  function participantName() {
    return currentUser?.full_name || currentUser?.fullName || currentUser?.name || currentUser?.email || "Smartschool participant";
  }

  function disposeStudentApi() {
    if (!studentApi) return;
    try { studentApi.dispose(); } catch (_) {}
    studentApi = null;
  }

  function disposeTeacherApi() {
    if (!teacherApi) return;
    try { teacherApi.dispose(); } catch (_) {}
    teacherApi = null;
  }

  function makeMeeting(container, roomName, muted) {
    return loadJitsiApi().then(() => new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
      roomName,
      parentNode: container,
      width: "100%",
      height: "100%",
      lang: "en",
      userInfo: { displayName: participantName() },
      configOverwrite: {
        prejoinPageEnabled: false,
        startWithAudioMuted: !!muted,
        startWithVideoMuted: false,
        disableDeepLinking: true
      }
    }));
  }

  const originalOpenTimedLesson = window.openTimedLesson;
  if (typeof originalOpenTimedLesson === "function") {
    window.openTimedLesson = async function (lesson) {
      disposeStudentApi();
      await originalOpenTimedLesson(lesson);
      const overlay = document.getElementById("lessonSessionOverlay");
      if (overlay) overlay.classList.add("smartschool-live-overlay");
      const panel = overlay?.querySelector(".lesson-session-panel");
      if (!panel) return;
      const oldVideo = panel.querySelector(".lesson-session-video");
      if (oldVideo) oldVideo.remove();
      const heading = document.createElement("h3");
      heading.className = "live-classroom-heading";
      heading.textContent = "Live video classroom";
      const container = document.createElement("div");
      container.className = "smartschool-jitsi-frame";
      container.setAttribute("aria-label", "Live lesson video meeting");
      panel.insertBefore(heading, panel.querySelector(".lesson-session-clock"));
      panel.insertBefore(container, panel.querySelector(".lesson-session-note"));
      try {
        const roomName = await getLessonRoom(lesson);
        studentApi = await makeMeeting(container, roomName, true);
        studentApi.addEventListener("readyToClose", disposeStudentApi);
      } catch (error) {
        container.innerHTML = '<p class="live-classroom-error"></p>';
        container.querySelector("p").textContent = error.message || "The live classroom could not be opened.";
      }
    };
  }

  const originalFinishLesson = window.finishLessonSession;
  if (typeof originalFinishLesson === "function") {
    window.finishLessonSession = async function () {
      await originalFinishLesson.apply(this, arguments);
      disposeStudentApi();
    };
  }

  async function startTeacherClassroom(lesson, button) {
    if (teacherApi) {
      alert("A live classroom is already open on this device. End it before starting another.");
      return;
    }
    button.disabled = true;
    let overlay;
    try {
      const roomName = await getLessonRoom(lesson);
      overlay = document.createElement("div");
      overlay.className = "lesson-session-overlay smartschool-live-overlay";
      overlay.innerHTML = `
        <section class="lesson-session-panel smartschool-live-panel" role="dialog" aria-modal="true" aria-labelledby="liveTeacherTitle">
          <div class="live-classroom-top"><span class="learning-tag">Teacher live classroom</span><button type="button" class="live-classroom-end">End lesson</button></div>
          <h2 id="liveTeacherTitle"></h2>
          <p class="live-classroom-meta"></p>
          <div class="lesson-session-clock live-classroom-clock" aria-live="polite"></div>
          <div class="smartschool-jitsi-frame" aria-label="Teacher live lesson video meeting"></div>
          <p class="lesson-session-note">Students in this lesson's class can join from their Smartschool Lessons panel. The room closes when the lesson duration expires.</p>
        </section>`;
      overlay.querySelector("#liveTeacherTitle").textContent = lesson.title;
      overlay.querySelector(".live-classroom-meta").textContent = lesson.className + " • " + lesson.subject;
      document.body.appendChild(overlay);
      const container = overlay.querySelector(".smartschool-jitsi-frame");
      const roster = document.createElement("aside");
      roster.className = "smartschool-live-roster";
      roster.innerHTML = '<div class="smartschool-live-roster-heading"><strong>In this classroom</strong><span class="smartschool-live-roster-count">1</span></div><div class="smartschool-live-roster-list"><div class="smartschool-live-roster-empty">Waiting for students to join…</div></div>';
      container.insertAdjacentElement("afterend", roster);
      const rosterList = roster.querySelector(".smartschool-live-roster-list");
      const rosterCount = roster.querySelector(".smartschool-live-roster-count");
      const participants = new Map();
      const renderRoster = () => {
        const rows = Array.from(participants.values());
        rosterCount.textContent = String(rows.length + 1);
        rosterList.replaceChildren();
        if (!rows.length) {
          const empty = document.createElement("div");
          empty.className = "smartschool-live-roster-empty";
          empty.textContent = "You are live. Students will appear here as they join.";
          rosterList.appendChild(empty);
          return;
        }
        rows.forEach(person => {
          const item = document.createElement("div");
          item.className = "smartschool-live-roster-person";
          const avatar = document.createElement("span");
          avatar.className = "smartschool-live-roster-avatar";
          avatar.textContent = (person.displayName || "S").trim().charAt(0).toUpperCase();
          const name = document.createElement("span");
          name.className = "smartschool-live-roster-name";
          name.textContent = person.displayName || "Student";
          const state = document.createElement("small");
          state.textContent = "Connected";
          item.append(avatar, name, state);
          rosterList.appendChild(item);
        });
      };
      const syncParticipants = async () => {
        try {
          const people = await teacherApi.getParticipantsInfo();
          if (Array.isArray(people)) {
            participants.clear();
            people.forEach(person => {
              if (person && person.id) participants.set(person.id, person);
            });
            renderRoster();
          }
        } catch (_) {}
      };
      teacherApi = await makeMeeting(container, roomName, false);
      teacherApi.addEventListener("videoConferenceJoined", () => {
        try { teacherApi.executeCommand("setTileView", true); } catch (_) {}
        syncParticipants();
      });
      teacherApi.addEventListener("participantJoined", person => {
        if (person && person.id) participants.set(person.id, person);
        renderRoster();
        try { teacherApi.executeCommand("setTileView", true); } catch (_) {}
      });
      teacherApi.addEventListener("participantLeft", person => {
        if (person && person.id) participants.delete(person.id);
        renderRoster();
      });
      teacherApi.addEventListener("videoConferenceLeft", () => {
        participants.clear();
        renderRoster();
      });
      const endButton = overlay.querySelector(".live-classroom-end");
      endButton.addEventListener("click", endTeacherClassroom);
      const endAt = Date.now() + Math.max(1, Number(lesson.durationMinutes) || 30) * 60000;
      const tick = () => {
        const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
        const clock = overlay?.querySelector(".live-classroom-clock");
        if (clock) clock.textContent = Math.floor(remaining / 60).toString().padStart(2, "0") + ":" + (remaining % 60).toString().padStart(2, "0");
        if (remaining <= 0) endTeacherClassroom();
      };
      tick();
      teacherTimer = window.setInterval(tick, 1000);
      teacherApi.addEventListener("readyToClose", endTeacherClassroom);
    } catch (error) {
      disposeTeacherApi();
      if (overlay) overlay.remove();
      alert(error.message || "Could not start the live classroom.");
    } finally {
      button.disabled = false;
    }
  }

  function endTeacherClassroom() {
    if (teacherTimer) window.clearInterval(teacherTimer);
    teacherTimer = null;
    disposeTeacherApi();
    document.querySelector(".smartschool-live-overlay")?.remove();
  }

  const originalRenderLessons = window.renderLessonsPage;
  if (typeof originalRenderLessons === "function") {
    window.renderLessonsPage = async function () {
      await originalRenderLessons.apply(this, arguments);
      if (!currentUser || currentUser.role === "student") return;
      if (!["admin", "teacher", "class_teacher"].includes(currentUser.role)) return;
      const grid = contentPage.querySelector(".panel .learning-grid");
      if (!grid) return;
      const cards = grid.querySelectorAll(".learning-card");
      lessons.forEach((lesson, index) => {
        const card = cards[index];
        if (!card || card.querySelector("[data-live-start]")) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "primary-button smartschool-live-start";
        button.dataset.liveStart = lesson.id;
        button.textContent = "Start live classroom";
        card.appendChild(button);
        const attendanceButton = document.createElement("button");
        attendanceButton.type = "button";
        attendanceButton.className = "text-button smartschool-live-attendance";
        attendanceButton.dataset.liveAttendance = lesson.id;
        attendanceButton.textContent = "View lesson attendance";
        card.appendChild(attendanceButton);
      });
    };
  }

  async function showLessonAttendance(lesson, button) {
    button.disabled = true;
    try {
      const { data, error } = await sb.from("lesson_attendance")
        .select("joined_at, completed_at, seconds_in_class, students(full_name, admission_no)")
        .eq("lesson_id", lesson.id)
        .order("joined_at", { ascending: false });
      if (error) throw error;
      const card = button.closest(".learning-card");
      let panel = card?.querySelector(".smartschool-live-attendance-list");
      if (!panel) {
        panel = document.createElement("div");
        panel.className = "smartschool-live-attendance-list";
        card?.appendChild(panel);
      }
      if (!panel) return;
      if (!data || !data.length) {
        panel.textContent = "No student attendance has been recorded for this lesson yet.";
      } else {
        panel.innerHTML = data.map(row => {
          const student = row.students || {};
          const name = escapeHTML(student.full_name || "Student");
          const admission = escapeHTML(student.admission_no || "");
          const joined = row.joined_at ? escapeHTML(new Date(row.joined_at).toLocaleString()) : "Unknown";
          const minutes = Math.max(0, Math.floor(Number(row.seconds_in_class || 0) / 60));
          const status = row.completed_at ? "Completed" : "In progress";
          return '<div class="smartschool-live-attendance-row"><span><strong>' + name + '</strong><small>' + admission + ' • ' + joined + '</small></span><span>' + minutes + ' min • ' + status + '</span></div>';
        }).join("");
      }
    } catch (error) {
      alert(error.message || "Could not load lesson attendance.");
    } finally {
      button.disabled = false;
    }
  }

  if (contentPage && !contentPage.dataset.liveClassroomHandler) {
    contentPage.dataset.liveClassroomHandler = "1";
    contentPage.addEventListener("click", event => {
      const startButton = event.target.closest("[data-live-start]");
      if (startButton) {
        const lesson = lessons.find(item => String(item.id) === String(startButton.dataset.liveStart));
        if (lesson) startTeacherClassroom(lesson, startButton);
        return;
      }
      const attendanceButton = event.target.closest("[data-live-attendance]");
      if (attendanceButton) {
        const lesson = lessons.find(item => String(item.id) === String(attendanceButton.dataset.liveAttendance));
        if (lesson) showLessonAttendance(lesson, attendanceButton);
      }
    });
  }

  const style = document.createElement("style");
  style.textContent = `
    .smartschool-jitsi-frame{width:100%;height:min(62vh,620px);min-height:340px;background:#101828;border-radius:12px;overflow:hidden;margin:14px 0}
    .smartschool-jitsi-frame iframe{border:0!important}
    .smartschool-live-roster{flex:0 0 auto;max-height:150px;overflow:auto;border:1px solid #dbe3ef;border-radius:10px;padding:10px 12px;background:#f8fafc;color:#172b4d}
    .smartschool-live-roster-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:.9rem}
    .smartschool-live-roster-count{display:inline-grid;place-items:center;min-width:26px;height:26px;border-radius:20px;background:#dbeafe;color:#1d4ed8;font-weight:800}
    .smartschool-live-roster-list{display:flex;flex-wrap:wrap;gap:8px}
    .smartschool-live-roster-empty{font-size:.82rem;color:#64748b;padding:4px 0}
    .smartschool-live-roster-person{display:flex;align-items:center;gap:7px;padding:6px 9px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;min-width:0}
    .smartschool-live-roster-avatar{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#dbeafe;color:#1e40af;font-weight:800;flex:0 0 auto}
    .smartschool-live-roster-name{font-size:.82rem;font-weight:700;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .smartschool-live-roster-person small{font-size:.68rem;color:#15803d;margin-left:3px}
    @media(max-width:600px){.smartschool-live-roster{max-height:112px;padding:7px}.smartschool-live-roster-person{padding:4px 6px}.smartschool-live-roster-name{max-width:105px}}
    /* Make the lesson video classroom occupy the entire Smartschool viewport. */
    .smartschool-live-overlay{padding:0!important;place-items:stretch!important;background:#050b16!important}
    .smartschool-live-overlay .smartschool-live-panel{width:100vw!important;max-width:none!important;height:100dvh!important;max-height:100dvh!important;min-height:100dvh!important;border-radius:0!important;padding:12px!important;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden}
    .smartschool-live-overlay .smartschool-jitsi-frame{width:100%;height:auto;min-height:0;flex:1 1 auto;margin:8px 0;border-radius:8px}
    .smartschool-live-overlay .smartschool-jitsi-frame iframe{width:100%!important;height:100%!important}
    .smartschool-live-overlay .lesson-session-note{flex:0 0 auto;margin:6px 0 0;padding-top:8px}
    .smartschool-live-overlay .live-classroom-clock{font-size:clamp(20px,4vw,32px);padding:4px;margin:2px 0}
    .smartschool-live-overlay .live-classroom-heading{margin:4px 0}
    .smartschool-live-overlay h2{margin:4px 0;font-size:1.1rem}
    .smartschool-live-overlay .live-classroom-meta{margin:2px 0;font-size:.85rem}
    @media(max-width:600px){.smartschool-live-overlay .smartschool-live-panel{padding:6px!important}.smartschool-live-overlay .smartschool-jitsi-frame{height:auto;min-height:0;margin:4px 0}.smartschool-live-overlay .lesson-session-note{font-size:.7rem}}
    .live-classroom-heading{margin:16px 0 8px;color:#14284b}
    .live-classroom-error{color:#b42318;background:#fff1f0;border-radius:8px;padding:12px}
    .live-classroom-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .live-classroom-end{border:0;border-radius:8px;padding:10px 14px;background:#b42318;color:#fff;font-weight:700}
    .live-classroom-clock{font-size:clamp(28px,7vw,46px);padding:10px;margin:8px 0}
    .smartschool-live-panel{width:min(1100px,100%)}
    .smartschool-live-start{margin-top:12px}
    .smartschool-live-attendance{display:block;margin-top:8px;padding:8px 0;border:0;background:transparent;color:#315b91;text-decoration:underline;font-weight:700;cursor:pointer}
    .smartschool-live-attendance-list{display:grid;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;font-size:12px}
    .smartschool-live-attendance-row{display:flex;justify-content:space-between;gap:10px;align-items:center}
    .smartschool-live-attendance-row small{display:block;color:#667085;margin-top:3px}
    @media(max-width:600px){.smartschool-jitsi-frame{height:55vh;min-height:300px}}
  `;
  document.head.appendChild(style);
})();
