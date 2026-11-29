// School sync: Canvas calendar feed, Ed (API token) and Gradescope (your login)
// in one call. Secrets are stored in a private blob, encrypted with a key made
// from your sync key, so the blob alone can't be read and the browser never
// gets them back.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { get, put } from "@vercel/blob";
import Anthropic from "@anthropic-ai/sdk";
import { classroom, claim, configured as gcReady, startLink } from "./_google.js";

const KEY_RE = /^[A-Za-z0-9_-]{32,80}$/;
const CANVAS_HOST = /(^|\.)instructure\.com$|^bcourses\.berkeley\.edu$/i;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const DAY = 86400e3;

/* secrets at rest */
const aesKey = (key) => createHash("sha256").update(`hoptrack-school:${key}`).digest();
function seal(key, obj) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", aesKey(key), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return JSON.stringify({ iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") });
}
function open(key, text) {
  const { iv, tag, data } = JSON.parse(text);
  const d = createDecipheriv("aes-256-gcm", aesKey(key), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8"));
}
async function loadSecrets(path, key) {
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (r && r.statusCode === 200) return open(key, await new Response(r.stream).text());
  } catch { /* none yet */ }
  return {};
}
const saveSecrets = (path, key, s) => put(path, seal(key, s), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" });

/* helpers */
const decode = (s) => String(s || "")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ")
  .replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
function within(ms) { return ms && ms > Date.now() - 2 * DAY && ms < Date.now() + 28 * DAY; }

/* Canvas: the calendar feed has every assignment with its due date and course */
/** A wall-clock time in Berkeley (Pacific) as a timestamp, whatever timezone the server runs in. */
function pacific(y, mo, d, h, mi, sec = 0) {
  const guess = Date.UTC(y, mo, d, h, mi, sec);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    .formatToParts(guess).map((p) => [p.type, +p.value]));
  const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return guess + (guess - shown);
}
function icsDate(v) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v || "");
  if (!m) return 0;
  if (!m[4]) return pacific(+m[1], +m[2] - 1, +m[3], 23, 59); // all-day: end of that day in Berkeley
  return m[7] ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : pacific(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}
async function canvas(url) {
  const u = new URL(url.replace(/^webcal:/i, "https:"));
  if (u.protocol !== "https:" || !CANVAS_HOST.test(u.hostname)) throw new Error("that isn't a Canvas calendar link");
  const r = await fetch(u, { headers: { "user-agent": UA } });
  if (!r.ok) throw new Error(`Canvas said ${r.status}`);
  const text = (await r.text()).replace(/\r?\n[ \t]/g, "");
  const out = [], events = [];
  for (const block of text.split("BEGIN:VEVENT").slice(1)) {
    const field = (name) => { const m = new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, "m").exec(block); return m ? m[1].trim() : ""; };
    const summary = field("SUMMARY").replace(/\\,/g, ",").replace(/\\;/g, ";");
    const uid = field("UID");
    const due = icsDate(field("DTSTART"));
    const m = /^(.*?)\s*\[([^\]]+)\]\s*$/.exec(summary);
    if (!/assignment/i.test(uid) && !/assignment/i.test(field("URL"))) {
      // not homework: keep big dates (exams, registration, drop deadlines) for early reminders
      if (due > Date.now() - DAY && due < Date.now() + 60 * DAY && /regist|enroll|add.?drop|drop deadline|withdraw|exam|midterm|final|deadline|tuition|fafsa|financial aid|housing/i.test(summary)) {
        events.push({ id: uid, title: m ? m[1] : summary, course: m ? m[2] : "", due });
      }
      continue;
    }
    if (!within(due)) continue;
    out.push({ src: "canvas", id: uid, title: m ? m[1] : summary, course: m ? m[2] : "", due, url: field("URL") });
  }
  return { items: out, events };
}

/* Ed: courses, announcements and lessons with due dates */
async function ed(token) {
  const call = async (path) => {
    const r = await fetch(`https://us.edstem.org/api${path}`, { headers: { authorization: `Bearer ${token}`, "user-agent": UA } });
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error("Ed didn't accept that token");
    if (!r.ok) throw new Error(`Ed said ${r.status}`);
    return r.json();
  };
  const me = await call("/user");
  const courses = (me.courses || []).map((c) => c.course || c).filter((c) => c && c.status !== "archived");
  const items = [], news = [];
  await Promise.all(courses.map(async (c) => {
    const course = c.code || c.name || "";
    try {
      const t = await call(`/courses/${c.id}/threads?limit=30&sort=new`);
      (t.threads || []).filter((x) => x.type === "announcement").slice(0, 5).forEach((x) => news.push({
        src: "ed", id: `ed-thread-${x.id}`, title: x.title, course, at: Date.parse(x.created_at) || 0,
        url: `https://edstem.org/us/courses/${c.id}/discussion/${x.id}`,
      }));
    } catch { /* discussion off for this course */ }
    try {
      const l = await call(`/courses/${c.id}/lessons`);
      (l.lessons || []).forEach((x) => {
        const due = Date.parse(x.due_at || "") || 0;
        if (!within(due) || x.is_hidden) return;
        items.push({ src: "ed", id: `ed-lesson-${x.id}`, title: x.title, course, due, url: `https://edstem.org/us/courses/${c.id}/lessons/${x.id}`,
          done: x.status === "completed" || x.is_completed === true });
      });
    } catch { /* no lessons */ }
  }));
  return { items, news: news.filter((x) => x.at > Date.now() - 10 * DAY).sort((a, b) => b.at - a.at) };
}

/* Gradescope: sign in like a browser and read each course's assignment table */
function cookieJar() {
  const jar = new Map();
  return {
    take(res) {
      const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
      list.forEach((c) => { const [pair] = c.split(";"); const i = pair.indexOf("="); jar.set(pair.slice(0, i).trim(), pair.slice(i + 1)); });
    },
    header: () => [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
  };
}
async function gradescope(email, password) {
  const jar = cookieJar();
  const go = async (path, init = {}) => {
    const r = await fetch(`https://www.gradescope.com${path}`, { redirect: "manual", ...init, headers: { "user-agent": UA, cookie: jar.header(), ...(init.headers || {}) } });
    jar.take(r);
    return r;
  };
  const page = await go("/login");
  const token = /name="authenticity_token" value="([^"]+)"/.exec(await page.text());
  if (!token) throw new Error("Gradescope login page changed");
  const form = new URLSearchParams({ utf8: "✓", authenticity_token: token[1], "session[email]": email, "session[password]": password, "session[remember_me]": "0", commit: "Log In", "session[remember_me_sso]": "0" });
  const login = await go("/login", { method: "POST", body: form, headers: { "content-type": "application/x-www-form-urlencoded" } });
  if (login.status !== 302 || /login/.test(login.headers.get("location") || "")) throw new Error("Gradescope didn't accept that email and password");
  const home = await (await go("/account")).text();
  const courses = [];
  const re = /<a class="courseBox" href="\/courses\/(\d+)">([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(home))) {
    const short = /courseBox--shortname[^>]*>([\s\S]*?)</.exec(m[2]);
    courses.push({ id: m[1], name: decode(short ? short[1] : "") });
  }
  // the first term listed is the current one; keep a reasonable number
  const items = [];
  await Promise.all(courses.slice(0, 8).map(async (c) => {
    const html = await (await go(`/courses/${c.id}`)).text();
    const rows = html.split(/<tr[^>]*role="row"/).slice(1);
    rows.forEach((row) => {
      const name = /<th[^>]*class="table--primaryLink"[^>]*>([\s\S]*?)<\/th>/.exec(row);
      if (!name) return;
      const link = /href="(\/courses\/\d+\/assignments\/\d+[^"]*)"/.exec(name[1]);
      const aid = /assignments\/(\d+)/.exec(name[1]) || /data-assignment-id="(\d+)"/.exec(row);
      const dueM = /class="submissionTimeChart--dueDate"[^>]*datetime="([^"]+)"/.exec(row);
      const due = dueM ? Date.parse(dueM[1].replace(" ", "T").replace(" ", "")) : 0;
      if (!aid || !within(due)) return;
      const status = decode((/class="submissionStatus--text"[^>]*>([\s\S]*?)<\/div>/.exec(row) || [])[1] || "");
      items.push({ src: "gradescope", id: `gs-${aid[1]}`, title: decode(name[1]), course: c.name, due,
        url: `https://www.gradescope.com${link ? link[1] : `/courses/${c.id}`}`, done: !!status && !/no submission/i.test(status) });
    });
  }));
  return items;
}

/* Exams: Berkeley's class pages list each final; class websites list midterms */
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const SUBJECT = { cs: "compsci", compsci: "compsci", data: "data", stat: "stat", stats: "stat", eecs: "eecs", ee: "eleng", math: "math", info: "info" };
const examCache = new Map();
const cached = async (key, ms, fn) => {
  const hit = examCache.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = await fn();
  examCache.set(key, { at: Date.now(), value });
  return value;
};
function termNow() {
  const d = new Date();
  return { year: d.getFullYear(), season: d.getMonth() >= 7 ? "fall" : d.getMonth() >= 4 ? "summer" : "spring" };
}
/** "CS 188" or "DATA C140" → class page slugs to try. */
function slugs(code) {
  const m = /^\s*([a-z]+)\s*(c?)(\d+[a-z]?)\s*$/i.exec(code || "");
  if (!m) return [];
  const subj = SUBJECT[m[1].toLowerCase()];
  if (!subj) return [];
  const n = m[3].toLowerCase();
  return [...new Set([`${subj}-${m[2].toLowerCase()}${n}`, `${subj}-${n}`, `${subj}-c${n}`])];
}
async function berkeleyFinal(codes) {
  const { year, season } = termNow();
  for (const code of codes) {
    for (const slug of slugs(code)) {
      const found = await cached(`final:${year}:${season}:${slug}`, 12 * 3600e3, async () => {
        const r = await fetch(`https://classes.berkeley.edu/content/${year}-${season}-${slug}-001-lec-001`, { headers: { "user-agent": UA } }).catch(() => null);
        if (!r || !r.ok) return null;
        const text = decode(await r.text());
        const m = /Final Exam\s+[A-Z]{3},\s+([A-Z]+)\s+(\d{1,2})[A-Z]{2}\s+(\d{1,2}):(\d{2})\s*(am|pm)/i.exec(text);
        if (!m) return null;
        let h = +m[3] % 12; if (/pm/i.test(m[5])) h += 12;
        const mon = MONTHS.indexOf(m[1].toLowerCase());
        // noon Pacific on the exam day, so the date is right in any timezone the server runs in
        const due = Date.UTC(year + (mon < 6 && season === "fall" ? 1 : 0), mon, +m[2], 20);
        return { title: "final exam", due, time: `${m[3]}:${m[4]}${m[5].toLowerCase()}` };
      });
      if (found) return found;
    }
  }
  return null;
}
/** Reads a class website and asks a small model for upcoming exam dates. */
async function siteExams(url) {
  const u = new URL(url);
  if (u.protocol !== "https:") return [];
  return cached(`site:${url}`, 6 * 3600e3, async () => {
    const r = await fetch(u, { headers: { "user-agent": UA } });
    if (!r.ok) return [];
    const text = decode((await r.text()).replace(/<(script|style)[\s\S]*?<\/\1>/gi, " "));
    // only the parts that talk about exams, to keep it small
    const bits = [];
    const re = /exam|midterm|final|quiz/gi;
    let m, last = -1;
    while ((m = re.exec(text)) && bits.length < 40) {
      if (m.index < last) continue;
      bits.push(text.slice(Math.max(0, m.index - 250), m.index + 250));
      last = m.index + 250;
    }
    if (!bits.length) return [];
    const key = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_HOPTRACK_KEY;
    if (!key) return [];
    const client = new Anthropic({ apiKey: key });
    const tool = {
      name: "exams", description: "Upcoming exams found on the page.", strict: true,
      input_schema: { type: "object", additionalProperties: false, required: ["exams"], properties: { exams: { type: "array", items: {
        type: "object", additionalProperties: false, required: ["title", "date", "time"],
        properties: { title: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" }, time: { type: "string", description: "like 7pm, or empty" } } } } } },
    };
    const res = await client.messages.create({
      model: "claude-haiku-5-5", max_tokens: 800, output_config: { effort: "low" }, tools: [tool], tool_choice: { type: "tool", name: "exams" },
      system: "Extract exams (midterms, finals, quizzes that are exams) with explicit dates from snippets of a college course website. Only include ones dated in the current term. Titles short and lowercase, like 'midterm 2'. Never invent dates.",
      messages: [{ role: "user", content: `Today is ${new Date().toISOString().slice(0, 10)}.\n\n${bits.join("\n---\n").slice(0, 16000)}` }],
    });
    const use = res.content.find((b) => b.type === "tool_use");
    return (use ? use.input.exams : []).map((e) => {
      const d = Date.parse(`${e.date}T20:00:00Z`);
      return d ? { title: e.title, due: d, time: e.time } : null;
    }).filter(Boolean);
  });
}
async function exams(courses, readSites) {
  const out = [];
  await Promise.all((courses || []).slice(0, 12).map(async (c) => {
    const codes = (c.codes || []).filter(Boolean).slice(0, 6);
    const list = [];
    const fin = await berkeleyFinal(codes).catch(() => null);
    if (fin) list.push(fin);
    if (c.site && readSites) (await siteExams(c.site).catch(() => [])).forEach((e) => {
      if (!list.some((x) => Math.abs(x.due - e.due) < 2 * DAY && /final/i.test(x.title) === /final/i.test(e.title))) list.push(e);
    });
    list.filter((e) => e.due > Date.now() - DAY).forEach((e) => out.push({ track: c.id, ...e, id: `exam:${c.id}:${new Date(e.due).toISOString().slice(0, 10)}` }));
  }));
  return out;
}

function send(res, code, body) {
  res.statusCode = code;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  let raw = "";
  for await (const chunk of req) { raw += chunk; if (raw.length > 100000) throw new Error("too big"); }
  return JSON.parse(raw || "{}");
}
const status = (s) => ({ canvas: !!s.canvas, ed: !!s.ed, gradescope: s.gsEmail ? s.gsEmail.replace(/^(.).*(@.*)$/, "$1…$2") : "", classroom: !!s.gc, classroomReady: gcReady(), classroomWaiting: !!s.gcNonce });

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "use POST" });
  let body;
  try { body = await readBody(req); } catch { return send(res, 413, { error: "too big or not JSON" }); }
  const key = String(body.key || "");
  if (!KEY_RE.test(key)) return send(res, 400, { error: "bad sync key" });
  const hash = createHash("sha256").update(key).digest("hex");
  const path = `school/${hash}.json`;
  // reading class websites uses the Claude key, so only the owner's devices may
  const owners = String(process.env.HOPTRACK_OWNER_HASHES || "").split(",").map((x) => x.trim()).filter(Boolean);
  const isOwner = !owners.length || owners.includes(hash);
  const s = await loadSecrets(path, key);

  // a Google Classroom sign-in that finished in the browser gets picked up here
  if (s.gcNonce) {
    const got = await claim(s.gcNonce, hash).catch(() => null);
    if (got) { if (got !== "expired") s.gc = got; delete s.gcNonce; await saveSecrets(path, key, s); }
  }
  if (body.op === "gc-start") {
    if (!gcReady()) return send(res, 503, { error: "Google Classroom isn't set up on this site yet", connected: status(s) });
    const { url, nonce } = await startLink(req.headers.host, hash);
    s.gcNonce = nonce;
    await saveSecrets(path, key, s);
    return send(res, 200, { url, connected: status(s) });
  }

  if (body.op === "connect") {
    // check each new connection works before keeping it
    try {
      if (typeof body.canvas === "string") { if (body.canvas) await canvas(body.canvas); s.canvas = body.canvas || undefined; }
      if (body.classroom === "") { delete s.gc; delete s.gcNonce; }
      if (typeof body.ed === "string") { if (body.ed) await ed(body.ed.trim()); s.ed = body.ed.trim() || undefined; }
      if (typeof body.gsEmail === "string") {
        if (body.gsEmail) { await gradescope(body.gsEmail.trim(), String(body.gsPassword || "")); s.gsEmail = body.gsEmail.trim(); s.gsPassword = String(body.gsPassword || ""); }
        else { delete s.gsEmail; delete s.gsPassword; }
      }
    } catch (e) { return send(res, 400, { error: e.message, connected: status(s) }); }
    await saveSecrets(path, key, s);
    return send(res, 200, { connected: status(s) });
  }

  if (body.op === "status") return send(res, 200, { connected: status(s) });

  // pull everything that's connected; one source failing doesn't stop the others
  const items = [], errors = {}, events = [];
  let examList = [];
  let news = [];
  await Promise.all([
    s.canvas && canvas(s.canvas).then((x) => { items.push(...x.items); events.push(...x.events); }).catch((e) => { errors.canvas = e.message; }),
    s.ed && ed(s.ed).then((x) => { items.push(...x.items); news = x.news; }).catch((e) => { errors.ed = e.message; }),
    Array.isArray(body.courses) && exams(body.courses, isOwner).then((x) => { examList = x; }).catch((e) => { errors.exams = e.message; }),
    s.gsEmail && gradescope(s.gsEmail, s.gsPassword).then((x) => items.push(...x)).catch((e) => { errors.gradescope = e.message; }),
    s.gc && classroom(s.gc).then((x) => items.push(...x)).catch((e) => { errors.classroom = e.message; }),
  ]);
  return send(res, 200, { items, events, exams: examList, news, errors, connected: status(s) });
}
