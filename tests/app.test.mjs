// End-to-end tests for hop to it. Runs the real page in headless Chrome with the
// clock fixed and every /api call answered by fakes, so no real account or
// cloud data is touched. Run: npm test
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { chromium } from "playwright-core";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const TZ = "America/Los_Angeles";
const NOW = new Date("2026-11-28T10:00:00-08:00"); // a Saturday
const PT = (day, h = 23, m = 59) => new Date(`${day}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00-08:00`).getTime();

/* ---------- fixtures ---------- */
const track = (id, name, unit, target, match = "") => ({ id, name, unit, target, days: [0, 1, 2, 3, 4, 5, 6], match, subs: [] });
function seedState(extra = {}) {
  return {
    v: 6, name: "test", theme: "paper", updatedAt: NOW.getTime(), since: "2026-11-01", schoolOn: true,
    lc: { topic: "hashing", probs: [], seeded: false }, // an existing account from before blank starts: gets the Crusoe bank
    tracks: [
      track("cs188", "cs 188", "min", 60, "CS 188, COMPSCI 188"),
      track("cs187", "cs 187", "min", 60, "CS 187, COMPSCI 187"),
      track("data140", "DATA 140", "min", 60, "DATA 140, DATA C140, STAT C140"),
      { ...track("jobs", "job apps", "count", 3), days: [1, 2, 3, 4, 5, 6, 0] },
      track("read", "reading", "min", 20),
    ],
    ...extra,
  };
}
const SCHOOL_ITEMS = [
  { src: "gradescope", id: "gs-1", title: "Project 5", course: "CS 188", due: PT("2026-12-08"), url: "https://example.test/p5", done: false },
  { src: "gradescope", id: "gs-2", title: "Homework 10", course: "CS 188", due: PT("2026-11-30"), url: "https://example.test/hw10", done: false },
  { src: "gradescope", id: "gs-3", title: "[Ungraded] Homework 2 Practice Version", course: "CS 187", due: PT("2026-11-29"), done: false },
  { src: "ed", id: "ed-1", title: "Homework 5", course: "COMPSCI C187 LEC 001", due: PT("2026-12-03"), url: "https://example.test/hw5", done: false },
  { src: "canvas", id: "cv-1", title: "Lab 8: RNNs", course: "DMA'26", due: PT("2026-12-02"), url: "https://example.test/lab8" },
];
const EXAMS = [{ track: "cs188", title: "final exam", due: Date.UTC(2026, 11, 17, 20), time: "3pm", id: "exam:cs188:2026-12-17" }];

/* ---------- harness ---------- */
let server, base, browser;
function chromePath() {
  const dir = join(homedir(), "Library/Caches/ms-playwright");
  const builds = existsSync(dir) ? readdirSync(dir).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const b of builds) {
    const p = join(dir, b, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (existsSync(p)) return p;
  }
  return undefined;
}
before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = join(ROOT, path === "/" ? "index.html" : path);
    let data;
    try { data = await readFile(file); } catch { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(data);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ executablePath: chromePath() });
});
after(async () => { await browser?.close(); server?.close(); });

/**
 * Opens the app with a seeded state and fake APIs.
 * `api` lets a test override answers: { school, chat, jobs }.
 */
async function open({ state = seedState(), at = NOW, api = {}, mac = false, dialogs = "accept" } = {}) {
  const context = await browser.newContext({ timezoneId: TZ, viewport: { width: 420, height: 1100 } });
  const page = await context.newPage();
  const errors = [];
  const calls = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const dialogsSeen = [];
  page.on("dialog", (d) => { dialogsSeen.push(d.message()); return dialogs === "accept" ? d.accept() : d.dismiss(); });
  const macMessages = [];
  if (mac) {
    await page.exposeFunction("__hopMac", (m) => { macMessages.push(m); });
    await page.addInitScript(() => { window.webkit = { messageHandlers: { hop: { postMessage: (m) => window.__hopMac(JSON.parse(JSON.stringify(m))) } } }; });
  }
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.clock.setFixedTime(at);
  await context.route("**/api/**", async (route) => {
    const url = route.request().url();
    const body = route.request().postDataJSON?.() || {};
    calls.push({ url, body });
    const json = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(o) });
    if (url.includes("/api/sync")) { if (api.sync) { const r = api.sync(body); if (r) return json(r.body || r, r.status || 200); } return json(body.op === "pull" ? { state: null } : { ok: true }); }
    if (url.includes("/api/school")) {
      const s = api.school || {};
      if (s.handle) { const r = s.handle(body); if (r) return json(r); }
      if (body.op === "status") return json({ connected: { canvas: true, ed: true, gradescope: "" } });
      return json({ items: s.items || SCHOOL_ITEMS, events: s.events || [], exams: s.exams || EXAMS, news: s.news || [], errors: {}, connected: { canvas: true, ed: true, gradescope: "" } });
    }
    if (url.includes("/api/chat")) return json(api.chat ? api.chat(body) : { reply: "ok", actions: [] });
    if (url.includes("/api/jobs")) return json(api.jobs || { jobs: [{ id: "j1", company: "Acme", title: "Software Engineer Intern", url: "https://example.test/j1", terms: ["Spring 2027"], posted: NOW.getTime(), location: "Remote", coop: true, fit: true }], total: 1, fresh: 1, applied: 0, learned: true, summary: "" });
    return json({});
  });
  await page.addInitScript(([key, s]) => {
    if (!localStorage.getItem("hoptrack.seeded")) {
      if (s) localStorage.setItem("hoptrack.v1", JSON.stringify(s));
      localStorage.setItem("hoptrack.sync", JSON.stringify({ key: "test_key_test_key_test_key_test_key_0001", etag: null }));
      localStorage.setItem("hoptrack.seeded", "1");
    }
  }, ["x", state]);
  await page.goto(base);
  await page.waitForSelector(state ? "#view .row" : "#view .empty");
  const h = {
    page, errors, calls, context, dialogsSeen, macMessages,
    state: () => page.evaluate(() => JSON.parse(localStorage.getItem("hoptrack.v1"))),
    sync: async () => { await page.evaluate(() => window.hopSchoolSync()); await page.waitForTimeout(250); },
    subsShown: (id) => page.$$eval(`.row[data-row="${id}"] .nextsub .ntxt`, (els) => els.map((e) => e.textContent.trim())),
    goDay: async (n) => { for (let i = 0; i < Math.abs(n); i++) await page.click(`[data-act="${n > 0 ? "day-next" : "day-prev"}"]`); },
    today: () => page.click('[data-act="day-today"]').catch(() => {}),
    text: (sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, " ").trim()),
    close: () => context.close(),
  };
  return h;
}

/* ---------- tests ---------- */

test("loads with no errors", async () => {
  const a = await open();
  assert.equal(await a.page.isVisible("text=daily"), true);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("school sync puts work under the right class and skips practice copies", async () => {
  const a = await open();
  await a.sync();
  const s = await a.state();
  const names = (id) => s.tracks.find((t) => t.id === id).subs.map((x) => x.text);
  assert.deepEqual(names("cs188").sort(), ["Homework 10", "Project 5"]);
  assert.deepEqual(names("cs187"), ["Homework 5"], "COMPSCI C187 should match cs 187");
  assert.ok(!JSON.stringify(s).includes("Practice Version"));
  const lab = (s.plan["2026-12-02"]?.tasks || []).find((x) => x.text === "Lab 8: RNNs");
  assert.ok(lab, "a class with no track goes on its due day's misc list");
  // syncing again doesn't duplicate anything
  await a.sync();
  const s2 = await a.state();
  assert.equal(s2.tracks.find((t) => t.id === "cs188").subs.length, 2);
  assert.equal(s2.plan["2026-12-02"].tasks.filter((x) => x.text === "Lab 8: RNNs").length, 1);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("subtasks only show on the days they belong to", async () => {
  const a = await open();
  await a.sync();
  // sat 11/28: homework due mon shows; project due 12/8 (5 days early = 12/3) and hw5 due 12/3 (3 early = 11/30) don't
  assert.deepEqual(await a.subsShown("cs188"), ["Homework 10"]);
  assert.deepEqual(await a.subsShown("cs187"), []);
  await a.goDay(2); // mon 11/30
  assert.deepEqual(await a.subsShown("cs187"), ["Homework 5"]);
  await a.goDay(3); // thu 12/3
  assert.ok((await a.subsShown("cs188")).includes("Project 5"));
  assert.ok(!(await a.subsShown("cs188")).includes("Homework 10"), "past due work doesn't follow you into future days");
  await a.goDay(5); // tue 12/8, the due day
  assert.ok((await a.subsShown("cs188")).includes("Project 5"));
  await a.goDay(1); // wed 12/9
  assert.ok(!(await a.subsShown("cs188")).includes("Project 5"));
  await a.close();
});

test("a subtask you add yourself with no date shows every day", async () => {
  const st = seedState();
  st.tracks[0].subs.push({ id: "m1", text: "review notes", done: false, doneOn: null, due: null, src: "" });
  const a = await open({ state: st });
  assert.ok((await a.subsShown("cs188")).includes("review notes"));
  await a.goDay(9);
  assert.ok((await a.subsShown("cs188")).includes("review notes"));
  await a.close();
});

test("overdue work shows on today only", async () => {
  const a = await open({ api: { school: { items: [{ src: "gradescope", id: "gs-9", title: "Homework 9", course: "CS 188", due: PT("2026-11-27"), done: false }], exams: [] } } });
  await a.sync();
  assert.ok((await a.subsShown("cs188")).includes("Homework 9"));
  await a.goDay(1);
  assert.ok(!(await a.subsShown("cs188")).includes("Homework 9"));
  await a.close();
});

test("reminders: new school work shows with real dates and the class", async () => {
  const a = await open();
  await a.sync();
  const rows = await a.page.$$eval(".remrow", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
  const hw10 = rows.find((r) => r.includes("Homework 10"));
  assert.ok(hw10, "homework 10 is in reminders");
  assert.match(hw10, /mon 11\/30/);
  assert.match(hw10, /cs 188/);
  assert.ok(rows.some((r) => r.includes("Lab 8") && /DMA/.test(r)), "misc school work shows its class");
  await a.close();
});

test("start early plans the work and it appears from that day", async () => {
  const a = await open();
  await a.sync();
  const row = a.page.locator(".remrow", { hasText: "Project 5" });
  await row.locator('[data-act="rem-plan"]').click();
  const s = await a.state();
  const p5 = s.tracks.find((t) => t.id === "cs188").subs.find((x) => x.text === "Project 5");
  assert.equal(p5.planOn, "2026-12-05", "big work starts 3 days before the due date");
  assert.equal(await a.page.locator(".remrow", { hasText: "Project 5" }).count(), 0, "planned work leaves the new list");
  await a.goDay(6); // fri 12/4: not yet (plan overrides the 5-day lead)
  assert.ok(!(await a.subsShown("cs188")).includes("Project 5"));
  await a.goDay(1); // sat 12/5
  assert.ok((await a.subsShown("cs188")).includes("Project 5"));
  await a.close();
});

test("skip removes school work and it doesn't come back", async () => {
  const a = await open();
  await a.sync();
  await a.page.locator(".remrow", { hasText: "Homework 5" }).locator('[data-act="rem-skip"]').click();
  await a.sync();
  const s = await a.state();
  assert.ok(!s.tracks.find((t) => t.id === "cs187").subs.some((x) => x.text === "Homework 5"));
  await a.close();
});

test("bunny can plan, move a due date, and the move survives syncing", async () => {
  let ids = {};
  const a = await open({
    api: {
      chat: (body) => {
        const items = body.context.items;
        ids.hw10 = items.find((x) => x.title === "Homework 10")?.id;
        ids.p5 = items.find((x) => x.title === "Project 5")?.id;
        return { reply: "done", actions: [
          { type: "edit_item", item_id: ids.hw10, new_title: "", new_due_date: "", plan_on: "2026-11-29", mark_done: false, remove: false },
          { type: "edit_item", item_id: ids.p5, new_title: "", new_due_date: "2026-12-10", plan_on: "", mark_done: false, remove: false },
        ] };
      },
    },
  });
  await a.sync();
  await a.page.click('[data-tab="goals"]');
  await a.page.fill("#chatIn", "do homework 10 tuesday and project 5 got pushed to the 10th");
  await a.page.keyboard.press("Enter");
  await a.page.waitForFunction(() => JSON.parse(localStorage.getItem("hoptrack.v1")).chat.some((m) => m.role === "assistant"));
  const sent = a.calls.find((c) => c.url.includes("/api/chat")).body.context;
  assert.ok(sent.items.length >= 3, "bunny sees the deadlines");
  assert.ok(ids.hw10 && ids.p5);
  await a.sync();
  const s = await a.state();
  const subs = s.tracks.find((t) => t.id === "cs188").subs;
  assert.equal(subs.find((x) => x.id === ids.hw10).planOn, "2026-11-29");
  const p5 = subs.find((x) => x.id === ids.p5);
  assert.equal(new Date(p5.due).toLocaleDateString("en-CA", { timeZone: TZ }), "2026-12-10", "sync doesn't undo a due date you moved");
  await a.page.click('[data-tab="today"]');
  assert.ok(!(await a.subsShown("cs188")).includes("Homework 10"), "planned for sunday, so not on today");
  await a.close();
});

test("gradescope submission checks work off", async () => {
  const a = await open();
  await a.sync();
  const account = `<a class="courseBox" href="/courses/77"><h3 class="courseBox--shortname">CS 188</h3></a>`;
  const course = `<table><tr role="row"><th class="table--primaryLink"><a href="/courses/77/assignments/555/submissions/1">Homework 10</a></th>
    <td><div class="submissionStatus--text">Submitted</div></td><td><time class="submissionTimeChart--dueDate" datetime="2026-11-30 23:59:00 -0800">Nov 30</time></td></tr></table>`;
  await a.page.evaluate(([acc, c]) => window.hopGsPages({ ok: true, account: acc, courses: [{ id: "77", html: c }] }), [account, course]);
  const s = await a.state();
  const hw = s.tracks.find((t) => t.id === "cs188").subs.find((x) => x.text === "Homework 10");
  assert.equal(hw.done, true);
  assert.match(s.gsInfo, /1 classes, 1 assignments, 1 due soon/);
  await a.close();
});

test("this week cards show which class", async () => {
  const a = await open();
  await a.sync();
  const cards = await a.page.$$eval(".duecard", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
  assert.ok(cards.some((c) => c.includes("Homework 10") && c.includes("cs 188")));
  assert.ok(cards.some((c) => c.includes("Lab 8") && c.includes("DATA 144")));
  await a.close();
});

test("exam reminders appear 10 days before a final, not earlier", async () => {
  const early = await open({ at: new Date("2026-12-06T10:00:00-08:00") });
  await early.sync();
  assert.equal(await early.page.locator(".remrow.pin", { hasText: "final exam" }).count(), 0);
  await early.close();
  const a = await open({ at: new Date("2026-12-08T10:00:00-08:00") });
  await a.sync();
  const pin = await a.text(".remrow.pin");
  assert.match(pin, /cs 188 final exam/);
  assert.match(pin, /thu 12\/17/);
  await a.close();
});

test("manual reminder shows inside its window and 'got it' clears it", async () => {
  const a = await open();
  await a.page.click('[data-act="rem-add"]');
  await a.page.fill('[data-rem="text"]', "spring registration opens");
  await a.page.fill('[data-rem="on"]', "2026-12-05");
  await a.page.click('[data-act="rem-save"]');
  assert.match(await a.text(".remrow.pin"), /spring registration opens/);
  await a.page.click('[data-act="pin-done"]');
  assert.equal(await a.page.locator(".remrow.pin").count(), 0);
  await a.close();
});

test("+ new daily adds a track you can name", async () => {
  const a = await open();
  await a.page.click('[data-act="newdaily"]');
  const input = a.page.locator("input.rename-inline");
  await input.waitFor();
  await input.fill("dma");
  await input.press("Enter");
  const s = await a.state();
  assert.ok(s.tracks.some((t) => t.name === "dma"));
  assert.ok(await a.page.isVisible('.row:has-text("dma")'));
  await a.close();
});

test("drag reorders daily tracks", async () => {
  const a = await open();
  await a.page.dragAndDrop('.row[data-row="read"] .name', '.row[data-row="cs188"] .name', { targetPosition: { x: 5, y: 2 } });
  const order = (await a.state()).tracks.map((t) => t.id);
  assert.equal(order[0], "read", `reading should move to the top, got ${order}`);
  await a.close();
});

test("drag reorders subtasks in the collapsed row", async () => {
  const st = seedState();
  st.tracks[0].subs.push({ id: "a", text: "first", done: false }, { id: "b", text: "second", done: false });
  const a = await open({ state: st });
  await a.page.dragAndDrop('.nextsub[data-sid="b"]', '.nextsub[data-sid="a"]', { targetPosition: { x: 5, y: 2 } });
  const subs = (await a.state()).tracks[0].subs.map((x) => x.text);
  assert.deepEqual(subs, ["second", "first"]);
  await a.close();
});

test("renaming DATA 140 sticks after reload", async () => {
  const a = await open();
  await a.page.click('.row[data-row="data140"] [data-act="rename"]');
  const input = a.page.locator('input[data-rename="data140"]');
  await input.fill("Data 140");
  await input.press("Enter");
  await a.page.reload();
  await a.page.waitForSelector("#view .row");
  assert.equal((await a.state()).tracks.find((t) => t.id === "data140").name, "Data 140");
  await a.close();
});

test("job finder: applied adds one to job apps", async () => {
  const a = await open();
  await a.page.click('.row[data-row="jobs"] [data-act="open"]');
  await a.page.waitForSelector(".jobfind li");
  await a.page.click('[data-act="finder-applied"]');
  const s = await a.state();
  assert.equal(s.log["2026-11-28"].jobs, 1);
  assert.equal(await a.page.locator(".jobfind li").count(), 0);
  assert.ok(a.calls.some((c) => c.url.includes("/api/jobs") && c.body.op === "applied"));
  await a.close();
});

test("reading: book and page progress", async () => {
  const a = await open();
  await a.page.click('.row[data-row="read"] [data-act="open"]');
  await a.page.fill('[data-book="title"]', "dune");
  await a.page.locator('[data-book="title"]').press("Tab");
  await a.page.fill('[data-book="page"]', "140");
  await a.page.locator('[data-book="page"]').press("Tab");
  await a.page.fill('[data-book="total"]', "320");
  await a.page.locator('[data-book="total"]').press("Tab");
  const s = await a.state();
  assert.deepEqual([s.book.title, s.book.page, s.book.total], ["dune", 140, 320]);
  await a.page.click('.row[data-row="read"] [data-act="open"]'); // close the panel to see the row
  assert.match(await a.text('.row[data-row="read"] .bookline'), /dune.*p\. 140 of 320/);
  await a.close();
});

test("end of day wrap shows in the evening and moves misc to tomorrow", async () => {
  const st = seedState({ plan: { "2026-11-28": { targets: {}, tasks: [{ id: "t1", text: "laundry", done: false }] } } });
  const morning = await open({ state: st });
  // the link is there any time of day; the card itself only opens on its own at night
  assert.equal(await morning.page.locator('[data-act="wrap-open"]').count(), 1);
  assert.equal(await morning.page.locator(".post.wrap").count(), 0);
  await morning.close();
  const a = await open({ state: st, at: new Date("2026-11-28T19:00:00-08:00") });
  await a.page.click('[data-act="wrap-open"]');
  assert.match(await a.text(".post.wrap"), /moving to tomorrow: laundry/);
  await a.page.click('[data-act="wrap-close"]');
  const s = await a.state();
  assert.ok(s.plan["2026-11-29"].tasks.some((x) => x.text === "laundry"));
  await a.close();
});

test("every tab renders without errors", async () => {
  const a = await open();
  await a.sync();
  for (const tab of ["journal", "goals", "stats", "me", "today"]) {
    await a.page.click(`[data-tab="${tab}"]`);
    await a.page.waitForTimeout(80);
  }
  await a.page.click('[data-tab="edit"]');
  await a.page.waitForTimeout(80);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("due times show when work isn't due at midnight, and earlier-today counts as missed", async () => {
  const a = await open({ api: { school: { exams: [], items: [
    { src: "gradescope", id: "gs-t1", title: "Quiz 3", course: "CS 188", due: PT("2026-11-28", 9, 0), done: false },
    { src: "gradescope", id: "gs-t2", title: "Lab 4", course: "CS 188", due: PT("2026-11-30", 17, 0), done: false },
  ] } } });
  await a.sync();
  // dismiss the "new" triage so the timing rules show
  for (const t of ["Quiz 3", "Lab 4"]) await a.page.locator(".remrow", { hasText: t }).locator('[data-act="rem-keep"], [data-act="rem-today"]').first().click();
  const rows = await a.page.$$eval(".remrow", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
  assert.ok(rows.some((r) => r.includes("Quiz 3") && /missed/.test(r) && /9am/.test(r)), `9am today is already missed at 10am: ${rows}`);
  const cards = await a.page.$$eval(".duecard", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
  assert.ok(cards.some((c) => c.includes("Lab 4") && /mon 11\/30, 5pm/.test(c)), `due time on this week: ${cards}`);
  await a.close();
});

test("bunny chat is open by default on a new device", async () => {
  const a = await open();
  await a.page.click('[data-tab="goals"]');
  assert.ok(await a.page.isVisible("#chatIn"));
  await a.close();
});

test("job finder shows how long ago each role was posted", async () => {
  const a = await open({ api: { jobs: { jobs: [
    { id: "n1", company: "Fresh Co", title: "Software Engineer Intern", url: "https://example.test/1", posted: NOW.getTime() - 2 * 3600e3, location: "Remote", pay: [30, 45.5] },
    { id: "n2", company: "Older Co", title: "Data Science Intern", url: "https://example.test/2", posted: NOW.getTime() - 9 * 864e5, location: "Remote", pay: null },
  ], total: 2, fresh: 1, applied: 0, learned: true, summary: "" } } });
  await a.page.click('.row[data-row="jobs"] [data-act="open"]');
  await a.page.waitForSelector(".jobfind li");
  const ages = await a.page.$$eval(".jage", (els) => els.map((e) => [e.textContent, e.classList.contains("new")]));
  assert.deepEqual(ages, [["2h ago", true], ["9d ago", false]]);
  const pays = await a.page.$$eval(".jobfind .jpay", (els) => els.map((e) => e.textContent));
  assert.deepEqual(pays, ["$30-46/hr", "pay not listed"]);
  await a.close();
});

test("a deadline always shows on its due day, even if planned later or the class is skipped", async () => {
  const st = seedState({ plan: { "2026-11-30": { targets: { cs188: 0 }, tasks: [] } } }); // cs 188 skipped on mon
  st.tracks[0].days = [2, 4]; // and normally only tue/thu
  st.tracks[0].subs.push({ id: "d1", text: "Homework 11", due: PT("2026-11-30", 17, 0), planOn: "2026-12-05", done: false, ext: "cs188:homework11" });
  const a = await open({ state: st });
  await a.goDay(2); // mon 11/30
  assert.ok(await a.page.isVisible('.row[data-row="cs188"]'), "class comes back on the due day");
  assert.ok((await a.subsShown("cs188")).includes("Homework 11"));
  await a.close();
});

test("due within a day can't be dismissed, only finished", async () => {
  const st = seedState();
  st.tracks[0].subs.push({ id: "d2", text: "Homework 12", due: PT("2026-11-28", 22, 0), done: false, snooze: "2026-11-28", headsUp: true });
  const a = await open({ state: st });
  const row = a.page.locator(".remrow", { hasText: "Homework 12" });
  assert.match(await row.textContent(), /due soon/);
  assert.match(await row.textContent(), /10pm/);
  assert.equal(await row.locator('[data-act="rem-ok"], [data-act="rem-later"], [data-act="rem-skip"]').count(), 0);
  await row.locator('[data-act="rem-done"]').click();
  assert.equal(await a.page.locator(".remrow", { hasText: "Homework 12" }).count(), 0);
  await a.close();
});

test("dropping work with a deadline asks first", async () => {
  const a = await open({ dialogs: "dismiss" });
  await a.sync();
  await a.page.locator(".remrow", { hasText: "Homework 5" }).locator('[data-act="rem-skip"]').click();
  assert.match(a.dialogsSeen[0] || "", /stop tracking "Homework 5"/);
  const s = await a.state();
  assert.ok(s.tracks.find((t) => t.id === "cs187").subs.some((x) => x.text === "Homework 5"), "saying no keeps it");
  await a.close();
});

test("mac app gets deadline alerts a day and 3 hours before", async () => {
  const a = await open({ mac: true });
  await a.sync();
  await a.page.waitForTimeout(200);
  const sched = a.macMessages.filter((m) => m.schedule && String(m.schedule.id).startsWith("due:")).map((m) => m.schedule);
  const hw10 = sched.filter((x) => /Homework 10/.test(x.title));
  assert.equal(hw10.length, 2, JSON.stringify(sched.map((x) => x.title)));
  assert.equal(hw10.find((x) => x.id.endsWith(":24")).at, PT("2026-11-30") - 24 * 3600e3);
  assert.equal(hw10.find((x) => x.id.endsWith(":3")).at, PT("2026-11-30") - 3 * 3600e3);
  // finishing it cancels the alerts
  const s = await a.state();
  const id = s.tracks.find((t) => t.id === "cs188").subs.find((x) => x.text === "Homework 10").id;
  await a.page.locator(".remrow", { hasText: "Homework 10" }).locator('[data-act="rem-today"]').click();
  await a.page.click(`.row[data-row="cs188"] [data-act="sub-check"][data-sid="${id}"]`);
  await a.page.waitForTimeout(200);
  assert.ok(a.macMessages.some((m) => m.cancel === `due:${id}:24`));
  await a.close();
});

test("every track has a timer; on a subtask track it logs focus without changing the count", async () => {
  const st = seedState({ pomo: { on: false } });
  st.tracks.push({ ...track("leet", "leetcode", "subs", 1), subs: [{ id: "h", text: "hashing", done: false }] });
  const a = await open({ state: st });
  for (const id of ["cs188", "jobs", "leet"]) assert.equal(await a.page.locator(`.row[data-row="${id}"] [data-act="play"]`).count(), 1, `${id} has a play button`);
  await a.page.click('.row[data-row="leet"] [data-act="play"]');
  assert.equal((await a.state()).running.id, "leet");
  await a.page.clock.setFixedTime(new Date(NOW.getTime() + 10 * 60e3));
  await a.page.click('.row[data-row="leet"] [data-act="play"]');
  const s = await a.state();
  assert.equal(s.running, null);
  assert.equal(Math.round(s.focusLog["2026-11-28"].leet), 10);
  assert.equal((s.log["2026-11-28"] || {}).leet, undefined, "subtask count untouched");
  await a.close();
});

test("an open track doesn't list its subtasks twice", async () => {
  const st = seedState();
  st.tracks[0].subs.push({ id: "x1", text: "review notes", done: false });
  const a = await open({ state: st });
  await a.page.click('.row[data-row="cs188"] [data-act="open"]');
  assert.equal(await a.page.locator("text=review notes").count(), 1);
  await a.close();
});

test("two assignments with the same name stay separate (a weekly lab)", async () => {
  const a = await open({ api: { school: { exams: [], items: [
    { src: "canvas", id: "c1", title: "Lab", course: "CS 188", due: PT("2026-11-30"), done: false },
    { src: "canvas", id: "c2", title: "Lab", course: "CS 188", due: PT("2026-12-07"), done: false },
    { src: "gradescope", id: "g1", title: "Lab", course: "CS 188", due: PT("2026-11-30"), done: true },
  ] } } });
  await a.sync();
  const labs = (await a.state()).tracks[0].subs.filter((x) => x.text === "Lab");
  assert.equal(labs.length, 1, "the submitted week isn't added, the other week is");
  assert.equal(new Date(labs[0].due).toLocaleDateString("en-CA", { timeZone: TZ }), "2026-12-07");
  await a.close();
});

test("an extension moves a class-without-a-track to-do to its new day", async () => {
  const items = [{ src: "canvas", id: "m1", title: "Essay", course: "UGBA 10", due: PT("2026-12-01"), done: false }];
  const a = await open({ api: { school: { exams: [], items } } });
  await a.sync();
  items[0].due = PT("2026-12-04", 17, 0);
  await a.sync();
  const s = await a.state();
  assert.ok(!(s.plan["2026-12-01"]?.tasks || []).some((x) => x.text === "Essay"));
  const moved = (s.plan["2026-12-04"]?.tasks || []).filter((x) => x.text === "Essay");
  assert.equal(moved.length, 1);
  assert.equal(moved[0].due, PT("2026-12-04", 17, 0));
  await a.close();
});

test("goodnight never moves a to-do with a deadline off its day", async () => {
  const st = seedState({ plan: { "2026-11-28": { targets: {}, tasks: [
    { id: "t1", text: "laundry", done: false },
    { id: "t2", text: "form due tonight", done: false, due: PT("2026-11-28", 21, 0) },
  ] } } });
  const a = await open({ state: st, at: new Date("2026-11-28T18:00:00-08:00") });
  await a.page.click('[data-act="wrap-open"]');
  await a.page.click('[data-act="wrap-close"]');
  const s = await a.state();
  assert.ok(s.plan["2026-11-28"].tasks.some((x) => x.text === "form due tonight"));
  assert.ok(s.plan["2026-11-29"].tasks.some((x) => x.text === "laundry"));
  await a.close();
});

test("'got it' on an exam hides it until the day before, then it can't be dismissed", async () => {
  const st = seedState({ reminders: [{ id: "r1", text: "cs 188 final exam", on: "2026-12-04", early: 10, done: false }] });
  const a = await open({ state: st });
  await a.page.click('[data-act="pin-done"]');
  assert.equal(await a.page.locator(".remrow.pin").count(), 0);
  await a.close();
  const b = await open({ state: { ...st, reminders: [{ ...st.reminders[0], seen: true }] }, at: new Date("2026-12-03T09:00:00-08:00") });
  assert.match(await b.text(".remrow.pin"), /cs 188 final exam/);
  assert.equal(await b.page.locator('.remrow.pin [data-act="pin-done"]').count(), 0);
  await b.close();
});

test("the night before a deadline, its class shows even on an off day", async () => {
  const st = seedState();
  st.tracks[0].days = [1, 2, 3, 4, 5]; // cs 188 off on weekends
  st.tracks[0].subs.push({ id: "n1", text: "Homework 13", due: PT("2026-11-29", 8, 0), done: false });
  const a = await open({ state: st, at: new Date("2026-11-28T21:00:00-08:00") });
  assert.ok(await a.page.isVisible('.row[data-row="cs188"]'));
  assert.ok((await a.subsShown("cs188")).includes("Homework 13"));
  await a.close();
});

test("a track called reading doesn't grab a class named Reading & Composition", async () => {
  const a = await open({ api: { school: { exams: [], items: [{ src: "canvas", id: "r1", title: "Draft 1", course: "Reading & Composition R1B", due: PT("2026-11-30"), done: false }] } } });
  await a.sync();
  const s = await a.state();
  assert.ok(!s.tracks.find((t) => t.id === "read").subs.length);
  assert.ok((s.plan["2026-11-30"]?.tasks || []).some((x) => x.text === "Draft 1"));
  await a.close();
});

test("planning past the deadline lands on the due day instead", async () => {
  const a = await open();
  await a.sync();
  const s0 = await a.state();
  const id = s0.tracks.find((t) => t.id === "cs188").subs.find((x) => x.text === "Homework 10").id;
  await a.page.evaluate((sid) => { const b = document.createElement("button"); b.dataset.act = "rem-plan"; b.dataset.sid = sid; b.dataset.day = "2026-12-05"; document.body.appendChild(b); b.click(); }, id);
  const s = await a.state();
  assert.equal(s.tracks.find((t) => t.id === "cs188").subs.find((x) => x.id === id).planOn, "2026-11-30");
  await a.close();
});

test("mini mode is short, shows the tabs, and a tab opens the full view", async () => {
  const a = await open();
  const full = await a.page.$eval("#card", (e) => e.getBoundingClientRect().height);
  await a.page.click("#miniBtn");
  assert.ok(await a.page.$eval("body", (b) => b.classList.contains("mini")));
  const mini = await a.page.$eval("#card", (e) => e.getBoundingClientRect().height);
  assert.ok(mini < full / 2, `mini card should be much shorter (${mini} vs ${full})`);
  assert.ok(await a.page.isVisible('#tabs [data-tab="goals"]'));
  await a.page.click('#tabs [data-tab="goals"]');
  assert.ok(!(await a.page.$eval("body", (b) => b.classList.contains("mini"))));
  assert.ok(await a.page.isVisible("#chatIn"));
  await a.close();
});

test("mac mini mode: the card fills the window and the content height the app measures is small", async () => {
  const a = await open({ mac: true });
  await a.page.evaluate(() => document.documentElement.classList.add("mac"));
  await a.page.click("#miniBtn");
  // same expression the Mac app runs to size the mini window
  const measured = await a.page.evaluate(() => { const c = document.querySelector(".card"), f = c.querySelector("footer"); return Math.ceil(f.getBoundingClientRect().bottom + window.scrollY + parseFloat(getComputedStyle(c).paddingBottom)); });
  const vh = await a.page.evaluate(() => innerHeight);
  assert.ok(measured < 400, `mini window would be ${measured}px tall`);
  const card = await a.page.$eval("#card", (e) => e.getBoundingClientRect().height);
  assert.ok(card >= vh - 1, "card reaches the bottom of the window, so no band");
  assert.ok(a.macMessages.some((m) => m.mini === true));
  await a.close();
});

test("switching to mini after scrolling down still shows the card", async () => {
  const a = await open();
  await a.page.setViewportSize({ width: 420, height: 500 });
  await a.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  assert.ok(await a.page.evaluate(() => scrollY) > 100);
  await a.page.evaluate(() => document.querySelector("#miniBtn").click());
  const top = await a.page.$eval("#card", (e) => e.getBoundingClientRect().top);
  assert.ok(top >= 0 && top < 100, `card should be in view, top was ${top}`);
  await a.close();
});

test("mac mini mode has no band of background under the card", async () => {
  const a = await open({ mac: true });
  await a.page.evaluate(() => document.documentElement.classList.add("mac"));
  await a.page.click("#miniBtn");
  const [body, card] = await a.page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector("#card")).backgroundColor]);
  assert.equal(body, card, "the space under the card is the card's color");
  await a.close();
});

test("leetcode log: crusoe bank, logging how it went counts once per day", async () => {
  const st = seedState();
  st.tracks.push(track("leet", "leetcode", "count", 2));
  const a = await open({ state: st });
  await a.page.click('.row[data-row="leet"] [data-act="open"]');
  const s0 = await a.state();
  assert.equal(s0.lc.probs.filter((p) => p.crusoe).length, 10);
  const pid = s0.lc.probs[0].id;
  await a.page.click(`[data-act="lc-pick"][data-pid="${pid}"]`);
  await a.page.click(`[data-act="lc-log"][data-pid="${pid}"][data-how="solution"]`);
  await a.page.click(`[data-act="lc-pick"][data-pid="${pid}"]`);
  await a.page.click(`[data-act="lc-log"][data-pid="${pid}"][data-how="solo"]`);
  let s = await a.state();
  assert.deepEqual(s.lc.probs[0].log, [{ on: "2026-11-28", how: "solo" }]);
  assert.equal(s.log["2026-11-28"].leet, 1);
  await a.page.fill('.lc [data-add="lc"]', "https://leetcode.com/problems/two-sum/");
  await a.page.press('.lc [data-add="lc"]', "Enter");
  s = await a.state();
  const added = s.lc.probs.find((x) => x.slug === "two-sum");
  assert.deepEqual([added.name, added.topic, added.diff], ["two sum", "hashing", "E"]);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("leetcode redo queue: answers come back in 2 days, ready after two solo days", async () => {
  const st = seedState();
  st.tracks.push(track("leet", "leetcode", "count", 2));
  st.lc = { topic: "hashing", seeded: true, probs: [
    { id: "p1", name: "two sum", topic: "hashing", slug: "two-sum", url: "https://leetcode.com/problems/two-sum/", log: [{ on: "2026-11-26", how: "solution" }] },
    { id: "p2", name: "group anagrams", topic: "hashing", slug: "group-anagrams", url: "https://leetcode.com/problems/group-anagrams/", log: [{ on: "2026-11-20", how: "solo" }] },
    { id: "p3", name: "valid anagram", topic: "hashing", slug: "valid-anagram", url: "https://leetcode.com/problems/valid-anagram/", log: [{ on: "2026-11-27", how: "hints" }] },
  ] };
  const a = await open({ state: st });
  assert.deepEqual((await a.subsShown("leet")).sort(), ["group anagrams", "two sum"]);
  await a.page.click('.row[data-row="leet"] [data-act="open"]');
  await a.page.click('[data-act="lc-pick"][data-pid="p2"]');
  await a.page.click('[data-act="lc-log"][data-pid="p2"][data-how="solo"]');
  assert.match(await a.text('[data-act="lc-pick"][data-pid="p2"]'), /ready/);
  // the hashing topic lists untouched Top Interview 150 problems too, and counts readiness
  assert.match(await a.text('[data-act="lc-topic"][data-k="hashing"]'), /1\/9/);
  assert.ok(await a.page.locator('[data-act="lc-pick"][data-pid="ti:ransom-note"]').count());
  await a.page.click('[data-act="lc-pick"][data-pid="ti:ransom-note"]');
  await a.page.click('[data-act="lc-log"][data-pid="ti:ransom-note"][data-how="hints"]');
  const s = await a.state();
  assert.ok(s.lc.probs.some((p) => p.slug === "ransom-note" && p.log[0].how === "hints"));
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("interview date shows days left and warns when behind pace", async () => {
  const st = seedState();
  st.tracks.push(track("leet", "leetcode", "count", 2));
  st.lc = { topic: "hashing", seeded: false, probs: [], interview: "2026-12-02", from: "2026-11-18" };
  const a = await open({ state: st });
  await a.page.click('.row[data-row="leet"] [data-act="open"]');
  assert.match(await a.text(".lcpace"), /4 days left .* ready 0\/10 .* behind pace/);
  await a.close();
});

test("practice exams: logged per class and counted as real output in the wrap", async () => {
  const st = seedState({ log: { "2026-11-28": { data140: 90 } } });
  let sent;
  const a = await open({ state: st, at: new Date("2026-11-28T19:00:00-08:00"), api: { chat: (b) => { sent = b; return { note: "ok" }; } } });
  await a.page.click('.row[data-row="data140"] [data-act="open"]');
  await a.page.fill('[data-add="ex"][data-id="data140"]', "fa24 final");
  await a.page.press('[data-add="ex"][data-id="data140"]', "Enter");
  await a.page.click('[data-act="ex-check"]');
  await a.page.fill(".exscore", "82%");
  await a.page.press(".exscore", "Tab");
  const s = await a.state();
  assert.deepEqual([s.exams.data140[0].doneOn, s.exams.data140[0].score], ["2026-11-28", "82%"]);
  await a.page.click('[data-act="wrap-open"]');
  assert.match(await a.text(".post.wrap"), /fa24 final \(practice exam, 82%\)/);
  await a.page.waitForSelector(".post.wrap .rnote");
  const c = sent.context.classes.find((x) => x.name === "DATA 140");
  assert.deepEqual([c.minutes_last_7_days, c.practice_exams], [90, "1/1 done"]);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("honest wrap: long hours with little done gets called out, and shows itself at night", async () => {
  const st = seedState({ log: { "2026-11-28": { cs188: 180 } }, journal: {
    "2026-11-28": { mood: "meh", title: "", text: "felt productive but kept checking my phone" },
    "2026-11-27": { mood: "rough", title: "", text: "so tired" },
  } });
  let sent;
  const a = await open({ state: st, at: new Date("2026-11-28T21:30:00-08:00"), api: { chat: (b) => { sent = b; return { note: "three hours, nothing finished." }; } } });
  assert.match(await a.text(".post.wrap .verdict"), /long, not much to show/);
  await a.page.waitForSelector(".post.wrap .rnote");
  assert.equal(sent.mode, "wrap");
  assert.equal(sent.context.minutes_worked, 180);
  assert.equal(sent.context.crusoe_bank.length, 10);
  assert.match(sent.context.journal_today.reflection, /checking my phone/);
  assert.equal(sent.context.recent_days.length, 6);
  assert.equal(sent.context.recent_days[0].journal.reflection, "so tired");
  assert.equal(await a.page.locator(".post.wrap .link[data-act=wrap-note]").count(), 0);
  await a.page.evaluate(() => { const s = JSON.parse(localStorage.getItem("hoptrack.v1")); s.journal["2026-11-28"].text += ". then did 2 problems"; localStorage.setItem("hoptrack.v1", JSON.stringify(s)); });
  await a.page.reload(); await a.page.waitForSelector(".post.wrap");
  assert.match(await a.text(".post.wrap"), /ask bunny again/);
  await a.page.click('[data-act="wrap-close"]');
  assert.equal(await a.page.locator(".post.wrap").count(), 0);
  await a.close();
});

test("honest wrap: staying up past midnight still gets yesterday's feedback", async () => {
  const st = seedState({ log: { "2026-11-28": { cs188: 120 } }, plan: { "2026-11-28": { targets: {}, tasks: [{ id: "t1", text: "laundry", done: false }] } } });
  let sent;
  const a = await open({ state: st, at: new Date("2026-11-29T01:30:00-08:00"), api: { chat: (b) => { sent = b; return { note: "two hours on 188." }; } } });
  assert.match(await a.text(".post.wrap .pdate"), /yesterday, honestly/);
  await a.page.waitForSelector(".post.wrap .rnote");
  assert.equal(sent.context.minutes_worked, 120);
  await a.page.click('[data-act="wrap-close"]');
  const s = await a.state();
  assert.equal(s.wraps["2026-11-28"], "two hours on 188.");
  assert.ok(s.plan["2026-11-29"].tasks.some((x) => x.text === "laundry"));
  assert.equal(await a.page.locator(".post.wrap").count(), 0);
  assert.match(await a.text('[data-act="wrap-open"]'), /how did yesterday go/);
  await a.close();
});

test("honest wrap: a note saved cut off is asked for again", async () => {
  const st = seedState({ log: { "2026-11-28": { cs188: 60 } }, wraps: { "2026-11-28": "nothing got finished. your journal is honest about that:" } });
  const a = await open({ state: st, at: new Date("2026-11-28T22:00:00-08:00"), api: { chat: () => ({ note: "an hour in, nothing finished yet." }) } });
  await a.page.waitForSelector(".post.wrap .rnote");
  assert.equal(await a.text(".post.wrap .rnote"), "an hour in, nothing finished yet.");
  await a.close();
});

test("honest wrap: short time with real output reads as efficient", async () => {
  const st = seedState({ log: { "2026-11-28": { cs188: 40 } } });
  st.tracks[0].subs = ["q1", "q2", "q3"].map((t, i) => ({ id: `s${i}`, text: t, done: true, doneOn: "2026-11-28" }));
  const a = await open({ state: st, at: new Date("2026-11-28T19:00:00-08:00") });
  await a.page.click('[data-act="wrap-open"]');
  assert.match(await a.text(".post.wrap .verdict"), /short but efficient/);
  assert.match(await a.text(".post.wrap .rgrid"), /3\s*things done/);
  await a.close();
});

test("study music: spotify player opens, takes your playlist, and survives re-renders", async () => {
  const a = await open();
  await a.context.route("**/open.spotify.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>player</p>" }));
  await a.page.click("#musicBtn");
  const src = () => a.page.$eval("#music iframe", (f) => f.src);
  assert.match(await src(), /embed\/playlist\/37i9dQZF1DWZeKCadgRdKQ/);
  await a.page.click('[data-act="music-edit"]');
  await a.page.fill("[data-music]", "https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM?si=abc");
  await a.page.press("[data-music]", "Enter");
  assert.match(await src(), /embed\/playlist\/0vvXsWCC9xrXsKd4FyS8kM/);
  await a.page.evaluate(() => { document.querySelector("#music iframe").dataset.keep = "1"; });
  await a.page.click('[data-tab="goals"]');
  await a.page.click('[data-tab="today"]');
  assert.equal(await a.page.$eval("#music iframe", (f) => f.dataset.keep), "1");
  assert.equal((await a.state()).music.url, "https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM?si=abc");
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("a new person starts blank: no name, no tracks, no Crusoe bank", async () => {
  const a = await open({ state: null });
  assert.match(await a.text("#view .empty"), /add your first daily/);
  await a.page.click('[data-act="newdaily"]');
  assert.equal(await a.page.locator("#view .row").count(), 1);
  const s = await a.state();
  assert.deepEqual([s.name, s.tracks.length, s.lc.probs.length, s.profile.school], ["", 1, 0, ""]);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("progress charts: pick days, weeks or months, % or hours, and a week/month/year calendar", async () => {
  const st = seedState({ log: { "2026-11-28": { cs188: 90 }, "2026-11-20": { cs188: 30 }, "2026-10-05": { cs188: 120 } } });
  const a = await open({ state: st });
  await a.page.click('[data-tab="stats"]');
  const bars = () => a.page.$$eval(".chart svg", (s) => s[0].querySelectorAll("rect[rx]").length);
  assert.equal(await bars(), 7);
  await a.page.click('[data-act="chart"][data-k="range"][data-v="weeks"]');
  assert.equal(await bars(), 12);
  await a.page.click('[data-act="chart"][data-k="range"][data-v="months"]');
  await a.page.click('[data-act="chart"][data-k="metric"][data-v="hours"]');
  const titles = await a.page.$$eval(".chart svg:first-of-type title", (t) => t.map((x) => x.textContent));
  assert.ok(titles.includes("nov 2026: 2.0h"), titles.join(" | "));
  assert.ok(titles.includes("oct 2026: 2.0h"));
  await a.page.click('[data-act="chart"][data-k="heat"][data-v="month"]');
  assert.match(await a.text(".monthnav"), /nov 2026/);
  await a.page.click('[data-act="heat-month"][data-n="1"]');
  assert.match(await a.text(".monthnav"), /oct 2026/);
  await a.page.click('[data-act="chart"][data-k="heat"][data-v="week"]');
  assert.equal(await a.page.locator(".monthnav").count(), 0);
  const s = await a.state();
  assert.deepEqual(s.charts, { range: "months", metric: "hours", heat: "week" });
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("food & water: bunny looks up calories, cups fill, limit bar, and a water reminder on the mac", async () => {
  let asked;
  const a = await open({ mac: true, api: { chat: (b) => {
    if (b.mode !== "food") return { reply: "ok", actions: [] };
    asked = b.context.text;
    return { items: [{ name: "mezzo chicken salad", calories: 640, source: "mezzo menu" }, { name: "lemonade", calories: 120, source: "typical portion" }] };
  } } });
  // a single line below misc until tapped
  const order = await a.page.$$eval("#view .sec-h, #view .foodline", (els) => els.map((e) => e.className.includes("foodline") ? "food" : e.textContent.trim().split(" ")[0]));
  assert.ok(order.indexOf("food") > order.indexOf("misc"), order.join(","));
  assert.equal(await a.page.locator('[data-add="food"]').count(), 0);
  await a.page.click('.foodline');
  await a.page.fill('[data-add="food"]', "a salad from mezzo and a lemonade");
  await a.page.press('[data-add="food"]', "Enter");
  await a.page.waitForSelector(".fooditem .fcal");
  assert.equal(asked, "a salad from mezzo and a lemonade");
  assert.match(await a.text(".box.food"), /mezzo chicken salad.*mezzo menu/);
  assert.match(await a.text(".sec-h:has(+ .box.food)"), /760 cal/);
  await a.page.fill('.fcal >> nth=1', "200");
  await a.page.press('.fcal >> nth=1', "Tab");
  assert.match(await a.text(".sec-h:has(+ .box.food)"), /840 cal/);
  await a.page.click('[data-act="water"][data-n="3"]');
  assert.match(await a.text(".water"), /3\/8 cups/);
  const s = await a.state();
  assert.equal(s.food.days["2026-11-28"].water, 3);
  const water = a.macMessages.filter((m) => m.schedule && m.schedule.id === "water").pop();
  assert.ok(water && /3\/8 cups/.test(water.schedule.body));
  await a.page.click('[data-tab="me"]');
  // typed one key at a time, like a person: the box keeps focus the whole way
  await a.page.click('[data-foodset="limit"]');
  await a.page.keyboard.type("1800", { delay: 20 });
  assert.equal(await a.page.$eval('[data-foodset="limit"]', (e) => [e.value, document.activeElement === e].join()), "1800,true");
  await a.page.keyboard.press("Tab");
  assert.equal((await a.state()).food.limit, 1800);
  await a.page.click('[data-tab="today"]');
  if (await a.page.locator(".foodline").count()) assert.match(await a.text(".foodline"), /840 \/ 1,800 cal.*3\/8/);
  else assert.match(await a.text(".sec-h:has(+ .box.food)"), /840 \/ 1,800 cal/);
  assert.equal(await a.page.locator(".calbar").count(), 1);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("google classroom: connect opens Google in the browser, then assignments come in", async () => {
  let linked = false, started = false;
  const conn = () => ({ canvas: false, ed: false, gradescope: "", classroom: linked, classroomReady: true, classroomWaiting: started && !linked });
  const a = await open({ mac: true, state: seedState({ schoolOn: false }), api: { school: { handle: (b) => {
    if (b.op === "gc-start") { started = true; return { url: "https://accounts.google.com/o/oauth2/v2/auth?x=1", connected: conn() }; }
    if (b.op === "status") return { connected: conn() };
    if (b.op === "pull") return { items: linked ? [{ src: "classroom", id: "gc-1", title: "Lab: enzymes", course: "AP Biology", due: PT("2026-12-01"), url: "https://classroom.google.com/x", done: false }] : [], events: [], exams: [], news: [], errors: {}, connected: conn() };
    return null;
  } } } });
  await a.page.click('[data-tab="me"]');
  await a.page.click('[data-act="gc-connect"]');
  await a.page.waitForTimeout(150);
  assert.ok(a.macMessages.some((m) => m.openURL === "https://accounts.google.com/o/oauth2/v2/auth?x=1"));
  assert.match(await a.text(".panelbox.school"), /finish signing in to Google/);
  linked = true;
  await a.page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await a.page.waitForTimeout(400);
  const s = await a.state();
  const all = Object.values(s.plan).flatMap((p) => p.tasks || []);
  assert.ok(all.some((x) => x.text === "Lab: enzymes"), JSON.stringify(all));
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("infinite campus: sign in through the mac app, assignments become to-dos, turned in and graded check off", async () => {
  const a = await open({ mac: true, state: seedState({ schoolOn: false }) });
  await a.page.click('[data-tab="me"]');
  await a.page.fill('[data-ic="url"]', "district.infinitecampus.org/campus/portal/students/district.jsp");
  await a.page.click('[data-act="ic-login"]');
  await a.page.waitForTimeout(100);
  assert.ok(a.macMessages.some((m) => m.icLogin === "https://district.infinitecampus.org/campus/portal/students/district.jsp"));
  await a.page.evaluate(() => window.hopIcSignedIn(true));
  await a.page.waitForTimeout(100);
  assert.ok(a.macMessages.some((m) => m.icFetch === true));
  await a.page.evaluate(() => window.hopIcData({ ok: true, host: "district.infinitecampus.org", items: [
    { assignmentName: "Chapter 5 essay", courseName: "English 10", dueDate: "2026-12-02T23:59:00", objectSectionID: 11, objectID: 1 },
    { assignmentName: "Unit 3 test corrections", courseName: "Algebra 2", dueDate: "2026-11-30", objectSectionID: 12, objectID: 2, scorePoints: "18" },
    { assignmentName: "Lab report", courseName: "Chemistry", dueDate: "2026-11-25T08:00:00", objectSectionID: 13, objectID: 3, missing: true },
    { assignmentName: "Old worksheet", courseName: "Chemistry", dueDate: "2026-10-01T08:00:00", objectSectionID: 13, objectID: 4 },
    { assignmentName: "Far away project", courseName: "History", dueDate: "2027-03-01", objectSectionID: 14, objectID: 5 },
  ] }));
  await a.page.waitForTimeout(150);
  const s = await a.state();
  const all = Object.values(s.plan).flatMap((p) => p.tasks || []);
  const names = all.map((x) => x.text);
  assert.ok(names.includes("Chapter 5 essay"), names.join(" | "));
  assert.ok(names.includes("Lab report"), "missing work from last week still shows");
  assert.ok(!names.includes("Old worksheet") && !names.includes("Far away project"));
  const graded = all.find((x) => x.text === "Unit 3 test corrections");
  assert.ok(!graded || graded.done, "graded work counts as done");
  assert.match(await a.text(".panelbox.school"), /infinite campus: 5 assignments/);
  // signed out later: the app says so and asks to sign in again
  await a.page.evaluate(() => window.hopIcData({ ok: false, signedOut: true }));
  assert.equal((await a.state()).icOk, false);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("food & water count in progress: water is part of the day, charts and bunny see calories and water", async () => {
  const days = { "2026-11-27": { water: 8, lastDrink: 0, items: [{ id: "a", name: "burrito", cal: 900 }] }, "2026-11-28": { water: 4, lastDrink: 0, items: [{ id: "b", name: "mezzo chef salad", cal: 800 }] } };
  const st = seedState({ tracks: [track("cs188", "cs 188", "min", 60)], log: { "2026-11-28": { cs188: 60 }, "2026-11-27": { cs188: 60 } },
    food: { limit: 1800, water: 8, days, since: "2026-11-27" } });
  let sent;
  const a = await open({ state: st, at: new Date("2026-11-28T19:00:00-08:00"), api: { chat: (b) => { sent = b; return { note: "ok" }; } } });
  // cs 188 done (1) + water 4/8 (0.5) = 75%
  assert.equal(await a.text("#big"), "75%");
  await a.page.click('[data-tab="stats"]');
  await a.page.click('[data-act="chart"][data-k="metric"][data-v="cal"]');
  const titles = await a.page.$$eval(".chart svg:first-of-type title", (t) => t.map((x) => x.textContent));
  assert.ok(titles.some((t) => /800 cal/.test(t)) && titles.some((t) => /900 cal/.test(t)), titles.join(" | "));
  assert.match(await a.text(".wk"), /water\s*6 \/ 8 cups a day/);
  assert.match(await a.text(".wk"), /food\s*850 cal a day · 2\/2 days in your limit/);
  assert.ok(await a.page.locator('[data-act="heat"][data-h="water"]').count());
  await a.page.click('[data-tab="today"]');
  await a.page.click('[data-act="wrap-open"]');
  await a.page.waitForSelector(".post.wrap .rnote");
  assert.deepEqual(sent.context.food.meals, ["mezzo chef salad (800)"]);
  assert.equal(sent.context.food.last_7_days.avg_water_cups, 8); // only days since water tracking started count
  assert.equal(sent.context.recent_days[0].water_cups, 8);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("job updates from the inbox: new applications count, stages move forward, each applies once", async () => {
  const updates = [
    { id: "acme||applied", company: "Acme", title: "SWE Intern", stage: "applied", on: "2026-11-28", at: 1 },
    { id: "globex||oa", company: "Globex Inc", title: "", stage: "oa", on: "2026-11-27", at: 2 },
    { id: "initech||applied", company: "Initech", title: "", stage: "applied", on: "2026-11-20", at: 3 },
  ];
  const st = seedState({ jobs: [{ id: "g", company: "Globex", stage: "applied", added: 1, updated: 1 }, { id: "h", company: "Hooli", stage: "interview", added: 1, updated: 1 }] });
  const a = await open({ state: st, api: { jobs: { updates } } });
  await a.page.waitForFunction(() => JSON.parse(localStorage.getItem("hoptrack.v1")).jobs.some((j) => j.company === "Acme"), null, { timeout: 20000 });
  let s = await a.state();
  const stage = (c) => (s.jobs.find((j) => j.company === c) || {}).stage;
  assert.deepEqual([stage("Acme"), stage("Globex"), stage("Initech"), stage("Hooli")], ["applied", "oa", "applied", "interview"]);
  assert.equal(s.log["2026-11-28"].jobs, 1, "today's application counts");
  assert.ok(!(s.log["2026-11-20"] && s.log["2026-11-20"].jobs), "older days don't change");
  // a later email moves Hooli to no, an old applied email doesn't move anyone backwards, and repeats do nothing
  await a.page.evaluate((u) => window.hopJobUpdates(u), [...updates, { id: "hooli||no", company: "Hooli", stage: "no", on: "2026-11-28", at: 4 }, { id: "globex|x|applied", company: "Globex", stage: "applied", on: "2026-11-28", at: 5 }]);
  s = await a.state();
  assert.deepEqual([stage("Hooli"), stage("Globex")], ["no", "oa"]);
  assert.equal(s.log["2026-11-28"].jobs, 2);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("for fun: add, tap, rename a typo, color, minutes with a goal, fix a past day, never part of the %, bunny sees it", async () => {
  const st = seedState({ tracks: [track("cs188", "cs 188", "min", 60)], log: { "2026-11-28": { cs188: 60 } } });
  let sent;
  const a = await open({ state: st, at: new Date("2026-11-28T19:00:00-08:00"), dialogs: "accept", api: { chat: (b) => { sent = b; return { note: "ok" }; } } });
  // empty sections show a small add button, not an open box
  assert.equal(await a.page.locator('[data-add="fun"]').count(), 0);
  assert.equal(await a.page.locator('[data-add="task"]').count(), 0);
  assert.match(await a.text('[data-act="fun-add"]'), /\+ add a hobby/);
  await a.page.click('[data-act="misc-add"]');
  assert.equal(await a.page.locator('[data-add="task"]').count(), 1);
  await a.page.click('[data-act="fun-add"]');
  await a.page.waitForTimeout(250);
  assert.equal(await a.page.locator('[data-add="task"]').count(), 0, "clicking away closes the empty misc box");
  assert.equal(await a.page.getAttribute('[data-add="fun"]', "placeholder"), "add a hobby");
  await a.page.fill('[data-add="fun"]', "guiatr");
  await a.page.press('[data-add="fun"]', "Enter");
  assert.equal(await a.page.inputValue('[data-add="fun"]'), "", "the box is empty and ready for the next one");
  await a.page.fill('[data-add="fun"]', "reading");
  await a.page.press('[data-add="fun"]', "Enter");
  assert.equal(await a.page.inputValue('[data-add="fun"]'), "");
  let s = await a.state();
  const [g, r] = s.fun.items;
  const typeInto = async (sel, text) => { const f = a.page.locator(sel); await f.click(); await f.press("Meta+a"); await a.page.keyboard.type(text, { delay: 10 }); await a.page.keyboard.press("Tab"); };
  await a.page.click(`[data-act="fun-tap"][data-id="${r.id}"]`);
  assert.equal(await a.text("#big"), "100%");
  // guitar: fix the name, pick a color, count minutes, 90 a week, a note, +30 today, and forgot tuesday
  await a.page.click(`[data-act="fun-open"][data-id="${g.id}"]`);
  await typeInto(`[data-fun="name"][data-id="${g.id}"]`, "guitar");
  await a.page.click(`[data-act="fun-color"][data-id="${g.id}"][data-c="#8fd8b4"]`);
  await a.page.click(`[data-act="fun-kind"][data-id="${g.id}"][data-k="min"]`);
  await typeInto(`[data-fun="goal"][data-id="${g.id}"]`, "90");
  await typeInto(`[data-fun="note"][data-id="${g.id}"]`, "learning wonderwall");
  await a.page.click(`[data-act="fun-amt"][data-id="${g.id}"][data-m="15"]`);
  await a.page.click(`[data-act="fun-tap"][data-id="${g.id}"]`);
  await a.page.click(`[data-act="fun-day"][data-id="${g.id}"][data-day="2026-11-24"]`);
  // done closes the settings
  await a.page.click('.funpanel .btns [data-act="fun-open"]');
  assert.equal(await a.page.locator(".funpanel").count(), 0);
  s = await a.state();
  const gg = s.fun.items.find((x) => x.id === g.id);
  assert.deepEqual([gg.name, gg.color, gg.kind, gg.goal, gg.per, gg.note], ["guitar", "#8fd8b4", "min", 90, "week", "learning wonderwall"]);
  assert.equal(s.fun.log["2026-11-28"][g.id], 30);
  assert.equal(s.fun.log["2026-11-24"][g.id], 15);
  assert.match(await a.text(`.funchip:has([data-id="${g.id}"])`), /guitar\s*45m\/1h30.*learning wonderwall/);
  // reading: my own unit, pages, 10 a tap, 20 a day
  await a.page.click(`[data-act="fun-open"][data-id="${r.id}"]`);
  await a.page.click(`[data-act="fun-kind"][data-id="${r.id}"][data-k="unit"]`);
  await typeInto(`[data-fun="unit"][data-id="${r.id}"]`, "pages");
  await typeInto(`[data-fun="step"][data-id="${r.id}"]`, "10");
  await typeInto(`[data-fun="goal"][data-id="${r.id}"]`, "20");
  await a.page.click(`[data-act="fun-per"][data-id="${r.id}"][data-p="day"]`);
  await a.page.click(`[data-act="fun-tap"][data-id="${r.id}"]`);
  assert.match(await a.text(`.funchip:has([data-id="${r.id}"]) .fmain`), /reading\s*11\/20 pages today/);
  assert.equal(await a.text("#big"), "100%", "hobbies never change the %");
  await a.page.click('[data-act="wrap-open"]');
  await a.page.waitForSelector(".post.wrap .rnote");
  const hg = sent.context.fun.hobbies.find((h) => h.name === "guitar"), hr = sent.context.fun.hobbies.find((h) => h.name === "reading");
  assert.deepEqual([hg.amount_last_7, hg.working_on, hg.goal], ["45m", "learning wonderwall", "1h30 a week"]);
  assert.deepEqual([hr.today, hr.goal], ["11 pages", "20 pages a day"]);
  await a.page.click('[data-tab="stats"]');
  assert.match(await a.text(".wk"), /reading\s*for fun\s*11 pages \/ 140/);
  await a.page.click('[data-tab="today"]');
  await a.page.click(`[data-act="fun-open"][data-id="${g.id}"]`);
  await a.page.click(`[data-act="fun-del"][data-id="${g.id}"]`);
  s = await a.state();
  assert.deepEqual(s.fun.items.map((x) => x.name), ["reading"]);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("sync merge: two devices that both changed things keep both", async () => {
  const a = await open();
  const merged = await a.page.evaluate(() => {
    const base = { tracks: [{ id: "t", name: "cs", subs: [{ id: "s1", text: "hw", done: false }] }], goals: [], reminders: [], jobs: [], chat: [] };
    const laptop = { ...structuredClone(base), updatedAt: 200, theme: "night",
      journal: { "2026-11-27": { text: "laptop entry", mood: "good" }, "2026-11-28": { text: "morning: tired" } },
      log: { "2026-11-28": { t: 30 } }, plan: { "2026-11-28": { targets: {}, tasks: [{ id: "a", text: "laundry", done: true }] } },
      food: { limit: 0, water: 8, days: { "2026-11-28": { items: [{ id: "f1", name: "salad", cal: 600 }], water: 2 } } }, fun: { items: [{ id: "g", name: "guitar" }], log: { "2026-11-28": { g: 15 } } } };
    laptop.tracks[0].subs[0].done = true;
    const mac = { ...structuredClone(base), updatedAt: 100, theme: "paper",
      journal: { "2026-11-26": { text: "mac entry" }, "2026-11-28": { text: "evening: better after a walk", mood: "meh" } },
      log: { "2026-11-28": { t: 50 } }, plan: { "2026-11-28": { targets: {}, tasks: [{ id: "b", text: "call mom", done: false }] } },
      food: { limit: 0, water: 8, days: { "2026-11-28": { items: [{ id: "f2", name: "burrito", cal: 900 }], water: 5 } } }, fun: { items: [{ id: "r", name: "reading" }], log: { "2026-11-28": { g: 30, r: 1 } } } };
    mac.tracks[0].subs.push({ id: "s2", text: "lab", done: false });
    return window.hopMerge(laptop, mac);
  });
  assert.deepEqual(Object.keys(merged.journal).sort(), ["2026-11-26", "2026-11-27", "2026-11-28"]);
  assert.equal(merged.journal["2026-11-28"].text, "morning: tired\n\nevening: better after a walk");
  assert.equal(merged.theme, "night", "settings come from the newer copy");
  assert.equal(merged.log["2026-11-28"].t, 50);
  assert.deepEqual(merged.plan["2026-11-28"].tasks.map((x) => x.text).sort(), ["call mom", "laundry"]);
  assert.deepEqual(merged.tracks[0].subs.map((x) => [x.text, x.done]), [["hw", true], ["lab", false]]);
  assert.deepEqual(merged.food.days["2026-11-28"].items.map((x) => x.name).sort(), ["burrito", "salad"]);
  assert.equal(merged.food.days["2026-11-28"].water, 5);
  assert.deepEqual([merged.fun.items.length, merged.fun.log["2026-11-28"].g, merged.fun.log["2026-11-28"].r], [2, 30, 1]);
  assert.equal(merged.updatedAt, 201);
  await a.close();
});

test("sync merge: a journal entry written here survives when another device saved meanwhile", async () => {
  const st = seedState({ journal: { "2026-11-28": { text: "written on this device", mood: "good" } } });
  const remote = { ...seedState({ journal: { "2026-11-27": { text: "written on the other device" } } }), updatedAt: NOW.getTime() + 5000 };
  let pushed = null;
  const a = await open({ state: st, api: { sync: (b) => {
    if (b.op === "pull") return { state: pushed || remote, etag: String((pushed || remote).updatedAt) };
    if (b.op === "push") { pushed = b.state; return { etag: String(b.state.updatedAt) }; }
    return null;
  } } });
  await a.page.waitForTimeout(1500);
  assert.ok(pushed, "the merge was saved back to the cloud");
  assert.deepEqual(Object.keys(pushed.journal).sort(), ["2026-11-27", "2026-11-28"]);
  const s = await a.state();
  assert.equal(s.journal["2026-11-28"].text, "written on this device");
  assert.equal(s.journal["2026-11-27"].text, "written on the other device");
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("customize shows your sync link so you can open your save on another device", async () => {
  const a = await open();
  await a.page.click('[data-tab="edit"]');
  await a.page.click('[data-act="sync-link"]');
  const link = await a.page.inputValue('[aria-label="your sync link"]');
  assert.match(link, /#k=test_key_test_key_test_key_test_key_0001$/);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("DMA work in misc moves under the data 144 class and stays there after a sync merge", async () => {
  const st = seedState({ tracks: [track("d144", "data 144", "min", 30)], plan: { "2026-11-28": { targets: {}, tasks: [
    { id: "a", text: "Final Project Code (.ipynb/.zip)", done: false, course: "DMA'26", due: PT("2026-12-02"), ext: "x1" },
    { id: "c", text: "buy stamps", done: false },
  ] } } });
  const a = await open({ state: st });
  const s = await a.state();
  assert.deepEqual(s.plan["2026-11-28"].tasks.map((x) => x.id), ["c"]);
  assert.deepEqual(s.tracks[0].subs.map((x) => x.text), ["Final Project Code (.ipynb/.zip)"]);
  const merged = await a.page.evaluate((old) => window.hopMerge(JSON.parse(localStorage.getItem("hoptrack.v1")), old), st);
  assert.deepEqual(merged.plan["2026-11-28"].tasks.map((x) => x.id), ["c"]);
  assert.equal(merged.tracks.find((t) => t.id === "d144").subs.length, 1);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("class labels: Canvas's DMA shows as DATA 144, and any label can be renamed by tapping it", async () => {
  const st = seedState({ plan: { "2026-11-28": { targets: {}, tasks: [
    { id: "a", text: "Final Project Code (.ipynb/.zip)", done: false, course: "DMA'26", due: PT("2026-12-02"), ext: "x1" },
    { id: "b", text: "Final Project Presentation (.pdf)", done: false, course: "DMA'26", due: PT("2026-12-02"), ext: "x2" },
    { id: "c", text: "essay", done: false, course: "ENGLISH R1A", due: PT("2026-12-03"), ext: "x3" },
  ] } } });
  const a = await open({ state: st });
  const labels = () => a.page.$$eval(".ctag", (els) => els.map((e) => e.textContent.trim()));
  assert.deepEqual(await labels(), ["DATA 144", "DATA 144", "ENGLISH R1A"]);
  await a.page.click('.ctag[data-c="englishr1a"]');
  await a.page.fill('[data-course="englishr1a"]', "R1A");
  await a.page.press('[data-course="englishr1a"]', "Enter");
  assert.deepEqual(await labels(), ["DATA 144", "DATA 144", "R1A"]);
  const s = await a.state();
  assert.deepEqual(s.courseNames, { dma: "DATA 144", englishr1a: "R1A" });
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("timer on the wrong track: switch it from the header and the time moves with it", async () => {
  const st = seedState({ pomo: { on: false } });
  st.tracks.push({ ...track("leet", "leetcode", "subs", 2), subs: [{ id: "h", text: "hashing", done: false }] });
  const a = await open({ state: st });
  await a.page.click('.row[data-row="cs188"] [data-act="play"]');
  await a.page.clock.setFixedTime(new Date(NOW.getTime() + 12 * 60e3));
  await a.page.click("#subLabel .swapname");
  await a.page.click('.swaplist [data-act="timer-to"][data-id="leet"]');
  assert.equal((await a.state()).running.id, "leet");
  assert.match(await a.text("#subLabel"), /leetcode/);
  await a.page.click('[data-act="stop"]');
  const s = await a.state();
  assert.equal(Math.round(s.focusLog["2026-11-28"].leet), 12, "the 12 minutes count for leetcode");
  assert.equal((s.log["2026-11-28"] || {}).cs188, undefined, "nothing logged to cs 188");
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("bunny can switch the running timer to another track", async () => {
  const st = seedState({ pomo: { on: false } });
  st.tracks.push({ ...track("leet", "leetcode", "subs", 2), subs: [] });
  let sent;
  const a = await open({ state: st, api: { chat: (body) => { sent = body.context; return { reply: "switched", actions: [{ type: "switch_timer", track_id: "leet" }] }; } } });
  await a.page.click('.row[data-row="cs188"] [data-act="play"]');
  const start = (await a.state()).running.start;
  await a.page.click('[data-tab="goals"]');
  await a.page.fill("#chatIn", "my timer is on cs188 but i'm doing leetcode");
  await a.page.keyboard.press("Enter");
  await a.page.waitForFunction(() => JSON.parse(localStorage.getItem("hoptrack.v1")).running?.id === "leet");
  assert.equal(sent.timer.track_id, "cs188", "bunny is told what the timer is on");
  assert.equal((await a.state()).running.start, start, "keeps the time already on it");
  await a.close();
});

test("'later' on a subtask pushes it to a day you pick, never past its due day", async () => {
  const st = seedState();
  st.tracks[0].subs = [
    { id: "p5", text: "Project 5", due: PT("2026-12-04"), done: false },
    { id: "hw", text: "Homework 9", due: PT("2026-11-28", 17, 0), done: false },
  ];
  const a = await open({ state: st });
  await a.page.click('.row[data-row="cs188"] [data-act="open"]');
  await a.page.hover('.panel .item:has([data-act="later"][data-sid="p5"])');
  await a.page.click('.panel [data-act="later"][data-sid="p5"]');
  const days = await a.page.$$eval(".daypick [data-day]", (els) => els.map((e) => e.dataset.day));
  assert.deepEqual([days[0], days.at(-1), days.length], ["2026-11-29", "2026-12-04", 6], "from tomorrow up to the due day");
  assert.match(await a.text(".daypick"), /tmrw 11\/29.*fri 12\/4/);
  await a.page.click('.daypick [data-day="2026-12-02"]');
  assert.equal(await a.page.locator(".daypick").count(), 0, "picker closes");
  let s = await a.state();
  assert.equal(s.tracks[0].subs.find((x) => x.id === "p5").planOn, "2026-12-02");
  assert.equal(await a.page.locator('.panel [data-act="later"][data-sid="p5"]').count(), 0, "gone from today");
  await a.goDay(4);
  assert.ok((await a.subsShown("cs188")).includes("Project 5"), "shows up on the day you picked");
  await a.today();
  await a.page.click('.row[data-row="cs188"] [data-act="open"]').catch(() => {});
  await a.page.hover('.panel .item:has([data-act="later"][data-sid="hw"])');
  await a.page.click('.panel [data-act="later"][data-sid="hw"]');
  assert.match(await a.text(".toast"), /due today, 5pm/);
  assert.equal(await a.page.locator(".daypick").count(), 0, "no picker for something due today");
  s = await a.state();
  assert.equal(s.tracks[0].subs.find((x) => x.id === "hw").planOn, undefined);
  await a.close();
});

test("'pick a day' on a new-work reminder opens day buttons that move it, and cancel closes them", async () => {
  const a = await open();
  await a.sync();
  const pick = a.page.locator('[data-act="rem-pick"]').first();
  const sid = await pick.getAttribute("data-sid");
  await pick.click();
  assert.equal(await a.page.locator(".daypick").count(), 1, "the picker shows");
  await a.page.click('[data-act="daypick-close"]');
  assert.equal(await a.page.locator(".daypick").count(), 0);
  await pick.click();
  await a.page.mouse.click(5, 5);
  assert.equal(await a.page.locator(".daypick").count(), 0, "clicking away closes it");
  await a.page.click(`[data-act="rem-pick"][data-sid="${sid}"]`);
  const day = await a.page.locator(".daypick [data-day]").last().getAttribute("data-day");
  await a.page.click(`.daypick [data-day="${day}"]`);
  const s = await a.state();
  const x = s.tracks.flatMap((t) => t.subs).find((y) => y.id === sid) || Object.values(s.plan).flatMap((p) => p.tasks || []).find((y) => y.id === sid);
  assert.equal(x.planOn, day);
  assert.deepEqual(a.errors, []);
  await a.close();
});

test("checking off a misc to-do moves it to the bottom, and unchecking puts it back", async () => {
  const st = seedState({ plan: { "2026-11-28": { targets: {}, tasks: [
    { id: "m1", text: "email advisor", done: false }, { id: "m2", text: "buy notebook", done: false }, { id: "m3", text: "laundry", done: false },
  ] } } });
  const a = await open({ state: st });
  const order = () => a.page.$$eval('[data-drag="task:2026-11-28"]', (els) => els.map((e) => e.dataset.sid));
  assert.deepEqual(await order(), ["m1", "m2", "m3"]);
  await a.page.click('[data-act="task-check"][data-sid="m1"]');
  assert.deepEqual(await order(), ["m2", "m3", "m1"], "done goes last");
  await a.page.click('[data-act="task-check"][data-sid="m1"]');
  assert.deepEqual(await order(), ["m1", "m2", "m3"], "back where it was");
  assert.deepEqual(a.errors, []);
  await a.close();
});
