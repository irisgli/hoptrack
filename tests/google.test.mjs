// Google Classroom reading, with Google faked: due dates in the window come in, turned-in work is done.
import { test } from "node:test";
import assert from "node:assert/strict";
import { classroom } from "../api/_google.js";

test("classroom assignments: due window, course names, and turned-in work", async () => {
  process.env.GOOGLE_CLIENT_ID = "id"; process.env.GOOGLE_CLIENT_SECRET = "secret";
  const now = new Date();
  const ymd = (days) => { const d = new Date(now.getTime() + days * 864e5); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; };
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    const ok = (o) => ({ ok: true, status: 200, json: async () => o });
    if (u.includes("oauth2.googleapis.com/token")) return ok({ access_token: "t" });
    if (u.includes("/courses?")) return ok({ courses: [{ id: "c1", name: "AP Biology" }] });
    if (u.includes("/studentSubmissions")) return ok({ studentSubmissions: [{ courseWorkId: "w2", state: "TURNED_IN" }] });
    if (u.includes("/courseWork?")) return ok({ courseWork: [
      { id: "w1", title: "enzymes lab", dueDate: ymd(3), dueTime: { hours: 7, minutes: 59 }, alternateLink: "https://classroom.google.com/w1" },
      { id: "w2", title: "cell quiz", dueDate: ymd(1), dueTime: { hours: 7, minutes: 59 } },
      { id: "w3", title: "old worksheet", dueDate: ymd(-20), dueTime: { hours: 7 } },
      { id: "w4", title: "no due date" },
    ] });
    throw new Error(`unexpected ${u}`);
  };
  try {
    const items = await classroom("refresh");
    assert.deepEqual(items.map((x) => [x.title, x.course, x.done]).sort(), [["cell quiz", "AP Biology", true], ["enzymes lab", "AP Biology", false]]);
    const lab = items.find((x) => x.id === "gc-w1");
    assert.equal(lab.src, "classroom");
    assert.equal(new Date(lab.due).getUTCHours(), 7);
  } finally { globalThis.fetch = real; }
});
