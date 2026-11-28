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

  const track = (id, name, unit, target, days, match) => ({ id, name, unit, target, days: [...days], match, subs: [] });
  const defaults = () => ({
    v: 5, name: "iris", good: 70, mascot: null, theme: "paper", updatedAt: 0,
    colors: { primary: null, secondary: null }, journal: {}, goals: [], chat: [], jobs: [], reviews: {}, nudge: { on: false, time: "17:00" },
    profile: { motto: "", school: "UC Berkeley", focusGoal: 4 },
    pomo: { on: true, focus: 25, short: 5, long: 15, every: 4, autoBreak: true, sound: true },
    brk: null, pomoDone: { day: "", n: 0 }, pomoTotal: 0, show: { todos: true, coming: true }, since: todayKey(), mini: false,
    tracks: [
      track("cs188", "CS 188", "min", 60, ALL, "CS 188, COMPSCI 188"),
      track("cs187", "CS 187", "min", 60, ALL, "CS 187, COMPSCI 187"),
      track("data140", "DATA 140", "min", 60, ALL, "DATA 140, DATA C140, STAT C140, STAT 140"),
      track("jobs", "job apps", "count", 3, [1, 2, 3, 4, 5], ""),
      track("leet", "leetcode", "count", 2, ALL, ""),
      track("abs", "exercise + abs", "min", 30, ALL, ""),
      track("read", "reading", "min", 20, ALL, ""),
    ],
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
    s.nudge = { ...d.nudge, ...(s.nudge || {}) };
    s.chat = (s.chat || []).filter((m) => !(m.role === "assistant" && /^bunny can't talk right now/.test(m.text)));
    s.show = { ...d.show, ...(s.show || {}) };
    s.tracks = (s.tracks || []).map((t, i) => {
      const base = d.tracks.find((x) => x.id === t.id);
      const out = { subs: [], match: base ? base.match : "", color: COLORS[i % COLORS.length], ...t };
      if (t.id === "data140" && /^data 140$/i.test(t.name)) out.name = "DATA 140";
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
          if ((r.j.state.updatedAt || 0) > (S.updatedAt || 0)) { adopt(r.j.state, r.j.etag); setStatus("saved"); }
          else { meta.etag = r.j.etag; keep(); }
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
        if (force || (r.j.etag !== meta.etag && (r.j.state.updatedAt || 0) > (S.updatedAt || 0))) adopt(r.j.state, r.j.etag);
        else if (r.j.etag !== meta.etag && (S.updatedAt || 0) > (r.j.state.updatedAt || 0)) { meta.etag = r.j.etag; keep(); api.push(); return; }
        else if (r.j.etag === meta.etag && (S.updatedAt || 0) > (meta.pushedAt || 0)) { api.push(); return; }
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
  let statRange = 14;
  const prevVal = {};
  const popped = location.hash === "#mini";

  /* model */
  const dayPlan = (k) => (S.plan[k] = S.plan[k] || { targets: {}, tasks: [] });
  const peekPlan = (k) => S.plan[k] || { targets: {}, tasks: [] };
  const targetFor = (t, k) => {
    const ov = peekPlan(k).targets[t.id];
    if (ov !== undefined && ov !== null) return ov;
    return t.days.includes(fromKey(k).getDay()) ? t.target : 0;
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

  function dayScore(k) {
    const ts = activeTracks(k);
    const tasks = peekPlan(k).tasks;
    const n = ts.length + tasks.length;
    if (!n) return null;
    let sum = 0, done = 0;
    ts.forEach((t) => { const r = ratio(t, k); sum += r; if (r >= 1) done++; });
    tasks.forEach((x) => { if (x.done) { sum += 1; done++; } });
    return { score: sum / n, done, total: n };
  }
  const isGood = (k) => { const s = dayScore(k); return s && s.score * 100 >= S.good; };
  const openSubs = (t, k) => t.subs.filter((s) => !s.done || s.doneOn === k)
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
  function dueChip(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    const days = Math.round((fromKey(dkey(d)) - fromKey(todayKey())) / 864e5);
    const txt = days < 0 ? "overdue" : days === 0 ? "due today" : days === 1 ? "due tmrw" : days < 7 ? `due ${DAY_NAMES[d.getDay()]}` : `due ${d.getMonth() + 1}/${d.getDate()}`;
    return `<span class="due ${days <= 1 ? "hot" : ""}">${txt}</span>`;
  }

  /* timer */
  function stopTimer() {
    if (!S.running) return;
    if (S.running.paused != null) { S.running.start = Date.now() - S.running.paused; }
    const t = S.tracks.find((x) => x.id === S.running.id);
    const add = elapsedMin();
    if (t) setVal(todayKey(), t.id, stored(todayKey(), t.id) + add);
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
      $("#subLabel").textContent = r.dur ? `${run.name} · focus` : run.name;
      if (r.dur) $("#dots").innerHTML = sessionDots(true);
      pc.innerHTML = `<button class="rb solid" data-act="pause" aria-label="${r.paused != null ? "resume" : "pause"}">${r.paused != null ? I.play : I.pause}</button>`
        + (r.dur ? `<button class="rb" data-act="skip-focus" aria-label="finish this session now">${I.skip}</button>` : "")
        + `<button class="rb" data-act="stop" aria-label="stop">${I.stop}</button>`;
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
      const segs = activeTracks(k).map((t) => ratio(t, k)).concat(peekPlan(k).tasks.map((x) => (x.done ? 1 : 0)));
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
    ["pomo", "brk", "nudge"].forEach((id) => macPost(id, want[id] ? { schedule: { id, ...want[id] } } : { cancel: id }));
  }

  function renderMini(run) {
    const tk = todayKey();
    const next = run || activeTracks(tk).find((t) => ratio(t, tk) < 1);
    const mn = $("#miniNext");
    if (!next) { mn.innerHTML = "<span>all clear. go rest</span>"; return; }
    const ctl = next.unit === "min"
      ? `<button class="rb solid" data-act="play" data-id="${next.id}" aria-label="${run ? "pause" : "start"} ${esc(next.name)}">${run ? I.pause : I.play}</button>`
      : next.unit === "subs" ? "" : `<button class="rb solid" data-act="inc" data-id="${next.id}" aria-label="add one ${esc(next.name)}">${I.plus}</button>`;
    mn.innerHTML = `<span>${run ? "on" : "next"} <b>${esc(next.name)}</b> ${fmtAmt(next, val(tk, next.id), targetFor(next, tk))}</span>${ctl}`;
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
      ${o.done ? "" : (o.due ? `<button class="duebtn" data-act="edit-due" data-sid="${o.id}" title="change due date">${dueChip(o.due)}</button>` : `<button class="tchip" data-act="edit-due" data-sid="${o.id}" aria-label="set due date">+ due</button>`)}
      ${time}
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
    const from = shiftKey(tk, -14);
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
    S.tracks.forEach((t) => t.subs.forEach((x) => { if (!x.done && x.due && x.due < end) out.push({ text: x.text, due: x.due, where: t.name }); }));
    Object.values(S.plan).forEach((p) => (p.tasks || []).forEach((x) => { if (!x.done && x.due && x.due < end) out.push({ text: x.text, due: x.due, where: "misc" }); }));
    return out.sort((a, b) => a.due - b.due).slice(0, 10);
  }
  function dueStrip() {
    const items = upcoming();
    if (!items.length) return "";
    const label = (ms) => {
      const days = Math.round((fromKey(dkey(new Date(ms))) - fromKey(todayKey())) / 864e5);
      return days < 0 ? "late" : days === 0 ? "today" : days === 1 ? "tmrw" : DAY_NAMES[new Date(ms).getDay()];
    };
    return `<div class="sec-h">this week</div><div class="duestrip">${items.map((x) => {
      const l = label(x.due);
      return `<div class="duecard ${l === "late" || l === "today" ? "hot" : ""}" title="${esc(x.where)}"><b>${l}</b><span>${esc(x.text)}</span></div>`;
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

  /* week in review */
  function weekNumbers() {
    const days = Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i - 6)));
    let focus = 0, best = null;
    days.forEach((k) => {
      S.tracks.forEach((t) => { if (t.unit === "min") focus += val(k, t.id); });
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
    const chatOpen = S.ui && S.ui.chat !== false;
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
      } else if (a.type === "add_deadline") {
        const due = a.due_date ? fromKey(a.due_date).setHours(23, 59) : null;
        const t = S.tracks.find((x) => x.id === a.track_id);
        if (t) t.subs.push({ id: uid(), text: a.title, due, src: "from bunny chat", done: false, doneOn: null });
        else dayPlan(a.due_date || todayKey()).tasks.push({ id: uid(), text: a.title, due, src: "", done: false });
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
      const nextLine = left.length
        ? `<div class="sublist">${left.map((x) => `<div class="nextsub"><button class="check mini" data-act="sub-check" data-id="${t.id}" data-sid="${x.id}" aria-label="finish ${esc(x.text)}">${I.check}</button><span class="ntxt">${esc(x.text)}</span>${x.mins ? `<span class="more">${fmtMin(x.mins)}</span>` : ""}</div>`).join("")}</div>`
        : "";
      let ctl = "";
      if (t.unit === "min") {
        const live = running && S.running.paused == null;
        if (isToday) ctl = `<button class="rb ${running ? "solid" : ""}" data-act="play" data-id="${t.id}" aria-label="${live ? "pause" : "start"} timer for ${esc(t.name)}">${live ? I.pause : I.play}</button>`;
      } else if (t.unit === "count") {
        ctl = `<button class="rb" data-act="dec" data-id="${t.id}" aria-label="minus one">${I.minus}</button><button class="rb solid" data-act="inc" data-id="${t.id}" aria-label="plus one">${I.plus}</button>`;
      }
      const isOpen = open === t.id;
      const panel = isOpen ? `<div class="panel" style="--c:${t.color}">
          ${subs.length ? `<ul class="subs">${subs.map((s) => itemRow(s, "sub", `data-id="${t.id}"`, `sub:${t.id}`)).join("")}</ul>` : ""}
          <input class="addin" data-add="sub" data-id="${t.id}" placeholder="add a subtask" maxlength="120">
          ${goalLinkUI(t)}
          <div class="kv">
            <label>goal ${esc(word)} <input class="numin" type="number" min="0" data-pf="target" data-id="${t.id}" value="${g}">
              ${unitPills(t)}</label>
            ${t.unit === "min" ? `<label>logged <input class="numin" type="number" min="0" data-pf="logged" data-id="${t.id}" value="${Math.floor(val(k, t.id))}"> min</label>` : ""}
          </div>
          <div class="kv"><button class="link" data-act="skip" data-id="${t.id}">skip ${esc(word)}</button>${peekPlan(k).targets[t.id] !== undefined ? `<button class="link" data-act="unset" data-id="${t.id}">use usual goal (${t.target})</button>` : ""}</div>
        </div>` : "";
      return `<div class="row ${left.length ? "has-subs" : ""} ${r >= 1 ? "done" : ""} ${running ? "running" : ""} ${isOpen ? "opened" : ""}" data-row="${t.id}" style="--c:${t.color}">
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

    const tasks = peekPlan(k).tasks;
    const taskSec = `<div class="sec"><div class="sec-h">misc <small>one-off stuff, not part of a track</small></div><div class="box">
        ${tasks.length ? `<ul class="subs">${tasks.map((x) => itemRow(x, "task", "", `task:${k}`)).join("")}</ul>` : ""}
        <input class="addin" data-add="task" placeholder="add something" maxlength="120">
      </div></div>`;

    const off = S.tracks.filter((t) => targetFor(t, k) <= 0);
    const offLine = off.length ? `<div class="offday">off ${esc(word)}: ${off.map((t) => `<button class="chipbtn" data-act="addback" data-id="${t.id}">+ ${esc(t.name)}</button>`).join("")}</div>` : "";
    const dow = new Date().getDay();
    const weekLink = isToday && (dow === 0 || dow === 1) ? `<button class="link weeklink" data-act="go-review">your week in review</button>` : "";
    const list = (isToday ? dueStrip() + weekLink + planUI() : "")
      + `<div class="sec-h daily-h"><span>daily</span>${isToday && !planSuggest ? `<button class="link plan-btn" data-act="plan-day">plan my day</button>` : ""}</div>`
      + (ts.length ? `<div class="list">${rows}</div>` : `<div class="empty">nothing planned. bring a track back below</div>`);
    return nav + list + (S.show.todos ? taskSec : "") + offLine;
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

  function barChart(n) {
    const W = 340, H = 150, top = 16, bottom = 22;
    const days = Array.from({ length: n }, (_, i) => addDays(new Date(), i - n + 1));
    const bw = W / n, ch = H - top - bottom;
    const gy = top + ch * (1 - S.good / 100);
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="daily completion, last ${n} days">`;
    out += `<path d="M0 ${H - bottom} H${W}" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.5" fill="none"/>`;
    out += `<path d="M0 ${gy} H${W}" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="4 4" fill="none"/>`;
    days.forEach((d, i) => {
      const k = dkey(d);
      const s = k >= S.since ? dayScore(k) : null;
      const p = s ? s.score : 0;
      const h = p > 0 ? Math.max(p * ch, 3) : 0;
      const x = i * bw + bw * 0.2, w = bw * 0.6;
      const y = H - bottom - h;
      const isT = k === todayKey();
      out += h > 0
        ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(5, w / 3)}" fill="var(--ink)" opacity="${isT ? 1 : 0.4 + 0.5 * p}"><title>${k}: ${Math.round(p * 100)}%</title></rect>`
        : `<rect x="${x}" y="${H - bottom - 2}" width="${w}" height="2" rx="1" fill="var(--ink)" opacity=".2"/>`;
      if (n <= 14 || i % 5 === n % 5 || isT) {
        const lab = n <= 14 ? DAY_LETTERS[d.getDay()] : `${d.getMonth() + 1}/${d.getDate()}`;
        out += `<text x="${x + w / 2}" y="${H - 5}" text-anchor="middle" font-size="${n > 14 ? 10 : 12}" opacity="${isT ? 1 : 0.55}">${lab}</text>`;
      }
      if (p > 0 && n <= 14) out += `<text x="${x + w / 2}" y="${y - 4}" text-anchor="middle" font-size="10.5" opacity=".65">${Math.round(p * 100)}</text>`;
    });
    return out + "</svg>";
  }

  let heatBy = "all"; // "all", a track id, or "mood"
  // How full a day's square is: the whole day, one track, or that day's mood.
  function heatValue(k) {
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
  function heatmap() {
    const weeks = 17, cell = 16, gap = 3;
    const today = new Date();
    const start = addDays(today, -((weeks - 1) * 7 + today.getDay()));
    const W = weeks * (cell + gap), H = 7 * (cell + gap) + 14;
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="consistency calendar">`;
    let lastMonth = -1;
    for (let c = 0; c < weeks; c++) {
      const colDate = addDays(start, c * 7);
      if (colDate.getMonth() !== lastMonth) {
        lastMonth = colDate.getMonth();
        out += `<text x="${c * (cell + gap)}" y="10" font-size="10.5" opacity=".55">${MONTHS[lastMonth]}</text>`;
      }
      for (let r = 0; r < 7; r++) {
        const d = addDays(start, c * 7 + r);
        if (d > today) continue;
        const k = dkey(d);
        const v = k >= S.since || heatBy === "mood" ? heatValue(k) : null;
        const x = c * (cell + gap), y = 14 + r * (cell + gap);
        const fillH = v ? Math.max(v.p > 0 ? 2.5 : 0, v.p * cell) : 0;
        out += `<g><title>${prettyDate(d)}: ${v ? v.label : "nothing"}</title>`
          + `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="var(--ink)" opacity="${v ? 0.1 : 0.05}"/>`
          + (v && v.mood ? `<g transform="translate(${x - 1} ${y - 1}) scale(${(cell + 2) / 24})">${moodFace(v.mood, true)}</g>` : "")
          + (fillH ? `<clipPath id="hc${c}_${r}"><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4"/></clipPath><rect x="${x}" y="${y + cell - fillH}" width="${cell}" height="${fillH}" fill="var(--btn)" clip-path="url(#hc${c}_${r})"/>` : "")
          + (k === todayKey() ? `<rect x="${x + .75}" y="${y + .75}" width="${cell - 1.5}" height="${cell - 1.5}" rx="3.5" fill="none" stroke="var(--ink)" stroke-width="1.3"/>` : "")
          + `</g>`;
      }
    }
    return out + "</svg>";
  }

  function renderStats() {
    const { cur, best } = streaks();
    const week = Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i - 6)));
    let focusMin = 0, scoreSum = 0, scored = 0, todos = 0, steps = 0;
    week.forEach((k) => {
      S.tracks.forEach((t) => { if (t.unit === "min") focusMin += val(k, t.id); });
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
      <div class="h"><span>daily progress <small>dashed line = ${S.good}%</small></span><span class="seg">${[7, 14, 30].map((n) => `<button data-act="range" data-n="${n}" class="${n === statRange ? "on" : ""}">${n}d</button>`).join("")}</span></div>
      <div class="chart">${barChart(statRange)}</div>
      <div class="h"><span>last 7 days by track</span><small>${steps} subtasks · ${todos} to-dos done</small></div>
      <div class="wk">${per}</div>
      <div class="h"><span>consistency</span><small>best streak ${best}</small></div>
      <div class="heatpills">${[["all", "everything"], ...S.tracks.map((t) => [t.id, t.name]), ["mood", "mood"]].map(([id, l]) => `<button class="upill ${heatBy === id ? "on" : ""}" data-act="heat" data-h="${esc(id)}">${esc(l)}</button>`).join("")}</div>
      <div class="chart">${heatmap()}</div>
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
        <div class="btns">${tog("todos", S.show.todos, "show misc")}</div>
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
        <div class="btns"><button class="pill" data-act="backups">backups</button><button class="pill danger" data-act="wipe">clear history</button></div>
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
    $("#view").innerHTML = tab === "today" ? renderToday() : tab === "stats" ? renderStats() : tab === "me" ? renderMe() : tab === "journal" ? renderJournal() : tab === "goals" ? renderGoals() : renderEdit();
    document.querySelectorAll(".ib[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    const av = $(".avatar");
    if (av) {
      if (S.profile.avatar) { av.className = "avatar photo"; av.innerHTML = ""; av.style.cssText = `background-image:url("${S.profile.avatar}")`; }
      else { const m = $("#mascot"); av.className = `avatar ${m.className}`; av.style.cssText = m.style.cssText; av.innerHTML = m.innerHTML; }
    }
    $("#soundBtn").classList.toggle("muted", !S.pomo.sound);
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
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act],[data-tab]");
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; open = null; if (tab !== "today") viewDay = todayKey(); render(); return; }
    const id = b.dataset.id;
    const sid = b.dataset.sid;
    const t = S.tracks.find((x) => x.id === id);
    const k = viewDay;
    switch (b.dataset.act) {
      case "play": toggleTimer(id); return;
      case "pause": pauseResume(); break;
      case "stop": stopTimer(); break;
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
      case "sub-del": t.subs = t.subs.filter((x) => x.id !== sid); break;
      case "task-check": { const x = dayPlan(k).tasks.find((y) => y.id === sid); x.done = !x.done; if (x.done) toast("nice!"); break; }
      case "task-del": dayPlan(k).tasks = dayPlan(k).tasks.filter((y) => y.id !== sid); break;
      case "day-prev": viewDay = shiftKey(viewDay, -1); open = null; break;
      case "day-next": viewDay = shiftKey(viewDay, 1); open = null; break;
      case "day-today": viewDay = todayKey(); open = null; break;
      case "range": statRange = Number(b.dataset.n); break;
      case "pomo-mode": S.pomo.on = b.dataset.v === "1"; if (S.running) { if (S.pomo.on) S.running.dur = S.pomo.focus * 60e3; else delete S.running.dur; } break;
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
      case "restore": restoreBackup(b.dataset.d); return;
      case "edit-due": {
        const x = findItem(sid);
        if (!x) return;
        const inp = document.createElement("input");
        inp.type = "date"; inp.className = "hidden-date";
        inp.value = x.due ? dkey(new Date(x.due)) : "";
        b.after(inp);
        inp.addEventListener("change", () => { x.due = inp.value ? fromKey(inp.value).setHours(23, 59) : null; save(); render(); });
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
      case "review-note": reviewNote(); return;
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
      case "chat-toggle": S.ui = { ...(S.ui || {}), chat: !(S.ui && S.ui.chat !== false) }; break;
      case "chat-send": sendChat(); return;
      case "wipe":
        if (confirm("clear all logged progress and to-dos? tracks and subtasks stay. this cannot be undone.")) { S.log = {}; S.plan = {}; S.running = null; S.since = todayKey(); }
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
    if (el.dataset && el.dataset.gtitle && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); endGoalRename(); return; }
    if (e.key === "Enter" && !e.shiftKey && el.id === "chatIn") { e.preventDefault(); sendChat(); return; }
    if (e.key !== "Enter" || !el.dataset || !el.dataset.add) return;
    const text = el.value.trim();
    if (!text) return;
    if (el.dataset.add === "job") {
      // add one or several companies (comma or line separated); counting stays on the + button
      text.split(/[,\n]+/).map((x) => x.trim()).filter(Boolean).reverse().forEach((company) => {
        if (!S.jobs.some((j) => j.company.toLowerCase() === company.toLowerCase())) S.jobs.unshift({ id: uid(), company, stage: "applied", added: Date.now(), updated: Date.now() });
      });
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
    if (!el.dataset || !el.dataset.pf) return;
    const t = S.tracks.find((x) => x.id === el.dataset.id);
    const n = Math.max(0, Number(el.value) || 0);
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

  let backupDays = null;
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
  render();
  cloud.start();

})();
