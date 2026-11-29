// Job finder: open SWE and data science internships and co-ops from the public
// SimplifyJobs listings, minus the ones you already applied to or hid, ranked
// so roles like the ones you apply to come first. Your applied list and
// preferences live in a private blob keyed by the hash of your sync key.
import { createHash } from "node:crypto";
import { get, put } from "@vercel/blob";
import { payFor } from "./_pay.js";

const KEY_RE = /^[A-Za-z0-9_-]{32,80}$/;
const SOURCE = "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json";
const CATEGORIES = /software|ai\/ml\/data|data science|machine learning/i;
const SEASON_START = { winter: 0, spring: 0, summer: 4, fall: 7 };
const DAY = 86400e3;
const ROLE = /software|engineer|developer|\bdata\b|machine learning|\bml\b|\bai\b|scien|analytics|backend|back-end|frontend|front-end|full.?stack|platform|infrastructure|research|quant/i;
const STATES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
/** US city ("Seattle, WA"), remote in the US, or plain "Remote". */
const inUS = (l) => { const t = String(l).trim(); const st = /,\s*([A-Z]{2})$/.exec(t); return (st && STATES.has(st[1])) || /\b(usa|united states|us)\b/i.test(t) || /^remote$/i.test(t); };
const usOk = (locs) => locs.some(inUS);

let cache = { at: 0, rows: [] };
const MAX_AGE_DAYS = 45; // older postings are usually filled or flooded
/** Grad-only roles: PhD, master's, MBA, or "MS" without "BS". */
function gradOnly(x) {
  const t = x.title || "";
  if (/\bph\.?\s?d\b|master'?s|\bmba\b|graduate student|\bgrad(uate)? (intern|student)|post-?doc|\bm\.s\.\b/i.test(t)) return true;
  if (/\bms\b/i.test(t) && !/\bbs\b|bachelor|undergrad/i.test(t)) return true;
  const deg = (x.degrees || []).join(" ").toLowerCase();
  return deg && !/bachelor|undergrad/.test(deg);
}

const norm = (s) => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/\b(inc|llc|ltd|corp|corporation|co|company|technologies|technology|labs?)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const words = (s) => new Set(norm(s).split(" ").filter((w) => w.length > 2 && !["intern", "internship", "the", "and", "for"].includes(w)));

/** A term like "Fall 2027" is still useful if it hasn't started yet. */
function termOpen(term, now) {
  const m = /^(winter|spring|summer|fall)\s+(\d{4})$/i.exec(term || "");
  if (!m) return false;
  return new Date(Number(m[2]), SEASON_START[m[1].toLowerCase()], 1).getTime() >= now - 30 * DAY;
}
const isCoop = (row) => /co-?op/i.test(row.title) || row.terms.some((t) => !/^summer/i.test(t));

async function listings() {
  if (Date.now() - cache.at < 15 * 60e3 && cache.rows.length) return cache.rows;
  const r = await fetch(SOURCE);
  if (!r.ok) throw new Error(`listings ${r.status}`);
  const now = Date.now();
  const rows = (await r.json())
    .filter((x) => x.active && x.is_visible !== false && CATEGORIES.test(x.category || "") && ROLE.test(x.title || "") && !gradOnly(x) && usOk(x.locations || []))
    .map((x) => ({
      id: x.id, company: x.company_name, title: x.title, url: x.url, category: x.category,
      terms: (x.terms || []).filter((t) => termOpen(t, now)),
      posted: (x.date_posted || 0) * 1000,
      location: (x.locations || []).find(inUS) || "", more: Math.max(0, (x.locations || []).length - 1),
    }))
    .filter((x) => x.terms.length && now - x.posted < MAX_AGE_DAYS * DAY);
  cache = { at: now, rows };
  return rows;
}

async function loadProfile(path) {
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (r && r.statusCode === 200) return JSON.parse(await new Response(r.stream).text());
  } catch { /* first time */ }
  return {};
}
const saveProfile = (path, p) => put(path, JSON.stringify(p), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" });

/*
 * pay: a role is dropped when its range starts under $20/hr (a bad range like $18) or its middle
 * is under $25/hr. Wide big-company ranges like $20-86 stay. Roles that don't list pay stay in and say so.
 */
const MIN_PAY = 25, PAY_FLOOR = 20;
const PAY_PATH = "jobs/pay-cache-2.json"; // bump when the pay reader learns a new format
let payCache = null; // { [listing id]: { p: [lo, hi] | null, at } }
const PAY_TTL = 7 * DAY, NO_PAY_TTL = 2 * DAY;
async function payCheck(rows, want) {
  if (!payCache) payCache = await loadProfile(PAY_PATH);
  const fresh = (c) => c && Date.now() - c.at < (c.p ? PAY_TTL : NO_PAY_TTL);
  const out = [];
  let i = 0, dirty = false;
  const stop = Date.now() + 7000;
  const ok = (x) => { const c = payCache[x.id]; return !c || !c.p || (c.p[0] >= PAY_FLOOR && (c.p[0] + c.p[1]) / 2 >= MIN_PAY); };
  // read postings a few at a time, in rank order, until there are enough that pay $25+ (or don't say)
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (i < rows.length && out.filter(Boolean).length < want && Date.now() < stop) {
      const j = i++, x = rows[j];
      if (!fresh(payCache[x.id])) {
        try { payCache[x.id] = { p: await payFor(x.url), at: Date.now() }; } catch { payCache[x.id] = { p: null, at: Date.now() }; }
        dirty = true;
      }
      out[j] = ok(x) ? x : null;
    }
  }));
  if (dirty) {
    const keep = Object.entries(payCache).filter(([, c]) => Date.now() - c.at < PAY_TTL).slice(-6000);
    payCache = Object.fromEntries(keep);
    await savePay();
  }
  const checked = out.filter(Boolean);
  // anything not reached yet stays in, unchecked, so the list is never empty because of a slow site
  return [...checked, ...rows.slice(i).filter(ok)].map((x) => ({ ...x, pay: payCache[x.id] ? payCache[x.id].p : undefined }));
}
const savePay = () => saveProfile(PAY_PATH, payCache).catch(() => {});

function fill(p) {
  return {
    applied: Array.isArray(p.applied) ? p.applied : [], // [{ company, title, on }]
    hidden: Array.isArray(p.hidden) ? p.hidden : [], // listing ids
    companies: Array.isArray(p.companies) ? p.companies : [], // companies you've applied to
    similar: Array.isArray(p.similar) ? p.similar : [], // same kind and caliber, not applied yet
    summary: typeof p.summary === "string" ? p.summary : "",
    keywords: Array.isArray(p.keywords) ? p.keywords : [], // words from roles you apply to
    avoid: Array.isArray(p.avoid) ? p.avoid : [], // words that mean "not for me"
    updates: Array.isArray(p.updates) ? p.updates : [], // [{ id, company, title, stage, on, at }] from your inbox
  };
}

/** True when you already applied to this company for a similar role. */
function alreadyApplied(row, applied) {
  const c = norm(row.company);
  return applied.some((a) => {
    if (norm(a.company) !== c) return false;
    // role unknown: hide what was already posted when you applied, show newer roles
    if (!a.title) return !a.on || row.posted <= Date.parse(a.on) + 3 * DAY;
    const want = words(a.title), have = words(row.title);
    let same = 0;
    want.forEach((w) => { if (have.has(w)) same++; });
    return same >= Math.max(1, Math.ceil(Math.min(want.size, have.size) * 0.5));
  });
}

function rank(rows, p) {
  const now = Date.now();
  const top = new Set(p.companies.map(norm));
  const near = new Set(p.similar.map(norm));
  const kws = p.keywords.map((k) => k.toLowerCase());
  const avoid = p.avoid.map((k) => k.toLowerCase());
  const hidden = new Set(p.hidden);
  return rows
    .filter((x) => !hidden.has(x.id) && !alreadyApplied(x, p.applied))
    .filter((x) => !avoid.some((w) => x.title.toLowerCase().includes(w)))
    .map((x) => {
      const t = x.title.toLowerCase();
      let score = 0;
      if (top.has(norm(x.company))) score += 40;
      else if (near.has(norm(x.company))) score += 34;
      kws.forEach((k) => { const [w, n] = k.split(":"); if (t.includes(w)) score += Number(n) || 8; });
      return { ...x, coop: isCoop(x), fit: top.has(norm(x.company)) || near.has(norm(x.company)), score };
    })
    // newest first: within the same freshness window, roles that fit you rank higher
    .map((x) => { const age = (now - x.posted) / DAY; return { ...x, fresh: age < 1 ? 0 : age < 3 ? 1 : age < 7 ? 2 : age < 14 ? 3 : 4 }; })
    .sort((a, b) => a.fresh - b.fresh || b.score - a.score || b.posted - a.posted)
    .filter((x, i, all) => all.findIndex((y) => norm(y.company) === norm(x.company) && norm(y.title) === norm(x.title)) === i)
    .reduce((acc, x) => {
      // at most two roles per company before the list moves on to others
      const n = acc.count[norm(x.company)] = (acc.count[norm(x.company)] || 0) + 1;
      (n <= 2 ? acc.first : acc.later).push(x);
      return acc;
    }, { count: {}, first: [], later: [] });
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
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 500000) throw new Error("too big");
  }
  return JSON.parse(raw || "{}");
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "use POST" });
  let body;
  try { body = await readBody(req); } catch { return send(res, 413, { error: "too big or not JSON" }); }
  const key = String(body.key || "");
  if (!KEY_RE.test(key)) return send(res, 400, { error: "bad sync key" });
  const path = `jobs/${createHash("sha256").update(key).digest("hex")}.json`;

  try {
    const p = fill(await loadProfile(path));
    if (body.op === "applied" || body.op === "hide") {
      const row = (await listings()).find((x) => x.id === body.id);
      if (body.op === "hide") p.hidden = [...new Set([...p.hidden, String(body.id)])].slice(-2000);
      else if (row) p.applied.push({ company: row.company, title: row.title, on: new Date().toISOString().slice(0, 10) });
      await saveProfile(path, p);
      return send(res, 200, { ok: true });
    }
    // updates found in your inbox (by the scheduled Gmail check): new applications and stage changes
    if (body.op === "push") {
      const STAGE = new Set(["applied", "oa", "interview", "offer", "no"]);
      const have = new Set((p.updates || []).map((u) => u.id));
      const fresh = (Array.isArray(body.updates) ? body.updates : []).map((u) => ({
        company: String(u.company || "").trim().slice(0, 80), title: String(u.title || "").trim().slice(0, 120),
        stage: String(u.stage || "").toLowerCase(), on: /^\d{4}-\d{2}-\d{2}$/.test(u.on || "") ? u.on : new Date().toISOString().slice(0, 10),
      })).filter((u) => u.company && STAGE.has(u.stage)).map((u) => ({ ...u, id: `${norm(u.company)}|${norm(u.title)}|${u.stage}` })).filter((u) => !have.has(u.id) && have.add(u.id));
      p.updates = [...(p.updates || []), ...fresh.map((u) => ({ ...u, at: Date.now() }))].slice(-400);
      // new applications also join the applied list, so the finder stops suggesting them
      fresh.filter((u) => u.stage === "applied").forEach((u) => p.applied.push({ company: u.company, title: u.title, on: u.on }));
      await saveProfile(path, p);
      return send(res, 200, { ok: true, added: fresh.length });
    }
    if (body.op === "updates") return send(res, 200, { updates: (p.updates || []).slice(-200) });
    if (body.op === "profile") {
      // merge in what was learned from your inbox
      const inc = fill(body.profile || {});
      const seen = new Set(p.applied.map((a) => `${norm(a.company)}|${norm(a.title)}`));
      inc.applied.forEach((a) => { const k = `${norm(a.company)}|${norm(a.title)}`; if (!seen.has(k)) { seen.add(k); p.applied.push(a); } });
      if (inc.companies.length) p.companies = inc.companies;
      if (inc.similar.length) p.similar = inc.similar;
      if (inc.summary) p.summary = inc.summary;
      if (inc.keywords.length) p.keywords = inc.keywords;
      if (inc.avoid.length) p.avoid = inc.avoid;
      await saveProfile(path, p);
      return send(res, 200, { ok: true, applied: p.applied.length });
    }
    const r = rank(await listings(), p);
    const ranked = [...r.first, ...r.later];
    const kind = body.kind === "coop" ? (x) => x.coop : body.kind === "summer" ? (x) => !x.coop : () => true;
    const rows = await payCheck(ranked.filter(kind), 40);
    const today = Date.now() - DAY;
    return send(res, 200, {
      jobs: rows.slice(0, 40).map(({ score, fresh, ...x }) => x),
      total: rows.length,
      fresh: rows.filter((x) => x.posted > today).length,
      applied: p.applied.length,
      learned: p.companies.length > 0,
      summary: p.summary,
    });
  } catch (e) {
    return send(res, 500, { error: "couldn't load jobs right now" });
  }
}
