/* Results page layout upgrade: groups the long Results page into tabs
   (Report cards, Merit list, Subjects & KCPE, Enter result, Testing tools).
   Purely presentational: it only shows/hides sections that app.js already rendered. */
(() => {
  "use strict";
  const LABELS = { report: "📄 Report cards", merit: "🏅 Merit list", subjects: "📚 Subjects & KCPE", enter: "✍️ Enter result", tools: "🧪 Testing tools" };
  let active = "report", queued = false;

  function keyFor(el) {
    if (el.id === "resultsMeritList") return "merit";
    if (el.id === "testResultsCleanup" || el.id === "knecGenerator") return "tools";
    if (el.classList.contains("kcpe-baseline-panel") || el.classList.contains("subject-registration-panel")) return "subjects";
    if (el.classList.contains("results-heading") || el.classList.contains("report-controls") || el.id === "reportCardOutput") return "report";
    if (el.matches(".panel") && /^Enter result/i.test(el.querySelector("h3")?.textContent.trim() || "")) return "enter";
    return null;
  }

  function enhance() {
    queued = false;
    const host = document.getElementById("contentPage");
    if (!host || !host.querySelector(".results-heading")) { host?.classList.remove("rtabs-on"); host?.querySelector(":scope > .rtabs-bar")?.remove(); return; }
    const kids = [...host.children].filter(c => !c.classList.contains("rtabs-bar"));
    const present = new Set();
    kids.forEach(el => { const k = keyFor(el); if (k) { el.dataset.rtab = k; present.add(k); } });
    let bar = host.querySelector(":scope > .rtabs-bar");
    const order = Object.keys(LABELS).filter(k => present.has(k));
    if (order.length < 2) { host.classList.remove("rtabs-on"); bar?.remove(); return; }
    if (!order.includes(active)) active = order[0];
    const sig = order.join("|");
    if (!bar || bar.dataset.sig !== sig) {
      bar?.remove();
      bar = document.createElement("div");
      bar.className = "rtabs-bar"; bar.dataset.sig = sig; bar.setAttribute("role", "tablist");
      bar.innerHTML = order.map(k => `<button type="button" role="tab" data-rtab-go="${k}">${LABELS[k]}</button>`).join("");
      const first = host.querySelector(".results-heading");
      first.after(bar);
    }
    host.classList.add("rtabs-on");
    host.dataset.rtabShow = active;
    bar.querySelectorAll("button").forEach(b => { const on = b.dataset.rtabGo === active; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-rtab-go]"); if (!b) return;
    active = b.dataset.rtabGo; enhance();
    document.getElementById("contentPage")?.querySelector(".rtabs-bar")?.scrollIntoView({ block: "nearest" });
  });
  const obs = new MutationObserver(() => { if (!queued) { queued = true; setTimeout(enhance, 80); } });
  const host = document.getElementById("contentPage");
  if (host) obs.observe(host, { childList: true });
})();
