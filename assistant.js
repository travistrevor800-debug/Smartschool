(() => {
  const root = document.createElement("div");
  root.id = "schoolAssistantRoot";
  root.innerHTML = `
    <button id="schoolAssistantBubble" class="school-assistant-bubble" type="button" aria-label="Open school assistant" aria-expanded="false">✦</button>
    <section id="schoolAssistantPanel" class="school-assistant-panel hidden" aria-label="School assistant chat">
      <header class="school-assistant-head">
        <div><strong>School Assistant</strong><small id="schoolAssistantRole">Ready to help</small></div>
        <div style="display:flex;gap:6px;align-items:center">
          <button id="schoolAssistantAccounts" type="button" class="assistant-secondary hidden" style="font-size:12px;padding:6px 9px;border-radius:7px">Accounts</button>
          <button id="schoolAssistantClose" type="button" aria-label="Close assistant">×</button>
        </div>
      </header>
      <div id="schoolAssistantMessages" class="school-assistant-messages" aria-live="polite">
        <div class="assistant-message assistant-reply">Hello! Ask me about the school information available to your account. I can also help draft messages and explain records.</div>
      </div>
      <section id="schoolAssistantAccountTools" class="school-assistant-draft hidden" aria-label="Student and parent account setup"></section>
      <div id="schoolAssistantDraft" class="school-assistant-draft hidden"></div>
      <form id="schoolAssistantForm" class="school-assistant-form">
        <label class="school-assistant-attach">＋ Attach
          <input id="schoolAssistantFile" type="file" accept=".pdf,image/jpeg,image/png,image/webp">
        </label>
        <textarea id="schoolAssistantInput" rows="2" maxlength="30000" placeholder="Ask a question or paste a batch of student records..." aria-label="Message"></textarea>
        <div class="school-assistant-actions">
          <span id="schoolAssistantFileName">No file attached</span>
          <button id="schoolAssistantSend" type="submit">Send</button>
        </div>
        <small class="school-assistant-note">Your access follows your Smartschool role. Check all suggestions before using them.</small>
      </form>
    </section>`;
  document.body.appendChild(root);

  const bubble = root.querySelector("#schoolAssistantBubble");
  const panel = root.querySelector("#schoolAssistantPanel");
  const close = root.querySelector("#schoolAssistantClose");
  const form = root.querySelector("#schoolAssistantForm");
  const input = root.querySelector("#schoolAssistantInput");
  const fileInput = root.querySelector("#schoolAssistantFile");
  const fileName = root.querySelector("#schoolAssistantFileName");
  const send = root.querySelector("#schoolAssistantSend");
  const messages = root.querySelector("#schoolAssistantMessages");
  const draft = root.querySelector("#schoolAssistantDraft");
  const accountButton = root.querySelector("#schoolAssistantAccounts");
  const accountTools = root.querySelector("#schoolAssistantAccountTools");
  let selectedFile = null;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));

  function roleLabel(role) {
    return ({admin:"Administrator",teacher:"Teacher",class_teacher:"Class teacher",student:"Student",parent:"Parent"})[role] || "School user";
  }

  function show() {
    if (!currentUser) return;
    bubble.classList.remove("hidden");
    root.classList.add("assistant-visible");
    root.querySelector("#schoolAssistantRole").textContent = roleLabel(currentUser.role) + " access";
    accountButton.classList.toggle("hidden", currentUser.role !== "admin");
  }

  async function openAccountTools() {
    if (!currentUser || currentUser.role !== "admin") return;
    accountTools.classList.remove("hidden");
    accountTools.innerHTML = "<p>Loading student and parent accounts…</p>";
    const [studentResult, parentResult] = await Promise.all([
      sb.from("students").select("id, admission_no, full_name, profile_id").order("full_name"),
      sb.from("profiles").select("id, full_name").eq("role", "parent").order("full_name")
    ]);
    if (studentResult.error) {
      accountTools.innerHTML = "<p>Could not load the student register: " + esc(studentResult.error.message) + "</p>";
      return;
    }
    const availableStudents = studentResult.data || [];
    const parents = parentResult.error ? [] : (parentResult.data || []);
    if (!availableStudents.length) {
      accountTools.innerHTML = "<p>No student records are available.</p>";
      return;
    }
    accountTools.innerHTML = `
      <div class="assistant-draft-heading"><strong>Create student login and link a parent</strong><small>Choose a student, then select an existing parent account or create a new one.</small></div>
      <label>Student
        <select id="assistantAccountStudent" style="width:100%;margin:6px 0 12px">
          ${availableStudents.map(s => `<option value="${esc(s.id)}">${esc(s.full_name)} · ${esc(s.admission_no)}${s.profile_id ? " · login exists" : ""}</option>`).join("")}
        </select>
      </label>
      <label>Parent account
        <select id="assistantAccountParent" style="width:100%;margin:6px 0 12px">
          <option value="">Create a new parent account</option>
          ${parents.map(p => `<option value="${esc(p.id)}">${esc(p.full_name || "Parent account")}</option>`).join("")}
        </select>
      </label>
      <label id="assistantNewParentWrap">New parent/guardian full name
        <input id="assistantNewParentName" type="text" maxlength="120" placeholder="Enter parent or guardian name" style="width:100%;margin:6px 0 12px">
      </label>
      ${parentResult.error ? '<p class="assistant-warning">Existing parent accounts could not be listed. You can still create a new parent account.</p>' : ""}
      <div class="assistant-draft-actions">
        <button type="button" id="assistantCloseAccounts" class="assistant-secondary">Close</button>
        <button type="button" id="assistantCreateAccounts">Create and link</button>
      </div>
      <p class="assistant-warning">This creates real login accounts. Initial passwords will be shown once after creation; share them privately.</p>`;
    const parentSelect = accountTools.querySelector("#assistantAccountParent");
    const parentWrap = accountTools.querySelector("#assistantNewParentWrap");
    parentSelect.addEventListener("change", () => parentWrap.classList.toggle("hidden", !!parentSelect.value));
    accountTools.querySelector("#assistantCloseAccounts").addEventListener("click", () => accountTools.classList.add("hidden"));
    accountTools.querySelector("#assistantCreateAccounts").addEventListener("click", async event => {
      const button = event.currentTarget;
      const studentId = accountTools.querySelector("#assistantAccountStudent").value;
      const student = availableStudents.find(s => s.id === studentId);
      const parentId = parentSelect.value;
      const parentName = accountTools.querySelector("#assistantNewParentName").value.trim();
      if (!parentId && !parentName) {
        addMessage("Enter the parent or guardian's full name, or choose an existing parent account.", "assistant");
        return;
      }
      if (!student) return;
      if (!confirm("Create the student login and link " + student.full_name + " to the selected parent? This will write to Supabase Auth and the school database.")) return;
      button.disabled = true;
      button.textContent = "Creating…";
      let studentAccount = null;
      let studentAlreadyExists = false;
      try {
        const invokeAccount = async payload => {
          const { data, error } = await sb.functions.invoke("create-user", { body: payload });
          if (error) {
            let reason = error.message || "Account action failed.";
            try {
              const detail = await error.context.json();
              if (detail?.error) reason = detail.error;
            } catch (_) {}
            throw new Error(reason);
          }
          if (data?.error) throw new Error(data.error);
          return data || {};
        };
        try {
          studentAccount = await invokeAccount({ role: "student", student_id: studentId });
        } catch (error) {
          if (/already has a login account/i.test(error.message)) studentAlreadyExists = true;
          else throw error;
        }
        const parentBody = parentId
          ? { role: "parent", student_id: studentId, parent_profile_id: parentId }
          : { role: "parent", student_id: studentId, full_name: parentName };
        let parentAccount;
        try {
          parentAccount = await invokeAccount(parentBody);
        } catch (error) {
          throw new Error((studentAccount ? "Student login created, but parent linking failed: " : "") + error.message);
        }
        const loginLines = [
          "Account setup completed for " + student.full_name + " (" + student.admission_no + ").",
          studentAlreadyExists ? "Student login: already existed; it was not duplicated." : "Student login ID: " + student.admission_no,
          studentAccount?.initial_password ? "Student temporary password: " + studentAccount.initial_password : "",
          parentAccount.existing ? "Parent link: connected to existing account " + (parentAccount.parent_name || "") + "." : "Parent login ID: " + student.admission_no,
          parentAccount.initial_password ? "Parent temporary password: " + parentAccount.initial_password : "",
          "Both new accounts require a password change at first sign-in."
        ].filter(Boolean).join("\n");
        addMessage(loginLines, "assistant");
        accountTools.classList.add("hidden");
      } catch (error) {
        addMessage(error.message || String(error), "assistant");
        button.disabled = false;
        button.textContent = "Retry / link parent";
      }
    });
  }
  function closePanel() {
    root.classList.remove("assistant-visible");
    panel.classList.add("hidden");
    bubble.setAttribute("aria-expanded", "false");
  }
  function hide() {
    closePanel();
    accountTools.classList.add("hidden");
    accountTools.innerHTML = "";
    bubble.classList.add("hidden");
  }
  function toggle() {
    if (!currentUser) return;
    const opening = panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !opening);
    bubble.setAttribute("aria-expanded", String(opening));
    if (opening) input.focus();
  }
  function addMessage(text, who) {
    const item = document.createElement("div");
    item.className = "assistant-message " + (who === "user" ? "assistant-user" : "assistant-reply");
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }
  function activePage() {
    return document.querySelector(".nav-item.active")?.dataset.page || "dashboard";
  }
  async function invoke(payload) {
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session?.access_token) throw new Error("Your session has expired. Sign in again.");
    const response = await fetch(window.SUPABASE_URL + "/functions/v1/smart-assistant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + data.session.access_token,
        "apikey": window.SUPABASE_PUBLISHABLE_KEY
      },
      body: JSON.stringify({ ...payload, page: activePage() })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "The assistant request failed.");
    return result;
  }
  async function encodeFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return { mimeType: file.type, data: btoa(binary), filename: file.name };
  }

  function renderBulkPreview(action, count) {
    draft.classList.remove("hidden");
    const opLabels = {
      register_students:"Register students and create their logins",
      create_student_logins:"Create login accounts for students without one",
      record_results:"Record or update student results",
      record_attendance:"Record student attendance",
      update_students:"Update student records"
    };
    const key = ["register_students","create_student_logins"].includes(action.operation) ? "students" : action.operation === "record_results" ? "results" : action.operation === "record_attendance" ? "attendance" : "updates";
    const rows = action[key] || [];
    const columns = action.operation === "create_student_logins"
      ? ["full_name","admission_no"]
      : action.operation === "register_students"
      ? ["full_name","admission_no","class_name"]
      : action.operation === "record_results"
        ? ["admission_no","student_name","subject_name","score","term","academic_year"]
        : action.operation === "record_attendance"
          ? ["admission_no","student_name","status","attendance_date"]
          : ["admission_no","student_name","full_name","class_name"];
    draft.innerHTML = `
      <div class="assistant-draft-heading"><strong>Review bulk change</strong><small>${esc(opLabels[action.operation] || "Bulk student update")} · ${count} record(s). Nothing has been saved yet.</small></div>
      <div class="assistant-draft-table-wrap"><table class="assistant-draft-table"><thead><tr>${columns.map(x=>'<th>'+esc(x.replace(/_/g," "))+'</th>').join("")}</tr></thead>
      <tbody>${rows.map(r=>'<tr>'+columns.map(col=>'<td>'+esc(r[col] ?? (col==="class_name" ? "" : "—"))+'</td>').join("")+'</tr>').join("")}</tbody></table></div>
      <p class="assistant-warning">Confirm only if the student names, admission numbers, classes, subjects and values are correct. This action writes to the live school database.</p>
      <div class="assistant-draft-actions"><button type="button" id="assistantCancelBulk" class="assistant-secondary">Cancel</button><button type="button" id="assistantConfirmBulk">Confirm and save ${count} record(s)</button></div>`;
    draft.querySelector("#assistantCancelBulk").addEventListener("click",()=>{draft.classList.add("hidden");draft.innerHTML="";});
    draft.querySelector("#assistantConfirmBulk").addEventListener("click",async event=>{
      const button=event.currentTarget;
      if(!confirm("Save these "+count+" student record change(s) to Smartschool?"))return;
      button.disabled=true;button.textContent="Saving…";
      try{
        let result;
        if(action.operation==="create_student_logins"){
          const aggregate={logins_created:0,already_linked_or_changed:0,login_failures:[],credentials:[]};
          const total=action.students.length;
          for(let offset=0;offset<total;offset+=100){
            const batch=action.students.slice(offset,offset+100);
            button.textContent="Creating "+Math.min(offset+batch.length,total)+" / "+total+"…";
            const part=await invoke({task:"execute_bulk_action",action:{...action,students:batch}});
            aggregate.logins_created+=Number(part.logins_created||0);
            aggregate.already_linked_or_changed+=Number(part.already_linked_or_changed||0);
            aggregate.login_failures.push(...(part.login_failures||[]));
            aggregate.credentials.push(...(part.credentials||[]));
          }
          result=aggregate;
        }else{
          result=await invoke({task:"execute_bulk_action",action});
        }
        let summary="";
        if(action.operation==="register_students"){
          summary=result.inserted+" student(s) registered. "+result.logins_created+" student login(s) created.";
          if(result.login_failures?.length)summary+=" Login setup failed for: "+result.login_failures.map(x=>x.admission_no).join(", ")+".";
          if(result.credentials?.length){
            summary+="\n\nSTUDENT LOGIN DETAILS (share privately):\\n"+result.credentials.map(x=>x.full_name+" | Login: "+x.login+" | Temporary password: "+x.initial_password).join("\n");
          }
        }else if(action.operation==="create_student_logins"){
          summary=result.logins_created+" student login(s) created successfully.";
          if(result.already_linked_or_changed)summary+=" "+result.already_linked_or_changed+" record(s) were already linked or changed and were skipped.";
          if(result.login_failures?.length)summary+=" Failed: "+result.login_failures.map(x=>x.admission_no+" ("+x.error+")").join("; ")+".";
          if(result.credentials?.length)summary+=String.fromCharCode(10,10)+"STUDENT LOGIN DETAILS (share privately):"+String.fromCharCode(10)+result.credentials.map(x=>x.full_name+" | Login: "+x.login+" | Temporary password: "+x.initial_password).join(String.fromCharCode(10));
        }else if(action.operation==="record_results")summary=result.updated+" result row(s) saved or updated.";
        else if(action.operation==="record_attendance")summary=result.updated+" attendance record(s) saved or updated.";
        else summary=result.updated+" student record(s) updated.";
        addMessage(summary,"assistant");
        draft.classList.add("hidden");draft.innerHTML="";
        await loadSchoolData(currentUser.role);
        if(activePage()==="students")showPage("students");
      }catch(error){addMessage("Bulk save failed: "+error.message,"assistant");button.disabled=false;button.textContent="Retry save";}
    });
  }

  function renderDraft(records, notes) {
    draft.classList.remove("hidden");
    if (!records.length) {
      draft.innerHTML = "<p>No student rows were confidently extracted. Try a clearer scan.</p>";
      return;
    }
    draft.innerHTML = `
      <div class="assistant-draft-heading"><strong>Review extracted students</strong><small>${esc(notes || "Check every field against the original document.")}</small></div>
      <div class="assistant-draft-table-wrap"><table class="assistant-draft-table">
        <thead><tr><th>Student name</th><th>Admission no.</th><th>Class</th><th>Reading</th><th></th></tr></thead>
        <tbody>${records.map((r,i)=>`
          <tr data-row="${i}">
            <td><input data-field="full_name" value="${esc(r.full_name)}" aria-label="Student name"></td>
            <td><input data-field="admission_no" value="${esc(r.admission_no)}" aria-label="Admission number"></td>
            <td><input data-field="class_name" value="${esc(r.class_name)}" aria-label="Class name" placeholder="Exact class name"></td>
            <td><span class="assistant-confidence">${esc(r.confidence || "check")}</span><small>${esc(r.notes || "")}</small></td>
            <td><button type="button" class="assistant-remove-row" aria-label="Remove row">×</button></td>
          </tr>`).join("")}</tbody>
      </table></div>
      <p class="assistant-warning">Nothing has been saved yet. Review names, admission numbers and classes against the original register.</p>
      <div class="assistant-draft-actions"><button type="button" id="assistantCancelDraft" class="assistant-secondary">Discard</button><button type="button" id="assistantConfirmDraft">Confirm and register</button></div>`;
    draft.querySelectorAll(".assistant-remove-row").forEach(btn => btn.addEventListener("click", () => btn.closest("tr").remove()));
    draft.querySelector("#assistantCancelDraft").addEventListener("click", () => { draft.classList.add("hidden"); draft.innerHTML = ""; });
    draft.querySelector("#assistantConfirmDraft").addEventListener("click", async event => {
      const button = event.currentTarget;
      const students = Array.from(draft.querySelectorAll("tbody tr")).map(row => {
        const value = field => row.querySelector('[data-field="' + field + '"]').value.trim();
        return { full_name:value("full_name"), admission_no:value("admission_no"), class_name:value("class_name") };
      });
      if (!students.length) return addMessage("There are no rows to register.", "assistant");
      if (students.some(s => !s.full_name || !s.admission_no)) return addMessage("Every row needs a student name and admission number.", "assistant");
      if (!confirm("Register " + students.length + " reviewed student record(s)? This writes to the school database and creates student login accounts automatically.")) return;
      button.disabled = true;
      try {
        const result = await invoke({ task:"register_students", students });
        let summary = result.inserted + " student record(s) registered. " + (result.logins_created || 0) + " student login(s) created automatically.";
        if (result.login_failures?.length) summary += " Login creation failed for: " + result.login_failures.map(x=>x.admission_no).join(", ") + ".";
        if (result.credentials?.length) summary += "\n\nSTUDENT LOGIN DETAILS (share privately):\\n" + result.credentials.map(x=>x.full_name + " | Login: " + x.login + " | Temporary password: " + x.initial_password).join("\n");
        addMessage(summary, "assistant");
        draft.classList.add("hidden");
        draft.innerHTML = "";
        await loadSchoolData(currentUser.role);
        if (activePage() === "students") showPage("students");
      } catch (error) {
        addMessage(error.message, "assistant");
        button.disabled = false;
      }
    });
  }

  let assistantDrag = null;
  let suppressAssistantClick = false;
  const assistantPositionKey = "smartschool-assistant-position-v1";
  function clampAssistantPosition(left, top) {
    const rect = bubble.getBoundingClientRect();
    return { left: Math.max(8, Math.min(window.innerWidth - rect.width - 8, left)), top: Math.max(8, Math.min(window.innerHeight - rect.height - 8, top)) };
  }
  function applyAssistantPosition(left, top, persist) {
    const point = clampAssistantPosition(left, top);
    bubble.style.left = point.left + "px"; bubble.style.top = point.top + "px";
    bubble.style.right = "auto"; bubble.style.bottom = "auto";
    if (persist) { try { localStorage.setItem(assistantPositionKey, JSON.stringify(point)); } catch (_) {} }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(assistantPositionKey) || "null");
    if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) applyAssistantPosition(saved.left, saved.top, false);
  } catch (_) {}
  bubble.title = "Drag to move · Tap to open";
  bubble.addEventListener("pointerdown", event => {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = bubble.getBoundingClientRect();
    assistantDrag = { pointerId:event.pointerId, startX:event.clientX, startY:event.clientY, left:rect.left, top:rect.top, moved:false };
    bubble.setPointerCapture?.(event.pointerId);
  });
  bubble.addEventListener("pointermove", event => {
    if (!assistantDrag || assistantDrag.pointerId !== event.pointerId) return;
    const dx = event.clientX - assistantDrag.startX, dy = event.clientY - assistantDrag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) assistantDrag.moved = true;
    if (assistantDrag.moved) { suppressAssistantClick = true; applyAssistantPosition(assistantDrag.left + dx, assistantDrag.top + dy, false); }
  });
  function finishAssistantDrag(event) {
    if (!assistantDrag || (event && assistantDrag.pointerId !== event.pointerId)) return;
    if (assistantDrag.moved) { const rect = bubble.getBoundingClientRect(); applyAssistantPosition(rect.left, rect.top, true); }
    assistantDrag = null;
  }
  bubble.addEventListener("pointerup", finishAssistantDrag);
  bubble.addEventListener("pointercancel", finishAssistantDrag);
  bubble.addEventListener("dblclick", event => {
    event.preventDefault(); bubble.style.left = ""; bubble.style.top = "";
    bubble.style.right = "20px"; bubble.style.bottom = "20px";
    try { localStorage.removeItem(assistantPositionKey); } catch (_) {}
  });
  window.addEventListener("resize", () => {
    if (bubble.style.left && bubble.style.top) { const rect = bubble.getBoundingClientRect(); applyAssistantPosition(rect.left, rect.top, true); }
  });
  bubble.addEventListener("click", event => {
    if (suppressAssistantClick) { suppressAssistantClick = false; event.preventDefault(); return; }
    toggle();
  });
  close.addEventListener("click", closePanel);
  accountButton.addEventListener("click", openAccountTools);
  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files?.[0] || null;
    fileName.textContent = selectedFile ? selectedFile.name : "No file attached";
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return;
    const message = input.value.trim();
    if (!message && !selectedFile) return;
    if (selectedFile && selectedFile.size > 8 * 1024 * 1024) return addMessage("Please use a file smaller than 8 MB.", "assistant");
    const file = selectedFile;
    const role = currentUser.role;
    if (file && role !== "admin") return addMessage("Document register extraction is available to administrators only.", "assistant");
    addMessage(message || (file ? "Please read this student register and extract the student details." : ""), "user");
    input.value = "";
    send.disabled = true;
    send.textContent = "Working…";
    try {
      const attachment = file ? await encodeFile(file) : undefined;
      const bulkIntent = !file && /\b(register|add|create|update|change|record|enter|mark|set|assign|move|transfer)\b/i.test(message) && /\b(students?|marks?|results?|scores?|attendance|class|admission)\b/i.test(message);
      const result = await invoke({
        task: file ? "extract_students" : bulkIntent ? "plan_bulk_action" : "chat",
        message: message || "Read this student register and extract the student details.",
        attachment
      });
      if (file) {
        renderDraft(result.students || [], result.document_notes || "");
        addMessage("I have prepared a draft from the document. Please check every row before confirming registration. Student logins will be created automatically after registration.", "assistant");
      } else if (bulkIntent && result.kind === "preview") {
        renderBulkPreview(result.action, result.count);
        addMessage("I've prepared a bulk-change preview. Review it below; nothing has been saved yet.", "assistant");
      } else if (bulkIntent && result.kind === "clarify") {
        addMessage(result.question || "Please provide the missing details.", "assistant");
      } else addMessage(result.reply || "I couldn't prepare a reply. Please try again.", "assistant");
      if (file) {
        selectedFile = null;
        fileInput.value = "";
        fileName.textContent = "No file attached";
      }
    } catch (error) {
      addMessage(error.message, "assistant");
    } finally {
      send.disabled = false;
      send.textContent = "Send";
    }
  });

  window.SmartschoolAssistant = { show, hide };
  bubble.classList.add("hidden");
})();