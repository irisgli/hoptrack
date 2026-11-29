// Google Classroom: sign-in (OAuth) and reading a student's assignments and due dates.
//
// Connecting happens in the browser, where Google allows sign-in:
// 1. the app asks api/school (op "gc-start") for a sign-in link; a one-time code (nonce) is remembered
//    in that person's encrypted school secrets and in a short-lived pending record
// 2. Google sends the browser back to api/gc with the nonce; the refresh token is parked in the pending
//    record, encrypted with a server key, for at most 15 minutes
// 3. the app's next school call (which has the sync key) moves the token into the person's own encrypted
//    secrets and deletes the pending record
// Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { get, put, del } from "@vercel/blob";

export const SCOPES = [
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
];
const DAY = 86400e3;
export const configured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const redirectUri = (host) => `https://${host}/api/gc`;
const pendingPath = (nonce) => `gcpending/${nonce}.json`;

/* the server-side key only protects a token for the few minutes it waits to be picked up */
const serverKey = () => createHash("sha256").update(`hoptrack-gc:${process.env.GOOGLE_CLIENT_SECRET || ""}`).digest();
function seal(text) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", serverKey(), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return { iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
}
function unseal({ iv, tag, data }) {
  const d = createDecipheriv("aes-256-gcm", serverKey(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}
async function readJson(path) {
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (r && r.statusCode === 200) return JSON.parse(await new Response(r.stream).text());
  } catch { /* missing */ }
  return null;
}
const writeJson = (path, obj) => put(path, JSON.stringify(obj), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" });

/** Step 1: a sign-in link for this person. Returns { url, nonce }. */
export async function startLink(host, hash) {
  const nonce = randomBytes(18).toString("base64url");
  await writeJson(pendingPath(nonce), { hash, exp: Date.now() + 15 * 60e3 });
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(host), response_type: "code",
    scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state: nonce,
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, nonce };
}

/** Step 2 (Google's redirect): trade the code for a refresh token and park it under the nonce. */
export async function finishLink(host, nonce, code) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(nonce || "")) throw new Error("this sign-in link is broken");
  const p = await readJson(pendingPath(nonce));
  if (!p || p.exp < Date.now()) throw new Error("this sign-in link expired. tap connect in the app again");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(host), grant_type: "authorization_code" }),
  });
  const j = await r.json();
  if (!r.ok || !j.refresh_token) throw new Error("Google didn't finish connecting. try again");
  const granted = String(j.scope || "").split(" ");
  if (!SCOPES.every((s) => granted.includes(s))) throw new Error("allow access to your classes and assignments, then try again");
  await writeJson(pendingPath(nonce), { ...p, token: seal(j.refresh_token) });
}

/** Step 3: if a sign-in finished for this person, hand back its refresh token (once). */
export async function claim(nonce, hash) {
  if (!nonce) return null;
  const p = await readJson(pendingPath(nonce));
  if (!p || p.hash !== hash) return null;
  if (!p.token) return p.exp < Date.now() ? "expired" : null;
  await del(pendingPath(nonce)).catch(() => {});
  return unseal(p.token);
}

async function accessToken(refresh) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refresh, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, grant_type: "refresh_token" }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error === "invalid_grant" ? "Google sign-in expired. connect again" : "couldn't reach Google");
  return j.access_token;
}

/** Classroom stores due dates in UTC: { year, month, day } and { hours, minutes }. No time means end of that day. */
function dueMs(d, t) {
  if (!d || !d.year) return 0;
  if (!t || (t.hours == null && t.minutes == null)) return Date.UTC(d.year, d.month - 1, d.day, 23, 59) + 8 * 3600e3; // about 11:59pm in the US
  return Date.UTC(d.year, d.month - 1, d.day, t.hours || 0, t.minutes || 0);
}

/** Assignments with a due date from 2 days ago to 4 weeks out, in every active class, and whether each is turned in. */
export async function classroom(refresh) {
  const token = await accessToken(refresh);
  const api = async (path) => {
    const r = await fetch(`https://classroom.googleapis.com/v1/${path}`, { headers: { authorization: `Bearer ${token}` } });
    const j = await r.json();
    if (!r.ok) throw new Error(r.status === 403 ? "your school blocks this app on Google Classroom" : `Classroom error ${r.status}`);
    return j;
  };
  const { courses = [] } = await api("courses?studentId=me&courseStates=ACTIVE&pageSize=50");
  const items = [];
  const now = Date.now();
  await Promise.all(courses.map(async (c) => {
    const [{ courseWork = [] }, { studentSubmissions = [] }] = await Promise.all([
      api(`courses/${c.id}/courseWork?pageSize=100&orderBy=dueDate%20desc`).catch(() => ({})),
      api(`courses/${c.id}/courseWork/-/studentSubmissions?userId=me&pageSize=200`).catch(() => ({})),
    ]);
    const state = Object.fromEntries(studentSubmissions.map((s) => [s.courseWorkId, s.state]));
    courseWork.forEach((w) => {
      const due = dueMs(w.dueDate, w.dueTime);
      if (!due || due < now - 2 * DAY || due > now + 28 * DAY) return;
      items.push({
        src: "classroom", id: `gc-${w.id}`, title: w.title, course: c.name, due, url: w.alternateLink || "",
        done: state[w.id] === "TURNED_IN" || state[w.id] === "RETURNED",
      });
    });
  }));
  return items;
}
