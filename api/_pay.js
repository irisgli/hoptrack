// Finds the pay on a job posting, as an hourly range. Job lists don't carry pay,
// so this reads the posting through the job site's public API (Workday,
// Greenhouse, Lever, Ashby) or, for other sites, the posting page itself.
import https from "node:https";

const decode =(h) => String(h || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const strip = (h) => decode(decode(h)).replace(/&nbsp;|&#160;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const num = (s) => { const k = /k$/i.test(s); const n = Number(String(s).replace(/[,$\s]/g, "").replace(/k$/i, "")); return k ? n * 1000 : n; };
const PER = [[/^\W{0,6}(?:\w+\W+){0,3}?(?:per |an? |\/ ?)?(hour|hr\b|hourly)/i, 1], [/^\W{0,6}(?:\w+\W+){0,3}?(?:per |a |\/ ?)?(week|weekly)/i, 1 / 40], [/^\W{0,6}(?:\w+\W+){0,3}?(?:per |a |\/ ?)?(month|mo\b|monthly)/i, 1 / 173], [/^\W{0,6}(?:\w+\W+){0,3}?(?:per |a |an |\/ ?)?(year|yr\b|annual|annually|annum)/i, 1 / 2080]];
const AMT = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?k?)";

/** Every "$a - $b per unit" (or "$a/unit") in the text, as one hourly [low, high]. null if none. */
export function payFromText(text) {
  // "20 USD – 71 USD" and "104,975.00 USD Annually" read the same as "$20 – $71"
  const t = strip(text).replace(/(\d[\d,]*(?:\.\d+)?k?)\s*USD\b/gi, "$$$1");
  const re =new RegExp(`\\$\\s?${AMT}(?:\\s*(?:usd))?(?:\\s*(?:-|–|—|to)\\s*\\$?\\s?${AMT})?([^$]{0,50})`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(t))) {
    const lo = num(m[1]), hi = m[2] ? num(m[2]) : lo, tail = m[3];
    let rate = null;
    for (const [r, f] of PER) if (r.test(tail)) { rate = f; break; }
    if (rate === null) {
      // no unit written: only trust it when the words just before are about pay
      const ctx = t.slice(Math.max(0, m.index - 90), m.index).toLowerCase();
      if (!/\bpay|salary|compensation|wage|hourly|base rate|pay range|rate of pay/.test(ctx)) continue;
      rate = lo >= 20000 ? 1 / 2080 : lo >= 10 && lo <= 300 ? 1 : null;
      if (rate === null) continue;
    }
    const h = [lo * rate, hi * rate];
    if (h[0] >= 12 && h[1] <= 400 && h[0] <= h[1]) out.push(h.map((x) => Math.round(x * 100) / 100));
  }
  if (!out.length) return null;
  return [Math.min(...out.map((x) => x[0])), Math.max(...out.map((x) => x[1]))];
}

// plain https, not fetch: Workday answers fetch's requests with 429 but serves these
function get(url, hops = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh) hoptrack", accept: "application/json, text/html;q=0.9" }, timeout: 6000 }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops) { r.resume(); resolve(get(new URL(r.headers.location, url).href, hops - 1)); return; }
      if (r.statusCode !== 200) { r.resume(); reject(new Error(`posting ${r.statusCode}`)); return; }
      let body = "";
      r.setEncoding("utf8");
      r.on("data", (c) => { if (body.length < 8e6) body += c; });
      r.on("end", () => {
        if (!(r.headers["content-type"] || "").includes("json")) return resolve(body);
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    });
    req.on("timeout", () => req.destroy(new Error("posting timeout")));
    req.on("error", reject);
  });
}

/** The posting's text (with any structured pay fields written out) from the job site's public API, else the page. */
export async function postingText(url) {
  const u = new URL(url);
  let m;
  if ((m = u.hostname.match(/^([^.]+)\.wd\d+\.myworkdayjobs\.com$/))) {
    const parts = u.pathname.split("/").filter(Boolean).filter((p) => !/^[a-z]{2}-[A-Z]{2}$/.test(p));
    const i = parts.indexOf("job");
    if (i < 1) return "";
    const j = await get(`https://${u.hostname}/wday/cxs/${m[1]}/${parts[0]}/job/${parts.slice(i + 1).join("/")}`);
    return (j.jobPostingInfo && j.jobPostingInfo.jobDescription) || "";
  }
  if (/(^|\.)greenhouse\.io$/.test(u.hostname)) {
    const p = u.pathname.split("/").filter(Boolean);
    const board = u.searchParams.get("for") || p[0];
    const id = u.searchParams.get("token") || u.searchParams.get("gh_jid") || p[p.indexOf("jobs") + 1];
    if (!board || !id) return "";
    const j = await get(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${id}?pay_transparency=true`);
    const pay = (j.pay_input_ranges || []).map((r) => {
      const per = /hour/i.test(`${r.title} ${r.blurb || ""}`) || r.max_cents < 100000 ? "hour" : "year";
      return `pay $${r.min_cents / 100} - $${r.max_cents / 100} per ${per}.`;
    }).join(" ");
    return `${pay} ${j.content || ""}`;
  }
  if (u.hostname === "jobs.lever.co") {
    const [co, id] = u.pathname.split("/").filter(Boolean);
    const j = await get(`https://api.lever.co/v0/postings/${co}/${id}`);
    const s = j.salaryRange;
    const per = s ? ({ "per-hour-wage": "hour", "per-week-salary": "week", "per-month-salary": "month" }[s.interval] || "year") : "";
    return `${s ? `pay $${s.min} - $${s.max} per ${per}. ` : ""}${j.descriptionPlain || ""} ${JSON.stringify(j.lists || [])} ${j.additionalPlain || ""}`;
  }
  if (u.hostname === "jobs.ashbyhq.com") {
    const [org, id] = u.pathname.split("/").filter(Boolean);
    const j = await get(`https://api.ashbyhq.com/posting-api/job-board/${org}?includeCompensation=true`);
    const job = (j.jobs || []).find((x) => x.id === id);
    if (!job) return "";
    const c = job.compensation || {};
    return `pay ${c.compensationTierSummary || ""} ${c.scrapeableCompensationSalarySummary || ""}. ${job.descriptionPlain || ""}`;
  }
  const page = await get(url);
  return typeof page === "string" ? page.slice(0, 400000) : JSON.stringify(page);
}

/** Hourly [low, high] for a posting, or null when it doesn't list pay. */
export async function payFor(url) {
  return payFromText(await postingText(url));
}
