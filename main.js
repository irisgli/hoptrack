(() => {
  const KEY = "hoptrack.v1";
  const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
  const DAY_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const COLORS = ["#b9a7ff", "#ffb38a", "#8fd8b4", "#8ec5ff", "#ffd97a", "#ffa3c4", "#b8d98a", "#c6b3a1"];
  const THEMES = [
    { id: "paper", label: "paper", sw: "linear-gradient(135deg,#fbf8f1 55%,#d6e1ea 55%)" },
    { id: "lilac", label: "lilac", sw: "linear-gradient(135deg,#f1edf8 55%,#6f5fb0 55%)" },
    { id: "coffee", label: "coffee", sw: "linear-gradient(135deg,#f6eee4 55%,#a9714f 55%)" },
    { id: "night", label: "night", sw: "linear-gradient(135deg,#2e2e31 55%,#9fbbd8 55%)" },
    { id: "glass", label: "glass", sw: "linear-gradient(135deg,rgba(255,255,255,.9),rgba(220,222,228,.6))" },
  ];
  const THEME_IDS = THEMES.map((t) => t.id);
  const $ = (s, r = document) => r.querySelector(s);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const pad = (n) => String(n).padStart(2, "0");
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const todayKey = () => dkey(new Date());
  const shiftKey = (k, n) => dkey(addDays(fromKey(k), n));

  const CRUSOE = [
    { name: "interval usage with overrides", topic: "intervals", url: "https://www.fastprep.io/problems/crusoe-interval-usage-with-overrides" },
    { name: "count islands from an encoded grid", topic: "graphs", url: "https://leetcode.com/problems/number-of-islands/" },
    { name: "print a binary tree with spacing", topic: "trees", url: "https://leetcode.com/problems/print-binary-tree/" },
    { name: "sudoku solver", topic: "backtracking", url: "https://leetcode.com/problems/sudoku-solver/" },
    { name: "charge with a price override", topic: "intervals", url: "https://prachub.com/interview-questions/calculate-charge-with-a-single-price-override" },
    { name: "merge out-of-order intervals", topic: "intervals", url: "https://leetcode.com/problems/merge-intervals/" },
    { name: "merge overlapping log streams", topic: "intervals", url: "https://leetcode.com/problems/interval-list-intersections/" },
    { name: "top k strings by frequency", topic: "hashing", url: "https://leetcode.com/problems/top-k-frequent-words/" },
    { name: "progressive matrix validator", topic: "arrays", url: "https://leetcode.com/problems/valid-sudoku/" },
    { name: "copy in and out of a byte buffer", topic: "design", url: "https://prachub.com/companies/crusoe/positions/software-engineer" },
  ];
  const track = (id, name, unit, target, days, match) => ({ id, name, unit, target, days: [...days], match, subs: [] });
  const defaults = () => ({
    v: 5, name: "", good: 70, mascot: null, theme: "paper", updatedAt: 0,
    colors: { primary: null, secondary: null }, journal: {}, goals: [], chat: [], jobs: [], reviews: {}, wraps: {}, reminders: [], focusLog: {}, lc: { topic: "hashing", probs: [], seeded: true }, music: { url: "", open: false }, exams: {}, charts: { range: "7", metric: "pct", heat: "4m" }, food: { limit: 0, water: 8, days: {} }, fun: { items: [], log: {} }, book: { title: "", page: 0, total: 0 }, booksDone: [], nudge: { on: false, time: "17:00" },
    profile: { motto: "", school: "", focusGoal: 4 },
    pomo: { on: true, focus: 25, short: 5, long: 15, every: 4, autoBreak: true, sound: true },
    brk: null, pomoDone: { day: "", n: 0 }, pomoTotal: 0, show: { todos: true, coming: true, food: true, fun: true }, since: todayKey(), mini: false,
    tracks: [], // new people start blank and add their own
    log: {}, plan: {}, feeds: [], inbox: [], imported: {}, lastSync: 0, running: null,
  });

  function migrate(s) {
    const d = defaults();
    s = { ...d, ...s };
    const old = { light: "paper", dark: "night", glass: "glass", ink: "night", cream: "coffee", mono: "paper", noir: "night" };
    s.theme = THEME_IDS.includes(s.theme) ? s.theme : old[s.theme] || old[s.appearance] || "paper";
    delete s.appearance;
    s.profile = { ...d.profile, ...(s.profile || {}) };
    s.pomo = { ...d.pomo, ...(s.pomo || {}) };
    s.colors = { ...d.colors, ...(s.colors || {}) };
    if ((s.v || 0) < 6) { s.mascot = null; s.mascotInk = false; }
    s.v = 6;
    s.journal = s.journal || {};
    s.goals = s.goals || [];
    s.jobs = s.jobs || [];
    s.reviews = s.reviews || {};
    s.wraps = s.wraps || {};
    s.reminders = s.reminders || [];
    s.focusLog = s.focusLog || {};
    s.lc = { ...d.lc, ...(s.lc || {}) };
    s.music = { ...d.music, ...(s.music || {}) };
    s.exams = s.exams || {};
    s.charts = { ...d.charts, ...(s.charts || {}) };
    s.food = { ...d.food, ...(s.food || {}) };
    s.fun = { ...d.fun, ...(s.fun || {}) };
    s.courseNames = s.courseNames || {};
    // Berkeley's DATA 144 shows up on Canvas as "DMA'26"
    if (!("dma" in s.courseNames)) s.courseNames.dma = "DATA 144";
    s.fun.items.forEach((h) => { if (h.weekly != null && h.goal == null) { h.goal = h.weekly; h.per = "week"; delete h.weekly; } });
    if (!s.food.since) { const first = Object.keys(s.food.days).filter((k) => s.food.days[k].water).sort()[0]; if (first) s.food.since = first; }
    if (!s.lc.seeded) {
      // the Crusoe final round bank, so prep has a finish line
      s.lc.probs = CRUSOE.map((x) => ({ id: uid(), ...x, crusoe: true, how: "todo", log: [] })).concat(s.lc.probs || []);
      s.lc.seeded = true;
    }
    // newer Crusoe reports get added to an existing bank
    // newer Crusoe reports only join a bank that already exists
    if (s.lc.probs.some((p) => p.crusoe)) CRUSOE.forEach((x) => { if (!s.lc.probs.some((p) => p.crusoe && p.name === x.name)) s.lc.probs.push({ id: uid(), ...x, crusoe: true, how: "todo", log: [] }); });
    s.book = { ...d.book, ...(s.book || {}) };
    s.booksDone = s.booksDone || [];
    s.nudge = { ...d.nudge, ...(s.nudge || {}) };
    s.chat = (s.chat || []).filter((m) => !(m.role === "assistant" && /^bunny can't talk right now/.test(m.text)));
    s.show = { ...d.show, ...(s.show || {}) };
    s.tracks = (s.tracks || []).map((t, i) => {
      const base = d.tracks.find((x) => x.id === t.id);
      const out = { subs: [], match: base ? base.match : "", color: COLORS[i % COLORS.length], ...t };
      if (out.site === undefined && /cs ?188/i.test(`${out.name} ${out.match}`)) out.site = "https://inst.eecs.berkeley.edu/~cs188/fa26/";
      return out;
    });
    return s;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { /* storage blocked */ }
    return defaults();
  }
  let S = load();
  const mac = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hop;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };
  const save = () => { S.updatedAt = Date.now(); persist(); cloud.schedule(); };

  /* cloud save: every change is pushed to a private store keyed by a secret
     sync key, and pulled back on focus, so all devices stay the same. */
  const SYNC_KEY = "hoptrack.sync";
  /*
   * Two devices that both changed things since they last synced get merged, not overwritten.
   * Settings and other single values come from whichever copy changed last ("newer"); lists and
   * per-day logs are combined so nothing written on either device is lost. (Something deleted on one
   * device while the other was offline can come back; that's the safe direction to be wrong in.)
   */
  function mergeStates(a, b) {
    const [newer, older] = (a.updatedAt || 0) >= (b.updatedAt || 0) ? [a, b] : [b, a];
    const out = JSON.parse(JSON.stringify(newer));
    const o = JSON.parse(JSON.stringify(older));
    const byId = (x, y, mergeOne) => {
      const list = (x || []).slice();
      (y || []).forEach((it) => {
        const i = list.findIndex((z) => z && it && z.id === it.id);
        if (i < 0) list.push(it); else if (mergeOne) list[i] = mergeOne(list[i], it);
      });
      return list;
    };
    const doneEither = (x, y) => ({ ...x, done: !!(x.done || y.done), doneOn: x.doneOn || y.doneOn || null });
    const days = (x, y, fn) => { const r = { ...(y || {}) }; Object.entries(x || {}).forEach(([k, v]) => { r[k] = k in r ? fn(v, r[k]) : v; }); return r; };
    const maxNums = (x, y) => { const r = { ...y }; Object.entries(x).forEach(([k, v]) => { r[k] = typeof v === "number" && typeof r[k] === "number" ? Math.max(v, r[k]) : k in r ? r[k] : v; }); return r; };
    const text = (x, y) => { x = String(x || ""); y = String(y || ""); if (!x || y.includes(x)) return y; if (!y || x.includes(y)) return x; return `${x}\n\n${y}`; };

    out.journal = days(out.journal, o.journal, (x, y) => ({ ...y, ...x, text: text(x.text, y.text), title: (x.title || "").length >= (y.title || "").length ? x.title : y.title,
      mood: x.mood || y.mood || null, photos: [...new Set([...(x.photos || []), ...(y.photos || [])])] }));
    out.log = days(out.log, o.log, maxNums);
    out.focusLog = days(out.focusLog, o.focusLog, maxNums);
    out.plan = days(out.plan, o.plan, (x, y) => ({ ...y, ...x, targets: { ...(y.targets || {}), ...(x.targets || {}) }, tasks: byId(x.tasks, y.tasks, doneEither) }));
    out.tracks = byId(out.tracks, o.tracks, (x, y) => ({ ...x, subs: byId(x.subs, y.subs, doneEither) }));
    out.goals = byId(out.goals, o.goals, (x, y) => ({ ...x, milestones: byId(x.milestones, y.milestones, (m, n) => ({ ...m, fraction: Math.max(m.fraction || 0, n.fraction || 0), done: !!(m.done || n.done) })) }));
    out.reminders = byId(out.reminders, o.reminders, doneEither);
    out.jobs = byId(out.jobs, o.jobs);
    out.chat = byId(out.chat, o.chat);
    if (out.lc && o.lc) out.lc.probs = byId(out.lc.probs, o.lc.probs, (x, y) => {
      const seen = new Set(), log = [...(x.log || []), ...(y.log || [])].filter((e) => !seen.has(e.on + e.how) && seen.add(e.on + e.how));
      return { ...x, log };
    });
    out.exams = days(out.exams, o.exams, (x, y) => byId(x, y, (e, f) => ({ ...e, doneOn: e.doneOn || f.doneOn, score: e.score || f.score })));
    if (out.food && o.food) out.food.days = days(out.food.days, o.food.days, (x, y) => ({ ...y, ...x, items: byId(x.items, y.items), water: Math.max(x.water || 0, y.water || 0), lastDrink: Math.max(x.lastDrink || 0, y.lastDrink || 0) }));
    if (out.fun && o.fun) { out.fun.items = byId(out.fun.items, o.fun.items); out.fun.log = days(out.fun.log, o.fun.log, maxNums); }
    ["wraps", "reviews", "imported"].forEach((f) => { out[f] = { ...(o[f] || {}), ...(out[f] || {}) }; });
    out.jobsSeen = [...new Set([...(o.jobsSeen || []), ...(out.jobsSeen || [])])].slice(-800);
    out.booksDone = byId((out.booksDone || []).map((x, i) => ({ id: x.id || `${x.title}|${x.on}`, ...x })), (o.booksDone || []).map((x) => ({ id: x.id || `${x.title}|${x.on}`, ...x })));
    // work that moved under a class on one device shouldn't come back as misc from the other copy
    const inClass = new Set((out.tracks || []).flatMap((t) => (t.subs || []).map((x) => x.id)));
    Object.values(out.plan || {}).forEach((p) => { p.tasks = (p.tasks || []).filter((x) => !inClass.has(x.id)); });
    out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0) + 1;
    return out;
  }
  window.hopMerge = mergeStates;

  const cloud = (() => {
    let meta = {};
    try { meta = JSON.parse(localStorage.getItem(SYNC_KEY) || "{}"); } catch (e) { meta = {}; }
    const keep = () => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ } };
    const newKey = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
    let timer = null, busy = false, again = false;
    const api = { status: "connecting", at: 0, get key() { return meta.key; } };
    async function call(body) {
      const r = await fetch("api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: meta.key, ...body }) });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok, code: r.status, j };
    }
    function adopt(state, etag) {
      S = migrate(state);
      meta.etag = etag; meta.pushedAt = S.updatedAt || 0; keep(); persist();
      if (rollOver()) save();
      if (document.activeElement && document.activeElement.matches("input,select,textarea")) renderHeader(); else render();
    }
    function setStatus(st) { api.status = st; if (st === "saved") api.at = Date.now(); const el = $("#cloudStatus"); if (el) el.textContent = api.label(); }
    api.label = () => api.status === "saved" ? `Saved to your cloud ${new Date(api.at).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }).toLowerCase()}`
      : api.status === "saving" ? "Saving..." : api.status === "offline" ? "Offline, will save when back online" : "Connecting...";
    api.push = async function push() {
      if (busy) { again = true; return; }
      busy = true; setStatus("saving");
      try {
        const sent = S.updatedAt || 0;
        const r = await call({ op: "push", state: S, etag: meta.etag || null });
        if (r.ok) { meta.etag = r.j.etag; meta.pushedAt = sent; keep(); setStatus("saved"); }
        else if (r.code === 409 && r.j.state) {
          // another device saved since we last synced, and we have changes too: merge both, then save the merge
          adopt(mergeStates(S, r.j.state), r.j.etag); meta.pushedAt = 0; keep(); again = true;
        } else setStatus("offline");
      } catch (e) { setStatus("offline"); }
      busy = false;
      if (again) { again = false; push(); }
    };
    api.pull = async function pull(force) {
      if (busy) return;
      busy = true;
      try {
        const r = await call({ op: "pull" });
        busy = false;
        if (!r.ok) { setStatus("offline"); return; }
        // nothing saved yet: only create a save once something was actually changed here
        if (!r.j.state) { if (S.updatedAt) api.push(); else setStatus("saved"); return; }
        const changedHere = (S.updatedAt || 0) > (meta.pushedAt || 0);
        if (force) adopt(r.j.state, r.j.etag);
        else if (r.j.etag !== meta.etag && changedHere) {
          // both this device and another one changed things: keep both
          adopt(mergeStates(S, r.j.state), r.j.etag); meta.pushedAt = 0; keep(); api.push(); return;
        }
        else if (r.j.etag !== meta.etag && (r.j.state.updatedAt || 0) > (S.updatedAt || 0)) adopt(r.j.state, r.j.etag);
        else if (r.j.etag !== meta.etag) { meta.etag = r.j.etag; keep(); api.push(); return; }
        else if (changedHere) { api.push(); return; }
        setStatus("saved");
      } catch (e) { busy = false; setStatus("offline"); }
    };
    api.schedule = () => { clearTimeout(timer); timer = setTimeout(() => { timer = null; api.push(); }, 1200); };
    api.link = () => `${location.origin}${location.pathname}#k=${meta.key}`;
    api.connect = (key, local) => {
      key = String(key || "").trim().replace(/^.*#k=/, "");
      if (!/^[A-Za-z0-9_-]{32,80}$/.test(key)) return false;
      if (key === meta.key) { api.pull(false); return true; }
      meta = { key, etag: null }; keep();
      api.pull(!local);
      return true;
    };
    api.start = () => {
      const m = location.hash.match(/^#k=([A-Za-z0-9_-]{32,80})$/);
      if (m) { history.replaceState(null, "", location.pathname); api.connect(m[1]); return; }
      if (!meta.key) { meta = { key: newKey(), etag: null }; keep(); }
      api.pull(false);
    };
    window.addEventListener("focus", () => api.pull(false));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) api.pull(false); });
    window.addEventListener("online", () => api.push());
    window.addEventListener("pagehide", () => {
      if (!timer || !meta.key) return;
      clearTimeout(timer); timer = null;
      try { fetch("api/sync", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ key: meta.key, op: "push", state: S, etag: meta.etag || null }) }); } catch (e) { /* best effort */ }
    });
    setInterval(() => { if (!document.hidden) api.pull(false); }, 60e3);
    return api;
  })();

  let tab = "today";
  let viewDay = todayKey();
  let open = null;
  let renaming = null;
  const prevVal = {};
  const popped = location.hash === "#mini";

  /* model */
  const dayPlan = (k) => (S.plan[k] = S.plan[k] || { targets: {}, tasks: [] });
  const peekPlan = (k) => S.plan[k] || { targets: {}, tasks: [] };
  /** Something unfinished is due that day (or already late, on today). */
  const hasDue = (t, k) => t.subs.some((x) => !x.done && x.due && (dueKey(x.due) === k || (k === todayKey() && x.due - Date.now() < 864e5)));
  const targetFor = (t, k) => {
    const ov = peekPlan(k).targets[t.id];
    const base = ov !== undefined && ov !== null ? ov : t.days.includes(fromKey(k).getDay()) ? t.target : 0;
    // a deadline always brings its class back, even on an off day or a skipped day
    return base <= 0 && hasDue(t, k) ? t.target || 1 : base;
  };
  const activeTracks = (k) => S.tracks.filter((t) => targetFor(t, k) > 0);
  const elapsedMs = () => (!S.running ? 0 : S.running.paused != null ? S.running.paused : Date.now() - S.running.start);
  const elapsedMin = () => Math.min(elapsedMs(), S.running && S.running.dur ? S.running.dur : Infinity) / 60000;
  const pomoCount = () => (S.pomoDone.day === todayKey() ? S.pomoDone.n : 0);
  const stored = (k, id) => (S.log[k] && S.log[k][id]) || 0;
  const subsDone = (t, k) => t.subs.filter((x) => x.done && x.doneOn === k).length;
  const val = (k, id) => {
    const t = S.tracks.find((x) => x.id === id);
    if (t && t.unit === "subs") return subsDone(t, k);
    return stored(k, id) + (S.running && S.running.id === id && k === todayKey() ? elapsedMin() : 0);
  };
  const setVal = (k, id, v) => { S.log[k] = S.log[k] || {}; S.log[k][id] = Math.max(0, Math.round(v * 100) / 100); };
  const ratio = (t, k) => { const g = targetFor(t, k); return g > 0 ? Math.min(1, val(k, t.id) / g) : 0; };

  /** Water counts as one more item in the day, from the first day you logged a cup (so old days don't change). */
  const waterCounts = (k) => S.show.food && S.food.since && k >= S.food.since;
  const waterRatio = (k) => Math.min(1, ((S.food.days[k] || {}).water || 0) / (Number(S.food.water) || 8));
  function dayScore(k) {
    const ts = activeTracks(k);
    const tasks = peekPlan(k).tasks;
    const water = waterCounts(k);
    const n = ts.length + tasks.length + (water ? 1 : 0);
    if (!n) return null;
    let sum = 0, done = 0;
    if (water) { const r = waterRatio(k); sum += r; if (r >= 1) done++; }
    ts.forEach((t) => { const r = ratio(t, k); sum += r; if (r >= 1) done++; });
    tasks.forEach((x) => { if (x.done) { sum += 1; done++; } });
    return { score: sum / n, done, total: n };
  }
  const isGood = (k) => { const s = dayScore(k); return s && s.score * 100 >= S.good; };
  /**
   * Which days a subtask appears on: from the day you planned it (or 3 days before a school due date, 5 for big work)
   * through its due date. Late ones only show on today. Subtasks with no dates show every day.
   */
  function subShows(x, k) {
    if (x.done) return x.doneOn === k;
    const tk = todayKey();
    const dueDay = x.due ? dueKey(x.due) : null;
    if (dueDay === k) return true; // never hidden on its due day
    if (k === tk && x.due && x.due - Date.now() < 864e5) return true; // due within a day or late: always on today
    const start = x.planOn || (dueDay && x.ext ? shiftKey(dueDay, -(/project|presentation|final|paper|essay|report|proposal|milestone|midterm/i.test(x.text) ? 5 : 3)) : null);
    if (start && k < start && !(k === tk && dueDay && dueDay <= tk)) return false;
    if (dueDay && k > dueDay) return k === tk;
    return true;
  }
  const openSubs = (t, k) => t.subs.filter((s) => subShows(s, k))
    .map((x, i) => [x, i]).sort((a, b) => (a[0].done - b[0].done) || a[1] - b[1]).map(([x]) => x);

  /* formatting */
  function fmtMin(m) {
    m = Math.floor(m);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h}h${pad(r)}` : `${h}h`;
  }
  const fmtAmt = (t, v, g) => (t.unit === "min" ? `${fmtMin(v)}/${fmtMin(g)}` : t.unit === "subs" ? `${Math.floor(v)}/${g} done` : `${Math.floor(v)}/${g}`);
  const clock = (ms) => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`; };
  const prettyDate = (d) => d.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
  function dayWord(k) {
    const t = todayKey();
    if (k === t) return "today";
    if (k === shiftKey(t, 1)) return "tomorrow";
    if (k === shiftKey(t, -1)) return "yesterday";
    return DAY_NAMES[fromKey(k).getDay()];
  }
  /** "today", "tmrw", or the weekday with its date ("mon 12/1"), so it's never unclear which monday. */
  /** ", 5pm" or ", 9:30am" when something isn't due at the end of the day. */
  function timeWord(ms) {
    const d = new Date(ms);
    const h = d.getHours(), m = d.getMinutes();
    if (h === 23 && m >= 59) return "";
    if (h === 0 && m === 0) return ", midnight";
    return `, ${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
  }
  function dateWord(ms) {
    const d = new Date(ms);
    const days = Math.round((fromKey(dkey(d)) - fromKey(todayKey())) / 864e5);
    const md = `${d.getMonth() + 1}/${d.getDate()}`;
    if (days === 0) return "today";
    if (days === 1) return `tmrw ${md}`;
    if (days === -1) return `yesterday ${md}`;
    return `${DAY_NAMES[d.getDay()]} ${md}`;
  }
  function dueChip(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    const days = Math.round((fromKey(dkey(d)) - fromKey(todayKey())) / 864e5);
    const late = ms < Date.now();
    const txt = late ? `was due ${dateWord(ms)}${timeWord(ms)}` : `due ${dateWord(ms)}${timeWord(ms)}`;
    return `<span class="due ${days <= 1 || late ? "hot" : ""}">${txt}</span>`;
  }

  /* timer */
  let swapOpen = false;
  function stopTimer() {
    if (!S.running) return;
    if (S.running.paused != null) { S.running.start = Date.now() - S.running.paused; }
    const t = S.tracks.find((x) => x.id === S.running.id);
    const add = elapsedMin();
    if (t && t.unit === "min") setVal(todayKey(), t.id, stored(todayKey(), t.id) + add);
    else if (t) {
      // count and subtask tracks keep focus time on the side, so their counts stay right
      const day = (S.focusLog[todayKey()] = S.focusLog[todayKey()] || {});
      day[t.id] = Math.round(((day[t.id] || 0) + add) * 100) / 100;
    }
    S.running = null;
    save();
    if (t && add >= 1) toast(`+${fmtMin(add)} ${t.name}`);
  }
  function startFocus(id) {
    stopTimer();
    S.brk = null;
    S.running = { id, start: Date.now() };
    if (S.pomo.on) S.running.dur = S.pomo.focus * 60e3;
    save();
  }
  /** Moves the running session (and the time already on it) to another track. */
  function switchTimer(id) {
    const t = S.tracks.find((x) => x.id === id);
    if (!t) return false;
    swapOpen = false;
    if (!S.running) { startFocus(id); return true; }
    S.running.id = id;
    save();
    return true;
  }
  function pauseResume() {
    const r = S.running;
    if (!r) return;
    if (r.paused != null) { r.start = Date.now() - r.paused; delete r.paused; }
    else r.paused = Date.now() - r.start;
    save();
  }
  function toggleTimer(id) {
    if (S.running && S.running.id === id) { if (S.running.dur) pauseResume(); else stopTimer(); }
    else startFocus(id);
    render();
  }
  function finishFocus() {
    const t = S.tracks.find((x) => x.id === S.running.id);
    stopTimer();
    S.pomoDone = { day: todayKey(), n: pomoCount() + 1 };
    S.pomoTotal = (S.pomoTotal || 0) + 1;
    const kind = S.pomoDone.n % Math.max(1, S.pomo.every) === 0 ? "long" : "short";
    S.brk = { kind, dur: S.pomo[kind] * 60e3, start: S.pomo.autoBreak ? Date.now() : null, after: t ? t.id : null };
    chime(3);
    toast(`focus done! ${kind} break time`);
    save(); render();
  }
  function finishBreak(skipped) {
    const after = S.brk && S.brk.after;
    S.brk = null;
    if (!skipped) { chime(2); toast("break's over, back to it"); }
    if (skipped && after && S.pomo.on) startFocus(after);
    save(); render();
  }

  /* sound */
  let audio;
  function chime(times = 1) {
    if (!S.pomo.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      for (let i = 0; i < times; i++) {
        [880, 1320].forEach((f, j) => {
          const o = audio.createOscillator(), g = audio.createGain();
          o.type = "sine"; o.frequency.value = f;
          const t0 = now + i * 0.45 + j * 0.12;
          g.gain.setValueAtTime(0, t0);
          g.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
          o.connect(g).connect(audio.destination);
          o.start(t0); o.stop(t0 + 0.65);
        });
      }
    } catch (e) { /* no audio */ }
  }

  /* icons */
  const I = {
    play: '<svg viewBox="0 0 16 16" class="fillme"><path d="M5.4 3.7c0-.8.9-1.3 1.6-.9l5.7 3.6c.7.4.7 1.4 0 1.8L7 11.8c-.7.4-1.6-.1-1.6-.9z"/></svg>',
    pause: '<svg viewBox="0 0 16 16" class="fillme"><rect x="4" y="3.2" width="2.9" height="9.6" rx="1.45"/><rect x="9.1" y="3.2" width="2.9" height="9.6" rx="1.45"/></svg>',
    plus: '<svg viewBox="0 0 16 16" class="fillme"><rect x="6.8" y="3" width="2.4" height="10" rx="1.2"/><rect x="3" y="6.8" width="10" height="2.4" rx="1.2"/></svg>',
    minus: '<svg viewBox="0 0 16 16" class="fillme"><rect x="3" y="6.8" width="10" height="2.4" rx="1.2"/></svg>',
    check: '<svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg>',
    up: '<svg viewBox="0 0 16 16"><path d="M4 10l4-4 4 4"/></svg>',
    down: '<svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></svg>',
    x: '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    left: '<svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5"/></svg>',
    right: '<svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>',
    car: '<svg class="car" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>',
    pen: '<svg viewBox="0 0 16 16"><path d="M10.5 3.5l2 2L6 12H4v-2z"/></svg>',
    skip: '<svg viewBox="0 0 16 16"><path d="M4 3.5l6 4.5-6 4.5zM12 3.5v9"/></svg>',
    stop: '<svg viewBox="0 0 16 16"><rect x="4" y="4" width="8" height="8" rx="1.5"/></svg>',
  };

  /* header */
  function greeting() {
    const h = new Date().getHours();
    const n = S.name ? `, ${S.name}` : "";
    if (h < 5) return `still up${n}?`;
    if (h < 12) return `morning${n}`;
    if (h < 18) return `afternoon${n}`;
    return `evening${n}`;
  }

  function renderHeader() {
    const k = tab === "today" ? viewDay : todayKey();
    const now = new Date();
    const ds = dayScore(k);
    const run = S.running && S.tracks.find((t) => t.id === S.running.id);
    let mood = "idle";
    if (run) mood = "focus";
    else if (ds && ds.score >= 1) mood = "done";
    else if (now.getHours() >= 23 || now.getHours() < 5) mood = "sleep";
    $("#bunny").dataset.mood = mood;
    $("#mascot").dataset.mood = mood;

    const big = $("#big");
    const pc = $("#pomoCtl");
    const cycle = Math.max(1, S.pomo.every);
    const sessionDots = (cur) => Array.from({ length: cycle }, (_, i) => {
      const done = pomoCount() % cycle === 0 && pomoCount() > 0 && !cur ? cycle : pomoCount() % cycle;
      return `<i class="dot ${i < done ? "full" : i === done && cur ? "half" : ""}"></i>`;
    }).join("");
    if (S.brk) {
      const left = S.brk.start ? S.brk.dur - (Date.now() - S.brk.start) : S.brk.dur;
      big.textContent = clock(Math.max(0, left) + 999);
      big.classList.add("clock");
      $("#subLabel").textContent = S.brk.kind === "long" ? "long break" : "break";
      $("#dots").innerHTML = sessionDots(false);
      pc.innerHTML = (S.brk.start ? "" : `<button class="rb solid" data-act="brk-start" aria-label="start break">${I.play}</button>`)
        + `<button class="pc-btn" data-act="brk-skip">skip break ${I.skip}</button>`;
      pc.hidden = false;
      $("#bunny").dataset.mood = $("#mascot").dataset.mood = "sleep";
      renderMini(run);
      return;
    }
    if (run) {
      const r = S.running;
      big.textContent = r.dur ? clock(Math.max(0, r.dur - elapsedMs()) + 999) : clock(elapsedMs());
      big.classList.add("clock");
      $("#subLabel").innerHTML = `<button class="swapname" data-act="timer-swap" aria-expanded="${swapOpen}" title="timing the wrong thing? switch it">${esc(run.name)}${I.car}</button>${r.dur ? " · focus" : ""}`;
      if (r.dur) $("#dots").innerHTML = sessionDots(true);
      pc.innerHTML = `<button class="rb solid" data-act="pause" aria-label="${r.paused != null ? "resume" : "pause"}">${r.paused != null ? I.play : I.pause}</button>`
        + (r.dur ? `<button class="rb" data-act="skip-focus" aria-label="finish this session now">${I.skip}</button>` : "")
        + `<button class="rb" data-act="stop" aria-label="stop">${I.stop}</button>`;
      if (swapOpen) pc.innerHTML += `<div class="swaplist">${S.tracks.filter((t) => t.id !== run.id).map((t) => `<button class="pill" data-act="timer-to" data-id="${t.id}">${esc(t.name)}</button>`).join("")}</div>`;
      pc.hidden = false;
      if (r.paused != null) { $("#bunny").dataset.mood = $("#mascot").dataset.mood = "idle"; big.classList.add("paused"); } else big.classList.remove("paused");
    } else {
      pc.hidden = true;
      big.classList.remove("paused");
      big.classList.remove("clock");
      big.textContent = ds ? `${Math.round(ds.score * 100)}%` : "rest";
      const word = k === todayKey() ? greeting() : dayWord(k);
      $("#subLabel").textContent = ds && ds.score >= 1 ? "all done!" : word;
    }
    if (!run || !S.running.dur) {
      const segs = activeTracks(k).map((t) => ratio(t, k)).concat(peekPlan(k).tasks.map((x) => (x.done ? 1 : 0))).concat(waterCounts(k) ? [waterRatio(k)] : []);
      $("#dots").innerHTML = segs.map((r) => `<i class="dot ${r >= 1 ? "full" : r > 0 ? "half" : ""}"></i>`).join("");
    }
    renderMini(run);
    macSync();
  }

  /* Mac app: menu bar text, pomodoro/break notifications, the daily nudge */
  const macLast = {};
  function macPost(slot, payload) {
    const j = JSON.stringify(payload);
    if (macLast[slot] === j) return;
    macLast[slot] = j;
    mac.postMessage(payload);
  }
  let dueSent = new Set();
  function macSync() {
    if (!mac) return;
    const tk = todayKey(), ds = dayScore(tk), r = S.running;
    let timer = null;
    if (S.brk) timer = S.brk.start ? { kind: "down", end: S.brk.start + S.brk.dur, prefix: "break " } : { kind: "still", text: "break" };
    else if (r) timer = r.paused != null ? { kind: "still", text: clock(r.dur ? r.dur - r.paused : r.paused) } : r.dur ? { kind: "down", end: r.start + r.dur } : { kind: "up", start: r.start };
    macPost("bar", { menubar: { pct: ds ? `${Math.round(ds.score * 100)}%` : "", timer } });
    const want = {};
    if (r && r.dur && r.paused == null) {
      const t = S.tracks.find((x) => x.id === r.id);
      want.pomo = { at: r.start + r.dur, title: "focus done", body: `nice work${t ? ` on ${t.name}` : ""}. time for a little break.` };
    }
    if (S.brk && S.brk.start) want.brk = { at: S.brk.start + S.brk.dur, title: "break's over", body: "back to it, you've got this." };
    if (S.nudge.on) {
      const [h, m] = String(S.nudge.time || "17:00").split(":").map(Number);
      const at = new Date(); at.setHours(h, m, 0, 0);
      const untouched = activeTracks(tk).filter((t) => val(tk, t.id) <= 0).map((t) => t.name);
      if (untouched.length && at.getTime() > Date.now() + 1000) {
        const list = untouched.length > 2 ? `${untouched.slice(0, -1).join(", ")} and ${untouched.slice(-1)}` : untouched.join(" and ");
        want.nudge = { at: at.getTime(), title: "a little nudge from bunny", body: `${list} ${untouched.length > 1 ? "haven't" : "hasn't"} been touched today` };
      }
    }
    // water: every 2 hours after your last cup, 9am to 9pm, until the goal is met
    {
      const f = peekFood(tk), goal = Number(S.food.water) || 8;
      if (S.show.food && f.water < goal) {
        const at = Math.max(f.lastDrink || 0, Date.now()) + 2 * 3600e3;
        const h = new Date(at).getHours();
        if (h >= 9 && h < 21 && dkey(new Date(at)) === tk) want.water = { at, title: "water break", body: `${f.water}/${goal} cups so far today. grab a glass` };
      }
    }
    ["pomo", "brk", "nudge", "water"].forEach((id) => macPost(id, want[id] ? { schedule: { id, ...want[id] } } : { cancel: id }));
    // deadline alerts: a day before and 3 hours before, for everything due in the next 2 weeks
    const dueWant = {};
    const add = (x, where) => {
      if (x.done || !x.due || x.due < Date.now() || x.due - Date.now() > 14 * 864e5) return;
      const label = `${dateWord(x.due)}${timeWord(x.due)}`;
      [[24, "due tomorrow"], [3, "due in 3 hours"]].forEach(([h, what]) => {
        const at = x.due - h * 3600e3;
        if (at > Date.now() + 60e3) dueWant[`due:${x.id}:${h}`] = { at, title: `${x.text} is ${what}`, body: `${where ? `${where}, ` : ""}${label}` };
      });
    };
    S.tracks.forEach((t) => t.subs.forEach((x) => add(x, t.name)));
    Object.values(S.plan).forEach((p) => (p.tasks || []).forEach((x) => add(x, x.course || "")));
    // exams and important dates: the evening before and the morning of
    S.reminders.forEach((r) => {
      if (r.done || !r.on || daysUntil(r.on) < 0 || daysUntil(r.on) > 14) return;
      const day = fromKey(r.on);
      [[`rem:${r.id}:eve`, new Date(day.getTime() - 864e5).setHours(19, 0, 0, 0), "tomorrow"], [`rem:${r.id}:am`, new Date(day).setHours(8, 0, 0, 0), "today"]].forEach(([id, at, when]) => {
        if (at > Date.now() + 60e3) dueWant[id] = { at, title: `${r.text} is ${when}`, body: dateWord(day.getTime()) };
      });
    });
    Object.entries(dueWant).forEach(([id, n]) => macPost(id, { schedule: { id, ...n } }));
    dueSent.forEach((id) => { if (!dueWant[id]) { macPost(id, { cancel: id }); delete macLast[id]; } });
    dueSent = new Set(Object.keys(dueWant));
  }

  function renderMini(run) {
    const tk = todayKey();
    const next = run || activeTracks(tk).find((t) => ratio(t, tk) < 1);
    const mn = $("#miniNext");
    if (!next) { mn.innerHTML = "<span>all clear. go rest</span>"; return; }
    const ctl = `<button class="rb solid" data-act="play" data-id="${next.id}" aria-label="${run ? "pause" : "start"} ${esc(next.name)}">${run ? I.pause : I.play}</button>`
      + (next.unit === "count" && !run ? `<button class="rb" data-act="inc" data-id="${next.id}" aria-label="add one ${esc(next.name)}">${I.plus}</button>` : "");
    mn.innerHTML = `<span>${run ? "on" : "next"} <b>${esc(next.name)}</b> ${fmtAmt(next, val(tk, next.id), targetFor(next, tk))}</span>${ctl}`;
  }

  /* food and water: say what you ate, bunny looks up the calories */
  const foodDay = (k) => (S.food.days[k] = S.food.days[k] || { items: [], water: 0, lastDrink: 0 });
  const peekFood = (k) => S.food.days[k] || { items: [], water: 0, lastDrink: 0 };
  const calsOn = (k) => peekFood(k).items.reduce((n, x) => n + (Number(x.cal) || 0), 0);
  const CUP = '<svg viewBox="0 0 24 24"><path d="M6 4h12l-1.6 15.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8z"/><path class="w" d="M7.4 10h9.2l-1.1 9.1a1 1 0 0 1-1 .9H9.5a1 1 0 0 1-1-.9z"/></svg>';
  /*
   * for fun: hobbies. Never part of your % and no streaks to break.
   * A hobby: { id, name, color, kind: "times" | "min" | "unit", unit (your own word, like "pages"), step (how much a tap adds),
   * goal (0 = none), per: "week" | "day", note }. S.fun.log[day][id] is 1 for "times", else an amount.
   */
  const funAmt = (k, id) => Number((S.fun.log[k] || {})[id]) || 0;
  const funDid = (k, id) => funAmt(k, id) > 0;
  const weekKeys = (k = todayKey()) => { const d = fromKey(k); const start = addDays(d, -d.getDay()); return Array.from({ length: 7 }, (_, i) => dkey(addDays(start, i))); };
  const funKind = (h) => h.kind || "times";
  const funStep = (h) => Number(h.step) || (funKind(h) === "min" ? 15 : 1);
  const funGoal = (h) => Number(h.goal ?? h.weekly) || 0;
  const funPer = (h) => h.per || "week";
  /** "45m", "12 pages", "3 times" */
  function funFmt(h, v) {
    const k = funKind(h);
    if (k === "min") return fmtMin(v);
    if (k === "unit") return `${+v.toFixed(1)} ${h.unit || "things"}`;
    return `${v} time${v === 1 ? "" : "s"}`;
  }
  /** The amount that counts toward the goal: today for a daily goal, this week so far for a weekly one. */
  const funSoFar = (h, k = todayKey()) => (funPer(h) === "day" ? [k] : weekKeys(k).filter((x) => x <= k)).reduce((n, x) => n + (funKind(h) === "times" ? (funDid(x, h.id) ? 1 : 0) : funAmt(x, h.id)), 0);
  function funLast(id, k = todayKey()) { for (let i = 0; i < 120; i++) { if (funDid(shiftKey(k, -i), id)) return i; } return null; }
  const funSet = (k, id, v) => { const d = (S.fun.log[k] = S.fun.log[k] || {}); if (v > 0) d[id] = Math.round(v * 10) / 10; else delete d[id]; };
  let funOpen = null, funAdding = false, miscAdding = false;
  function funUI(k) {
    const items = S.fun.items;
    const chip = (h) => {
      const kind = funKind(h), on = funDid(k, h.id), goal = funGoal(h), so = funSoFar(h, k), last = funLast(h.id, k);
      let sub = "";
      if (goal && kind === "times" && funPer(h) === "week") sub = `<span class="fdots">${Array.from({ length: Math.min(7, goal) }, (_, i) => `<i class="${i < so ? "on" : ""}"></i>`).join("")}</span>`;
      else if (goal) sub = `<small>${kind === "min" ? `${fmtMin(so)}/${fmtMin(goal)}` : kind === "unit" ? `${+so.toFixed(1)}/${goal} ${esc(h.unit || "")}` : `${so}/${goal}`}${funPer(h) === "day" ? " today" : ""}</small>`;
      else if (kind !== "times" && funAmt(k, h.id)) sub = `<small>${esc(funFmt(h, funAmt(k, h.id)))}</small>`;
      else if (!on && last !== null) sub = `<small>${last === 1 ? "yesterday" : `${last}d ago`}</small>`;
      const tip = kind === "times" ? (on ? "did it today (tap to undo)" : "tap when you do it") : `tap to add ${funFmt(h, funStep(h))}`;
      return `<span class="funchip ${on ? "on" : ""} ${funOpen === h.id ? "open" : ""}" style="--c:${h.color || COLORS[0]}">
          <button class="fmain" data-act="fun-tap" data-id="${h.id}" aria-pressed="${on}" title="${esc(tip)}"><i class="fdot"></i><b>${esc(h.name)}</b>${sub}</button>
          <button class="fpen" data-act="fun-open" data-id="${h.id}" aria-label="edit ${esc(h.name)}" aria-expanded="${funOpen === h.id}">${I.pen}</button>
          ${h.note ? `<em class="fnote2">${esc(h.note)}</em>` : ""}
        </span>`;
    };
    const h = items.find((x) => x.id === funOpen);
    const panel = h ? (() => {
      const kind = funKind(h), amt = kind !== "times", unitWord = kind === "min" ? "minutes" : kind === "unit" ? (h.unit || "things") : "times";
      const days = weekKeys(k).map((d, i) => `<button class="fday ${funDid(d, h.id) ? "on" : ""}" data-act="fun-day" data-id="${h.id}" data-day="${d}" ${d > todayKey() ? "disabled" : ""} aria-label="${prettyDate(fromKey(d))}">${DAY_LETTERS[i]}${amt && funAmt(d, h.id) ? `<small>${+funAmt(d, h.id).toFixed(1)}</small>` : ""}</button>`).join("");
      return `<div class="panel funpanel" style="--c:${h.color || COLORS[0]}">
        <button class="x fclose" data-act="fun-open" data-id="${h.id}" aria-label="close ${esc(h.name)} settings">${I.x}</button>
        <div class="frow"><span class="flab">name</span><input class="field" data-fun="name" data-id="${h.id}" value="${esc(h.name)}" maxlength="30"></div>
        <div class="frow"><span class="flab">color</span><span class="fcolors">${COLORS.map((c) => `<button class="swatch ${(h.color || COLORS[0]) === c ? "on" : ""}" data-act="fun-color" data-id="${h.id}" data-c="${c}" style="background:${c}" aria-label="color ${c}"></button>`).join("")}</span></div>
        <div class="frow"><span class="flab">track</span><span class="upills">${[["times", "times"], ["min", "minutes"], ["unit", "my own"]].map(([v, l]) => `<button class="upill ${kind === v ? "on" : ""}" data-act="fun-kind" data-id="${h.id}" data-k="${v}">${l}</button>`).join("")}</span></div>
        ${kind === "unit" ? `<div class="frow"><span class="flab">unit</span><input class="field" data-fun="unit" data-id="${h.id}" value="${esc(h.unit || "")}" placeholder="pages, songs, rows, sketches..." maxlength="20"></div>` : ""}
        ${amt ? `<div class="frow"><span class="flab">each tap</span><span>adds <input class="numin" type="number" min="0.5" step="${kind === "min" ? 5 : 1}" data-fun="step" data-id="${h.id}" value="${funStep(h)}"> ${esc(unitWord)}</span></div>` : ""}
        <div class="frow"><span class="flab">goal</span><span><input class="numin" type="number" min="0" step="${kind === "min" ? 15 : 1}" data-fun="goal" data-id="${h.id}" value="${funGoal(h) || ""}" placeholder="none"> ${esc(unitWord)}</span><span class="upills">${[["day", "a day"], ["week", "a week"]].map(([v, l]) => `<button class="upill ${funPer(h) === v ? "on" : ""}" data-act="fun-per" data-id="${h.id}" data-p="${v}">${l}</button>`).join("")}</span></div>
        <div class="frow"><span class="flab">working on</span><input class="field" data-fun="note" data-id="${h.id}" value="${esc(h.note || "")}" placeholder="a song, a pattern, a book..." maxlength="60"></div>
        ${amt ? `<div class="frow"><span class="flab">today</span><span class="famt"><button class="rb" data-act="fun-amt" data-id="${h.id}" data-m="${-funStep(h)}" aria-label="less">${I.minus}</button><input class="numin" type="number" min="0" data-fun="today" data-id="${h.id}" value="${funAmt(k, h.id) || ""}" placeholder="0"> ${esc(unitWord)}<button class="rb solid" data-act="fun-amt" data-id="${h.id}" data-m="${funStep(h)}" aria-label="more">${I.plus}</button></span></div>` : ""}
        <div class="frow"><span class="flab">this week</span></div>
        <div class="fdays">${days}</div>
        <div class="kv"><button class="link" data-act="fun-up" data-id="${h.id}">move left</button><button class="link danger" data-act="fun-del" data-id="${h.id}">remove ${esc(h.name)}</button></div>
        <div class="btns end"><button class="pill solid" data-act="fun-open" data-id="${h.id}">done</button></div>
      </div>`;
    })() : "";
    return `<div class="sec"><div class="sec-h fun-h"><span>for fun <small>not part of your %</small></span></div>
      <div class="box funbox"><div class="funrow">${items.map(chip).join("")}${funAdding ? `<input class="addin funadd" data-add="fun" placeholder="add a hobby" maxlength="30">` : items.length ? `<button class="funchip plus" data-act="fun-add" aria-label="add a hobby">+</button>` : `<button class="addbtn" data-act="fun-add">+ add a hobby</button>`}</div>
      ${panel}</div></div>`;
  }

  let foodOpen = false;
  /** Averages over the days you logged anything: calories, days at or under your limit, cups of water. */
  function foodStats(keys) {
    const logged = keys.filter((k) => peekFood(k).items.some((x) => x.cal));
    const watered = keys.filter((k) => S.food.since && k >= S.food.since);
    const lim = Number(S.food.limit) || 0;
    const cals = logged.map(calsOn);
    return {
      days: logged.length,
      avgCal: cals.length ? Math.round(cals.reduce((a, b) => a + b, 0) / cals.length) : 0,
      underLimit: lim ? cals.filter((c) => c <= lim).length : null,
      limit: lim || null,
      avgWater: watered.length ? +(watered.reduce((n, k) => n + (peekFood(k).water || 0), 0) / watered.length).toFixed(1) : null,
      waterGoal: Number(S.food.water) || 8,
    };
  }
  const foodUsed = () => S.show.food && Object.values(S.food.days).some((d) => d.water || (d.items || []).length);
  /** One line at the bottom of today ("840 / 1,800 cal · 3/8 cups"); tap it for the full card. */
  function foodUI(k) {
    const f = peekFood(k), cal = calsOn(k), lim = Number(S.food.limit) || 0, goal = Number(S.food.water) || 8;
    const over = lim && cal > lim;
    if (!foodOpen) {
      return `<button class="foodline" data-act="food-open" aria-expanded="false"><span class="fl-t">food & water</span>`
        + `<span class="fl-v">${cal.toLocaleString()}${lim ? ` / ${lim.toLocaleString()}` : ""} cal</span><span class="fl-cup">${CUP}</span><span class="fl-v">${f.water}/${goal}</span>${I.car}</button>`;
    }
    return `<div class="sec"><div class="sec-h"><button class="fl-close" data-act="food-open" aria-expanded="true">food & water ${I.car}</button> <small>${cal ? `${cal.toLocaleString()}${lim ? ` / ${lim.toLocaleString()}` : ""} cal` : lim ? `0 / ${lim.toLocaleString()} cal` : ""}</small></div><div class="box food">
      ${lim ? `<div class="calbar ${over ? "over" : ""}"><i style="width:${Math.min(100, (cal / lim) * 100)}%"></i></div>` : ""}
      <div class="water">${Array.from({ length: goal }, (_, i) => `<button class="cup ${i < f.water ? "on" : ""}" data-act="water" data-n="${i + 1}" aria-label="${i + 1} cups of water">${CUP}</button>`).join("")}<small>${f.water}/${goal} cups</small></div>
      ${f.items.length ? `<ul class="subs">${f.items.map((x) => `<li class="item fooditem"><span class="txt">${esc(x.name)}${x.note ? `<em class="fnote">${esc(x.note)}</em>` : ""}</span>${x.pending ? `<span class="more">looking it up...</span>` : `<input class="numin fcal" data-food="cal" data-fid="${x.id}" value="${x.cal ?? ""}" placeholder="cal" inputmode="numeric" aria-label="calories for ${esc(x.name)}">`}<button class="x" data-act="food-del" data-fid="${x.id}" aria-label="remove ${esc(x.name)}">${I.x}</button></li>`).join("")}</ul>` : ""}
      <input class="addin" data-add="food" placeholder="what did you eat?" maxlength="200">
      ${!lim ? `<button class="link" data-tab="me">set a calorie limit</button>` : ""}
    </div></div>`;
  }
  async function addFood(text) {
    const k = todayKey(), day = foodDay(k);
    const tmp = { id: uid(), name: text, cal: null, pending: true };
    day.items.push(tmp);
    save(); render();
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, mode: "food", context: { text, near: S.profile.city || S.profile.school || "" } }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "couldn't look it up");
      const items = (j.items || []).filter((x) => x && x.name).map((x) => ({ id: uid(), name: String(x.name).slice(0, 80), cal: Math.max(0, Math.round(Number(x.calories) || 0)), note: String(x.source || "").slice(0, 60) }));
      day.items.splice(day.items.indexOf(tmp), 1, ...(items.length ? items : [{ ...tmp, pending: false }]));
    } catch (e) {
      delete tmp.pending;
      toast(`${e.message}. type the calories in`);
    }
    save(); render();
  }

  /* today */
  let editing = null; // { sid, field: "text" | "mins" }
  function itemRow(o, act, extra = "", list = "") {
    const ed = editing && editing.sid === o.id ? editing.field : null;
    const text = ed === "text"
      ? `<input class="field inline-edit" data-edit="text" data-sid="${o.id}" value="${esc(o.text)}" maxlength="120" aria-label="edit">`
      : `<button class="txt" data-act="edit-text" data-sid="${o.id}" title="tap to edit">${esc(o.text)}</button>`;
    const time = ed === "mins"
      ? `<input class="numin inline-edit mins" type="number" min="0" data-edit="mins" data-sid="${o.id}" value="${o.mins || ""}" placeholder="min" aria-label="minutes">`
      : `<button class="tchip ${o.mins ? "set" : ""}" data-act="edit-mins" data-sid="${o.id}" aria-label="set time">${o.mins ? fmtMin(o.mins) : "+ time"}</button>`;
    return `<li class="item ${o.done ? "is-done" : ""}" ${list ? `draggable="true" data-drag="${list}" data-sid="${o.id}"` : ""}>
      <button class="check" data-act="${act}-check" data-sid="${o.id}" ${extra} aria-label="toggle ${esc(o.text)}">${I.check}</button>
      ${text}
      ${o.course ? (renamingCourse === labelKey(o.course)
        ? `<input class="field ctag-edit" data-course="${esc(labelKey(o.course))}" value="${esc(courseLabel(o.course))}" maxlength="24" aria-label="class name">`
        : `<button class="ctag" data-act="course-rename" data-c="${esc(labelKey(o.course))}" title="tap to rename this class">${esc(courseLabel(o.course))}</button>`) : ""}
      ${o.done ? "" : (o.due ? `<button class="duebtn" data-act="edit-due" data-sid="${o.id}" title="change due date">${dueChip(o.due)}</button>` : `<button class="tchip" data-act="edit-due" data-sid="${o.id}" aria-label="set due date">+ due</button>`)}
      ${time}
      ${o.done ? "" : `<button class="tchip later" data-act="later" data-sid="${o.id}" title="push it to another day">later</button>`}
      <button class="x" data-act="${act}-del" data-sid="${o.id}" ${extra} aria-label="remove">${I.x}</button>
    </li>`;
  }

  function findItem(sid) {
    for (const t of S.tracks) { const x = t.subs.find((y) => y.id === sid); if (x) return x; }
    for (const p of Object.values(S.plan)) { const x = (p.tasks || []).find((y) => y.id === sid); if (x) return x; }
    for (const g of S.goals) { const x = (g.milestones || []).find((y) => y.id === sid); if (x) return x; }
    return null;
  }
  function endEdit() { if (editing) { editing = null; render(); } }

  function rollOver() {
    const tk = todayKey();
    const from = shiftKey(tk, -60);
    let moved = 0;
    Object.keys(S.plan).forEach((k) => {
      if (k >= tk || k < from) return;
      const p = S.plan[k];
      const left = (p.tasks || []).filter((x) => !x.done);
      if (!left.length) return;
      p.tasks = p.tasks.filter((x) => x.done);
      left.forEach((x) => dayPlan(tk).tasks.push({ ...x, src: x.src || `from ${DAY_NAMES[fromKey(k).getDay()]}` }));
      moved += left.length;
    });
    return moved;
  }

  const unitPills = (t) => `<span class="upills" role="group" aria-label="goal type">${[["min", "min"], ["count", "times"], ["subs", "subtasks"]].map(([u, l]) => `<button class="upill ${t.unit === u ? "on" : ""}" data-act="unit" data-u="${u}" data-id="${t.id}" aria-pressed="${t.unit === u}">${l}</button>`).join("")}</span>`;

  /* tracks can count toward a long-term goal */
  function goalLinkUI(t) {
    if (!S.goals.length) return "";
    const g = S.goals.find((x) => x.id === t.goalId);
    const pills = `<span class="upills wrap">${[["", "none"], ...S.goals.map((x) => [x.id, x.title])].map(([id, l]) => `<button class="upill ${((t.goalId || "") === id) ? "on" : ""}" data-act="link-goal" data-id="${t.id}" data-g="${id}" title="${esc(l)}">${esc(l.length > 26 ? l.slice(0, 25) + "…" : l)}</button>`).join("")}</span>`;
    let pull = "";
    if (g) {
      const taken = new Set(t.subs.filter((x) => !x.done && x.msId).map((x) => x.msId));
      const left = (g.milestones || []).filter((m) => msFrac(m) < 1 && !taken.has(m.id));
      pull = left.length ? `<div class="kv pull"><span>work on today:</span>${left.map((m) => `<button class="chipbtn" data-act="ms-to-sub" data-id="${t.id}" data-sid="${m.id}">+ ${esc(m.text)}</button>`).join("")}</div>` : "";
    }
    return `<div class="kv link"><span>counts toward</span>${pills}</div>${pull}`;
  }
  /** Finishing a subtask that came from a goal's milestone fills that milestone in. */
  function syncSubToGoal(t, sub) {
    const g = S.goals.find((x) => x.id === t.goalId);
    if (!g) return;
    const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
    const m = (g.milestones || []).find((x) => x.id === sub.msId)
      || (g.milestones || []).find((x) => norm(x.text) && (norm(sub.text).includes(norm(x.text)) || norm(x.text).includes(norm(sub.text))));
    if (!m) return;
    if (sub.done) { sub.msPrev = msFrac(m); m.fraction = 1; m.done = true; }
    else { m.fraction = sub.msPrev || 0; m.done = m.fraction >= 1; }
    syncGoal(g);
    if (sub.done) setTimeout(() => toast(`${m.text} done · ${g.title.length > 24 ? "goal" : g.title} now ${goalPct(g)}%`), 50);
  }

  /* this week's deadlines, across every track and misc */
  function upcoming() {
    const start = fromKey(todayKey()).getTime(), end = start + 8 * 864e5;
    const out = [];
    S.tracks.forEach((t) => t.subs.forEach((x) => { if (!x.done && x.due && x.due < end && x.due > start - 14 * 864e5) out.push({ text: x.text, due: x.due, where: t.name }); }));
    Object.values(S.plan).forEach((p) => (p.tasks || []).forEach((x) => { if (!x.done && x.due && x.due < end && x.due > start - 14 * 864e5) out.push({ text: x.text, due: x.due, where: "misc", course: x.course || "" }); }));
    const late = out.filter((x) => x.due < Date.now()).sort((a, b) => b.due - a.due).slice(0, 3).reverse();
    return [...late, ...out.filter((x) => x.due >= Date.now()).sort((a, b) => a.due - b.due)].slice(0, 14);
  }
  function dueStrip() {
    const items = upcoming();
    if (!items.length) return "";
    const label = (ms) => {
      const days = Math.round((fromKey(dkey(new Date(ms))) - fromKey(todayKey())) / 864e5);
      return ms < Date.now() ? `late · ${dateWord(ms)}${timeWord(ms)}` : `${dateWord(ms)}${timeWord(ms)}`;
    };
    return `<div class="sec-h">this week</div><div class="duestrip">${items.map((x) => {
      const l = label(x.due);
      return `<div class="duecard ${/^late|^today/.test(l) ? "hot" : ""}"><b>${l}</b><span>${esc(x.text)}</span>${x.where && x.where !== "misc" ? `<em>${esc(x.where)}</em>` : x.course ? `<em>${esc(courseLabel(x.course))}</em>` : ""}</div>`;
    }).join("")}</div>`;
  }

  /* job applications: one card per company, tap the pill to move it along */
  const STAGES = ["applied", "oa", "interview", "offer", "no"];
  const isJobs = (t) => /job|appl|recruit|intern/i.test(t.name);
  function jobsUI(t) {
    const live = S.jobs.filter((j) => j.stage !== "no" || Date.now() - j.updated < 14 * 864e5).sort((a, b) => b.updated - a.updated);
    const count = (st) => S.jobs.filter((j) => j.stage === st).length;
    const shown = live.slice(0, jobsAll ? 999 : 6);
    return `<div class="jobs">
      ${(() => {
        const applied = Math.max(Object.values(S.log).reduce((n, row) => n + (row[t.id] || 0), 0), S.jobs.length);
        return applied ? `<div class="jobsum">${[["applied", applied], ["oa", count("oa")], ["interview", count("interview")], ["offer", count("offer")]].map(([st, n]) => `<span><b>${Math.floor(n)}</b> ${st}</span>`).join("")}</div>` : "";
      })()}
      ${shown.length ? `<ul class="subs">${shown.map((j) => `<li class="item job"><span class="txt">${esc(j.company)}</span><button class="stage s-${j.stage}" data-act="job-stage" data-jid="${j.id}" title="tap to move along">${j.stage}</button><button class="x" data-act="job-del" data-jid="${j.id}" aria-label="remove">${I.x}</button></li>`).join("")}</ul>` : ""}
      ${live.length > 6 && !jobsAll ? `<button class="link" data-act="jobs-all">show all ${live.length}</button>` : ""}
      <input class="addin" data-add="job" data-id="${t.id}" placeholder="companies to keep an eye on" maxlength="400">
    </div>`;
  }
  let jobsAll = false;

  /* job updates from your inbox (a scheduled Gmail check sends them to the server) */
  const STAGE_RANK = { applied: 0, oa: 1, interview: 2, offer: 3, no: 4 };
  const coKey = (s) => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/\b(inc|llc|ltd|corp|corporation|co|company|technologies|technology|labs?)\b/g, " ").replace(/[^a-z0-9]+/g, "");
  /**
   * New applications join the list and count toward that day's job apps; OA, interview, offer and
   * rejection emails move a company along (never backwards, except a rejection). Each update applies once.
   */
  function applyJobUpdates(list) {
    const seen = new Set(S.jobsSeen || []);
    const jt = S.tracks.find(isJobs);
    if (!S.jobsAuto) S.jobsAuto = todayKey(); // counts only from the day this started, so older days don't change
    const done = [];
    (list || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0)).forEach((u) => {
      if (!u || !u.id || seen.has(u.id) || !(u.stage in STAGE_RANK)) return;
      seen.add(u.id);
      let j = S.jobs.find((x) => coKey(x.company) === coKey(u.company));
      if (!j) { j = { id: uid(), company: u.company, stage: u.stage, added: Date.now(), updated: Date.now() }; S.jobs.unshift(j); }
      else if (u.stage === "no" || STAGE_RANK[u.stage] > STAGE_RANK[j.stage]) { j.stage = u.stage; j.updated = Date.now(); }
      if (u.stage === "applied" && jt && jt.unit === "count" && u.on >= S.jobsAuto) setVal(u.on, jt.id, stored(u.on, jt.id) + 1);
      done.push(u.stage === "applied" ? `applied to ${u.company}` : u.stage === "no" ? `${u.company} said no` : `${u.company}: ${u.stage}`);
    });
    S.jobsSeen = [...seen].slice(-800);
    if (done.length) {
      save(); render();
      toast(done.length === 1 ? `from your inbox: ${done[0]}` : `${done.length} job updates from your inbox`);
      if (done.some((x) => / offer$/.test(x))) setTimeout(() => toast("an offer!! so proud of you"), 2500);
    }
    return done.length;
  }
  async function jobsInbox() {
    if (!cloud.key || !S.tracks.some(isJobs)) return;
    try {
      const r = await fetch("api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, op: "updates" }) });
      if (r.ok) applyJobUpdates((await r.json()).updates);
    } catch (e) { /* try again next time */ }
  }
  window.hopJobUpdates = applyJobUpdates;
  // an empty add box closes again when you click away (whatever you clicked redraws without it; if nothing does, redraw shortly)
  document.addEventListener("focusout", (e) => {
    const el = e.target;
    if (!el.dataset || !(el.dataset.add === "task" || el.dataset.add === "fun") || el.value.trim()) return;
    if (el.dataset.add === "task") miscAdding = false; else funAdding = false;
    setTimeout(() => { if (el.isConnected && document.activeElement !== el) render(); }, 150);
  });

  /* leetcode: each problem keeps a log of every try (solo, with hints, or after seeing the answer) */
  const isLeet = (t) => /leet|neet|\blc\b|dsa|algo/i.test(t.name);
  const HOW_WORD = { todo: "to do", solution: "saw answer", hints: "with hints", solo: "solo" };
  // LeetCode Top Interview 150, in study plan order: slug|topic|difficulty|title
  const TI150 = "merge-sorted-array|arrays|E|Merge Sorted Array;remove-element|arrays|E|Remove Element;remove-duplicates-from-sorted-array|arrays|E|Remove Duplicates from Sorted Array;remove-duplicates-from-sorted-array-ii|arrays|M|Remove Duplicates from Sorted Array II;majority-element|arrays|E|Majority Element;rotate-array|arrays|M|Rotate Array;best-time-to-buy-and-sell-stock|arrays|E|Best Time to Buy and Sell Stock;best-time-to-buy-and-sell-stock-ii|arrays|M|Best Time to Buy and Sell Stock II;jump-game|arrays|M|Jump Game;jump-game-ii|arrays|M|Jump Game II;h-index|arrays|M|H-Index;insert-delete-getrandom-o1|arrays|M|Insert Delete GetRandom O(1);product-of-array-except-self|arrays|M|Product of Array Except Self;gas-station|arrays|M|Gas Station;candy|arrays|H|Candy;trapping-rain-water|arrays|H|Trapping Rain Water;roman-to-integer|arrays|E|Roman to Integer;integer-to-roman|arrays|M|Integer to Roman;length-of-last-word|arrays|E|Length of Last Word;longest-common-prefix|arrays|E|Longest Common Prefix;reverse-words-in-a-string|arrays|M|Reverse Words in a String;zigzag-conversion|arrays|M|Zigzag Conversion;find-the-index-of-the-first-occurrence-in-a-string|arrays|E|Find the Index of the First Occurrence in a String;text-justification|arrays|H|Text Justification;valid-palindrome|two pointers|E|Valid Palindrome;is-subsequence|two pointers|E|Is Subsequence;two-sum-ii-input-array-is-sorted|two pointers|M|Two Sum II - Input Array Is Sorted;container-with-most-water|two pointers|M|Container With Most Water;3sum|two pointers|M|3Sum;minimum-size-subarray-sum|sliding window|M|Minimum Size Subarray Sum;longest-substring-without-repeating-characters|sliding window|M|Longest Substring Without Repeating Characters;substring-with-concatenation-of-all-words|sliding window|H|Substring with Concatenation of All Words;minimum-window-substring|sliding window|H|Minimum Window Substring;valid-sudoku|matrix|M|Valid Sudoku;spiral-matrix|matrix|M|Spiral Matrix;rotate-image|matrix|M|Rotate Image;set-matrix-zeroes|matrix|M|Set Matrix Zeroes;game-of-life|matrix|M|Game of Life;ransom-note|hashing|E|Ransom Note;isomorphic-strings|hashing|E|Isomorphic Strings;word-pattern|hashing|E|Word Pattern;valid-anagram|hashing|E|Valid Anagram;group-anagrams|hashing|M|Group Anagrams;two-sum|hashing|E|Two Sum;happy-number|hashing|E|Happy Number;contains-duplicate-ii|hashing|E|Contains Duplicate II;longest-consecutive-sequence|hashing|M|Longest Consecutive Sequence;summary-ranges|intervals|E|Summary Ranges;merge-intervals|intervals|M|Merge Intervals;insert-interval|intervals|M|Insert Interval;minimum-number-of-arrows-to-burst-balloons|intervals|M|Minimum Number of Arrows to Burst Balloons;valid-parentheses|stack|E|Valid Parentheses;simplify-path|stack|M|Simplify Path;min-stack|stack|M|Min Stack;evaluate-reverse-polish-notation|stack|M|Evaluate Reverse Polish Notation;basic-calculator|stack|H|Basic Calculator;linked-list-cycle|linked list|E|Linked List Cycle;add-two-numbers|linked list|M|Add Two Numbers;merge-two-sorted-lists|linked list|E|Merge Two Sorted Lists;copy-list-with-random-pointer|linked list|M|Copy List with Random Pointer;reverse-linked-list-ii|linked list|M|Reverse Linked List II;reverse-nodes-in-k-group|linked list|H|Reverse Nodes in k-Group;remove-nth-node-from-end-of-list|linked list|M|Remove Nth Node From End of List;remove-duplicates-from-sorted-list-ii|linked list|M|Remove Duplicates from Sorted List II;rotate-list|linked list|M|Rotate List;partition-list|linked list|M|Partition List;lru-cache|linked list|M|LRU Cache;maximum-depth-of-binary-tree|trees|E|Maximum Depth of Binary Tree;same-tree|trees|E|Same Tree;invert-binary-tree|trees|E|Invert Binary Tree;symmetric-tree|trees|E|Symmetric Tree;construct-binary-tree-from-preorder-and-inorder-traversal|trees|M|Construct Binary Tree from Preorder and Inorder Traversal;construct-binary-tree-from-inorder-and-postorder-traversal|trees|M|Construct Binary Tree from Inorder and Postorder Traversal;populating-next-right-pointers-in-each-node-ii|trees|M|Populating Next Right Pointers in Each Node II;flatten-binary-tree-to-linked-list|trees|M|Flatten Binary Tree to Linked List;path-sum|trees|E|Path Sum;sum-root-to-leaf-numbers|trees|M|Sum Root to Leaf Numbers;binary-tree-maximum-path-sum|trees|H|Binary Tree Maximum Path Sum;binary-search-tree-iterator|trees|M|Binary Search Tree Iterator;count-complete-tree-nodes|trees|M|Count Complete Tree Nodes;lowest-common-ancestor-of-a-binary-tree|trees|M|Lowest Common Ancestor of a Binary Tree;binary-tree-right-side-view|trees|M|Binary Tree Right Side View;average-of-levels-in-binary-tree|trees|E|Average of Levels in Binary Tree;binary-tree-level-order-traversal|trees|M|Binary Tree Level Order Traversal;binary-tree-zigzag-level-order-traversal|trees|M|Binary Tree Zigzag Level Order Traversal;minimum-absolute-difference-in-bst|trees|E|Minimum Absolute Difference in BST;kth-smallest-element-in-a-bst|trees|M|Kth Smallest Element in a BST;validate-binary-search-tree|trees|M|Validate Binary Search Tree;number-of-islands|graphs|M|Number of Islands;surrounded-regions|graphs|M|Surrounded Regions;clone-graph|graphs|M|Clone Graph;evaluate-division|graphs|M|Evaluate Division;course-schedule|graphs|M|Course Schedule;course-schedule-ii|graphs|M|Course Schedule II;snakes-and-ladders|graphs|M|Snakes and Ladders;minimum-genetic-mutation|graphs|M|Minimum Genetic Mutation;word-ladder|graphs|H|Word Ladder;implement-trie-prefix-tree|trie|M|Implement Trie (Prefix Tree);design-add-and-search-words-data-structure|trie|M|Design Add and Search Words Data Structure;word-search-ii|trie|H|Word Search II;letter-combinations-of-a-phone-number|backtracking|M|Letter Combinations of a Phone Number;combinations|backtracking|M|Combinations;permutations|backtracking|M|Permutations;combination-sum|backtracking|M|Combination Sum;n-queens-ii|backtracking|H|N-Queens II;generate-parentheses|backtracking|M|Generate Parentheses;word-search|backtracking|M|Word Search;convert-sorted-array-to-binary-search-tree|divide and conquer|E|Convert Sorted Array to Binary Search Tree;sort-list|divide and conquer|M|Sort List;construct-quad-tree|divide and conquer|M|Construct Quad Tree;merge-k-sorted-lists|divide and conquer|H|Merge k Sorted Lists;maximum-subarray|dp|M|Maximum Subarray;maximum-sum-circular-subarray|dp|M|Maximum Sum Circular Subarray;search-insert-position|binary search|E|Search Insert Position;search-a-2d-matrix|binary search|M|Search a 2D Matrix;find-peak-element|binary search|M|Find Peak Element;search-in-rotated-sorted-array|binary search|M|Search in Rotated Sorted Array;find-first-and-last-position-of-element-in-sorted-array|binary search|M|Find First and Last Position of Element in Sorted Array;find-minimum-in-rotated-sorted-array|binary search|M|Find Minimum in Rotated Sorted Array;median-of-two-sorted-arrays|binary search|H|Median of Two Sorted Arrays;kth-largest-element-in-an-array|heap|M|Kth Largest Element in an Array;ipo|heap|H|IPO;find-k-pairs-with-smallest-sums|heap|M|Find K Pairs with Smallest Sums;find-median-from-data-stream|heap|H|Find Median from Data Stream;add-binary|bits|E|Add Binary;reverse-bits|bits|E|Reverse Bits;number-of-1-bits|bits|E|Number of 1 Bits;single-number|bits|E|Single Number;single-number-ii|bits|M|Single Number II;bitwise-and-of-numbers-range|bits|M|Bitwise AND of Numbers Range;palindrome-number|math|E|Palindrome Number;plus-one|math|E|Plus One;factorial-trailing-zeroes|math|M|Factorial Trailing Zeroes;sqrtx|math|E|Sqrt(x);powx-n|math|M|Pow(x, n);max-points-on-a-line|math|H|Max Points on a Line;climbing-stairs|dp|E|Climbing Stairs;house-robber|dp|M|House Robber;word-break|dp|M|Word Break;coin-change|dp|M|Coin Change;longest-increasing-subsequence|dp|M|Longest Increasing Subsequence;triangle|dp|M|Triangle;minimum-path-sum|dp|M|Minimum Path Sum;unique-paths-ii|dp|M|Unique Paths II;longest-palindromic-substring|dp|M|Longest Palindromic Substring;interleaving-string|dp|M|Interleaving String;edit-distance|dp|M|Edit Distance;best-time-to-buy-and-sell-stock-iii|dp|H|Best Time to Buy and Sell Stock III;best-time-to-buy-and-sell-stock-iv|dp|H|Best Time to Buy and Sell Stock IV;maximal-square|dp|M|Maximal Square".split(";").map((r) => { const [slug, topic, diff, title] = r.split("|"); return { slug, topic, diff, title }; });
  const lcToday = (k) => {
    const out = { solo: 0, hints: 0, solution: 0, names: [] };
    S.lc.probs.forEach((p) => p.log.forEach((e) => { if (e.on === k) { out[e.how]++; out.names.push(`${p.name} (${HOW_WORD[e.how]})`); } }));
    return out;
  };
  const lcName = (text) => {
    const m = text.match(/problems\/([a-z0-9-]+)/i);
    return m ? m[1].replace(/-/g, " ") : text;
  };
  const lcSlug = (url) => { const m = String(url || "").match(/leetcode\.com\/problems\/([a-z0-9-]+)/i); return m ? m[1].toLowerCase() : ""; };
  /**
   * Redo queue. Interview ready = solved solo on two different days.
   * After "saw answer" or "with hints" it comes back in 2 days; after the first solo, in 7 days to check it stuck.
   */
  const soloDays = (p) => new Set(p.log.filter((e) => e.how === "solo").map((e) => e.on)).size;
  const isReady = (p) => soloDays(p) >= 2;
  const lastTry = (p) => p.log.reduce((a, e) => (!a || e.on >= a.on ? e : a), null);
  function redoOn(p) {
    if (isReady(p)) return null;
    const l = lastTry(p);
    return l ? shiftKey(l.on, l.how === "solo" ? 7 : 2) : null;
  }
  const lcDue = (k) => S.lc.probs.filter((p) => { const r = redoOn(p); return r && r <= k && lastTry(p).on < k; });
  function lcState(p, k) {
    const today = p.log.find((e) => e.on === k);
    if (isReady(p)) return ["ready", "ready"];
    if (today) return [HOW_WORD[today.how], today.how];
    if (lcDue(k).includes(p)) return ["redo", "redo"];
    const l = lastTry(p);
    if (!l) return ["to do", "todo"];
    if (soloDays(p) === 1) return [`solo once, redo ${dateWord(fromKey(redoOn(p)).getTime())}`, "solo"];
    return [`${HOW_WORD[l.how]}, redo ${dateWord(fromKey(redoOn(p)).getTime())}`, l.how];
  }
  const tiUrl = (slug) => `https://leetcode.com/problems/${slug}/`;
  const TOPICS = [...new Set(["hashing", ...TI150.map((x) => x.topic), "backtracking"])];
  /** every problem in a topic: your own plus the Top Interview 150 ones you haven't touched */
  function topicProbs(topic) {
    const mine = S.lc.probs.filter((p) => p.topic === topic && !p.crusoe);
    const have = new Set(S.lc.probs.map((p) => p.slug || lcSlug(p.url)).filter(Boolean));
    const lib = TI150.filter((x) => x.topic === topic && !have.has(x.slug)).map((x) => ({ id: `ti:${x.slug}`, name: x.title.toLowerCase(), url: tiUrl(x.slug), topic, diff: x.diff, log: [], lib: true }));
    return { mine, lib };
  }
  function topicReady(topic) {
    const all = S.lc.probs.filter((p) => p.topic === topic);
    const libLeft = topicProbs(topic).lib.length;
    return { ready: all.filter(isReady).length, total: all.length + libLeft };
  }
  function lcPace() {
    const bank = S.lc.probs.filter((p) => p.crusoe);
    const ready = bank.filter(isReady).length;
    if (!S.lc.interview) return { bank: bank.length, ready, days: null, behind: false };
    const days = daysUntil(S.lc.interview);
    const span = Math.max(1, Math.round((fromKey(S.lc.interview) - fromKey(S.lc.from || todayKey())) / 864e5));
    const expected = bank.length * Math.min(1, Math.max(0, 1 - days / span));
    return { bank: bank.length, ready, days, behind: ready + 0.5 < Math.floor(expected) };
  }
  let lcAll = false, lcPick = null, lcTopicsAll = false;
  function lcUI(t) {
    const k = todayKey(), td = lcToday(k), due = lcDue(k), pace = lcPace();
    const row = (p) => {
      const [word, cls] = lcState(p, k);
      const pick = lcPick === p.id;
      const hasToday = p.log.some((e) => e.on === k);
      const choices = pick ? `<span class="lcpick">${["solo", "hints", "solution"].map((h) => `<button class="stage h-${h}" data-act="lc-log" data-pid="${p.id}" data-how="${h}">${HOW_WORD[h]}</button>`).join("")}${hasToday ? `<button class="link" data-act="lc-log" data-pid="${p.id}" data-how="clear">undo today</button>` : ""}</span>` : "";
      return `<li class="item job lcrow ${pick ? "picking" : ""}">${p.url ? `<a class="txt" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>` : `<span class="txt">${esc(p.name)}</span>`}${p.diff ? `<em class="lctag">${p.diff === "E" ? "easy" : p.diff === "M" ? "med" : "hard"}</em>` : p.topic && p.crusoe ? `<em class="lctag">${esc(p.topic)}</em>` : ""}${pick ? choices : `<button class="stage h-${cls}" data-act="lc-pick" data-pid="${p.id}" title="how did it go?">${esc(word)}</button>`}${p.lib ? "" : `<button class="x" data-act="lc-del" data-pid="${p.id}" aria-label="remove ${esc(p.name)}">${I.x}</button>`}</li>`;
    };
    const tp = topicProbs(S.lc.topic);
    const libShown = tp.lib.slice(0, lcAll ? 999 : Math.max(0, 5 - tp.mine.filter((p) => !isReady(p)).length));
    const n = td.solo + td.hints + td.solution;
    const readyAll = S.lc.probs.filter(isReady).length;
    return `<div class="lc">
      <label class="lctopic">${pace.bank ? "crusoe final round" : "interview date"} <input class="field" type="date" data-lc="interview" value="${esc(S.lc.interview || "")}" aria-label="interview date"></label>
      ${pace.days !== null ? `<p class="lcpace ${pace.behind ? "hot" : ""}">${pace.days >= 0 ? `${pace.days} days left` : "done!"}${pace.bank ? ` · crusoe bank ready ${pace.ready}/${pace.bank}` : ` · ${S.lc.probs.filter(isReady).length} interview ready`}${pace.behind ? " · behind pace" : ""}</p>` : ""}
      <div class="jobsum"><span><b>${n}</b> today</span><span><b>${td.solo}</b> solo</span><span><b>${readyAll}</b> interview ready</span></div>
      ${due.length ? `<div class="sec-h"><span>redo today</span></div><ul class="subs">${due.map(row).join("")}</ul>` : ""}
      <div class="lctopics">${TOPICS.filter((x) => lcTopicsAll || x === S.lc.topic || S.lc.probs.some((p) => p.topic === x && p.log.length)).map((x) => { const r = topicReady(x); return `<button class="upill ${S.lc.topic === x ? "on" : ""}" data-act="lc-topic" data-k="${esc(x)}">${esc(x)} <small>${r.ready}/${r.total}</small></button>`; }).join("")}<button class="link" data-act="lc-topics">${lcTopicsAll ? "fewer" : "more topics"}</button></div>
      ${pace.bank ? `<div class="sec-h"><span>crusoe bank</span></div><ul class="subs">${S.lc.probs.filter((p) => p.crusoe).map(row).join("")}</ul>` : ""}
      <div class="sec-h"><span>${esc(S.lc.topic)}</span></div>
      <ul class="subs">${[...tp.mine, ...libShown].map(row).join("")}</ul>
      ${tp.lib.length > libShown.length ? `<button class="link" data-act="lc-all">show all ${tp.mine.length + tp.lib.length} in ${esc(S.lc.topic)}</button>` : ""}
      <input class="addin" data-add="lc" data-id="${t.id}" placeholder="add a problem (name or link)" maxlength="300">
    </div>`;
  }
  /** Log today's try. Counts once per problem per day on a count track. */
  function lcLog(pid, how) {
    const k = todayKey(), t = S.tracks.find(isLeet);
    let p = S.lc.probs.find((x) => x.id === pid);
    if (!p && pid.startsWith("ti:")) {
      const x = TI150.find((y) => y.slug === pid.slice(3));
      if (!x || how === "clear") return;
      p = { id: uid(), name: x.title.toLowerCase(), url: tiUrl(x.slug), slug: x.slug, topic: x.topic, diff: x.diff, crusoe: false, how: "todo", log: [] };
      S.lc.probs.push(p);
    }
    if (!p) return;
    const wasReady = isReady(p);
    const had = p.log.some((e) => e.on === k);
    p.log = p.log.filter((e) => e.on !== k);
    if (how !== "clear") p.log.push({ on: k, how });
    const has = how !== "clear";
    p.how = (lastTry(p) || { how: "todo" }).how;
    if (t && t.unit === "count" && had !== has) setVal(k, t.id, stored(k, t.id) + (has ? 1 : -1));
    if (!wasReady && isReady(p)) toast(`${p.name} is interview ready!`);
    else if (how === "solo") toast("solo! it'll come back in a week to make sure it stuck");
    else if (has) toast("it'll come back in 2 days");
  }

  /* job finder: open roles you haven't applied to */
  const finder = { kind: "coop", data: null, loading: false, more: false, err: "" };
  async function loadFinder() {
    finder.loading = true; finder.err = "";
    try {
      const r = await fetch("api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, kind: finder.kind }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "no jobs");
      finder.data = j; finder.at = Date.now();
    } catch (e) { finder.err = e.message; }
    finder.loading = false; render();
  }
  /** "just now", "5h ago", "3d ago", "2w ago" */
  function ago(ms) {
    const m = (Date.now() - ms) / 60e3;
    if (m < 60) return "just now";
    if (m < 1440) return `${Math.floor(m / 60)}h ago`;
    if (m < 14 * 1440) return `${Math.floor(m / 1440)}d ago`;
    return `${Math.floor(m / 10080)}w ago`;
  }
  function jobPost(op, id) {
    fetch("api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, op, id }) }).catch(() => {});
  }
  /** "$30-45/hr" under a role, "pay not listed" when the posting doesn't say, nothing if not checked yet */
  function payChip(p) {
    if (p === null) return `<em class="jpay none">pay not listed</em>`;
    if (!p) return "";
    const lo = Math.round(p[0]), hi = Math.round(p[1]);
    return `<em class="jpay">${"$" + lo}${hi > lo ? `-${hi}` : ""}/hr</em>`;
  }
  function finderUI() {
    if ((!finder.data || Date.now() - finder.at > 15 * 60e3) && !finder.loading && !finder.err) loadFinder();
    const pills = [["coop", "co-op"], ["summer", "summer"], ["all", "all"]].map(([k, l]) => `<button class="upill ${finder.kind === k ? "on" : ""}" data-act="finder-kind" data-k="${k}">${l}</button>`).join("");
    let body = "";
    if (finder.err) body = `<p class="help">${esc(finder.err)}</p>`;
    else if (!finder.data) body = `<p class="help">finding openings...</p>`;
    else {
      const list = finder.data.jobs.slice(0, finder.more ? 40 : 6);
      body = list.length ? `<ul class="jobfind">${list.map((x) => `<li>
          <a class="jlink" href="${esc(x.url)}" target="_blank" rel="noopener"><b>${esc(x.company)}</b><span>${esc(x.title)}</span>${payChip(x.pay)}</a>
          <span class="jage ${Date.now() - x.posted < 864e5 ? "new" : ""}">${ago(x.posted)}</span>
          <button class="check mini" data-act="finder-applied" data-jid="${esc(x.id)}" title="applied" aria-label="mark ${esc(x.company)} applied">${I.check}</button>
          <button class="x" data-act="finder-hide" data-jid="${esc(x.id)}" title="not for me" aria-label="hide ${esc(x.company)}">${I.x}</button>
        </li>`).join("")}</ul>` : `<p class="help">you've seen everything for now</p>`;
      if (!finder.more && finder.data.jobs.length > 6) body += `<button class="link" data-act="finder-more">show more</button>`;
    }
    return `<div class="finder">
      <div class="sec-h finder-h"><span>new openings${finder.data && finder.data.fresh ? ` <small>${finder.data.fresh} today</small>` : ""}</span><span class="upills">${pills}</span></div>
      ${finder.data && finder.data.summary ? `<p class="help">${esc(finder.data.summary)}</p>` : ""}
      ${body}
    </div>`;
  }

  /* week in review */
  function weekNumbers() {
    const days = Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i - 6)));
    let focus = 0, best = null;
    days.forEach((k) => {
      S.tracks.forEach((t) => { focus += t.unit === "min" ? val(k, t.id) : ((S.focusLog[k] || {})[t.id] || 0); });
      const sc = dayScore(k);
      if (sc && (!best || sc.score > best.score)) best = { k, score: sc.score };
    });
    let slip = null;
    S.tracks.forEach((t) => {
      let got = 0, want = 0;
      days.forEach((k) => { got += val(k, t.id); want += targetFor(t, k); });
      if (want && (!slip || got / want < slip.r)) slip = { name: t.name, r: got / want };
    });
    const moods = {};
    days.forEach((k) => { const m = S.journal[k] && S.journal[k].mood && moodOf(S.journal[k].mood); if (m) moods[m.id] = (moods[m.id] || 0) + 1; });
    const topMood = Object.entries(moods).sort((a, b) => b[1] - a[1])[0];
    return { focus, best, slip, mood: topMood ? topMood[0] : null, weekKey: days[6] };
  }
  function reviewCard() {
    const w = weekNumbers();
    const note = S.reviews[w.weekKey];
    return `<div class="post review">
      <header class="phead"><span class="pdate">your week</span>${w.mood ? `<span class="minimood" title="${w.mood}">${moodFace(w.mood)}</span>` : ""}</header>
      <div class="rgrid">
        <div><b>${(w.focus / 60).toFixed(1)}h</b><span>focused</span></div>
        <div><b>${w.best && w.best.score > 0 ? DAY_NAMES[fromKey(w.best.k).getDay()] : "none"}</b><span>best day</span></div>
        <div><b>${w.slip && w.slip.r < 0.6 ? esc(w.slip.name) : "nothing"}</b><span>slipped</span></div>
      </div>
      ${note ? `<p class="rnote">${esc(note)}</p>` : `<button class="link" data-act="review-note">ask bunny for a note</button>`}
    </div>`;
  }
  async function reviewNote() {
    const w = weekNumbers();
    toast("bunny is thinking...");
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, mode: "review", context: {
        focus_hours: +(w.focus / 60).toFixed(1), best_day: w.best ? prettyDate(fromKey(w.best.k)) : null, slipped: w.slip ? { track: w.slip.name, percent: Math.round(w.slip.r * 100) } : null,
        moods: Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i - 6))).map((k) => S.journal[k] && S.journal[k].mood && moodOf(S.journal[k].mood) ? moodOf(S.journal[k].mood).id : null),
        goals: S.goals.map((g) => ({ title: g.title, percent: goalPct(g) })),
        food: foodUsed() ? (({ avgCal, days, underLimit, limit, avgWater, waterGoal }) => ({ avg_calories: avgCal, days_logged: days, days_in_limit: underLimit, limit, avg_water_cups: avgWater, water_goal: waterGoal }))(foodStats(Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i - 6))))) : null,
      } }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "no note");
      S.reviews[w.weekKey] = j.note; save(); render();
    } catch (e) { toast(e.message); }
  }

  /* morning plan from bunny */
  let planSuggest = null; // { items: [{track_id, text, milestone_id, on}], note }
  async function planDay() {
    planSuggest = { loading: true, items: [] }; render();
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, mode: "plan", context: {
        today: prettyDate(new Date()),
        tracks: activeTracks(todayKey()).map((t) => ({ id: t.id, name: t.name, open_subtasks: t.subs.filter((x) => !x.done).map((x) => x.text) })),
        goals: S.goals.map((g) => ({ title: g.title, percent: goalPct(g), deadline: g.deadline || "", track_ids: S.tracks.filter((t) => t.goalId === g.id).map((t) => t.id),
          unfinished_milestones: (g.milestones || []).filter((m) => msFrac(m) < 1).map((m) => ({ id: m.id, text: m.text })) })),
        deadlines: upcoming().map((x) => ({ text: x.text, due: prettyDate(new Date(x.due)), track: x.where })),
      } }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "no plan");
      const ids = new Set(S.tracks.map((t) => t.id));
      planSuggest = { note: j.note, items: (j.plan || []).filter((x) => ids.has(x.track_id)).map((x) => ({ ...x, on: true })) };
    } catch (e) { planSuggest = null; toast(e.message); }
    render();
  }
  function planUI() {
    if (!planSuggest) return "";
    if (planSuggest.loading) return `<div class="post plan"><p class="help">bunny is planning your day...</p></div>`;
    const name = (id) => (S.tracks.find((t) => t.id === id) || {}).name || "";
    return `<div class="post plan">
      ${planSuggest.note ? `<p class="rnote">${esc(planSuggest.note)}</p>` : ""}
      <ul class="subs">${planSuggest.items.map((x, i) => `<li class="item ${x.on ? "is-on" : ""}"><button class="check ${x.on ? "picked" : ""}" data-act="plan-toggle" data-i="${i}" aria-label="keep">${I.check}</button><span class="txt">${esc(x.text)}</span><span class="tag">${esc(name(x.track_id))}</span></li>`).join("")}</ul>
      <div class="btns end"><button class="link" data-act="plan-dismiss">not now</button><button class="pill solid" data-act="plan-accept">add to today</button></div>
    </div>`;
  }

  /* reading: current book and page */
  const isReading = (t) => /read|book/i.test(t.name);
  const bookPct = () => (S.book.total > 0 ? Math.min(1, S.book.page / S.book.total) : 0);
  function bookLine() {
    const b = S.book;
    if (!b.title) return "";
    return `<div class="nextsub bookline"><span class="ntxt">${esc(b.title)}</span>${b.total ? `<span class="more">p. ${b.page} of ${b.total}</span>` : ""}</div>`;
  }
  function bookUI() {
    const b = S.book;
    const finished = b.total > 0 && b.page >= b.total;
    return `<div class="bookbox">
      <input class="field" data-book="title" value="${esc(b.title)}" placeholder="what are you reading" maxlength="80" aria-label="book title">
      <div class="kv"><label>page <input class="numin" type="number" min="0" data-book="page" value="${b.page || ""}"> of <input class="numin" type="number" min="0" data-book="total" value="${b.total || ""}"></label></div>
      ${b.total ? `<div class="tbar"><i style="width:${bookPct() * 100}%"></i></div>` : ""}
      ${finished ? `<button class="link" data-act="book-new">finished! start a new book</button>` : ""}
      ${S.booksDone.length ? `<div class="booksdone">read this year: ${S.booksDone.filter((x) => x.on.slice(0, 4) === todayKey().slice(0, 4)).length}</div>` : ""}
    </div>`;
  }

  /* school: Canvas, Ed, Gradescope */
  const school = { status: null, msg: "", busy: false, news: [], at: 0 };
  const courseKey = (x) => String(x || "").toLowerCase().replace(/compsci/g, "cs").replace(/\bc(?=\d)/g, "").replace(/[^a-z0-9]/g, "");
  function trackForCourse(course) {
    // a renamed class (DMA shown as DATA 144) counts toward the track for its new name
    const raw = String(course || "").replace(/['’]?\d{2}$/, "").trim();
    const named = (S.courseNames || {})[raw.toLowerCase().replace(/[^a-z0-9]/g, "")];
    const c = courseKey(named || course);
    if (!c) return null;
    // only names with a course number (cs188, data140) match, so a track called "reading" never grabs a class
    return S.tracks.find((t) => [t.name, ...String(t.match || "").split(",")].map(courseKey).filter((a) => a.length >= 3 && /\d/.test(a)).some((a) => c.includes(a))) || null;
  }
  async function schoolCall(body) {
    const r = await fetch("api/school", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, ...body }) });
    const j = await r.json();
    if (j.connected) { school.status = j.connected; S.schoolOn = !!(j.connected.canvas || j.connected.ed || j.connected.gradescope || j.connected.classroom); }
    if (!r.ok) throw new Error(j.error || "couldn't reach school");
    return j;
  }
  /* Gradescope read through the Mac app's own sign-in (works with CalNet) */
  const gsText = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  function parseGradescope(p) {
    const names = {};
    const re = /<a[^>]*href="\/courses\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(p.account || ""))) { if (names[m[1]]) continue; const sn = /courseBox--shortname[^>]*>([\s\S]*?)</.exec(m[2]); names[m[1]] = gsText(sn ? sn[1] : m[2]); }
    const items = [];
    const soon = (ms) => ms && ms > Date.now() - 2 * 864e5 && ms < Date.now() + 28 * 864e5;
    (p.courses || []).forEach((c) => {
      (c.html || "").split(/<tr[^>]*role="row"/).slice(1).forEach((row) => {
        const name = /<th[^>]*class="table--primaryLink"[^>]*>([\s\S]*?)<\/th>/.exec(row);
        if (!name) return;
        const aid = /assignments\/(\d+)/.exec(name[1]) || /data-assignment-id="(\d+)"/.exec(row);
        const link = /href="(\/courses\/\d+\/assignments\/\d+[^"]*)"/.exec(name[1]);
        const dueM = /class="submissionTimeChart--dueDate"[^>]*datetime="([^"]+)"/.exec(row);
        const due = dueM ? Date.parse(dueM[1].replace(" ", "T").replace(" ", "")) : 0;
        if (!aid || !soon(due)) return;
        const status = gsText((/class="submissionStatus--text"[^>]*>([\s\S]*?)<\/div>/.exec(row) || [])[1]);
        items.push({ src: "gradescope", id: `gs-${aid[1]}`, title: gsText(name[1]), course: names[c.id] || "", due,
          url: `https://www.gradescope.com${link ? link[1] : `/courses/${c.id}`}`, done: !!status && !/no submission/i.test(status) });
      });
    });
    return items;
  }
  window.hopGsSignedIn = () => { S.gsMac = true; save(); toast("checking Gradescope..."); schoolSync(); };
  window.hopGsPages = (p) => {
    if (!p || !p.ok) {
      if (p && p.signedOut && S.gsMac) { S.gsMac = false; school.msg = "not signed in to Gradescope yet. tap sign in to Gradescope"; save(); render(); }
      return;
    }
    if (!S.gsOk || !S.gsMac) { S.gsOk = true; S.gsMac = true; toast("Gradescope connected"); }
    const gsItems = parseGradescope(p);
    const rowsSeen = (p.courses || []).reduce((n, c) => n + ((c.html || "").split(/<tr[^>]*role="row"/).length - 1), 0);
    S.gsInfo = `${(p.courses || []).length} classes, ${rowsSeen} assignments, ${gsItems.length} due soon`;
    const added = mergeSchool(gsItems);
    school.at = Date.now();
    if (added) toast(`${added} new from gradescope`);
    save(); render();
  };
  window.hopSchoolSync = () => schoolSync(true);

  /* Infinite Campus, read by the Mac app with your district sign-in */
  /** "2026-12-01T23:59:00" is local time; a bare "2026-12-01" means the end of that day. */
  function campusDue(v) {
    if (!v) return 0;
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v));
    if (!m) return Date.parse(v) || 0;
    if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(String(v))) return Date.parse(v);
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 23, m[5] ? +m[5] : 59).getTime();
  }
  /** The portal's assignment list as school items: due soon (or missing in the last 2 weeks), turned in or graded counts as done. */
  function parseCampus(list, host) {
    const now = Date.now();
    return (Array.isArray(list) ? list : []).map((a) => {
      const title = String(a.assignmentName || a.name || a.title || "").trim();
      const due = campusDue(a.dueDate || a.due || a.dueDateTime);
      const graded = [a.scorePoints, a.score, a.scorePercentage].some((v) => v !== undefined && v !== null && v !== "" && !/^m|^-$/i.test(String(v)));
      const done = !a.missing && !!(a.turnedIn || a.turnedInOnline || a.submitted || a.completed || graded);
      const course = String(a.courseName || a.sectionName || a.courseTitle || "").trim();
      const id = `ic-${a.objectSectionID || a.sectionID || ""}-${a.objectID || a.assignmentID || a.groupActivityID || title}`;
      return { src: "campus", id, title, course, due, done, missing: !!a.missing, url: host ? `https://${host}/campus/nav-wrapper/student/portal/student/today` : "" };
    }).filter((x) => x.title && x.due && (x.missing ? x.due > now - 14 * 864e5 : x.due > now - 2 * 864e5) && x.due < now + 28 * 864e5);
  }
  window.hopIcSignedIn = (ok) => {
    if (!ok) { toast("Infinite Campus sign-in didn't finish"); render(); return; }
    S.icOk = true; save(); toast("checking Infinite Campus...");
    if (mac) mac.postMessage({ icFetch: true });
    render();
  };
  window.hopIcData = (p) => {
    if (!p || !p.ok) {
      if (p && p.signedOut && S.icOk) { S.icOk = false; S.icInfo = ""; toast("Infinite Campus signed you out. sign in again in me"); save(); render(); }
      return;
    }
    const items = parseCampus(p.items, p.host);
    S.icInfo = `${(p.items || []).length} assignments, ${items.filter((x) => !x.done).length} due soon`;
    const added = mergeSchool(items);
    if (added) toast(`${added} new from Infinite Campus`);
    save(); render();
  };
  /** After signing in to Google in the browser: pick up the connection and pull assignments. */
  async function gcCheck(loud) {
    if (!(school.status && school.status.classroomWaiting)) return;
    try {
      const j = await schoolCall({ op: "status" });
      if (j.connected.classroom) { toast("Google Classroom connected"); schoolSync(); }
      else if (loud) toast(j.connected.classroomWaiting ? "not finished yet. sign in in your browser first" : "that sign-in expired. tap connect again");
      render();
    } catch (e) { if (loud) toast(e.message); }
  }
  window.addEventListener("focus", () => gcCheck(false));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) gcCheck(false); });

  async function schoolSync(quiet) {
    if (mac) mac.postMessage({ gsFetch: true }); // uses your Gradescope sign-in if there is one
    if (mac && S.icOk) mac.postMessage({ icFetch: true });
    if (!S.schoolOn) { school.at = Date.now(); return; }
    if (school.busy) return;
    school.busy = true; if (!quiet) render();
    try {
      const courses = S.tracks.filter((t) => /\d/.test(`${t.name} ${t.match || ""}`)).map((t) => ({ id: t.id, codes: [t.name, ...String(t.match || "").split(",")].map((x) => x.trim()).filter(Boolean), site: t.site || "" }));
      const j = await schoolCall({ op: "pull", courses });
      mergeExams(j.exams || []);
      school.news = j.news || [];
      school.at = Date.now();
      const errs = Object.entries(j.errors || {}).map(([k, v]) => `${k}: ${v}`);
      school.msg = errs.join(" · ");
      const added = mergeSchool(j.items || []) + mergeEvents(j.events || []);
      if (added && !quiet) toast(`${added} new from school`);
      save();
    } catch (e) { school.msg = e.message; }
    school.busy = false; render();
  }
  /** Due dates become subtasks under the matching course; a submission checks it off. */
  /** The calendar day a deadline belongs to: something due at exactly 12:00am counts for the night before. */
  const dueKey = (ms) => { const d = new Date(ms); return d.getHours() === 0 && d.getMinutes() === 0 ? dkey(new Date(ms - 60e3)) : dkey(d); };
  /** Every subtask and misc to-do that came from school, with where it lives. */
  /** class work sitting in misc moves under its class once a track matches (like DMA, renamed DATA 144) */
  function rehomeClassWork() {
    let moved = 0;
    Object.values(S.plan).forEach((p) => {
      p.tasks = (p.tasks || []).filter((x) => {
        const t = x.course && trackForCourse(x.course);
        if (!t) return true;
        if (!t.subs.some((y) => y.id === x.id)) { const y = { ...x }; delete y.course; t.subs.push(y); }
        moved++;
        return false;
      });
    });
    return moved;
  }
  function schoolHoldings() {
    const out = [];
    S.tracks.forEach((t) => t.subs.forEach((x) => { if (x.ext) out.push({ x, t }); }));
    Object.entries(S.plan).forEach(([k, p]) => (p.tasks || []).forEach((x) => { if (x.ext) out.push({ x, day: k }); }));
    return out;
  }
  /**
   * School work in, without ever losing a deadline:
   * the same assignment from Canvas and Gradescope merges into one, but two assignments that
   * share a name (a weekly "Lab") stay separate because their due dates differ. Extensions and
   * submissions update what's already there.
   */
  function mergeSchool(items) {
    const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
    const practice = /^\[ungraded\]|practice version/i;
    items = items.filter((it) => !practice.test(it.title) && it.due);
    rehomeClassWork();
    S.tracks.forEach((t) => { t.subs = t.subs.filter((x) => !(x.ext && !x.done && practice.test(x.text))); });
    // group copies of one assignment: same class, same name, due within a day of each other
    const groups = [];
    items.forEach((it) => {
      const t = trackForCourse(it.course);
      const home = t ? t.id : `misc:${norm(it.course)}`;
      const ids = [`${it.src}:${it.id}`];
      const g = groups.find((x) => x.home === home && norm(x.title) === norm(it.title) && Math.abs(x.due - it.due) < 864e5);
      if (g) { g.ids.push(...ids); g.done = g.done || !!it.done; if (it.src === "gradescope") { g.url = it.url || g.url; g.due = it.due; } }
      else groups.push({ home, t, title: it.title, due: it.due, url: it.url, done: !!it.done, ids, course: it.course, missing: !!it.missing });
    });
    const held = schoolHoldings();
    let added = 0;
    groups.forEach((g) => {
      const key = `${g.home}:${norm(g.title)}:${dueKey(g.due)}`;
      const legacy = g.t ? `${g.t.id}:${norm(g.title)}` : `misc:${norm(g.course)}:${norm(g.title)}`;
      // already have it? match by source id first, then by name and date, then older imports by name
      let h = held.find(({ x }) => (x.srcIds || []).some((id) => g.ids.includes(id)))
        || held.find(({ x }) => x.ext === key)
        || held.find(({ x }) => x.ext === legacy && !x.srcIds && (!x.due || Math.abs(x.due - g.due) < 2 * 864e5));
      if (h) {
        const x = h.x;
        x.srcIds = [...new Set([...(x.srcIds || []), ...g.ids])];
        x.ext = key;
        if (g.url) x.url = g.url;
        if (!x.dueSet && x.due !== g.due) {
          // a new due date from school (like an extension): follow it, and move a misc to-do to its new day
          const earlier = x.due && g.due < x.due;
          x.due = g.due;
          if (earlier) { x.headsUp = false; x.snooze = null; }
          if (h.day && !x.planOn && h.day !== dueKey(g.due) && dueKey(g.due) >= todayKey()) {
            dayPlan(h.day).tasks = dayPlan(h.day).tasks.filter((y) => y.id !== x.id);
            dayPlan(dueKey(g.due)).tasks.push(x);
          }
        }
        if (g.done && !x.done) { x.done = true; x.doneOn = todayKey(); }
        return;
      }
      if (g.ids.some((id) => S.imported[id]) || S.imported[key] || g.done) return; // you removed it before, or it's already submitted
      if (g.due < Date.now() - 2 * 864e5 && !g.missing) return; // missing work (Infinite Campus) is still owed, so it comes in
      g.ids.forEach((id) => { S.imported[id] = 1; });
      S.imported[key] = 1;
      const dk = dueKey(g.due);
      const item = { id: uid(), text: g.title, due: g.due, src: "", done: false, doneOn: null, ext: key, srcIds: g.ids, url: g.url, fresh: true };
      if (g.t) {
        // make sure the class shows up on the due day, even if it's normally off that day
        if (dk >= todayKey() && targetFor(g.t, dk) <= 0) { dayPlan(dk).targets[g.t.id] = g.t.target; item.addedDay = dk; }
        g.t.subs.push(item);
      } else {
        item.course = shortCourse(g.course);
        dayPlan(dk < todayKey() ? todayKey() : dk).tasks.push(item);
      }
      added++;
    });
    return added;
  }
  /** Finals from Berkeley's class pages and midterms from class websites become reminders a week early. */
  function mergeExams(list) {
    list.forEach((e) => {
      const t = S.tracks.find((x) => x.id === e.track);
      if (!t) return;
      const key = `exam:${t.id}:${String(e.title).toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      const on = dkey(new Date(e.due));
      const text = `${t.name} ${e.title}${e.time ? `, ${e.time}` : ""}`;
      const have = S.reminders.find((r) => r.ext === key || (r.exam && r.text.startsWith(`${t.name} ${e.title}`)));
      if (have) { if (have.on !== on) { have.on = on; have.seen = false; } have.text = text; have.ext = key; return; }
      if (S.imported[key]) return;
      S.imported[key] = 1;
      S.reminders.push({ id: uid(), text, on, early: /final/i.test(e.title) ? 10 : 7, done: false, src: "", exam: true, ext: key });
    });
  }
  /** Big dates from Canvas (registration, exams, drop deadlines) become early reminders. */
  function mergeEvents(events) {
    let n = 0;
    events.forEach((e) => {
      const key = `ev:${e.id}`;
      const have = S.reminders.find((r) => r.ext === key);
      if (have) { const on = dkey(new Date(e.due)); if (have.on !== on) { have.on = on; have.seen = false; } return; }
      if (S.imported[key] || !IMPORTANT.test(e.title)) return;
      S.imported[key] = 1;
      S.reminders.push({ id: uid(), text: e.title, on: dkey(new Date(e.due)), early: earlyFor(e.title), done: false, src: e.course || "", ext: key });
      n++;
    });
    return n;
  }
  /* class labels on to-dos ("DMA'26" from Canvas): tap one to give it a better name, used everywhere */
  const courseRaw = (c) => String(c || "").replace(/['’]?\d{2}$/, "").trim();
  const labelKey = (c) => courseRaw(c).toLowerCase().replace(/[^a-z0-9]/g, "");
  const courseLabel = (c) => (S.courseNames || {})[labelKey(c)] || courseRaw(c);
  let renamingCourse = null;
  function finishCourse(el, keep) {
    if (renamingCourse === null) return;
    const k = el.dataset.course, v = el.value.trim();
    renamingCourse = null;
    if (keep) {
      S.courseNames = S.courseNames || {};
      if (v && v !== courseRaw(k)) S.courseNames[k] = v.slice(0, 24); else delete S.courseNames[k];
      rehomeClassWork();
      save();
    }
    render();
  }
  document.addEventListener("focusout", (e) => { const el = e.target; if (el.dataset && el.dataset.course) finishCourse(el, true); });
  const shortCourse = (c) => String(c || "").replace(/\s+(LEC|DIS|LAB|SEM)\b.*$/i, "").replace(/\s+(FA|SP|SU)\d{2}$/i, "").replace(/\s+(Fall|Spring|Summer)\s+\d{4}$/i, "").trim();
  /* finals: practice exams per class, plus how much the class actually got this week */
  const isCourse = (t) => t.unit === "min" && /\d/.test(`${t.name} ${t.match || ""}`);
  const weekMin = (t, k = todayKey()) => Array.from({ length: 7 }, (_, i) => val(shiftKey(k, -i), t.id)).reduce((a, b) => a + b, 0);
  const finalFor = (t) => S.reminders.filter((r) => r.exam && /final/i.test(r.text) && r.text.toLowerCase().startsWith(t.name.toLowerCase()) && r.on && daysUntil(r.on) >= 0).sort((a, b) => (a.on < b.on ? -1 : 1))[0];
  const examsOf = (t) => (S.exams[t.id] = S.exams[t.id] || []);
  function examsUI(t) {
    const list = examsOf(t), fin = finalFor(t);
    const done = list.filter((x) => x.doneOn).length;
    return `<div class="exams">
      <div class="sec-h"><span>practice exams${list.length ? ` <small>${done}/${list.length} done</small>` : ""}</span><small>${fmtMin(weekMin(t))} this week${fin ? ` · final in ${daysUntil(fin.on)}d` : ""}</small></div>
      ${list.length ? `<ul class="subs">${list.map((x) => `<li class="item ${x.doneOn ? "done" : ""}"><button class="check mini" data-act="ex-check" data-id="${t.id}" data-eid="${x.id}" aria-label="finished ${esc(x.name)}">${I.check}</button><span class="txt">${esc(x.name)}</span>${x.doneOn ? `<input class="numin exscore" data-ex="score" data-id="${t.id}" data-eid="${x.id}" value="${esc(x.score || "")}" placeholder="score" maxlength="12" aria-label="score for ${esc(x.name)}">` : ""}<button class="x" data-act="ex-del" data-id="${t.id}" data-eid="${x.id}" aria-label="remove ${esc(x.name)}">${I.x}</button></li>`).join("")}</ul>` : ""}
      <input class="addin" data-add="ex" data-id="${t.id}" placeholder="add a practice exam (like fa24 final)" maxlength="80">
    </div>`;
  }
  function edNewsUI(t) {
    const list = school.news.filter((n) => trackForCourse(n.course) === t).slice(0, 3);
    if (!list.length) return "";
    return `<div class="ednews"><span class="sec-h">ed announcements</span>${list.map((n) => `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a>`).join("")}</div>`;
  }
  let gsPw = false;
  function schoolUI() {
    if (!school.status && !school.busy) { school.busy = true; schoolCall({ op: "status" }).catch(() => {}).finally(() => { school.busy = false; render(); }); }
    const st = school.status || {};
    const row = (name, on, form) => `<div class="srow"><b>${name}</b>${on ? `<span class="ok">connected${typeof on === "string" ? ` as ${esc(on)}` : ""}</span><button class="link" data-act="school-off" data-s="${name}">disconnect</button>` : form}</div>`;
    const gcRow = st.classroomReady || st.classroom ? row("google classroom", st.classroom, st.classroomWaiting
      ? `<p class="help">finish signing in to Google in your browser, then come back</p><button class="link" data-act="gc-check">I'm done</button>`
      : `<button class="pill solid gsbtn" data-act="gc-connect">connect Google Classroom</button><p class="help">signs in with Google in your browser. your assignments and due dates come in on their own</p>`) : "";
    const icRow = row("infinite campus", S.icOk ? "your district login" : "", mac
      ? `<input class="field" type="url" data-ic="url" value="${esc(S.icUrl || "")}" placeholder="the link you use to sign in" aria-label="Infinite Campus sign-in link"><button class="pill solid gsbtn" data-act="ic-login">sign in to Infinite Campus</button><p class="help">opens your district's page in a window, so school logins work too</p>`
      : `<p class="help">to connect Infinite Campus, use the Mac app</p>`);
    return `<div class="panelbox school">
      <span class="t">school</span>
      ${gcRow}
      ${icRow}
      ${S.icOk && S.icInfo ? `<p class="help">infinite campus: ${esc(S.icInfo)}</p>` : ""}
      ${row("canvas", st.canvas, `<input class="field" type="url" data-school="canvas" placeholder="calendar feed link" aria-label="Canvas calendar feed link"><p class="help">bCourses, calendar, then "calendar feed" at the bottom right</p>`)}
      ${row("ed", st.ed, `<input class="field" type="password" data-school="ed" placeholder="API token" aria-label="Ed API token" autocomplete="off"><p class="help">edstem.org, settings, API tokens, then create one</p>`)}
      ${row("gradescope", st.gradescope || (S.gsMac && mac ? "your school login" : ""), `${mac ? `<button class="pill solid gsbtn" data-act="gs-login">sign in to Gradescope</button><p class="help">opens Gradescope in a window, so CalNet works too</p>` : `<p class="help">to sign in with CalNet, do it from the Mac app</p>`}
        ${mac && !gsPw ? `<button class="link" data-act="gs-pw">or use a Gradescope password</button>` : `<input class="field" type="email" data-school="gsEmail" placeholder="email" aria-label="Gradescope email" autocomplete="off"><input class="field" type="password" data-school="gsPassword" placeholder="password" aria-label="Gradescope password" autocomplete="off"><p class="help">kept encrypted, only unlockable with your sync key</p>`}`)}
      <div class="btns">${!(st.canvas && st.ed && st.gradescope) ? `<button class="pill solid" data-act="school-connect">${school.busy ? "checking..." : "connect"}</button>` : ""}${S.schoolOn ? `<button class="pill" data-act="school-sync">${school.busy ? "syncing..." : "sync now"}</button>` : ""}</div>
      ${school.msg ? `<p class="help">${esc(school.msg)}</p>` : ""}
      ${S.gsMac && S.gsInfo ? `<p class="help">gradescope: ${esc(S.gsInfo)}</p>` : ""}
    </div>`;
  }

  /* end of day wrap */
  let wrapOpen = false;
  // staying up past midnight still counts as the day you were living: before 5am the wrap is about yesterday
  const lateNight = () => new Date().getHours() < 5;
  const wrapDay = () => (lateNight() ? shiftKey(todayKey(), -1) : todayKey());
  const focusOn = (k) => S.tracks.reduce((n, t) => n + (t.unit === "min" ? val(k, t.id) : ((S.focusLog[k] || {})[t.id] || 0)), 0);
  /**
   * The honest part: how much time went in, and what came out of it.
   * Output points: a subtask 1, a misc to-do 0.5, a leetcode problem 1 solo / 0.75 with hints / 0.4 after the answer,
   * each tap on another count track (like job apps) 0.5.
   */
  function wrapFacts(k) {
    const ts = activeTracks(k);
    const hit = ts.filter((t) => ratio(t, k) >= 1).map((t) => t.name);
    const short = ts.filter((t) => ratio(t, k) < 1).map((t) => t.name);
    const subs = [];
    S.tracks.forEach((t) => t.subs.forEach((x) => { if (x.done && x.doneOn === k) subs.push(x.text); }));
    const todos = peekPlan(k).tasks.filter((x) => x.done).map((x) => x.text);
    const carry = peekPlan(k).tasks.filter((x) => !x.done && !x.due).map((x) => x.text);
    const focus = focusOn(k);
    const planned = ts.filter((t) => t.unit === "min").reduce((n, t) => n + targetFor(t, k), 0);
    const prev = Array.from({ length: 7 }, (_, i) => focusOn(shiftKey(k, -1 - i)));
    const avg = prev.reduce((a, b) => a + b, 0) / 7;
    const lc = lcToday(k);
    const counts = S.tracks.filter((t) => t.unit === "count" && !isLeet(t)).reduce((n, t) => n + stored(k, t.id), 0);
    // problems counted with + but not logged in the list still count, like "with hints"
    const lt = S.tracks.find(isLeet);
    const lcExtra = lt ? Math.max(0, Math.floor(stored(k, lt.id)) - (lc.solo + lc.hints + lc.solution)) : 0;
    // a finished practice exam is the best finals output there is
    const exams = [];
    S.tracks.forEach((t) => (S.exams[t.id] || []).forEach((x) => { if (x.doneOn === k) exams.push(`${t.name} ${x.name} (practice exam${x.score ? `, ${x.score}` : ""})`); }));
    const points = exams.length * 2 + subs.length + todos.length * 0.5 + lc.solo + (lc.hints + lcExtra) * 0.75 + lc.solution * 0.4 + counts * 0.5;
    const things = exams.length + subs.length + todos.length + lc.solo + lc.hints + lc.solution + lcExtra + Math.floor(counts);
    const perHour = focus > 0 ? points / (focus / 60) : 0;
    const want = planned || 120;
    let verdict;
    if (focus < 20 && points < 1) verdict = ["barely started", "low"];
    else if (focus < want * 0.5) verdict = points >= 3 ? ["short but efficient", "ok"] : ["not enough focus", "low"];
    else if (perHour < 0.5) verdict = ["long, not much to show", "low"];
    else if (focus >= want * 0.8) verdict = ["solid day", "good"];
    else verdict = ["okay day", "ok"];
    return { hit, short, subs, todos, carry, focus, planned, avg, lc, counts, points, things, perHour, verdict, exams };
  }
  /** What you wrote that day: mood, title and reflection, trimmed. null if nothing. */
  function journalFor(k, max) {
    const e = S.journal[k];
    if (!e) return null;
    const m = e.mood && moodOf(e.mood);
    const text = String(e.text || "").trim();
    if (!m && !text && !e.title) return null;
    return { mood: m ? m.id : null, title: e.title || "", reflection: text.length > max ? text.slice(0, max) + "..." : text };
  }
  const journalSig = (k) => { const j = journalFor(k, 1e5); return j ? `${j.mood}|${j.title}|${j.reflection.length}|${j.reflection.slice(-40)}` : ""; };
  const nextFinal = () => S.reminders.filter((r) => r.exam && /final/i.test(r.text) && r.on && daysUntil(r.on) >= 0).sort((a, b) => (a.on < b.on ? -1 : 1))[0];
  let wrapAsked = "";
  function wrapUI() {
    const k = wrapDay(), h = new Date().getHours();
    if (!(wrapOpen || ((h >= 21 || h < 5) && S.wrapShut !== k))) return "";
    // a note saved cut off mid-thought (ending on "that:") gets asked again
    const f = wrapFacts(k), note = /[:;,]$/.test(String(S.wraps[k] || "").trim()) ? null : S.wraps[k];
    const done = [...f.exams, ...f.subs, ...f.todos, ...f.lc.names];
    const vs = f.avg >= 10 ? Math.round((f.focus / f.avg - 1) * 100) : null;
    if (!note && wrapAsked !== k && cloud.key) { wrapAsked = k; setTimeout(wrapNote, 0); }
    return `<div class="post wrap">
      <header class="phead"><span class="pdate">${lateNight() ? "yesterday" : "today"}, honestly</span><span class="verdict v-${f.verdict[1]}">${f.verdict[0]}</span></header>
      <div class="rgrid">
        <div><b>${fmtMin(f.focus)}</b><span>${f.planned ? `of ${fmtMin(f.planned)} planned` : "worked"}</span></div>
        <div><b>${f.things}</b><span>things done</span></div>
        <div><b>${vs === null ? "-" : `${vs > 0 ? "+" : ""}${vs}%`}</b><span>vs your week</span></div>
      </div>
      ${done.length ? `<ul class="wlist">${done.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${f.carry.length ? `<p class="wcarry">moving to tomorrow: ${f.carry.map(esc).join(", ")}</p>` : ""}
      ${note ? `<p class="rnote">${esc(note)}</p>` : `<button class="link" data-act="wrap-note">ask bunny how today went</button>`}
      ${note && (S.wrapJn || {})[k] !== journalSig(k) ? `<button class="link" data-act="wrap-note">you wrote in your journal since. ask bunny again</button>` : ""}
      <div class="btns end"><button class="pill solid" data-act="wrap-close">goodnight</button></div>
    </div>`;
  }
  async function wrapNote() {
    const k = wrapDay(), f = wrapFacts(k), fin = nextFinal();
    const bank = S.lc.probs.filter((p) => p.crusoe);
    toast("bunny is looking at your day...");
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, mode: "wrap", context: {
        minutes_worked: Math.round(f.focus), minutes_planned: Math.round(f.planned), avg_minutes_last_7_days: Math.round(f.avg),
        minutes_by_track: Object.fromEntries(S.tracks.map((t) => [t.name, Math.round(t.unit === "min" ? val(k, t.id) : ((S.focusLog[k] || {})[t.id] || 0))]).filter((x) => x[1] > 0)),
        verdict: f.verdict[0], output_points: Math.round(f.points * 10) / 10, output_per_hour: Math.round(f.perHour * 100) / 100,
        tracks_hit: f.hit, tracks_short: f.short, subtasks_done: f.subs, todos_done: f.todos, carrying_over: f.carry,
        leetcode_today: f.lc.names, leetcode_topic: S.lc.topic,
        crusoe_bank: bank.map((p) => `${p.name} [${p.topic}]: ${lcState(p, k)[0]}`),
        practice_exams_today: f.exams,
        interview: (() => { const pc = lcPace(); return pc.days === null ? null : { days_left: pc.days, crusoe_bank_ready: `${pc.ready}/${pc.bank}`, behind_pace: pc.behind }; })(),
        interview_ready_total: S.lc.probs.filter(isReady).length,
        topic_readiness: Object.fromEntries(TOPICS.map((x) => { const r = topicReady(x); return [x, `${r.ready}/${r.total} ready`]; })),
        redo_due_tomorrow: lcDue(shiftKey(k, 1)).map((p) => p.name),
        classes: S.tracks.filter(isCourse).map((t) => { const fin = finalFor(t), ex = S.exams[t.id] || []; return { name: t.name, minutes_last_7_days: Math.round(weekMin(t, k)), final_in_days: fin ? daysUntil(fin.on) : null, practice_exams: `${ex.filter((x) => x.doneOn).length}/${ex.length} done`, scores: ex.filter((x) => x.score).map((x) => `${x.name}: ${x.score}`) }; }),
        days_to_final: fin ? { exam: fin.text, days: daysUntil(fin.on) } : null,
        journal_today: journalFor(k, 3000),
        fun: S.show.fun && S.fun.items.length ? {
          today: S.fun.items.filter((h) => funDid(k, h.id)).map((h) => h.name),
          hobbies: S.fun.items.map((h) => {
            const last7 = Array.from({ length: 7 }, (_, i) => shiftKey(k, -i));
            return { name: h.name, ...(h.note ? { working_on: h.note } : {}), days_last_7: last7.filter((d) => funDid(d, h.id)).length,
              ...(funKind(h) !== "times" ? { amount_last_7: funFmt(h, last7.reduce((t, d) => t + funAmt(d, h.id), 0)), today: funFmt(h, funAmt(k, h.id)) } : {}),
              ...(funGoal(h) ? { goal: `${funFmt(h, funGoal(h))} a ${funPer(h)}` } : {}), days_since: funLast(h.id, k) };
          }),
        } : null,
        food: foodUsed() ? {
          calories: calsOn(k), limit: Number(S.food.limit) || null, water_cups: peekFood(k).water, water_goal: Number(S.food.water) || 8,
          meals: peekFood(k).items.map((x) => `${x.name}${x.cal ? ` (${x.cal})` : ""}`),
          last_7_days: (({ avgCal, days, underLimit, avgWater }) => ({ avg_calories: avgCal, days_logged: days, days_in_limit: underLimit, avg_water_cups: avgWater }))(foodStats(Array.from({ length: 7 }, (_, i) => shiftKey(k, -1 - i)))),
        } : null,
        recent_days: Array.from({ length: 6 }, (_, i) => {
          const d = shiftKey(k, -1 - i), pf = wrapFacts(d), jn = journalFor(d, 500);
          return { day: dayWord(d), minutes: Math.round(pf.focus), things_done: pf.things, verdict: pf.verdict[0], ...(jn ? { journal: jn } : {}),
            ...(foodUsed() ? { calories: calsOn(d) || null, water_cups: S.food.since && d >= S.food.since ? peekFood(d).water || 0 : null } : {}) };
        }),
      } }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "no note");
      S.wraps[k] = j.note; S.wrapJn = { [k]: journalSig(k) }; save(); render();
    } catch (e) { toast(e.message); }
  }
  function moveToTomorrow() {
    const k = wrapDay(), p = S.plan[k];
    if (!p) return 0;
    // only plain to-dos move; anything with a deadline stays where it is
    const left = (p.tasks || []).filter((x) => !x.done && !x.due);
    if (!left.length) return 0;
    p.tasks = p.tasks.filter((x) => x.done || x.due);
    left.forEach((x) => dayPlan(shiftKey(k, 1)).tasks.push(x));
    return left.length;
  }

  /* reminders: new school work, missed things, classes that are off today, big dates early */
  const BIG = /project|presentation|final|paper|essay|report|proposal|milestone|midterm/i;
  const IMPORTANT = /regist|enroll|add.?drop|drop deadline|withdraw|exam|midterm|final|tuition|fafsa|financial aid|housing|deadline/i;
  const earlyFor = (text) => (/regist|enroll|tuition|fafsa|financial aid|housing/i.test(text) ? 14 : /exam|midterm|final/i.test(text) ? 7 : 3);
  let remAll = false, remAdding = false;
  const startOfToday = () => fromKey(todayKey()).getTime();
  const daysUntil = (k) => Math.round((fromKey(k) - fromKey(todayKey())) / 864e5);
  const whenWord = (n) => { const ms = addDays(fromKey(todayKey()), n).getTime(); return n < 0 ? `was due ${dateWord(ms)}` : n > 7 ? `${dateWord(ms)}, in ${n} days` : dateWord(ms); };
  function subOwner(sid) {
    for (const t of S.tracks) { const x = t.subs.find((y) => y.id === sid); if (x) return { t, x }; }
    for (const [k, p] of Object.entries(S.plan)) { const x = (p.tasks || []).find((y) => y.id === sid); if (x) return { day: k, x }; }
    return null;
  }
  /** Put a school item on a day you choose: its class shows up that day with it. */
  function planSub(sid, day, quiet) {
    const o = subOwner(sid);
    if (!o) return;
    if (o.x.due && day > dueKey(o.x.due)) { day = dueKey(o.x.due); if (!quiet) toast("that's after it's due, so it's on the due day"); }
    o.x.fresh = false; o.x.planOn = day;
    if (o.t) { if (targetFor(o.t, day) <= 0) dayPlan(day).targets[o.t.id] = o.t.target; }
    else if (o.day !== day) { dayPlan(o.day).tasks = dayPlan(o.day).tasks.filter((y) => y.id !== o.x.id); dayPlan(day).tasks.push(o.x); }
    if (quiet) return;
    const stays = o.x.due && day > todayKey() && o.x.due - Date.now() < 864e5;
    toast(stays ? `planned for ${dateWord(fromKey(day).getTime())}, but it stays on today since it's due so soon` : `planned for ${dateWord(fromKey(day).getTime())}`);
    save(); render();
  }
  function reminderRows() {
    const tk = todayKey(), sod = startOfToday(), active = new Set(activeTracks(tk).map((t) => t.id));
    const rows = [];
    S.reminders.filter((r) => { const n = daysUntil(r.on); return !r.done && n >= 0 && n <= (r.early || 3) && (!r.seen || n <= 1); })
      .sort((a, b) => (a.on < b.on ? -1 : 1)).forEach((r) => {
        rows.push({ kind: "pin", id: r.id, text: r.text, tag: r.src || "", when: whenWord(daysUntil(r.on)), hot: daysUntil(r.on) <= 1, last: daysUntil(r.on) <= 1 });
      });
    S.tracks.forEach((t) => t.subs.forEach((x) => {
      if (x.done) return;
      const dk = x.due ? dueKey(x.due) : "";
      const n = dk ? daysUntil(dk) : null;
      const big = BIG.test(x.text);
      const when = x.due ? `${x.due < Date.now() ? "was due" : "due"} ${dateWord(x.due)}${timeWord(x.due)}` : "";
      if (x.fresh) rows.push({ kind: "new", id: x.id, text: x.text, tag: t.name, when, due: x.due, n, hot: n !== null && n <= 1 });
      else if (x.due && x.due < Date.now()) rows.push({ kind: "missed", id: x.id, text: x.text, tag: t.name, when, hot: true });
      else if (x.due && x.due - Date.now() < 864e5) rows.push({ kind: "due", id: x.id, text: x.text, tag: t.name, when, hot: true, url: x.url });
      else if (n !== null && n >= 0 && n <= (big ? 3 : 1) && x.snooze !== tk && !x.headsUp && !(x.planOn && x.planOn <= tk)) rows.push({ kind: "soon", id: x.id, text: x.text, tag: t.name, when, due: x.due, n, hot: n <= 1 });
      else if (n !== null && n >= 0 && n <= 2 && !active.has(t.id) && x.snooze !== tk) rows.push({ kind: "off", id: x.id, text: x.text, tag: t.name, when, hot: n === 0 });
    }));
    Object.entries(S.plan).forEach(([k, p]) => (p.tasks || []).forEach((x) => {
      if (x.done) return;
      if (!x.fresh) {
        // misc to-dos with a deadline get the same no-miss rules
        if (!x.due) return;
        const w = `${x.due < Date.now() ? "was due" : "due"} ${dateWord(x.due)}${timeWord(x.due)}`;
        if (x.due < Date.now()) rows.push({ kind: "missed", id: x.id, text: x.text, tag: x.course || "", when: w, hot: true });
        else if (x.due - Date.now() < 864e5) rows.push({ kind: "due", id: x.id, text: x.text, tag: x.course || "", when: w, hot: true, url: x.url });
        return;
      }
      const n = daysUntil(k);
      rows.push({ kind: "new", id: x.id, text: x.text, tag: x.course || "", when: x.due ? `due ${dateWord(x.due)}${timeWord(x.due)}` : whenWord(n), due: x.due || fromKey(k).getTime(), n, hot: n <= 1 });
    }));
    const order = { missed: 0, due: 1, pin: 2, soon: 3, off: 4, new: 5 };
    return rows.sort((a, b) => order[a.kind] - order[b.kind]);
  }
  function remindersUI() {
    const rows = reminderRows();
    const stale = S.schoolOn && school.at && Date.now() - school.at > 30 * 60e3;
    if (school.msg || stale) rows.unshift({ kind: "sync", id: "sync", text: school.msg || "school hasn't synced in a while, so new deadlines might be missing", tag: "", when: "", hot: true });
    if (!rows.length && !remAdding) return `<div class="remhead quiet"><button class="link" data-act="rem-add">+ reminder</button></div>`;
    const btn = (act, id, label, solid) => `<button class="rbtn ${solid ? "solid" : ""}" data-act="${act}" data-sid="${id}">${label}</button>`;
    // start a few days early for big things, a day early for the rest
    const startDay = (r) => { if (!r.due || r.n === null || r.n < 2) return null; const back = BIG.test(r.text) ? 3 : 1; return shiftKey(dkey(new Date(r.due)), -Math.min(back, r.n - 1)); };
    const pick = (r) => `<button class="rbtn" data-act="rem-pick" data-sid="${r.id}">pick a day</button>`;
    const actions = (r) => r.kind === "sync" ? `<button class="rbtn solid" data-act="school-sync">try again</button><button class="rbtn" data-tab="me">settings</button>`
      : r.kind === "pin" ? (r.last ? "" : btn("pin-done", r.id, "got it", true))
      : r.kind === "new" ? btn("rem-today", r.id, "today", true)
        + (startDay(r) ? `<button class="rbtn" data-act="rem-plan" data-sid="${r.id}" data-day="${startDay(r)}">start ${dateWord(fromKey(startDay(r)).getTime())}</button>` : "")
        + (r.n > 0 ? btn("rem-keep", r.id, `on ${dateWord(r.due)}`) : "") + pick(r) + btn("rem-skip", r.id, "skip")
      : r.kind === "due" ? btn("rem-done", r.id, "done", true) + (r.url ? `<a class="rbtn" href="${esc(r.url)}" target="_blank" rel="noopener">open</a>` : "")
      : r.kind === "soon" ? btn("rem-today", r.id, "work on it today", true) + pick(r) + btn("rem-ok", r.id, "got it")
      : r.kind === "missed" ? btn("rem-done", r.id, "did it", true) + btn("rem-skip", r.id, "won't do it")
      : btn("rem-today", r.id, "add to today", true) + btn("rem-later", r.id, "not now");
    const label = { sync: "school sync", pin: "coming up", missed: "missed", off: "not on today", new: "new from school", soon: "heads up", due: "due soon" };
    const shown = remAll ? rows : rows.slice(0, 5);
    return `<div class="reminders">
      <div class="remhead"><span class="sec-h">reminders</span><button class="link" data-act="rem-add">+ reminder</button></div>
      ${remAdding ? `<div class="remadd"><input class="field" data-rem="text" placeholder="what to remember" maxlength="120"><input class="field" type="date" data-rem="on" value="${shiftKey(todayKey(), 7)}" aria-label="date"><button class="pill solid" data-act="rem-save">add</button></div>` : ""}
      ${shown.map((r) => `<div class="remrow ${r.kind} ${r.hot ? "hot" : ""}">
        <div class="remtxt"><span class="remkind">${label[r.kind]}${r.when ? ` · ${esc(r.when)}` : ""}${r.tag ? ` · ${esc(r.tag)}` : ""}</span><span>${esc(r.text)}</span></div>
        <div class="remact">${actions(r)}</div>
      </div>`).join("")}
      ${rows.length > 5 && !remAll ? `<button class="link" data-act="rem-all">show all ${rows.length}</button>` : ""}
    </div>`;
  }

  function dayNav(k) {
    const isToday = k === todayKey();
    return `<div class="daynav">
      <button class="arrow" data-act="day-prev" aria-label="previous day">${I.left}</button>
      <div class="lbl">${esc(dayWord(k))}<small>${isToday ? prettyDate(fromKey(k)) : `${prettyDate(fromKey(k))} · <button data-act="day-today">back to today</button>`}</small></div>
      <button class="arrow" data-act="day-next" aria-label="next day">${I.right}</button>
    </div>`;
  }

  /* journal */
  const D = (cx, cy, r = 0.85) => `<circle class="f" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const L = (d, extra = "") => `<path class="s" d="${d}"${extra}/>`;
  const BL = (c = "#ef9aa6") => `<ellipse cx="7.4" cy="13.8" rx="1.5" ry=".95" fill="${c}" opacity=".75"/><ellipse cx="16.6" cy="13.8" rx="1.5" ry=".95" fill="${c}" opacity=".75"/>`;
  const MOODS = [
    { id: "calm", color: "#d3e4b0", face: L("M8.1 11.3q1 .9 2 0M13.9 11.3q1 .9 2 0") + BL() + L("M11.2 14.9q.8.5 1.6 0") },
    { id: "happy", color: "#f7d977", face: D(9.6, 11, .8) + D(14.4, 11, .8) + BL() + L("M10 13.9q2 2 4 0") },
    { id: "excited", color: "#f8c79a", face: L("M8.4 11.3q1.2-1.6 2.4 0M13.2 11.3q1.2-1.6 2.4 0") + BL() + `<path class="f" d="M10.3 13.6q1.7 2.6 3.4 0z"/>` },
    { id: "loved", color: "#f6bccb", face: D(9.6, 11.2, .75) + D(14.4, 11.2, .75) + BL("#e8788f") + L("M10.5 14.2q.75.9 1.5 0q.75.9 1.5 0") + `<path fill="#e0627b" d="M19.6 5.6c-.4-.55-1.3-.3-1.2.35.1.5 1.2 1.2 1.2 1.2s1.1-.7 1.2-1.2c.1-.65-.8-.9-1.2-.35z"/>` },
    { id: "okay", color: "#b2d8b0", face: D(9.6, 11, .75) + D(14.4, 11, .75) + L("M10.9 14.7h2.2") },
    { id: "meh", color: "#ddd0b8", face: L("M8.4 11h2.4M13.2 11h2.4") + L("M10.8 15h2.6") },
    { id: "tired", color: "#c3beb6", face: L("M8.3 11q1.2.9 2.4 0M13.3 11q1.2.9 2.4 0") + `<ellipse class="s" cx="12" cy="15" rx=".8" ry=".95"/>` + `<path class="s" d="M19.2 3.6h1.5l-1.5 1.7h1.5" stroke-width=".75"/>` },
    { id: "worried", color: "#d2c6ea", face: L("M8.4 9.8l1.8-.5M15.6 9.8l-1.8-.5") + D(9.6, 11.6, .7) + D(14.4, 11.6, .7) + L("M10.6 15.1q.5-.5 1 0t1 0t1 0") + `<path d="M17.2 9.2q.8 1.2 0 2q-.8-.8 0-2z" fill="#9fc7ee"/>` },
    { id: "sad", color: "#a8c2da", face: D(9.6, 11.2, .75) + D(14.4, 11.2, .75) + L("M10.6 15.2q1.4-1 2.8 0") + `<path d="M15.2 12.6q.6.9 0 1.5q-.6-.6 0-1.5z" fill="#eef7ff"/>` },
    { id: "angry", color: "#f0948a", face: L("M8.2 9.6l2.2.9M15.8 9.6l-2.2.9") + D(9.7, 11.8, .7) + D(14.3, 11.8, .7) + L("M10.7 15.3q1.3-.8 2.6 0") },
  ];
  const MOOD_ALIAS = { rough: "sad", good: "happy", great: "excited", down: "sad" };
  const moodOf = (id) => MOODS.find((m) => m.id === (MOOD_ALIAS[id] || id));
  /** A mood face as SVG markup; `inner` gives just the group, for drawing inside another SVG. */
  function moodFace(id, inner = false) {
    const m = moodOf(id);
    if (!m) return "";
    const g = `<g class="mf ${m.light ? "light" : ""}"><path d="M12 2.6c5.4 0 9.3 3.9 9.3 9.4 0 5.3-4 9.4-9.3 9.4S2.7 17.4 2.7 12C2.7 6.6 6.6 2.6 12 2.6z" fill="${m.color}"/>${m.face}</g>`;
    return inner ? g : `<svg viewBox="0 0 24 24" aria-hidden="true">${g}</svg>`;
  }
  function dayLog(k) {
    const lines = [];
    let focus = 0;
    S.tracks.forEach((t) => {
      const v = val(k, t.id);
      if (t.unit === "min") focus += v;
      if (v > 0) lines.push(`${esc(t.name)} <b>${t.unit === "min" ? fmtMin(v) : Math.floor(v)}</b>`);
    });
    const subs = S.tracks.flatMap((t) => t.subs.filter((x) => x.done && x.doneOn === k).map((x) => `${esc(t.name)}: ${esc(x.text)}`));
    const todos = peekPlan(k).tasks.filter((x) => x.done).map((x) => esc(x.text));
    const ds = dayScore(k);
    return { lines, subs, todos, focus, score: ds ? Math.round(ds.score * 100) : null };
  }
  /* journal: write today's entry up top, scroll your past entries below like a blog */
  let journalShown = 8;
  let uploading = 0;
  const photoUrl = (id) => `api/photo?id=${id}`;
  const longDate = (k) => fromKey(k).toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" }).toLowerCase();
  const paragraphs = (t) => esc(t).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
  function photoGrid(ids, edit = false) {
    if (!ids.length) return "";
    const cls = ids.length === 1 ? "g1" : ids.length === 2 ? "g2" : ids.length === 4 ? "g4" : "g3";
    return `<div class="pgrid ${cls}">${ids.map((id) => `<div class="ph"><img src="${photoUrl(id)}" alt="" loading="lazy" data-act="photo-open" data-pid="${id}">${edit ? `<button class="phx" data-act="photo-del" data-pid="${id}" aria-label="remove photo">${I.x}</button>` : ""}</div>`).join("")}</div>`;
  }
  function logLine(k) {
    const log = dayLog(k);
    const bits = [];
    if (log.focus >= 1) bits.push(`focused ${fmtMin(log.focus)}`);
    if (log.subs.length) bits.push(`finished ${log.subs.length} subtask${log.subs.length > 1 ? "s" : ""}`);
    if (log.todos.length) bits.push(`${log.todos.length} misc done`);
    if (log.score !== null && log.score > 0) bits.push(`${log.score}% of the day`);
    return bits.join(" · ");
  }
  function renderJournal() {
    const k = viewDay;
    const e = S.journal[k] || { text: "", mood: null, title: "", photos: [] };
    const photos = e.photos || [];
    const picked = e.mood ? moodOf(e.mood) : null;
    const line = logLine(k);
    const composer = `<article class="post compose">
        <header class="phead"><span class="pdate">${esc(longDate(k))}</span>${picked ? `<span class="moodname">${picked.id}</span>` : ""}</header>
        <div class="moods">${MOODS.map((m) => `<button class="mood ${picked && picked.id === m.id ? "on" : ""}" data-act="mood" data-m="${m.id}" title="${m.id}" aria-label="${m.id}">${moodFace(m.id)}</button>`).join("")}</div>
        <input class="ptitle field" data-journal="title" value="${esc(e.title || "")}" placeholder="title" maxlength="80">
        ${photoGrid(photos, true)}
        ${uploading ? `<p class="help">adding ${uploading} photo${uploading > 1 ? "s" : ""}...</p>` : ""}
        <textarea class="pbody" data-journal="text" placeholder="write something">${esc(e.text)}</textarea>
        <footer class="pfoot">
          ${photos.length < 6 ? `<button class="chipbtn" data-act="photo-add">+ photo</button>` : ""}
          ${line ? `<span class="plog">${esc(line)}</span>` : ""}
        </footer>
      </article>`;
    const past = Object.entries(S.journal)
      .filter(([d, x]) => d !== k && (x.text || x.mood || x.title || (x.photos || []).length))
      .sort((a, b) => (a[0] < b[0] ? 1 : -1));
    const feed = past.slice(0, journalShown).map(([d, x]) => {
      const m = x.mood ? moodOf(x.mood) : null;
      const pl = logLine(d);
      return `<article class="post">
        <header class="phead"><button class="pdate" data-act="goday" data-d="${d}">${esc(longDate(d))}</button>${m ? `<span class="minimood" title="${m.id}">${moodFace(m.id)}</span>` : ""}</header>
        ${x.title ? `<h3 class="ph3">${esc(x.title)}</h3>` : ""}
        ${photoGrid(x.photos || [])}
        ${x.text ? `<div class="ptext">${paragraphs(x.text)}</div>` : ""}
        ${pl ? `<footer class="pfoot"><span class="plog">${esc(pl)}</span></footer>` : ""}
      </article>`;
    }).join("");
    return `${dayNav(k)}${composer}
      ${past.length ? `<div class="sec-h feed-h">past entries</div><div class="feed">${feed}</div>
        ${past.length > journalShown ? `<button class="add more" data-act="journal-more">show older entries</button>` : ""}` : ""}`;
  }

  /* photos: shrink in the browser, upload privately, keep only the id */
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        const max = 1600, k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(im.src);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      im.onerror = () => reject(new Error("couldn't read that picture"));
      im.src = URL.createObjectURL(file);
    });
  }
  function addPhotos() {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
    inp.onchange = async () => {
      const day = viewDay;
      const files = [...inp.files].slice(0, 6);
      uploading += files.length; render();
      for (const f of files) {
        try {
          const data = await shrinkPhoto(f);
          const r = await fetch("api/photo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, data }) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || "upload failed");
          const e = S.journal[day] = S.journal[day] || { text: "", mood: null };
          e.photos = (e.photos || []).concat(j.id).slice(0, 6);
          save();
        } catch (err) { toast(err.message); }
        uploading -= 1; render();
      }
    };
    inp.click();
  }
  function openPhoto(id) {
    const box = document.createElement("div");
    box.className = "lightbox";
    box.innerHTML = `<img src="${photoUrl(id)}" alt="">`;
    box.addEventListener("click", () => box.remove());
    document.body.appendChild(box);
  }

  /* goals + bunny chat */
  let chatBusy = false;
  let openGoal = null;
  const goalPct = (g) => Math.max(0, Math.min(100, Math.round(g.progress || 0)));
  const msFrac = (m) => (m.done ? 1 : Math.max(0, Math.min(1, m.fraction || 0)));
  function syncGoal(g) {
    const ms = g.milestones || [];
    if (ms.length) g.progress = Math.round((ms.reduce((n, m) => n + msFrac(m), 0) / ms.length) * 100);
  }
  let renamingGoal = null;
  function renderGoals() {
    const goals = S.goals.map((g) => {
      const ms = g.milestones || [];
      const isOpen = openGoal === g.id;
      const pct = goalPct(g);
      const daysLeft = g.deadline ? Math.ceil((fromKey(g.deadline) - fromKey(todayKey())) / 864e5) : null;
      const doneMs = ms.filter((m) => msFrac(m) >= 1).length;
      const last = (g.log || []).slice(-1)[0];
      const title = renamingGoal === g.id
        ? `<input class="field inline-edit" data-goal="title" data-gtitle="${g.id}" value="${esc(g.title)}" maxlength="80" aria-label="goal name">`
        : `<button class="ghead" data-act="goal-open" data-gid="${g.id}" aria-expanded="${isOpen}"><span class="gtitle">${esc(g.title)}</span>${I.car}</button>`;
      const deadline = g.deadline
        ? `${daysLeft >= 0 ? `${daysLeft} days left` : "past due"} · ${esc(prettyDate(fromKey(g.deadline)))}`
        : "no deadline";
      return `<div class="goal ${isOpen ? "open" : ""}" data-gid="${g.id}">
        <div class="grow">
          ${title}
          <button class="x edit" data-act="goal-rename" data-gid="${g.id}" title="rename" aria-label="rename goal">${I.pen}</button>
          <span class="gpct">${pct}%</span>
        </div>
        <div class="gbar" data-act="goal-bar" data-gid="${g.id}" title="tap to set progress"><i style="width:${pct}%"></i></div>
        <div class="gmeta">
          <button class="gchip" data-act="goal-date" data-gid="${g.id}">${deadline}</button>
          ${ms.length ? `<span class="gchip plain">${doneMs}/${ms.length} done${ms.find((m) => msFrac(m) < 1) ? ` · next: ${esc(ms.find((m) => msFrac(m) < 1).text)}` : ""}</span>` : ""}
          ${S.tracks.filter((x) => x.goalId === g.id).map((x) => `<span class="gchip plain">from ${esc(x.name)}</span>`).join("")}
          <input class="hidden-date" type="date" data-goal="deadline" value="${esc(g.deadline || "")}" tabindex="-1" aria-label="deadline">
        </div>
        ${isOpen ? `<div class="gbody">
          ${ms.length ? `<ul class="subs ms">${ms.map((m) => {
            const f = msFrac(m);
            const text = editing && editing.sid === m.id
              ? `<input class="field inline-edit" data-edit="text" data-sid="${m.id}" value="${esc(m.text)}" maxlength="120" aria-label="edit milestone">`
              : `<button class="txt" data-act="edit-text" data-sid="${m.id}" title="tap to edit">${esc(m.text)}</button>`;
            return `<li class="item ${f >= 1 ? "is-done" : ""}" draggable="true" data-drag="ms:${g.id}" data-sid="${m.id}">
              <button class="check" data-act="ms-check" data-gid="${g.id}" data-sid="${m.id}" aria-label="toggle ${esc(m.text)}">${I.check}</button>
              ${text}
              <button class="mbar ${f > 0 && f < 1 ? "part" : ""}" data-act="ms-frac" data-gid="${g.id}" data-sid="${m.id}" title="tap to set how much is done" aria-label="${Math.round(f * 100)}% done"><i style="width:${f * 100}%"></i></button>
              <span class="mpct">${f > 0 && f < 1 ? `${Math.round(f * 100)}%` : ""}</span>
              <button class="x" data-act="ms-del" data-gid="${g.id}" data-sid="${m.id}" aria-label="remove">${I.x}</button></li>`;
          }).join("")}</ul>` : ""}
          <p class="help">${ms.length ? "milestones are the parts of this goal. check one off, or tap its little bar if it's partly done, and the goal's % fills in. you can also tap the big bar to set it yourself." : "add milestones (the parts of this goal, like chapters or topics) and the % fills in as you finish them. or tap the bar above to set it yourself."}</p>
          <input class="addin" data-add="ms" data-gid="${g.id}" placeholder="add a milestone" maxlength="120">
          ${last ? `<p class="help note">bunny: ${esc(last.note)}</p>` : ""}
          <div class="btns end"><button class="link" data-act="goal-del" data-gid="${g.id}">delete goal</button></div>
        </div>` : ""}
      </div>`;
    }).join("");
    const chatOpen = !S.ui || S.ui.chat !== false;
    const chat = S.chat.slice(-12).map((m) => `<div class="msg ${m.role}">${esc(m.text)}</div>`).join("");
    return `<div class="ed">
      ${goals || `<div class="empty">no long-term goals yet</div>`}
      <input class="addin goal-new" data-add="goal" placeholder="+ add a long term goal" maxlength="80">
      <div class="panelbox chat ${chatOpen ? "" : "closed"}">
        <div class="grow"><button class="ghead" data-act="chat-toggle" aria-expanded="${chatOpen}"><span class="t">talk to bunny</span>${I.car}</button>
          ${chatOpen && S.chat.length ? `<button class="link tiny" data-act="chat-clear">clear</button>` : ""}</div>
        ${chatOpen ? `<p class="help">tell bunny what you did and it updates your goals</p>
        ${chat || chatBusy ? `<div class="msgs" id="msgs">${chat}${chatBusy ? `<div class="msg assistant typing">thinking...</div>` : ""}</div>` : ""}
        <div class="line"><textarea class="paste chatin" id="chatIn" rows="1" placeholder="what did you get done?" maxlength="2000"></textarea>
          <button class="rb solid" data-act="chat-send" aria-label="send">${I.right}</button></div>` : ""}
      </div>
    </div>`;
  }
  async function sendChat() {
    const box = $("#chatIn");
    const text = box && box.value.trim();
    if (!text || chatBusy) return;
    S.chat.push({ role: "user", text });
    chatBusy = true; save(); render();
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        key: cloud.key,
        messages: S.chat.slice(-12).map((m) => ({ role: m.role, content: m.text })),
        context: {
          today: todayKey(),
          goals: S.goals.map((g) => ({ id: g.id, title: g.title, progress: goalPct(g), deadline: g.deadline || "", milestones: (g.milestones || []).map((m) => ({ id: m.id, text: m.text, fraction: msFrac(m) })) })),
          tracks: S.tracks.map((t) => ({ id: t.id, name: t.name })),
          timer: S.running ? { track_id: S.running.id, track: (S.tracks.find((t) => t.id === S.running.id) || {}).name || "", minutes: Math.floor(elapsedMs() / 60e3) } : null,
          items: chatItems(),
          reminders: S.reminders.filter((r) => !r.done).map((r) => ({ id: r.id, text: r.text, date: r.on, days_early: r.early || 3 })),
        },
      }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `error ${r.status}`);
      applyActions(j.actions || []);
      S.chat.push({ role: "assistant", text: j.reply || "done!" });
    } catch (e) {
      S.chat.push({ role: "assistant", text: `bunny can't talk right now (${e.message})` });
    }
    S.chat = S.chat.slice(-40);
    chatBusy = false; save(); render();
    const m = $("#msgs"); if (m) m.scrollTop = m.scrollHeight;
  }
  /** Everything open with an id, so bunny can move, rename, plan or remove it. */
  function chatItems() {
    const day = (ms) => (ms ? `${dkey(new Date(ms))}${timeWord(ms).replace(",", "")}` : "");
    const out = [];
    S.tracks.forEach((t) => t.subs.forEach((x) => { if (!x.done) out.push({ id: x.id, title: x.text, track: t.name, due: day(x.due), plan_on: x.planOn || "" }); }));
    Object.entries(S.plan).forEach(([k, p]) => { if (k >= shiftKey(todayKey(), -7)) (p.tasks || []).forEach((x) => { if (!x.done) out.push({ id: x.id, title: x.text, track: x.course || "misc", due: day(x.due), on_day: k }); }); });
    return out.slice(0, 120);
  }
  function editItem(a) {
    const o = subOwner(a.item_id);
    if (!o) return;
    const { t, x } = o;
    x.fresh = false;
    if (a.remove) {
      if (t) t.subs = t.subs.filter((y) => y.id !== x.id);
      else dayPlan(o.day).tasks = dayPlan(o.day).tasks.filter((y) => y.id !== x.id);
      return;
    }
    if (a.new_title) x.text = a.new_title;
    const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && Math.abs(fromKey(d) - fromKey(todayKey())) < 400 * 864e5;
    if (a.new_due_date && !okDate(a.new_due_date)) a.new_due_date = "";
    if (a.plan_on && !okDate(a.plan_on)) a.plan_on = "";
    if (a.new_due_date && !t && !x.planOn && o.day !== a.new_due_date) {
      dayPlan(o.day).tasks = dayPlan(o.day).tasks.filter((y) => y.id !== x.id);
      dayPlan(a.new_due_date).tasks.push(x);
    }
    if (a.new_due_date) {
      const old = x.due ? new Date(x.due) : null;
      x.due = fromKey(a.new_due_date).setHours(old ? old.getHours() : 23, old ? old.getMinutes() : 59); x.dueSet = true; x.headsUp = false;
      if (t && targetFor(t, a.new_due_date) <= 0) dayPlan(a.new_due_date).targets[t.id] = t.target;
    }
    if (a.plan_on) { planSub(x.id, a.plan_on, true); }
    if (a.mark_done) { x.done = true; x.doneOn = todayKey(); }
  }
  function editReminder(a) {
    const r = S.reminders.find((x) => x.id === a.reminder_id);
    if (!r) return;
    if (a.remove) { r.done = true; return; }
    if (a.new_text) r.text = a.new_text;
    if (a.new_date) r.on = a.new_date;
    if (a.days_early > 0) r.early = a.days_early;
  }
  function applyActions(actions) {
    for (const a of actions) {
      const g = S.goals.find((x) => x.id === a.goal_id);
      if (a.type === "update_goal" && g) {
        (a.milestone_progress || []).forEach((p) => {
          const m = (g.milestones || []).find((x) => x.id === p.milestone_id);
          if (m) { m.fraction = Math.max(0, Math.min(1, Number(p.fraction) || 0)); m.done = m.fraction >= 1; }
        });
        if ((g.milestones || []).length) syncGoal(g); else g.progress = Math.max(0, Math.min(100, Math.round(a.overall_percent)));
        g.log = (g.log || []).concat({ at: Date.now(), progress: g.progress, note: a.note }).slice(-20);
      } else if (a.type === "add_milestones" && g) {
        g.milestones = (g.milestones || []).concat(a.milestones.map((m) => ({ id: m.id, text: m.text, done: false, fraction: 0 })));
        syncGoal(g);
      } else if (a.type === "create_goal") {
        S.goals.push({ id: a.id, title: a.title, deadline: a.deadline || "", progress: 0, log: [],
          milestones: (a.milestones || []).map((m) => ({ id: m.id, text: m.text, done: false, fraction: 0 })) });
      } else if (a.type === "edit_item") {
        editItem(a);
      } else if (a.type === "edit_reminder") {
        editReminder(a);
      } else if (a.type === "switch_timer") {
        switchTimer(a.track_id);
      } else if (a.type === "add_deadline") {
        const due = a.due_date ? fromKey(a.due_date).setHours(23, 59) : null;
        const t = S.tracks.find((x) => x.id === a.track_id);
        if (t) t.subs.push({ id: uid(), text: a.title, due, src: "from bunny chat", done: false, doneOn: null });
        else {
          dayPlan(a.due_date || todayKey()).tasks.push({ id: uid(), text: a.title, due, src: "", done: false });
          if (a.due_date) S.reminders.push({ id: uid(), text: a.title, on: a.due_date, early: earlyFor(a.title), done: false, src: "" });
        }
      }
    }
  }

  function renderToday() {
    const k = viewDay;
    const isToday = k === todayKey();
    const word = dayWord(k);
    const nav = dayNav(k);

    const ts = activeTracks(k)
      .map((t, i) => [t, i, ratio(t, k) >= 1 ? 1 : 0])
      .sort((a, b) => a[2] - b[2] || a[1] - b[1])
      .map(([t]) => t);
    const rows = ts.map((t) => {
      const v = val(k, t.id);
      const g = targetFor(t, k);
      const r = Math.min(1, v / g);
      const running = S.running && S.running.id === t.id && isToday;
      const subs = openSubs(t, k);
      const left = subs.filter((s) => !s.done);
      // every open subtask, each on its own sub-bullet line
      const book = (isReading(t) ? bookLine() : "") + (isLeet(t) && isToday ? lcDue(k).map((p) => `<div class="nextsub"><button class="chipbtn redo" data-act="open" data-id="${t.id}">redo</button><span class="ntxt">${esc(p.name)}</span></div>`).join("") : "");
      const nextLine = open !== t.id && (left.length || book)
        ? `<div class="sublist">${book}${left.map((x) => `<div class="nextsub" draggable="true" data-drag="sub:${t.id}" data-sid="${x.id}"><button class="check mini" data-act="sub-check" data-id="${t.id}" data-sid="${x.id}" aria-label="finish ${esc(x.text)}">${I.check}</button><span class="ntxt">${esc(x.text)}</span>${x.mins ? `<span class="more">${fmtMin(x.mins)}</span>` : ""}</div>`).join("")}</div>`
        : "";
      // every track gets a focus timer; count tracks also get - and +
      const live = running && S.running.paused == null;
      let ctl = isToday ? `<button class="rb ${running ? "solid" : ""}" data-act="play" data-id="${t.id}" aria-label="${live ? "pause" : "start"} timer for ${esc(t.name)}">${live ? I.pause : I.play}</button>` : "";
      if (t.unit === "count") {
        ctl += `<button class="rb" data-act="dec" data-id="${t.id}" aria-label="minus one">${I.minus}</button><button class="rb solid" data-act="inc" data-id="${t.id}" aria-label="plus one">${I.plus}</button>`;
      }
      const isOpen = open === t.id;
      const panel = isOpen ? `<div class="panel" style="--c:${t.color}">
          ${isReading(t) ? bookUI() : ""}
          ${isJobs(t) ? finderUI() : ""}
          ${isLeet(t) ? lcUI(t) : ""}
          ${isCourse(t) ? examsUI(t) : ""}
          ${edNewsUI(t)}
          ${subs.length ? `<ul class="subs">${subs.map((s) => itemRow(s, "sub", `data-id="${t.id}"`, `sub:${t.id}`)).join("")}</ul>` : ""}
          <input class="addin" data-add="sub" data-id="${t.id}" placeholder="add a subtask" maxlength="120">
          ${goalLinkUI(t)}
          <div class="kv">
            <label>goal ${esc(word)} <input class="numin" type="number" min="0" data-pf="target" data-id="${t.id}" value="${g}">
              ${unitPills(t)}</label>
            ${t.unit === "min" ? `<label>logged <input class="numin" type="number" min="0" data-pf="logged" data-id="${t.id}" value="${Math.floor(val(k, t.id))}"> min</label>` : ""}
          </div>
          ${/\d/.test(`${t.name} ${t.match || ""}`) ? `<label class="sitefield">class website <input class="field" type="url" data-pf="site" data-id="${t.id}" value="${esc(t.site || "")}" placeholder="for exam reminders"></label>` : ""}
          <div class="kv"><button class="link" data-act="skip" data-id="${t.id}">skip ${esc(word)}</button>${peekPlan(k).targets[t.id] !== undefined ? `<button class="link" data-act="unset" data-id="${t.id}">use usual goal (${t.target})</button>` : ""}</div>
        </div>` : "";
      return `<div draggable="true" data-drag="tracks:all" data-sid="${t.id}" class="row ${left.length ? "has-subs" : ""} ${r >= 1 ? "done" : ""} ${running ? "running" : ""} ${isOpen ? "opened" : ""}" data-row="${t.id}" style="--c:${t.color}">
          <div class="fill" style="width:${r * 100}%"></div>
          <button class="check" data-act="check" data-id="${t.id}" aria-label="mark ${esc(t.name)} done">${I.check}</button>
          <div class="mainwrap">
            ${renaming === t.id
              ? `<input class="field rename-inline" data-rename="${t.id}" value="${esc(t.name)}" maxlength="40" aria-label="rename ${esc(t.name)}">`
              : `<button class="main" data-act="open" data-id="${t.id}" aria-expanded="${isOpen}"><span class="name"><span>${esc(t.name)}</span>${I.car}</span></button>`}
            ${nextLine}
          </div>
          <span class="amt" data-amt="${t.id}">${fmtAmt(t, v, g)}</span>
          <span class="ctl">${ctl}</span>
          <button class="x edit" data-act="rename" data-id="${t.id}" title="rename" aria-label="rename ${esc(t.name)}">${I.pen}</button>
          <button class="x skip" data-act="skip" data-id="${t.id}" title="not today" aria-label="take ${esc(t.name)} off ${esc(word)}">${I.x}</button>
        </div>${panel}`;
    }).join("");

    const tasks = peekPlan(k).tasks.map((x, i) => [x, i]).sort((a, b) => (!!a[0].done - !!b[0].done) || a[1] - b[1]).map(([x]) => x); // done ones drop to the bottom
    const taskSec = `<div class="sec"><div class="sec-h">misc <small>one-off stuff, not part of a track</small></div><div class="box">
        ${tasks.length ? `<ul class="subs">${tasks.map((x) => itemRow(x, "task", "", `task:${k}`)).join("")}</ul>` : ""}
        ${tasks.length || miscAdding ? `<input class="addin" data-add="task" placeholder="add something" maxlength="120">` : `<button class="addbtn" data-act="misc-add">+ add something</button>`}
      </div></div>`;

    const off = S.tracks.filter((t) => targetFor(t, k) <= 0);
    const offLine = `<div class="offday">${off.length ? `off ${esc(word)}: ${off.map((t) => `<button class="chipbtn" data-act="addback" data-id="${t.id}">+ ${esc(t.name)}</button>`).join("")}` : ""}<button class="chipbtn" data-act="newdaily">+ new daily</button></div>`;
    const dow = new Date().getDay();
    const weekLink = isToday && (dow === 0 || dow === 1) ? `<button class="link weeklink" data-act="go-review">your week in review</button>` : "";
    const list = (isToday ? remindersUI() + dueStrip() + weekLink + planUI() : "")
      + `<div class="sec-h daily-h"><span>daily</span>${isToday && !planSuggest ? `<button class="link plan-btn" data-act="plan-day">plan my day</button>` : ""}</div>`
      + (ts.length ? `<div class="list">${rows}</div>` : (S.tracks.length ? `<div class="empty">nothing planned. bring a track back below</div>` : `<div class="empty">add your first daily below: a class, leetcode, the gym, anything you want to show up for</div>`));
    const wrap = isToday ? wrapUI() : "";
    const wrapBtn = isToday && !wrap ? `<button class="link wrapbtn" data-act="wrap-open">how did ${lateNight() ? "yesterday" : "today"} go?</button>` : "";
    return nav + wrap + list + (S.show.todos ? taskSec : "") + (S.show.fun ? funUI(k) : "") + (S.show.food && isToday ? foodUI(k) : "") + offLine + wrapBtn;
  }

  /* stats */
  function streaks() {
    let cur = 0;
    let k = isGood(todayKey()) ? todayKey() : shiftKey(todayKey(), -1);
    while (k >= S.since) {
      const s = dayScore(k);
      if (s !== null) { if (s.score * 100 >= S.good) cur++; else break; }
      k = shiftKey(k, -1);
    }
    let best = 0, run = 0;
    for (let x = S.since; x <= todayKey(); x = shiftKey(x, 1)) {
      if (dayScore(x) === null) continue;
      if (isGood(x)) { run++; best = Math.max(best, run); } else if (x !== todayKey()) run = 0;
    }
    return { cur, best };
  }

  /**
   * Progress bars by day, week or month. Each bar is the average completion of its days (or total hours).
   * range: "7" | "30" | "weeks" | "months"; metric: "pct" | "hours"
   */
  function buckets(range) {
    const today = new Date();
    if (range === "weeks") return Array.from({ length: 12 }, (_, i) => {
      const end = addDays(today, -7 * (11 - i));
      const start = addDays(end, -end.getDay());
      const keys = Array.from({ length: 7 }, (_, j) => dkey(addDays(start, j))).filter((k) => k <= todayKey());
      return { keys, label: `${start.getMonth() + 1}/${start.getDate()}`, now: i === 11, title: `week of ${prettyDate(start)}` };
    });
    if (range === "months") return Array.from({ length: 12 }, (_, i) => {
      const m = new Date(today.getFullYear(), today.getMonth() - (11 - i), 1);
      const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      const keys = Array.from({ length: n }, (_, j) => dkey(new Date(m.getFullYear(), m.getMonth(), j + 1))).filter((k) => k <= todayKey());
      return { keys, label: MONTHS[m.getMonth()], now: i === 11, title: `${MONTHS[m.getMonth()]} ${m.getFullYear()}` };
    });
    const n = Number(range) || 14;
    return Array.from({ length: n }, (_, i) => {
      const d = addDays(today, i - n + 1);
      return { keys: [dkey(d)], label: n <= 14 ? DAY_LETTERS[d.getDay()] : `${d.getMonth() + 1}/${d.getDate()}`, now: i === n - 1, title: prettyDate(d) };
    });
  }
  function barChart(range, metric) {
    const W = 340, H = 150, top = 16, bottom = 22;
    const bs = buckets(range), n = bs.length;
    const hours = metric === "hours", cal = metric === "cal", water = metric === "water";
    const vals = bs.map((b) => {
      if (hours) return b.keys.reduce((h, k) => h + focusOn(k) / 60, 0);
      if (cal) { const ks = b.keys.filter((k) => peekFood(k).items.some((x) => x.cal)); return ks.length ? ks.reduce((n, k) => n + calsOn(k), 0) / ks.length : 0; }
      if (water) { const ks = b.keys.filter((k) => S.food.since && k >= S.food.since); return ks.length ? ks.reduce((n, k) => n + (peekFood(k).water || 0), 0) / ks.length : 0; }
      const sc = b.keys.filter((k) => k >= S.since).map(dayScore).filter(Boolean);
      return sc.length ? sc.reduce((a, x) => a + x.score, 0) / sc.length : 0;
    });
    const line = cal ? Number(S.food.limit) || 0 : water ? Number(S.food.water) || 8 : 0;
    const max = hours ? Math.max(1, ...vals) : cal || water ? Math.max(1, line, ...vals) : 1;
    const bw = W / n, ch = H - top - bottom;
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${hours ? "hours worked" : "completion"} by ${range === "weeks" ? "week" : range === "months" ? "month" : "day"}">`;
    out += `<path d="M0 ${H - bottom} H${W}" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.5" fill="none"/>`;
    if (line) out += `<path d="M0 ${top + ch * (1 - line / max)} H${W}" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="4 4" fill="none"/>`;
    if (!hours && !cal && !water) out += `<path d="M0 ${top + ch * (1 - S.good / 100)} H${W}" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="4 4" fill="none"/>`;
    const few = n <= 14;
    bs.forEach((b, i) => {
      const v = vals[i], p = v / max;
      const h = p > 0 ? Math.max(p * ch, 3) : 0;
      const x = i * bw + bw * 0.2, w = bw * 0.6, y = H - bottom - h;
      const txt = hours ? (v >= 10 ? `${Math.round(v)}h` : `${v.toFixed(1)}h`) : cal ? `${Math.round(v).toLocaleString()} cal` : water ? `${+v.toFixed(1)} cups` : `${Math.round(v * 100)}%`;
      out += h > 0
        ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(5, w / 3)}" fill="var(--ink)" opacity="${b.now ? 1 : 0.4 + 0.5 * Math.min(1, p)}"><title>${b.title}: ${txt}</title></rect>`
        : `<rect x="${x}" y="${H - bottom - 2}" width="${w}" height="2" rx="1" fill="var(--ink)" opacity=".2"/>`;
      const every = range === "weeks" ? 2 : few ? 1 : 5;
      if ((n - 1 - i) % every === 0) out += `<text x="${x + w / 2}" y="${H - 5}" text-anchor="middle" font-size="${range === "7" ? 12 : 10.5}" opacity="${b.now ? 1 : 0.55}">${b.label}</text>`;
      if (v > 0 && few) out += `<text x="${x + w / 2}" y="${y - 4}" text-anchor="middle" font-size="10.5" opacity=".65">${hours ? txt : cal ? Math.round(v) : water ? +v.toFixed(1) : Math.round(v * 100)}</text>`;
    });
    return out + "</svg>";
  }

  let heatBy = "all"; // "all", a track id, or "mood"
  // How full a day's square is: the whole day, one track, or that day's mood.
  function heatValue(k) {
    if (heatBy === "water") {
      if (!(S.food.since && k >= S.food.since)) return null;
      const p = waterRatio(k);
      return { p, label: `${peekFood(k).water || 0} cups` };
    }
    if (heatBy === "mood") {
      const m = S.journal[k] && S.journal[k].mood;
      return m && moodOf(m) ? { p: 0, mood: m, label: moodOf(m).id } : null;
    }
    if (heatBy !== "all") {
      const t = S.tracks.find((x) => x.id === heatBy);
      if (!t || targetFor(t, k) <= 0) return null;
      const p = ratio(t, k);
      return { p, label: `${Math.round(p * 100)}%` };
    }
    const sc = dayScore(k);
    return sc ? { p: sc.score, label: `${Math.round(sc.score * 100)}%` } : null;
  }
  /** One day's square: background, partial fill from the bottom (or a mood face), and a ring on today. */
  function heatCell(d, x, y, cell, id, num) {
    const k = dkey(d);
    if (d > new Date()) return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${cell / 4}" fill="var(--ink)" opacity=".03"/>`;
    const v = k >= S.since || heatBy === "mood" ? heatValue(k) : null;
    const fillH = v ? Math.max(v.p > 0 ? 2.5 : 0, v.p * cell) : 0;
    const r = cell / 4;
    return `<g><title>${prettyDate(d)}: ${v ? v.label : "nothing"}</title>`
      + `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${r}" fill="var(--ink)" opacity="${v ? 0.1 : 0.05}"/>`
      + (v && v.mood ? `<g transform="translate(${x - 1} ${y - 1}) scale(${(cell + 2) / 24})">${moodFace(v.mood, true)}</g>` : "")
      + (fillH ? `<clipPath id="hc${id}"><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${r}"/></clipPath><rect x="${x}" y="${y + cell - fillH}" width="${cell}" height="${fillH}" fill="var(--btn)" clip-path="url(#hc${id})"/>` : "")
      + (num ? `<text x="${x + 5}" y="${y + 13}" font-size="11" opacity=".6">${d.getDate()}</text>` : "")
      + (k === todayKey() ? `<rect x="${x + .75}" y="${y + .75}" width="${cell - 1.5}" height="${cell - 1.5}" rx="${r - .5}" fill="none" stroke="var(--ink)" stroke-width="1.3"/>` : "")
      + `</g>`;
  }
  let heatMonth = 0; // months back from this one, for the month view
  /** view: "week" | "month" | "4m" | "year" */
  function heatmap(view) {
    const today = new Date();
    if (view === "week") {
      const start = addDays(today, -today.getDay()), cell = 40, gap = 8;
      let out = `<svg viewBox="0 0 ${7 * (cell + gap)} ${cell + 22}" role="img" aria-label="this week">`;
      for (let i = 0; i < 7; i++) {
        const d = addDays(start, i), x = i * (cell + gap);
        out += heatCell(d, x, 0, cell, `w${i}`, false) + `<text x="${x + cell / 2}" y="${cell + 16}" text-anchor="middle" font-size="12" opacity=".6">${DAY_LETTERS[i]}</text>`;
      }
      return out + "</svg>";
    }
    if (view === "month") {
      const m = new Date(today.getFullYear(), today.getMonth() - heatMonth, 1);
      const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      const rows = Math.ceil((m.getDay() + days) / 7), cell = 40, gap = 6;
      let out = `<svg viewBox="0 0 ${7 * (cell + gap)} ${18 + rows * (cell + gap)}" role="img" aria-label="${MONTHS[m.getMonth()]} ${m.getFullYear()}">`;
      DAY_LETTERS.forEach((l, i) => { out += `<text x="${i * (cell + gap) + cell / 2}" y="11" text-anchor="middle" font-size="11" opacity=".5">${l}</text>`; });
      for (let i = 0; i < days; i++) {
        const d = new Date(m.getFullYear(), m.getMonth(), i + 1), slot = m.getDay() + i;
        out += heatCell(d, (slot % 7) * (cell + gap), 18 + Math.floor(slot / 7) * (cell + gap), cell, `m${i}`, true);
      }
      return out + "</svg>";
    }
    const weeks = view === "year" ? 53 : 17, cell = 16, gap = 3;
    const start = addDays(today, -((weeks - 1) * 7 + today.getDay()));
    let out = `<svg viewBox="0 0 ${weeks * (cell + gap)} ${7 * (cell + gap) + 14}" role="img" aria-label="consistency calendar">`;
    let lastMonth = -1;
    for (let c = 0; c < weeks; c++) {
      const colDate = addDays(start, c * 7);
      if (colDate.getMonth() !== lastMonth) {
        lastMonth = colDate.getMonth();
        out += `<text x="${c * (cell + gap)}" y="10" font-size="${view === "year" ? 13 : 10.5}" opacity=".55">${MONTHS[lastMonth]}</text>`;
      }
      for (let r = 0; r < 7; r++) {
        const d = addDays(start, c * 7 + r);
        if (d > today) continue;
        out += heatCell(d, c * (cell + gap), 14 + r * (cell + gap), cell, `${c}_${r}`, false);
      }
    }
    return out + "</svg>";
  }

  function renderStats() {
    const { cur, best } = streaks();
    const week = Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i - 6)));
    let focusMin = 0, scoreSum = 0, scored = 0, todos = 0, steps = 0;
    week.forEach((k) => {
      S.tracks.forEach((t) => { focusMin += t.unit === "min" ? val(k, t.id) : ((S.focusLog[k] || {})[t.id] || 0); });
      const s = k >= S.since ? dayScore(k) : null;
      if (s) { scoreSum += s.score; scored++; }
      todos += peekPlan(k).tasks.filter((x) => x.done).length;
    });
    S.tracks.forEach((t) => t.subs.forEach((s) => { if (s.done && week.includes(s.doneOn)) steps++; }));
    const avg = scored ? Math.round((scoreSum / scored) * 100) : 0;
    const per = S.tracks.map((t) => {
      let got = 0, want = 0;
      week.forEach((k) => { got += val(k, t.id); want += targetFor(t, k); });
      const r = want ? Math.min(1, got / want) : 0;
      const amt = t.unit === "min" ? `${(got / 60).toFixed(1)}h / ${(want / 60).toFixed(1)}h` : `${Math.floor(got)} / ${want}`;
      return `<span>${esc(t.name)}</span><span class="n">${amt}</span><div class="tbar"><i style="width:${r * 100}%;background:${t.color}"></i></div>`;
    }).join("");

    return `${reviewCard()}
      <div class="stat-grid" style="margin-top:14px">
        <div class="stat"><b>${cur}</b><span>day streak</span></div>
        <div class="stat"><b>${(focusMin / 60).toFixed(1)}h</b><span>focused, 7 days</span></div>
        <div class="stat"><b>${avg}%</b><span>avg, 7 days</span></div>
      </div>
      <div class="h"><span>${{ hours: "hours worked", cal: "calories a day", water: "cups of water a day" }[S.charts.metric] || "progress"}</span><span class="seg">${[["7", "7d"], ["30", "30d"], ["weeks", "weeks"], ["months", "months"]].map(([v, l]) => `<button data-act="chart" data-k="range" data-v="${v}" class="${S.charts.range === v ? "on" : ""}">${l}</button>`).join("")}</span></div>
      <div class="chartbar"><small>${S.charts.metric === "hours" ? "" : S.charts.metric === "cal" ? (S.food.limit ? `dashed line = your ${Number(S.food.limit).toLocaleString()} limit` : "") : S.charts.metric === "water" ? `dashed line = ${S.food.water} cups` : `dashed line = ${S.good}%`}</small><span class="seg">${[["pct", "% done"], ["hours", "hours"], ...(foodUsed() ? [["cal", "calories"], ["water", "water"]] : [])].map(([v, l]) => `<button data-act="chart" data-k="metric" data-v="${v}" class="${S.charts.metric === v ? "on" : ""}">${l}</button>`).join("")}</span></div>
      <div class="chart">${barChart(S.charts.range, S.charts.metric)}</div>
      <div class="h"><span>last 7 days by track</span><small>${steps} subtasks · ${todos} to-dos done</small></div>
      <div class="wk">${per}${S.show.fun && S.fun.items.length ? S.fun.items.map((h) => { const kind = funKind(h); const n = week.reduce((t, k) => t + (kind === "times" ? (funDid(k, h.id) ? 1 : 0) : funAmt(k, h.id)), 0); const g = funGoal(h) * (funPer(h) === "day" ? 7 : 1); return `<span>${esc(h.name)} <small>for fun</small></span><span class="n">${esc(funFmt(h, n))}${g ? ` / ${kind === "min" ? fmtMin(g) : g}` : ""}</span><div class="tbar"><i style="width:${g ? Math.min(100, (n / g) * 100) : Math.min(100, (week.filter((k) => funDid(k, h.id)).length / 7) * 100)}%;background:${h.color || "var(--btn)"}"></i></div>`; }).join("") : ""}${(() => {
        if (!foodUsed()) return "";
        const f = foodStats(week);
        let out = "";
        if (f.avgWater !== null) out += `<span>water</span><span class="n">${f.avgWater} / ${f.waterGoal} cups a day</span><div class="tbar"><i style="width:${Math.min(100, (f.avgWater / f.waterGoal) * 100)}%;background:var(--btn)"></i></div>`;
        if (f.days) out += `<span>food</span><span class="n">${f.avgCal.toLocaleString()} cal a day${f.limit ? ` · ${f.underLimit}/${f.days} days in your limit` : ""}</span><div class="tbar"><i style="width:${f.limit ? Math.min(100, (f.avgCal / f.limit) * 100) : 0}%;background:var(--btn)"></i></div>`;
        return out;
      })()}</div>
      <div class="h"><span>consistency</span><small>best streak ${best}</small></div>
      <div class="seg mini">${[["week", "week"], ["month", "month"], ["4m", "4 months"], ["year", "year"]].map(([v, l]) => `<button data-act="chart" data-k="heat" data-v="${v}" class="${S.charts.heat === v ? "on" : ""}">${l}</button>`).join("")}</div>
      ${S.charts.heat === "month" ? (() => { const m = new Date(new Date().getFullYear(), new Date().getMonth() - heatMonth, 1); return `<div class="monthnav"><button class="arrow" data-act="heat-month" data-n="1" aria-label="previous month">${I.left}</button><b>${MONTHS[m.getMonth()]} ${m.getFullYear()}</b><button class="arrow" data-act="heat-month" data-n="-1" aria-label="next month" ${heatMonth ? "" : "disabled"}>${I.right}</button></div>`; })() : ""}
      <div class="heatpills">${[["all", "everything"], ...S.tracks.map((t) => [t.id, t.name]), ...(foodUsed() ? [["water", "water"]] : []), ["mood", "mood"]].map(([id, l]) => `<button class="upill ${heatBy === id ? "on" : ""}" data-act="heat" data-h="${esc(id)}">${esc(l)}</button>`).join("")}</div>
      <div class="chart">${heatmap(S.charts.heat)}</div>
      <div class="legend">${heatBy === "mood"
        ? MOODS.map((m) => `<span class="lgface" title="${m.id}">${moodFace(m.id)}</span>`).join("")
        : `none ${[0.25, 0.5, 0.75, 1].map((f) => `<i class="lg"><b style="height:${f * 100}%"></b></i>`).join("")} all done`}</div>`;
  }

  /* me */
  function renderMe() {
    const { best } = streaks();
    let focusAll = 0, goodDays = 0, todos = 0;
    Object.entries(S.log).forEach(([k, row]) => S.tracks.forEach((t) => { if (t.unit === "min") focusAll += row[t.id] || 0; }));
    for (let x = S.since; x <= todayKey(); x = shiftKey(x, 1)) if (isGood(x)) goodDays++;
    Object.values(S.plan).forEach((p) => { todos += p.tasks.filter((x) => x.done).length; });
    const steps = S.tracks.reduce((n, t) => n + t.subs.filter((x) => x.done).length, 0);
    let focusToday = 0;
    S.tracks.forEach((t) => { if (t.unit === "min") focusToday += val(todayKey(), t.id); });
    const goal = Number(S.profile.focusGoal) || 0;
    const P = S.pomo;
    const tog = (key, on, label) => `<button class="tg ${on ? "on" : ""}" data-act="toggle" data-k="${key}" aria-pressed="${on}"><i></i>${label}</button>`;
    return `<div class="ed">
      <div class="panelbox me">
        <div class="me-top">
          <div class="avwrap">
            <button class="avatar" data-act="pfp" title="change profile picture" aria-label="change profile picture"></button>
            ${S.profile.avatar ? `<button class="avx" data-act="pfp-reset" title="remove photo" aria-label="remove photo">${I.x}</button>` : ""}
          </div>
          <div class="me-id">
            <input class="field big-name" data-prof="name" value="${esc(S.name)}" placeholder="your name" maxlength="24">
          </div>
        </div>
        <input class="field small" data-prof="motto" value="${esc(S.profile.motto)}" placeholder="a little note to yourself" maxlength="80">
        <label class="pref">focus goal <input class="numin" data-prof="focusGoal" type="number" min="0" max="16" step="0.5" value="${goal}"> hours a day</label>
        <label class="pref">city <input class="field" data-prof="city" value="${esc(S.profile.city || "")}" placeholder="for finding restaurant calories" maxlength="40"></label>
        <label class="pref">calorie limit <input class="numin" data-foodset="limit" type="number" min="0" max="10000" step="50" value="${S.food.limit || ""}" placeholder="none"> a day</label>
        <label class="pref">water goal <input class="numin" data-foodset="water" type="number" min="1" max="16" value="${S.food.water}"> cups${mac ? ", with reminders" : ""}</label>
        ${goal ? `<div class="goalbar"><i style="width:${Math.min(100, (focusToday / 60 / goal) * 100)}%"></i></div><span class="status">${(focusToday / 60).toFixed(1)} of ${goal}h focused today</span>` : ""}
      </div>

      <div class="stat-grid">
        <div class="stat"><b>${(focusAll / 60).toFixed(0)}h</b><span>focused total</span></div>
        <div class="stat"><b>${S.pomoTotal || 0}</b><span>pomodoros</span></div>
        <div class="stat"><b>${best}</b><span>best streak</span></div>
        <div class="stat"><b>${goodDays}</b><span>good days</span></div>
        <div class="stat"><b>${steps}</b><span>subtasks done</span></div>
        <div class="stat"><b>${todos}</b><span>to-dos done</span></div>
      </div>

      ${schoolUI()}

      <div class="panelbox">
        <span class="t">focus timer</span>
        <div class="seg wide"><button class="${P.on ? "on" : ""}" data-act="pomo-mode" data-v="1">pomodoro</button><button class="${P.on ? "" : "on"}" data-act="pomo-mode" data-v="0">stopwatch</button></div>
        ${P.on ? `<div class="kv">
          <label>focus <input class="numin" type="number" min="1" max="180" data-pomo="focus" value="${P.focus}"> min</label>
          <label>break <input class="numin" type="number" min="1" max="60" data-pomo="short" value="${P.short}"> min</label>
          <label>long break <input class="numin" type="number" min="1" max="90" data-pomo="long" value="${P.long}"> min</label>
          <label>long break every <input class="numin" type="number" min="1" max="12" data-pomo="every" value="${P.every}"> sessions</label>
        </div>` : `<p class="help">The play button counts up until you stop it.</p>`}
        <div class="btns">${tog("autoBreak", P.autoBreak, "start breaks by themselves")}${tog("sound", P.sound, "chime when time is up")}</div>
      </div>

      ${mac ? `<div class="panelbox">
        <span class="t">nudge</span>
        <div class="btns">${tog("nudgeOn", S.nudge.on, "remind me about untouched tracks")}</div>
        ${S.nudge.on ? `<label class="pref">at <input class="numin time" type="time" data-nudge="time" value="${esc(S.nudge.time)}"></label>` : ""}
      </div>` : ""}

      <div class="panelbox">
        <span class="t">today page</span>
        <div class="btns">${tog("todos", S.show.todos, "show misc")}${tog("food", S.show.food, "show food & water")}${tog("fun", S.show.fun, "show for fun")}</div>
      </div>
    </div>`;
  }

  /* customize */
  function renderEdit() {
    const rows = S.tracks.map((t, i) => `
      <div class="erow" data-tid="${t.id}">
        <div class="line">
          <input class="field" data-f="name" value="${esc(t.name)}" aria-label="track name" maxlength="40">
          <button class="mib" data-act="up" data-id="${t.id}" aria-label="move up" ${i === 0 ? "disabled" : ""}>${I.up}</button>
          <button class="mib" data-act="down" data-id="${t.id}" aria-label="move down" ${i === S.tracks.length - 1 ? "disabled" : ""}>${I.down}</button>
          <button class="mib" data-act="del" data-id="${t.id}" aria-label="delete track">${I.x}</button>
        </div>
        <div class="line">
          <span class="lab">usual goal</span>
          <input class="numin" data-f="target" type="number" min="1" value="${t.target}" aria-label="usual daily goal">
          ${unitPills(t)}
          <span class="days">${DAY_LETTERS.map((l, d) => `<button class="day ${t.days.includes(d) ? "on" : ""}" data-act="day" data-d="${d}" data-id="${t.id}" aria-label="toggle ${DAY_NAMES[d]}">${l}</button>`).join("")}</span>
        </div>
      </div>`).join("");


    return `<div class="ed">
      ${rows}
      <button class="add" data-act="addtrack">+ add a track</button>

      <div class="panelbox">
        <span class="t">look</span>
        <div class="themes">${THEMES.map((th) => `<button class="sw ${S.theme === th.id ? "on" : ""}" data-act="theme" data-t="${th.id}"><i style="background:${th.sw}"></i>${th.label}</button>`).join("")}</div>
        <div class="line colors-pick">
          <label class="pref">main color <input type="color" data-color="primary" value="${S.colors.primary || themeVar("--btn")}"></label>
          <label class="pref">second color <input type="color" data-color="secondary" value="${S.colors.secondary || themeVar("--btn")}"></label>
          ${S.colors.primary || S.colors.secondary ? `<button class="link" data-act="colors-reset">use theme colors</button>` : ""}
        </div>
      </div>

      <div class="panelbox">
        <span class="t">you</span>
        <label class="pref">name <input class="field" data-pref="name" value="${esc(S.name)}" maxlength="24"></label>
        <label class="pref">a good day is <input class="numin" data-pref="good" type="number" min="10" max="100" value="${S.good}"> % done</label>
        <div class="btns"><button class="pill" data-act="sync-link">your sync link</button><button class="pill" data-act="backups">backups</button><button class="pill danger" data-act="wipe">clear history</button></div>
        ${showLink ? `<div class="backups"><p class="help">open this link on another device to get your data there. keep it private, it's the key to your save.</p><input class="field" readonly value="${esc(cloud.link())}" aria-label="your sync link" data-select></div>` : ""}
        ${backupDays ? `<div class="backups">${backupDays.length
          ? `<p class="help">a copy of everything is saved each day and kept for 14 days. tap a day to go back to it.</p><div class="btns">${backupDays.map((d) => `<button class="chipbtn" data-act="restore" data-d="${d}">${esc(prettyDate(fromKey(d)))}</button>`).join("")}</div>`
          : `<p class="help">no backups yet. a copy is saved automatically each day.</p>`}</div>` : ""}
      </div>
    </div>`;
  }

  /* render */
  function themeVar(name) {
    const probe = document.createElement("div");
    probe.dataset.theme = S.theme;
    probe.style.cssText = `position:absolute;visibility:hidden;color:var(${name})`;
    document.body.appendChild(probe);
    const rgb = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g) || [0, 0, 0];
    probe.remove();
    return "#" + rgb.slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("");
  }
  function applyAppearance() {
    document.body.dataset.theme = S.theme;
    document.documentElement.dataset.theme = S.theme;
    [document.documentElement, document.body].forEach((el) => {
      const { primary, secondary } = S.colors;
      if (primary) { el.style.setProperty("--btn", primary); el.style.setProperty("--ink", `color-mix(in srgb, ${primary} 70%, black)`); }
      else { el.style.removeProperty("--btn"); el.style.removeProperty("--ink"); }
      if (secondary) { el.style.setProperty("--wash", `color-mix(in srgb, ${secondary} 14%, transparent)`); el.style.setProperty("--wash-2", `color-mix(in srgb, ${secondary} 32%, transparent)`); }
      else { el.style.removeProperty("--wash"); el.style.removeProperty("--wash-2"); }
    });
    $("#themeName").textContent = S.theme;
    if (mac) mac.postMessage({ glass: S.theme === "glass", dark: S.theme === "night" });
  }
  function render() {
    applyAppearance();
    const m = $("#mascot");
    m.hidden = false;
    $("#bunny").style.display = "none";
    const sig = S.mascot ? S.mascot + S.mascotInk : "layered";
    if (m.dataset.src !== sig) {
      m.dataset.src = sig;
      m.className = "mascot";
      m.removeAttribute("style");
      m.innerHTML = "";
      if (!S.mascot) {
        // default bunny: four layers, each colored by the theme
        m.classList.add("layered");
        m.innerHTML = ["fill", "sleeves", "book", "lines"].map((n) => `<span class="l-${n}"></span>`).join("")
          + `<div class="pagebox" aria-hidden="true"><div class="flip"><span class="pf-fill"></span><span class="pf-lines"></span></div></div>`;
      } else {
        const url = `url("${S.mascot}")`;
        m.classList.toggle("ink", !!S.mascotInk);
        m.style.webkitMaskImage = m.style.maskImage = S.mascotInk ? url : "";
        m.style.backgroundImage = S.mascotInk ? "" : url;
      }
    }
    renderHeader();
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    // keep your place in an add box across a redraw
    const fa = document.activeElement, keep = fa && fa.dataset && fa.dataset.add ? `[data-add="${fa.dataset.add}"]${fa.dataset.id ? `[data-id="${fa.dataset.id}"]` : ""}` : null;
    const keepVal = keep ? fa.value : "";
    $("#view").innerHTML = tab === "today" ? renderToday() : tab === "stats" ? renderStats() : tab === "me" ? renderMe() : tab === "journal" ? renderJournal() : tab === "goals" ? renderGoals() : renderEdit();
    if (keep) { const f = document.querySelector(keep); if (f) { f.value = keepVal; f.focus(); } }
    document.querySelectorAll(".ib[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    const av = $(".avatar");
    if (av) {
      if (S.profile.avatar) { av.className = "avatar photo"; av.innerHTML = ""; av.style.cssText = `background-image:url("${S.profile.avatar}")`; }
      else { const m = $("#mascot"); av.className = `avatar ${m.className}`; av.style.cssText = m.style.cssText; av.innerHTML = m.innerHTML; }
    }
    $("#soundBtn").classList.toggle("muted", !S.pomo.sound);
    renderMusic();
  }

  /* study music: a Spotify player that lives outside the view, so re-rendering never stops the song */
  const DEEP_FOCUS = "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ";
  /** Spotify link (or spotify: uri) to { type, id }, or null. */
  function spotifyRef(url) {
    const m = String(url || "").match(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{10,})/);
    return m ? { type: m[1], id: m[2] } : null;
  }
  let musicEditing = false;
  function renderMusic() {
    const box = $("#music");
    $("#musicBtn").classList.toggle("on", S.music.open);
    box.hidden = !S.music.open;
    if (!S.music.open) return;
    const ref = spotifyRef(S.music.url || DEEP_FOCUS);
    const src = `https://open.spotify.com/embed/${ref.type}/${ref.id}?utm_source=generator&theme=0`;
    const ifr = box.querySelector("iframe");
    if (!ifr || ifr.dataset.src !== src) {
      box.innerHTML = `<iframe data-src="${src}" src="${src}" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="spotify player"></iframe>
        <div class="musicbar"><span class="mctl"></span></div>`;
    }
    box.querySelector(".mctl").innerHTML = musicEditing
      ? `<input class="field" data-music="url" placeholder="paste a spotify playlist link" aria-label="spotify link">`
      : `<a class="link" href="spotify:${ref.type}:${ref.id}">open in spotify</a><button class="link" data-act="music-edit">${S.music.url ? "change playlist" : "use my playlist"}</button>`;
    if (musicEditing) { const f = box.querySelector("[data-music]"); if (f && document.activeElement !== f) f.focus(); }
  }

  function tick() {
    if (S.running && S.running.dur && S.running.paused == null && elapsedMs() >= S.running.dur) { finishFocus(); return; }
    if (S.brk && S.brk.start && Date.now() - S.brk.start >= S.brk.dur) { finishBreak(false); return; }
    renderHeader();
    if (!S.running || tab !== "today" || viewDay !== todayKey()) return;
    const t = S.tracks.find((x) => x.id === S.running.id);
    if (!t) return;
    const k = todayKey();
    const amt = document.querySelector(`[data-amt="${t.id}"]`);
    if (amt) amt.textContent = fmtAmt(t, val(k, t.id), targetFor(t, k));
    const row = document.querySelector(`[data-row="${t.id}"]`);
    if (row) {
      row.querySelector(".fill").style.width = `${ratio(t, k) * 100}%`;
      if (ratio(t, k) >= 1 && !row.classList.contains("done")) { row.classList.add("done"); toast(`${t.name} goal hit!`); }
    }
  }

  let toastT;
  function toast(msg) {
    let el = $(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove("show"), 1900);
  }

  /* events */
  // the day picker closes when you click anywhere else or press escape
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".daypick, [data-act=later], [data-act=rem-pick]")) document.querySelectorAll(".daypick").forEach((el) => el.remove());
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".daypick").forEach((el) => el.remove()); });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act],[data-tab]");
    if (!b) return;
    if (b.dataset.tab) {
      tab = b.dataset.tab; open = null; if (tab !== "today") viewDay = todayKey();
      if (document.body.classList.contains("mini")) setMini(false); // a tab in mini mode opens the full view there
      render(); return;
    }
    const id = b.dataset.id;
    const sid = b.dataset.sid;
    const t = S.tracks.find((x) => x.id === id);
    const k = viewDay;
    switch (b.dataset.act) {
      case "play": toggleTimer(id); return;
      case "pause": pauseResume(); break;
      case "stop": stopTimer(); swapOpen = false; break;
      case "timer-swap": swapOpen = !swapOpen; break;
      case "timer-to": { const t = S.tracks.find((x) => x.id === b.dataset.id); if (switchTimer(b.dataset.id)) toast(`now timing ${t.name}`); break; }
      case "skip-focus": finishFocus(); return;
      case "brk-start": if (S.brk) S.brk.start = Date.now(); break;
      case "brk-skip": finishBreak(true); return;
      case "inc": {
        const key = tab === "today" ? k : todayKey();
        setVal(key, id, stored(key, id) + 1);
        if (t && stored(key, id) === targetFor(t, key)) toast(`${t.name} goal hit!`);
        break;
      }
      case "dec": setVal(k, id, stored(k, id) - 1); break;
      case "open": open = open === id ? null : id; break;
      case "rename": {
        renaming = id;
        render();
        const f = document.querySelector(`[data-rename="${id}"]`);
        if (f) { f.focus(); f.select(); }
        return;
      }
      case "check": {
        if (!t) break;
        if (t.unit === "subs") {
          const nx = openSubs(t, k).find((x) => !x.done);
          if (nx) { nx.done = true; nx.doneOn = k; toast("subtask done!"); syncSubToGoal(t, nx); } else { open = id; toast("add a subtask first"); }
          break;
        }
        if (S.running && S.running.id === id) stopTimer();
        const g = targetFor(t, k);
        const v = stored(k, id);
        if (v >= g) setVal(k, id, prevVal[id] ?? 0);
        else { prevVal[id] = v; setVal(k, id, g); toast(`${t.name} done!`); }
        break;
      }
      case "skip": toast(`${t.name} off ${dayWord(k)}`); dayPlan(k).targets[id] = 0; if (S.running && S.running.id === id && k === todayKey()) stopTimer(); open = null; break;
      case "unset": delete dayPlan(k).targets[id]; break;
      case "addback": dayPlan(k).targets[id] = t.target; break;
      case "sub-check": {
        const s = t.subs.find((x) => x.id === sid);
        s.done = !s.done; s.doneOn = s.done ? k : null;
        if (s.done) toast("subtask done!");
        syncSubToGoal(t, s);
        break;
      }
      case "sub-del": {
        const x = t.subs.find((y) => y.id === sid);
        if (x && x.due && !x.done && !confirm(`remove "${x.text}"? it's due ${dateWord(x.due)}${timeWord(x.due)} and you won't be reminded.`)) return;
        t.subs = t.subs.filter((y) => y.id !== sid); break;
      }
      case "task-check": { const x = dayPlan(k).tasks.find((y) => y.id === sid); x.done = !x.done; if (x.done) toast("nice!"); break; }
      case "task-del": {
        const x = dayPlan(k).tasks.find((y) => y.id === sid);
        if (x && x.due && !x.done && !confirm(`remove "${x.text}"? it's due ${dateWord(x.due)}${timeWord(x.due)} and you won't be reminded.`)) return;
        dayPlan(k).tasks = dayPlan(k).tasks.filter((y) => y.id !== sid); break;
      }
      case "day-prev": viewDay = shiftKey(viewDay, -1); open = null; break;
      case "day-next": viewDay = shiftKey(viewDay, 1); open = null; break;
      case "day-today": viewDay = todayKey(); open = null; break;
      case "chart": S.charts[b.dataset.k] = b.dataset.v; if (b.dataset.k === "heat") heatMonth = 0; break;
      case "heat-month": heatMonth = Math.max(0, heatMonth + Number(b.dataset.n)); break;
      case "pomo-mode": S.pomo.on = b.dataset.v === "1"; if (S.running) { if (S.pomo.on) S.running.dur = S.pomo.focus * 60e3; else delete S.running.dur; } break;
      case "water": {
        const d = foodDay(todayKey()), n = Number(b.dataset.n);
        const next = d.water === n ? n - 1 : n;
        if (next > d.water) { d.lastDrink = Date.now(); if (!S.food.since) S.food.since = todayKey(); }
        d.water = next;
        if (next === (Number(S.food.water) || 8)) toast("water goal done!");
        break;
      }
      case "food-open": foodOpen = !foodOpen; break;
      case "fun-tap": {
        funAdding = false;
        const h = S.fun.items.find((x) => x.id === id);
        if (!h) break;
        if (funKind(h) !== "times") { funSet(viewDay, id, funAmt(viewDay, id) + funStep(h)); toast(`+${funFmt(h, funStep(h))} ${h.name}`); }
        else if (funDid(viewDay, id)) funSet(viewDay, id, 0);
        else { funSet(viewDay, id, 1); toast(`${h.name}, nice`); }
        break;
      }
      case "fun-open": funOpen = funOpen === id ? null : id; funAdding = false; break;
      case "course-rename": {
        renamingCourse = b.dataset.c; render();
        const f = document.querySelector(`[data-course="${CSS.escape(b.dataset.c)}"]`); if (f) { f.focus(); f.select(); }
        return;
      }
      case "misc-add": miscAdding = true; render(); { const f = document.querySelector('[data-add="task"]'); if (f) f.focus(); } return;
      case "fun-add": funAdding = true; funOpen = null; render(); { const f = document.querySelector('[data-add="fun"]'); if (f) f.focus(); } return;
      case "fun-color": { const h = S.fun.items.find((x) => x.id === id); if (h) h.color = b.dataset.c; break; }
      case "fun-kind": {
        const h = S.fun.items.find((x) => x.id === id), to = b.dataset.k;
        if (h && funKind(h) !== to) {
          const from = funKind(h);
          h.kind = to; h.step = to === "min" ? 15 : 1; h.goal = 0;
          // past days keep counting: "did it" becomes one step, any amount becomes "did it"
          Object.values(S.fun.log).forEach((d) => { if (d[id]) d[id] = to === "times" ? 1 : from === "times" ? h.step : d[id]; });
          if (to === "unit" && !h.unit) setTimeout(() => { const f = document.querySelector(`[data-fun="unit"][data-id="${id}"]`); if (f) f.focus(); }, 0);
        }
        break;
      }
      case "fun-per": { const h = S.fun.items.find((x) => x.id === id); if (h) h.per = b.dataset.p; break; }
      case "fun-day": {
        const h = S.fun.items.find((x) => x.id === id), d = b.dataset.day;
        if (h) funSet(d, id, funDid(d, id) ? 0 : funKind(h) === "times" ? 1 : funStep(h));
        break;
      }
      case "fun-amt": { const h = S.fun.items.find((x) => x.id === id); if (h) funSet(viewDay, id, Math.max(0, funAmt(viewDay, id) + Number(b.dataset.m))); break; }
      case "fun-up": { const i = S.fun.items.findIndex((x) => x.id === id); if (i > 0) S.fun.items.splice(i - 1, 0, S.fun.items.splice(i, 1)[0]); break; }
      case "fun-del": {
        const h = S.fun.items.find((x) => x.id === id);
        if (h && confirm(`remove ${h.name}? its history goes too`)) { S.fun.items = S.fun.items.filter((x) => x.id !== id); Object.values(S.fun.log).forEach((d) => delete d[id]); funOpen = null; }
        break;
      }
      case "food-del": { const d = foodDay(todayKey()); d.items = d.items.filter((x) => x.id !== b.dataset.fid); break; }
      case "toggle": {
        const key = b.dataset.k;
        if (key === "nudgeOn") S.nudge.on = !S.nudge.on;
        else if (key in S.pomo) S.pomo[key] = !S.pomo[key]; else S.show[key] = !S.show[key];
        break;
      }
      case "up": case "down": {
        const i = S.tracks.indexOf(t), j = b.dataset.act === "up" ? i - 1 : i + 1;
        if (j >= 0 && j < S.tracks.length) [S.tracks[i], S.tracks[j]] = [S.tracks[j], S.tracks[i]];
        break;
      }
      case "del":
        if (t && confirm(`delete "${t.name}" and its subtasks?`)) {
          if (S.running && S.running.id === id) S.running = null;
          S.tracks = S.tracks.filter((x) => x !== t);
        }
        break;
      case "day": {
        const d = Number(b.dataset.d);
        t.days = t.days.includes(d) ? t.days.filter((x) => x !== d) : [...t.days, d].sort();
        break;
      }
      case "addtrack": S.tracks.push(track(uid(), "new track", "min", 30, ALL, "")); break;
      case "newdaily": {
        const nt = track(uid(), "new daily", "min", 30, ALL, "");
        nt.color = COLORS[S.tracks.length % COLORS.length];
        S.tracks.push(nt);
        if (targetFor(nt, viewDay) <= 0) dayPlan(viewDay).targets[nt.id] = nt.target;
        renaming = nt.id;
        save(); render();
        setTimeout(() => { const i = document.querySelector(`[data-rename="${nt.id}"]`); if (i) { i.focus(); i.select(); } }, 30);
        return;
      }
      case "color": t.color = b.dataset.c; break;
      case "theme": S.theme = b.dataset.t; break;
      case "colors-reset": S.colors = { primary: null, secondary: null }; break;
      case "mood": { const e = S.journal[viewDay] = S.journal[viewDay] || { text: "", mood: null }; const cur = e.mood && moodOf(e.mood); e.mood = cur && cur.id === b.dataset.m ? null : b.dataset.m; break; }
      case "goday": viewDay = b.dataset.d; setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0); break;
      case "goal-del": { const g = S.goals.find((x) => x.id === b.dataset.gid); if (g && confirm(`delete the goal "${g.title}"?`)) S.goals = S.goals.filter((x) => x !== g); break; }
      case "ms-check": { const g = S.goals.find((x) => x.id === b.dataset.gid); const m = g && g.milestones.find((x) => x.id === sid); if (m) { m.done = msFrac(m) < 1; m.fraction = m.done ? 1 : 0; syncGoal(g); } break; }
      case "ms-del": { const g = S.goals.find((x) => x.id === b.dataset.gid); if (g) { g.milestones = g.milestones.filter((x) => x.id !== sid); syncGoal(g); } break; }
      case "unit": {
        if (!t || t.unit === b.dataset.u) break;
        if (S.running && S.running.id === t.id) stopTimer();
        t.unit = b.dataset.u;
        t.target = t.unit === "min" ? Math.max(t.target, 15) : t.unit === "subs" ? 1 : Math.max(1, Math.min(t.target, 10));
        Object.values(S.plan).forEach((p) => { delete p.targets[t.id]; });
        break;
      }
      case "edit-text": case "edit-mins": {
        editing = { sid, field: b.dataset.act === "edit-text" ? "text" : "mins" };
        render();
        const f = document.querySelector(`[data-edit="${editing.field}"][data-sid="${sid}"]`);
        if (f) { f.focus(); f.select && f.select(); }
        return;
      }
      case "goal-rename": {
        renamingGoal = b.dataset.gid;
        render();
        const f = document.querySelector(`[data-gtitle="${renamingGoal}"]`);
        if (f) { f.focus(); f.select(); }
        return;
      }
      case "goal-date": {
        const f = b.closest(".goal").querySelector(".hidden-date");
        try { f.showPicker(); } catch (err) { f.focus(); f.click(); }
        return;
      }
      case "heat": heatBy = b.dataset.h; render(); return;
      case "ms-frac": {
        const g = S.goals.find((x) => x.id === b.dataset.gid);
        const m = g && g.milestones.find((x) => x.id === sid);
        if (m) {
          const r = b.getBoundingClientRect();
          m.fraction = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 4) / 4;
          m.done = m.fraction >= 1;
          syncGoal(g);
        }
        break;
      }
      case "link-goal": t.goalId = b.dataset.g || null; break;
      case "ms-to-sub": {
        const g = S.goals.find((x) => x.id === t.goalId);
        const m = g && g.milestones.find((x) => x.id === sid);
        if (m) t.subs.push({ id: uid(), text: m.text, msId: m.id, due: null, src: "", done: false, doneOn: null });
        break;
      }
      case "pfp": {
        const inp = document.createElement("input");
        inp.type = "file"; inp.accept = "image/*";
        inp.onchange = () => {
          const file = inp.files[0];
          if (!file) return;
          const im = new Image();
          im.onload = () => {
            // square crop from the center, 256px, so it stays small to sync
            const side = Math.min(im.width, im.height), size = 256;
            const c = document.createElement("canvas");
            c.width = c.height = size;
            c.getContext("2d").drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, size, size);
            S.profile.avatar = c.toDataURL("image/jpeg", 0.86);
            URL.revokeObjectURL(im.src);
            save(); render(); toast("new profile picture!");
          };
          im.onerror = () => toast("couldn't read that picture");
          im.src = URL.createObjectURL(file);
        };
        inp.click();
        return;
      }
      case "pfp-reset": S.profile.avatar = null; break;
      case "photo-add": addPhotos(); return;
      case "photo-open": openPhoto(b.dataset.pid); return;
      case "photo-del": {
        const e = S.journal[viewDay];
        if (e) e.photos = (e.photos || []).filter((x) => x !== b.dataset.pid);
        fetch("api/photo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, op: "delete", id: b.dataset.pid }) }).catch(() => {});
        break;
      }
      case "journal-more": journalShown += 8; break;
      case "chat-clear": S.chat = []; break;
      case "backups": if (backupDays) { backupDays = null; break; } loadBackups(); return;
      case "sync-link": {
        showLink = !showLink;
        if (showLink) { try { navigator.clipboard.writeText(cloud.link()).then(() => toast("copied your sync link"), () => {}); } catch (e) { /* shown below to copy by hand */ } }
        break;
      }
      case "restore": restoreBackup(b.dataset.d); return;
      case "edit-due": {
        const x = findItem(sid);
        if (!x) return;
        const inp = document.createElement("input");
        inp.type = "date"; inp.className = "hidden-date";
        inp.value = x.due ? dkey(new Date(x.due)) : "";
        b.after(inp);
        inp.addEventListener("change", () => {
          if (!inp.value) { if (x.ext) { toast("school deadlines can't be cleared"); return; } x.due = null; }
          else { const old = x.due ? new Date(x.due) : null; x.due = fromKey(inp.value).setHours(old ? old.getHours() : 23, old ? old.getMinutes() : 59); x.dueSet = true; x.headsUp = false; }
          save(); render();
        });
        try { inp.showPicker(); } catch (err) { inp.click(); }
        return;
      }
      case "job-stage": {
        const j = S.jobs.find((x) => x.id === b.dataset.jid);
        if (j) { j.stage = STAGES[(STAGES.indexOf(j.stage) + 1) % STAGES.length]; j.updated = Date.now(); if (j.stage === "offer") toast("an offer!! so proud of you"); }
        break;
      }
      case "job-del": S.jobs = S.jobs.filter((x) => x.id !== b.dataset.jid); break;
      case "jobs-all": jobsAll = true; break;
      case "ex-check": { const x = examsOf(t).find((y) => y.id === b.dataset.eid); if (x) { x.doneOn = x.doneOn ? null : todayKey(); if (x.doneOn) toast("practice exam done! add your score"); } break; }
      case "ex-del": S.exams[id] = examsOf(t).filter((y) => y.id !== b.dataset.eid); break;
      case "lc-pick": lcPick = lcPick === b.dataset.pid ? null : b.dataset.pid; break;
      case "lc-log": lcLog(b.dataset.pid, b.dataset.how); lcPick = null; break;
      case "lc-topic": S.lc.topic = b.dataset.k; lcAll = false; lcTopicsAll = false; break;
      case "lc-topics": lcTopicsAll = !lcTopicsAll; break;
      case "lc-del": S.lc.probs = S.lc.probs.filter((x) => x.id !== b.dataset.pid); break;
      case "lc-all": lcAll = true; break;
      case "finder-kind": finder.kind = b.dataset.k; finder.data = null; finder.more = false; break;
      case "finder-more": finder.more = true; break;
      case "finder-applied": case "finder-hide": {
        const id = b.dataset.jid;
        jobPost(b.dataset.act === "finder-applied" ? "applied" : "hide", id);
        if (finder.data) finder.data.jobs = finder.data.jobs.filter((x) => x.id !== id);
        if (b.dataset.act === "finder-applied") {
          const t = S.tracks.find(isJobs);
          if (t) setVal(todayKey(), t.id, stored(todayKey(), t.id) + 1);
          toast("nice, +1 application");
        }
        break;
      }
      case "review-note": reviewNote(); return;
      case "rem-add": remAdding = !remAdding; break;
      case "rem-all": remAll = true; break;
      case "rem-save": {
        const text = ($('[data-rem="text"]') || {}).value || "", on = ($('[data-rem="on"]') || {}).value || todayKey();
        if (!text.trim()) { toast("type what to remember"); return; }
        S.reminders.push({ id: uid(), text: text.trim(), on, early: earlyFor(text), done: false, src: "" });
        remAdding = false; toast(daysUntil(on) > earlyFor(text) ? `it'll show up ${earlyFor(text)} days before` : "added");
        break;
      }
      case "pin-done": { const r = S.reminders.find((x) => x.id === b.dataset.sid); if (r) { r.seen = true; toast("it'll come back the day before"); } break; }
      case "later": case "rem-pick": {
        const o = subOwner(b.dataset.sid);
        const from = b.dataset.act === "later" ? shiftKey(viewDay < todayKey() ? todayKey() : viewDay, 1) : todayKey();
        if (b.dataset.act === "later" && o && o.x.due && dueKey(o.x.due) < from) { toast(`it's due ${dateWord(o.x.due)}${timeWord(o.x.due)}, so it can't move past that`); return; }
        // our own day buttons: the Mac app's web view never opens the built-in date popup
        const last = o && o.x.due ? dueKey(o.x.due) : shiftKey(from, 20);
        const days = [];
        for (let d = from; d <= last && days.length < 21; d = shiftKey(d, 1)) days.push(d);
        document.querySelectorAll(".daypick").forEach((el) => el.remove());
        if (!days.length) { toast("there's no day left before it's due"); return; }
        const pop = document.createElement("div");
        pop.className = "daypick";
        pop.setAttribute("role", "dialog");
        pop.innerHTML = `<div class="daypick-h">move ${o ? `"${esc(o.x.text)}"` : "it"} to${o && o.x.due ? ` <small>due ${dateWord(o.x.due)}${timeWord(o.x.due)}</small>` : ""}</div>
          <div class="daypick-days">${days.map((d) => `<button class="pill" data-act="rem-plan" data-sid="${b.dataset.sid}" data-day="${d}">${dateWord(fromKey(d).getTime())}</button>`).join("")}</div>
          <button class="daypick-x" data-act="daypick-close">cancel</button>`;
        document.body.appendChild(pop);
        return;
      }
      case "daypick-close": document.querySelectorAll(".daypick").forEach((el) => el.remove()); return;
      case "rem-plan": document.querySelectorAll(".daypick").forEach((el) => el.remove()); planSub(b.dataset.sid, b.dataset.day); return;
      case "rem-ok": { const o = subOwner(b.dataset.sid); if (o) o.x.headsUp = true; break; }
      case "rem-today": case "rem-keep": case "rem-skip": case "rem-done": case "rem-later": {
        const o = subOwner(b.dataset.sid);
        if (!o) break;
        const { t, x } = o, tk = todayKey(), act = b.dataset.act;
        if (act === "rem-skip" && x.due && !confirm(`stop tracking "${x.text}"? you won't be reminded before it's due ${dateWord(x.due)}${timeWord(x.due)}.`)) return;
        x.fresh = false;
        if (!t) {
          // a misc to-do from a class without a track
          const from = dayPlan(o.day);
          if (act === "rem-today" && o.day !== tk) { from.tasks = from.tasks.filter((y) => y.id !== x.id); dayPlan(tk).tasks.push(x); toast("added to today's misc"); }
          if (act === "rem-skip") from.tasks = from.tasks.filter((y) => y.id !== x.id);
          if (act === "rem-done") { x.done = true; }
          break;
        }
        if (act === "rem-today") { if (targetFor(t, tk) <= 0) dayPlan(tk).targets[t.id] = t.target; x.snooze = null; x.planOn = tk; toast(`added to today under ${t.name}`); }
        if (act === "rem-done") { x.done = true; x.doneOn = tk; }
        if (act === "rem-later") x.snooze = tk;
        if (act === "rem-skip") {
          t.subs = t.subs.filter((y) => y.id !== x.id);
          if (x.addedDay && !t.subs.some((y) => !y.done && y.due && dkey(new Date(y.due)) === x.addedDay)) delete dayPlan(x.addedDay).targets[t.id];
        }
        break;
      }
      case "school-connect": {
        const body = { op: "connect" };
        document.querySelectorAll("[data-school]").forEach((el) => { if (el.value.trim()) body[el.dataset.school] = el.value.trim(); });
        if (body.gsEmail && !body.gsPassword) { toast("add your Gradescope password too"); return; }
        if (Object.keys(body).length === 1) { toast("paste a link or token first"); return; }
        school.busy = true; render();
        schoolCall(body).then(() => { school.msg = ""; school.busy = false; schoolSync(); }).catch((e) => { school.msg = e.message; school.busy = false; render(); });
        return;
      }
      case "school-off": {
        const which = b.dataset.s, body = { op: "connect" };
        if (which === "infinite campus") { S.icOk = false; S.icInfo = ""; if (mac) mac.postMessage({ icLogout: true }); save(); render(); return; }
        if (which === "google classroom") body.classroom = "";
        else if (which === "gradescope") { body.gsEmail = ""; if (S.gsMac) { S.gsMac = false; mac && mac.postMessage({ gsLogout: true }); save(); } } else body[which] = "";
        schoolCall(body).then(() => render()).catch((e) => toast(e.message));
        return;
      }
      case "school-sync": schoolSync(); return;
      case "gc-connect": {
        // a plain browser tab opened right away (popup blockers), pointed at Google once the link is ready
        const tab = mac ? null : window.open("about:blank", "_blank");
        schoolCall({ op: "gc-start" }).then((j) => {
          if (mac) mac.postMessage({ openURL: j.url });
          else if (tab) tab.location = j.url;
          else location.href = j.url;
          render();
        }).catch((e) => { if (tab) tab.close(); toast(e.message); });
        return;
      }
      case "gc-check": gcCheck(true); return;
      case "ic-login": {
        const f = document.querySelector('[data-ic="url"]');
        let link = (f && f.value.trim()) || S.icUrl || "";
        if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
        if (!/^https:\/\/[^/\s]+\.[^/\s]+/i.test(link)) { toast("paste the link you use to sign in to Infinite Campus"); return; }
        S.icUrl = link.replace(/^http:/i, "https:"); save();
        mac.postMessage({ icLogin: S.icUrl });
        return;
      }
      case "gs-login": mac.postMessage({ gsLogin: true }); return;
      case "gs-pw": gsPw = true; break;
      case "wrap-open": wrapOpen = true; window.scrollTo({ top: 0, behavior: "smooth" }); break;
      case "wrap-note": wrapNote(); return;
      case "wrap-close": { const n = moveToTomorrow(); wrapOpen = false; S.wrapShut = wrapDay(); toast(n ? `moved ${n} to tomorrow. goodnight` : "goodnight"); break; }
      case "book-new":
        S.booksDone.push({ title: S.book.title, total: S.book.total, on: todayKey() });
        S.book = { title: "", page: 0, total: 0 };
        break;
      case "go-review": tab = "stats"; break;
      case "plan-day": planDay(); return;
      case "plan-toggle": planSuggest.items[+b.dataset.i].on = !planSuggest.items[+b.dataset.i].on; render(); return;
      case "plan-dismiss": planSuggest = null; render(); return;
      case "plan-accept": {
        planSuggest.items.filter((x) => x.on).forEach((x) => {
          const t = S.tracks.find((y) => y.id === x.track_id);
          if (!t || t.subs.some((y) => !y.done && y.text.toLowerCase() === x.text.toLowerCase())) return;
          t.subs.push({ id: uid(), text: x.text, msId: x.milestone_id || undefined, due: null, src: "", done: false, doneOn: null });
          if (!targetFor(t, todayKey())) dayPlan(todayKey()).targets[t.id] = t.target;
        });
        planSuggest = null; toast("added to today");
        break;
      }
      case "goal-open": openGoal = openGoal === b.dataset.gid ? null : b.dataset.gid; break;
      case "goal-bar": {
        const g = S.goals.find((x) => x.id === b.dataset.gid);
        const r = b.getBoundingClientRect();
        if (g) g.progress = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 20) * 5;
        break;
      }
      case "chat-toggle": S.ui = { ...(S.ui || {}), chat: !(!S.ui || S.ui.chat !== false) }; break;
      case "chat-send": sendChat(); return;
      case "wipe":
        if (confirm("clear all logged progress and to-dos? tracks, subtasks and anything with a deadline stay. this cannot be undone.")) {
          // deadlines are never wiped: dated to-dos stay on their days
          const keep = {};
          Object.entries(S.plan).forEach(([k, p]) => { const tasks = (p.tasks || []).filter((x) => x.due && !x.done); if (tasks.length) keep[k] = { targets: {}, tasks }; });
          S.log = {}; S.plan = keep; S.running = null; S.since = todayKey();
        }
        break;
      default: return;
    }
    save();
    render();
  });

  function endRename() { if (renaming) { renaming = null; render(); } }
  document.addEventListener("focusout", (e) => { if (e.target.dataset && e.target.dataset.edit) setTimeout(endEdit, 0); });
  const endGoalRename = () => { if (renamingGoal) { renamingGoal = null; render(); } };
  document.addEventListener("focusout", (e) => { if (e.target.dataset && e.target.dataset.gtitle) setTimeout(endGoalRename, 0); });
  document.addEventListener("focusout", (e) => { if (e.target.dataset && e.target.dataset.rename) setTimeout(endRename, 0); });
  document.addEventListener("keydown", (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.rename && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); endRename(); return; }
    if (el.dataset && el.dataset.edit && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); endEdit(); return; }
    if (el.dataset && el.dataset.course && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); finishCourse(el, e.key === "Enter"); return; }
    if (el.dataset && el.dataset.gtitle && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); endGoalRename(); return; }
    if (e.key === "Enter" && !e.shiftKey && el.id === "chatIn") { e.preventDefault(); sendChat(); return; }
    if (e.key !== "Enter" || !el.dataset || !el.dataset.add) return;
    const text = el.value.trim();
    if (!text) return;
    el.value = ""; // clear before the redraw, which keeps your place in this box
    if (el.dataset.add === "job") {
      // add one or several companies (comma or line separated); counting stays on the + button
      text.split(/[,\n]+/).map((x) => x.trim()).filter(Boolean).reverse().forEach((company) => {
        if (!S.jobs.some((j) => j.company.toLowerCase() === company.toLowerCase())) S.jobs.unshift({ id: uid(), company, stage: "applied", added: Date.now(), updated: Date.now() });
      });
    } else if (el.dataset.add === "fun") {
      if (!S.fun.items.some((x) => x.name.toLowerCase() === text.toLowerCase())) S.fun.items.push({ id: uid(), name: text.slice(0, 30), kind: "times", goal: 0, per: "week", color: COLORS[S.fun.items.length % COLORS.length], note: "" });
      funAdding = true; // stay open to add another; tapping anything else closes it
    } else if (el.dataset.add === "food") {
      el.value = "";
      addFood(text);
      return;
    } else if (el.dataset.add === "ex") {
      const t = S.tracks.find((x) => x.id === el.dataset.id);
      if (t) examsOf(t).push({ id: uid(), name: text, doneOn: null, score: "" });
    } else if (el.dataset.add === "lc") {
      const url = /^https?:\/\//.test(text) ? text : "";
      const slug = lcSlug(url), x = slug && TI150.find((y) => y.slug === slug);
      if (!(slug && S.lc.probs.some((p) => (p.slug || lcSlug(p.url)) === slug))) S.lc.probs.push({ id: uid(), name: x ? x.title.toLowerCase() : lcName(text).slice(0, 80), url, slug, topic: x ? x.topic : S.lc.topic, diff: x ? x.diff : "", crusoe: false, how: "todo", log: [] });
    } else if (el.dataset.add === "goal") {
      S.goals.push({ id: uid(), title: text, deadline: "", progress: 0, milestones: [], log: [] });
    } else if (el.dataset.add === "ms") {
      const g = S.goals.find((x) => x.id === el.dataset.gid);
      if (g) { g.milestones = (g.milestones || []).concat({ id: uid(), text, done: false, fraction: 0 }); syncGoal(g); }
    } else if (el.dataset.add === "sub") {
      const t = S.tracks.find((x) => x.id === el.dataset.id);
      t.subs.push({ id: uid(), text, due: null, src: "", done: false, doneOn: null });
    } else {
      dayPlan(viewDay).tasks.push({ id: uid(), text, due: null, src: "", done: false });
    }
    save();
    render();
    const again = document.querySelector(`[data-add="${el.dataset.add}"]${el.dataset.id ? `[data-id="${el.dataset.id}"]` : ""}${el.dataset.gid ? `[data-gid="${el.dataset.gid}"]` : ""}`);
    if (again) again.focus();
  });

  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset && (el.dataset.foodset || el.dataset.food || el.dataset.fun)) { render(); return; }
    if (el.dataset && el.dataset.book) {
      const f = el.dataset.book;
      if (f === "title") S.book.title = el.value.trim();
      else S.book[f] = Math.max(0, Math.round(Number(el.value) || 0));
      if (f === "page" && S.book.total && S.book.page >= S.book.total) toast(`finished ${S.book.title || "your book"}!`);
      save(); render(); return;
    }
    if (el.dataset && el.dataset.ex === "score") { const x = (S.exams[el.dataset.id] || []).find((y) => y.id === el.dataset.eid); if (x) x.score = el.value.trim(); save(); return; }
    if (el.dataset && el.dataset.lc === "interview") { S.lc.interview = el.value || ""; S.lc.from = el.value ? todayKey() : ""; save(); render(); return; }
    if (!el.dataset || !el.dataset.pf) return;
    const t = S.tracks.find((x) => x.id === el.dataset.id);
    const n = Math.max(0, Number(el.value) || 0);
    if (el.dataset.pf === "site") { t.site = el.value.trim(); school.at = 0; save(); render(); toast("checking it for exams next sync"); return; }
    if (el.dataset.pf === "unit") {
      if (S.running && S.running.id === t.id) stopTimer();
      t.unit = el.value;
      t.target = el.value === "min" ? Math.max(t.target, 15) : el.value === "subs" ? 1 : Math.max(1, Math.min(t.target, 10));
      delete dayPlan(viewDay).targets[t.id];
      save(); render(); return;
    }
    if (el.dataset.pf === "target") dayPlan(viewDay).targets[t.id] = n;
    if (el.dataset.pf === "logged") {
      if (S.running && S.running.id === t.id && viewDay === todayKey()) S.running = null;
      setVal(viewDay, t.id, n);
    }
    save();
    render();
  });

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset.pref) {
      S[el.dataset.pref] = el.dataset.pref === "good" ? Math.min(100, Math.max(10, Number(el.value) || 70)) : el.value.trim();
      save(); renderHeader(); return;
    }
    if (el.dataset.edit) {
      const x = findItem(el.dataset.sid);
      if (x) {
        if (el.dataset.edit === "text") x.text = el.value.trim() || x.text;
        else x.mins = Math.max(0, Math.round(Number(el.value) || 0)) || null;
        save();
      }
      return;
    }
    if (el.dataset.rename) {
      const t = S.tracks.find((x) => x.id === el.dataset.rename);
      if (t) {
        t.name = el.value.trim() || "untitled";
        const row = document.querySelector(`[data-row="${t.id}"] .name > span`);
        if (row) row.textContent = t.name;
        save(); renderHeader();
      }
      return;
    }
    if (el.dataset.journal) {
      const e2 = S.journal[viewDay] = S.journal[viewDay] || { text: "", mood: null };
      if (el.dataset.journal === "title") e2.title = el.value; else e2.text = el.value;
      save(); return;
    }
    if (el.dataset.color) {
      S.colors[el.dataset.color] = el.value; save(); applyAppearance(); return;
    }
    if (el.dataset.goal) {
      const g = S.goals.find((x) => x.id === el.closest("[data-gid]").dataset.gid);
      if (!g) return;
      if (el.dataset.goal === "title") g.title = el.value.trim() || "untitled goal";
      if (el.dataset.goal === "deadline") { g.deadline = el.value; save(); render(); return; }
      if (el.dataset.goal === "progress") {
        g.progress = Number(el.value);
        const card = el.closest(".goal");
        card.querySelector(".gbar i").style.width = `${g.progress}%`;
        card.querySelector(".gbar span").textContent = `${g.progress}%`;
      }
      save(); return;
    }
    if (el.dataset.prof) {
      const f = el.dataset.prof;
      if (f === "name") S.name = el.value.trim();
      else if (f === "focusGoal") S.profile.focusGoal = Math.max(0, Math.min(16, Number(el.value) || 0));
      else S.profile[f] = el.value;
      save(); renderHeader(); return;
    }
    if (el.dataset.fun) {
      const h = S.fun.items.find((x) => x.id === el.dataset.id);
      if (!h) return;
      const f = el.dataset.fun;
      const n = Math.max(0, Number(el.value) || 0);
      if (f === "goal") { h.goal = Math.min(100000, n); delete h.weekly; }
      else if (f === "step") h.step = n || (funKind(h) === "min" ? 15 : 1);
      else if (f === "today") funSet(viewDay, h.id, n);
      else if (f === "unit") h.unit = el.value.trim().slice(0, 20);
      else if (f === "name") { if (el.value.trim()) h.name = el.value.trim().slice(0, 30); }
      else if (f === "note") h.note = el.value.trim().slice(0, 60);
      save(); return; // redrawn on change, so typing isn't interrupted
    }
    if (el.dataset.foodset) {
      const f = el.dataset.foodset;
      S.food[f] = f === "limit" ? Math.max(0, Math.min(10000, Math.round(Number(el.value) || 0))) : Math.max(1, Math.min(16, Math.round(Number(el.value) || 8)));
      save(); return; // redrawn on change (leaving the box), so typing isn't interrupted
    }
    if (el.dataset.food === "cal") {
      const x = peekFood(todayKey()).items.find((y) => y.id === el.dataset.fid);
      if (x) { x.cal = el.value === "" ? null : Math.max(0, Math.round(Number(el.value) || 0)); save(); }
      return;
    }
    if (el.dataset.nudge) { S.nudge.time = el.value || "17:00"; save(); macSync(); return; }
    if (el.dataset.pomo) {
      const f = el.dataset.pomo;
      const n = Math.max(1, Math.round(Number(el.value) || 0));
      if (n) S.pomo[f] = n;
      if (f === "focus" && S.running && S.running.dur) S.running.dur = n * 60e3;
      save(); return;
    }
    const row = el.closest("[data-tid]");
    if (!row || !el.dataset.f) return;
    const t = S.tracks.find((x) => x.id === row.dataset.tid);
    const f = el.dataset.f;
    if (f === "name") t.name = el.value.trim() || "untitled";
    if (f === "target") t.target = Math.max(1, Number(el.value) || 1);
    if (f === "unit") { if (S.running && S.running.id === t.id) stopTimer(); t.unit = el.value; }
    save(); renderHeader();
  });

  $("#themeBtn").addEventListener("click", () => {
    S.theme = THEME_IDS[(THEME_IDS.indexOf(S.theme) + 1) % THEME_IDS.length];
    save(); render();
    toast(THEMES.find((t) => t.id === S.theme).label);
  });

  /* Liquid Glass: real refraction where the browser supports it, and a
     highlight that follows the pointer like light moving across glass */
  const canRefract = /Chrome\//.test(navigator.userAgent) && !mac;
  document.documentElement.classList.toggle("refract", canRefract);
  const card = $("#card");
  const sizeLens = () => {
    const m = $("#lensMap");
    const f = $("#liquid");
    if (m) { m.setAttribute("width", card.offsetWidth); m.setAttribute("height", card.offsetHeight); }
    if (f) { f.setAttribute("width", card.offsetWidth); f.setAttribute("height", card.offsetHeight); }
  };
  if (window.ResizeObserver) new ResizeObserver(sizeLens).observe(card);
  sizeLens();
  window.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  }, { passive: true });

  /* drag to reorder subtasks, milestones and misc to-dos */
  let drag = null;
  const listArray = (list) => {
    const [kind, id] = [list.slice(0, list.indexOf(":")), list.slice(list.indexOf(":") + 1)];
    if (kind === "sub") { const t = S.tracks.find((x) => x.id === id); return t && t.subs; }
    if (kind === "ms") { const g = S.goals.find((x) => x.id === id); return g && g.milestones; }
    if (kind === "task") return S.plan[id] && S.plan[id].tasks;
    if (kind === "tracks") return S.tracks;
    return null;
  };
  document.addEventListener("dragstart", (e) => {
    const li = e.target.closest && e.target.closest("[data-drag]");
    if (!li || (document.activeElement && document.activeElement.matches("input"))) return;
    drag = { list: li.dataset.drag, sid: li.dataset.sid };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", li.dataset.sid);
    requestAnimationFrame(() => li.classList.add("dragging"));
  });
  document.addEventListener("dragover", (e) => {
    const li = drag && e.target.closest && e.target.closest(`[data-drag="${drag.list}"]`);
    if (!li) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    document.querySelectorAll(".drop-before,.drop-after").forEach((x) => x.classList.remove("drop-before", "drop-after"));
    if (li.dataset.sid !== drag.sid) li.classList.add(e.clientY < r.top + r.height / 2 ? "drop-before" : "drop-after");
  });
  document.addEventListener("drop", (e) => {
    const li = drag && e.target.closest && e.target.closest(`[data-drag="${drag.list}"]`);
    if (!li) return;
    e.preventDefault();
    const arr = listArray(drag.list);
    const from = arr ? arr.findIndex((x) => x.id === drag.sid) : -1;
    if (from >= 0 && li.dataset.sid !== drag.sid) {
      const [item] = arr.splice(from, 1);
      let to = arr.findIndex((x) => x.id === li.dataset.sid);
      if (li.classList.contains("drop-after")) to += 1;
      arr.splice(to, 0, item);
      save();
    }
    drag = null; render();
  });
  document.addEventListener("dragend", () => {
    drag = null;
    document.querySelectorAll(".dragging,.drop-before,.drop-after").forEach((x) => x.classList.remove("dragging", "drop-before", "drop-after"));
  });

  let backupDays = null, showLink = false;
  async function loadBackups() {
    try {
      const r = await fetch("api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, op: "backups" }) });
      const j = await r.json();
      backupDays = j.days || [];
    } catch (e) { backupDays = []; toast("couldn't load backups"); }
    render();
  }
  async function restoreBackup(day) {
    if (!confirm(`go back to how everything was at the end of ${prettyDate(fromKey(day))}? anything since then will be replaced.`)) return;
    try {
      const r = await fetch("api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: cloud.key, op: "restore", day }) });
      const j = await r.json();
      if (!r.ok || !j.state) throw new Error(j.error || "restore failed");
      S = migrate(j.state);
      save(); render(); toast("restored!");
    } catch (e) { toast(e.message); }
  }

  function setMini(m) {
    document.body.classList.toggle("mini", m);
    window.scrollTo(0, 0); // otherwise a page scrolled down shows an empty window once it gets small
    if (!popped) { S.mini = m; save(); }
    if (mac) mac.postMessage({ mini: m });
  }

  /* taps: the same porcelain typing taps as irisli.vercel.app (Web Audio, no
     files), with a softer two-note click of its own. Muted with the sound button. */
  const taps = (() => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    let ac = null, master = null, noise = null;
    const unlock = () => {
      if (!Ctx || !S.pomo.sound) return;
      if (!ac) {
        ac = new Ctx();
        master = ac.createGain(); master.gain.value = 0.3; master.connect(ac.destination);
        noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.02), ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume();
    };
    const overtones = [{ ratio: 1, level: 0.55, fade: 0.009 }, { ratio: 1.59, level: 0.3, fade: 0.007 }, { ratio: 2.76, level: 0.16, fade: 0.005 }];
    const tap = (start, pitch, level, stretch) => {
      const breath = ac.createBufferSource(), shape = ac.createBiquadFilter(), touch = ac.createGain();
      breath.buffer = noise; shape.type = "bandpass"; shape.frequency.value = pitch * 1.8; shape.Q.value = 1.2;
      touch.gain.setValueAtTime(0.18 * level, start);
      touch.gain.exponentialRampToValueAtTime(0.0001, start + 0.002);
      breath.connect(shape).connect(touch).connect(master);
      breath.start(start); breath.stop(start + 0.01);
      for (const o of overtones) {
        const tone = ac.createOscillator(), gain = ac.createGain(), fade = o.fade * stretch;
        tone.type = "sine"; tone.frequency.value = pitch * o.ratio;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(o.level * level, start + 0.0007);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + fade);
        tone.connect(gain).connect(master);
        tone.start(start); tone.stop(start + fade + 0.01);
      }
    };
    const cues = {
      key: (t) => tap(t, 2500 + Math.random() * 700, 0.9, 1.2),
      thock: (t) => tap(t, 1800, 1, 2.4),
      // hop to it's own click: a soft low tap that answers itself a little higher, like a tiny "pip-pip"
      click: (t) => { tap(t, 2300, 0.85, 1.7); tap(t + 0.038, 3100, 0.5, 1.3); },
    };
    return {
      unlock,
      play(name) {
        if (!S.pomo.sound || !ac || ac.state !== "running") return;
        cues[name](ac.currentTime + 0.004);
      },
    };
  })();
  addEventListener("pointerdown", taps.unlock, { passive: true });
  addEventListener("keydown", taps.unlock);
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !e.target.matches || !e.target.matches("input, textarea")) return;
    if ([" ", "Enter", "Backspace"].includes(e.key)) taps.play("thock");
    else if (e.key.length === 1) taps.play("key");
  });
  document.addEventListener("click", (e) => { if (e.target.closest("button, [data-act], [data-tab]")) taps.play("click"); });

  $("#musicBtn").addEventListener("click", () => { S.music.open = !S.music.open; musicEditing = false; save(); renderMusic(); });
  $("#music").addEventListener("click", (e) => { if (e.target.closest('[data-act="music-edit"]')) { musicEditing = true; renderMusic(); } });
  $("#music").addEventListener("keydown", (e) => {
    const f = e.target.closest("[data-music]");
    if (!f) return;
    if (e.key === "Escape") { musicEditing = false; renderMusic(); return; }
    if (e.key !== "Enter") return;
    const v = f.value.trim();
    if (v && !spotifyRef(v)) { toast("that doesn't look like a spotify link"); return; }
    S.music.url = v; musicEditing = false; save(); renderMusic();
    toast(v ? "playlist saved" : "back to deep focus");
  });
  $("#soundBtn").addEventListener("click", () => {
    S.pomo.sound = !S.pomo.sound;
    save(); render();
    if (S.pomo.sound) chime(1);
    toast(S.pomo.sound ? "sound on" : "sound off");
  });
  $("#miniBtn").addEventListener("click", () => setMini(!document.body.classList.contains("mini")));
  window.hopSetMini = setMini;
  $("#popBtn").addEventListener("click", () => {
    window.open(location.href.split("#")[0] + "#mini", "hoptrack", "popup,width=340,height=260");
  });

  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    S = load();
    if (document.activeElement && document.activeElement.matches("input,select,textarea")) { renderHeader(); return; }
    render();
  });

  let lastDay = todayKey();
  setInterval(() => {
    if (todayKey() !== lastDay) { if (viewDay === lastDay) viewDay = todayKey(); lastDay = todayKey(); if (rollOver()) save(); render(); return; }
    tick();
  }, 1000);

  document.body.classList.toggle("mini", popped || !!S.mini);
  if (mac) mac.postMessage({ mini: document.body.classList.contains("mini") });
  if (rollOver()) save();
  if (rehomeClassWork()) save();
  render();
  cloud.start();
  // automatic school sync: on open, every 5 minutes, and when you come back after 2+ minutes
  const schoolDue = (gap) => (S.schoolOn || S.gsMac || !!mac) && Date.now() - school.at > gap;
  setTimeout(() => { if (schoolDue(0)) schoolSync(true); }, 4000);
  setInterval(() => { if (schoolDue(4.5 * 60e3)) schoolSync(true); }, 60e3);
  // job updates from your inbox: soon after opening, then every 15 minutes
  setTimeout(jobsInbox, 6000);
  setInterval(jobsInbox, 15 * 60e3);
  addEventListener("focus", () => { if (schoolDue(2 * 60e3)) schoolSync(true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && schoolDue(2 * 60e3)) schoolSync(true); });

})();
