// Offline panel smoke test: node tests/panels.mjs [outDir]
// Needs Playwright + Chromium. Serves the app locally and replaces supabase-js with tests/mock-supabase.js.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(process.argv[2] || "test-output");
fs.mkdirSync(out, { recursive: true });
const mock = fs.readFileSync(path.join(root, "tests/mock-supabase.js"), "utf8");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".webmanifest": "application/json", ".svg": "image/svg+xml" };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") p = "/index.html";
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  res.end(fs.readFileSync(f));
}).listen(0);
await new Promise(r => server.on("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;

const personas = [
  { name: "admin", role: "admin" }, { name: "teacher", role: "teacher" }, { name: "classteacher", role: "class_teacher" },
  { name: "parent", role: "parent" }, { name: "student", role: "student" }, { name: "developer", role: "admin", dev: true }
];
const viewports = { desktop: { width: 1280, height: 860 }, mobile: { width: 390, height: 844 } };
const browser = await chromium.launch();
let failures = 0;
const log = (ok, msg) => { if (!ok) failures++; console.log((ok ? "PASS " : "FAIL ") + msg); };

for (const [vpName, viewport] of Object.entries(viewports)) {
  for (const p of personas) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [], dialogs = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
    let acceptNext = false;
    page.on("dialog", d => { if (acceptNext) { acceptNext = false; return d.accept(); } dialogs.push(d.message()); d.dismiss(); });
    await page.addInitScript(`window.__MOCK_ROLE=${JSON.stringify(p.role)};window.__MOCK_DEVELOPER=${!!p.dev};`);
    await page.route("**/*", route => {
      const u = route.request().url();
      if (u.startsWith(base)) return route.continue();
      if (u.includes("supabase-js")) return route.fulfill({ contentType: "text/javascript", body: mock });
      if (/jsdelivr|cdnjs/.test(u)) return route.fulfill({ contentType: "text/javascript", body: "" });
      return route.abort();
    });
    await page.goto(base + "/index.html");
    const tag = `${p.name}/${vpName}`;
    try { await page.waitForSelector("#appPage:not(.hidden)", { timeout: 8000 }); } catch { log(false, `${tag}: app never opened`); await ctx.close(); continue; }
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(out, `${p.name}-${vpName}-dashboard.png`), fullPage: true });
    const pages = await page.evaluate(() => [...document.querySelectorAll(".nav-item")].filter(n => n.style.display !== "none").map(n => n.dataset.page));
    for (const pg of pages) {
      if (pg === "dashboard") continue;
      await page.evaluate(x => window.showPage(x), pg);
      await page.waitForTimeout(250);
      const len = await page.evaluate(() => document.getElementById("contentPage").innerText.trim().length);
      if (len < 20) log(false, `${tag}: page ${pg} rendered empty`);
      if (["students", "results", "fees", "classes", "lessons", "assignments"].includes(pg)) await page.screenshot({ path: path.join(out, `${p.name}-${vpName}-${pg}.png`), fullPage: true });
    }
    if (p.name === "admin" && vpName === "desktop") {
      await page.evaluate(() => window.showPage("results")); await page.waitForSelector("#knecGenerator", { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(300);
      log(await page.locator(".rtabs-bar button").count() === 5, "admin: results page has 5 tabs");
      await page.click('[data-rtab-go="tools"]');
      log(await page.locator("#knecGenerator").count() === 1, "admin: KNEC generator panel present");
      await page.click("#knecPreview"); await page.waitForTimeout(300);
      const prev = await page.locator("#knecOut").innerText();
      log(/test marks for\s+\d+\s+students/.test(prev) && /no registered subjects/.test(prev), "admin: generator preview counts students and flags unregistered ones");
      await page.screenshot({ path: path.join(out, "admin-desktop-generator.png"), fullPage: true });
      for (const k of ["report", "merit", "subjects", "enter"]) { await page.click(`[data-rtab-go="${k}"]`); await page.waitForTimeout(150); await page.screenshot({ path: path.join(out, `admin-desktop-results-${k}.png`) }); }
      await page.click('[data-rtab-go="tools"]'); await page.click("#knecPreview");
      acceptNext = true;
      await page.click("#knecRun"); await page.waitForTimeout(800);
      const writes = await page.evaluate(() => window.__mockWrites.filter(w => w[1] === "results" && w[0] === "upsert").flatMap(w => w[2]));
      log(writes.length > 0 && writes.every(r => r.is_test_data === true && r.score >= 0 && r.score <= 100), `admin: generator wrote ${writes.length} rows, all flagged test data and within 0-100`);
      await page.evaluate(() => window.showPage("examinations")); await page.waitForSelector("[data-pro-exam-results]", { timeout: 5000 }).catch(() => {});
      log(await page.locator("[data-pro-exam-results]").count() >= 1, "admin: exam 'Send scores to results' button present");
      await page.evaluate(() => window.showPage("lessons")); await page.waitForSelector("#proLessonTools", { timeout: 5000 }).catch(() => {});
      log(await page.locator("#proLessonTools").count() === 1, "admin: lessons search/filter present");
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (vpName === "mobile" && overflow > 4) log(false, `${tag}: horizontal overflow ${overflow}px`);
    log(errors.length === 0, `${tag}: ${pages.length} pages, ${errors.length} script errors${errors.length ? " -> " + errors.slice(0, 3).join(" | ") : ""}`);
    log(dialogs.length === 0, `${tag}: ${dialogs.length} blocking dialogs`);
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
