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
      teacherApi = await makeMeeting(container, roomName, false);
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
      });
    };
  }

  if (contentPage && !contentPage.dataset.liveClassroomHandler) {
    contentPage.dataset.liveClassroomHandler = "1";
    contentPage.addEventListener("click", event => {
      const button = event.target.closest("[data-live-start]");
      if (!button) return;
      const lesson = lessons.find(item => String(item.id) === String(button.dataset.liveStart));
      if (lesson) startTeacherClassroom(lesson, button);
    });
  }

  const style = document.createElement("style");
  style.textContent = `
    .smartschool-jitsi-frame{width:100%;height:min(62vh,620px);min-height:340px;background:#101828;border-radius:12px;overflow:hidden;margin:14px 0}
    .smartschool-jitsi-frame iframe{border:0!important}
    .live-classroom-heading{margin:16px 0 8px;color:#14284b}
    .live-classroom-error{color:#b42318;background:#fff1f0;border-radius:8px;padding:12px}
    .live-classroom-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .live-classroom-end{border:0;border-radius:8px;padding:10px 14px;background:#b42318;color:#fff;font-weight:700}
    .live-classroom-clock{font-size:clamp(28px,7vw,46px);padding:10px;margin:8px 0}
    .smartschool-live-panel{width:min(1100px,100%)}
    .smartschool-live-start{margin-top:12px}
    @media(max-width:600px){.smartschool-jitsi-frame{height:55vh;min-height:300px}}
  `;
  document.head.appendChild(style);
})();
