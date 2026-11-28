// Journal photos. Uploads need your sync key; each photo gets a long random id
// and is stored privately. Viewing a photo needs its id, which only lives in
// your own journal data, so it works like an unlisted link.
import { createHash, randomBytes } from "node:crypto";
import { get, put, del } from "@vercel/blob";

const KEY_RE = /^[A-Za-z0-9_-]{32,80}$/;
const ID_RE = /^[a-f0-9]{32}$/;
const MAX_BYTES = 2.5 * 1024 * 1024;
const path = (id) => `photos/${id}.jpg`;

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
    if (raw.length > MAX_BYTES * 1.4) throw new Error("too big");
  }
  return JSON.parse(raw || "{}");
}

function allowed(key) {
  if (!KEY_RE.test(key)) return false;
  const owners = String(process.env.HOPTRACK_OWNER_HASHES || "").split(",").map((s) => s.trim()).filter(Boolean);
  return !owners.length || owners.includes(createHash("sha256").update(key).digest("hex"));
}

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const id = new URL(req.url, "http://x").searchParams.get("id") || "";
      if (!ID_RE.test(id)) return send(res, 400, { error: "bad photo id" });
      const r = await get(path(id), { access: "private" });
      if (!r || r.statusCode !== 200) return send(res, 404, { error: "not found" });
      res.statusCode = 200;
      res.setHeader("content-type", "image/jpeg");
      res.setHeader("cache-control", "private, max-age=31536000, immutable");
      res.end(Buffer.from(await new Response(r.stream).arrayBuffer()));
      return;
    }
    if (req.method !== "POST") return send(res, 405, { error: "use GET or POST" });
    let body;
    try { body = await readBody(req); } catch { return send(res, 413, { error: "photo too big" }); }
    if (!allowed(String(body.key || ""))) return send(res, 403, { error: "this device isn't linked to your account" });

    if (body.op === "delete") {
      if (!ID_RE.test(String(body.id || ""))) return send(res, 400, { error: "bad photo id" });
      await del(path(body.id)).catch(() => {});
      return send(res, 200, { ok: true });
    }
    const m = String(body.data || "").match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return send(res, 400, { error: "send a jpeg" });
    const bytes = Buffer.from(m[1], "base64");
    if (bytes.length > MAX_BYTES) return send(res, 413, { error: "photo too big" });
    const id = randomBytes(16).toString("hex");
    await put(path(id), bytes, { access: "private", addRandomSuffix: false, contentType: "image/jpeg" });
    return send(res, 200, { id });
  } catch (e) {
    console.error("photo failed", e && e.name, e && e.message);
    return send(res, 502, { error: "storage is unavailable right now" });
  }
}
