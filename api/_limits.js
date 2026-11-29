// Daily limits on bunny (each message costs Claude credits). The owner's devices
// (HOPTRACK_OWNER_HASHES) are never limited. Everyone else gets a few dozen messages a
// day each, and all of them together share one daily budget, so a stranger can't run
// up the bill. Counts live in a small private blob per day.
import { createHash } from "node:crypto";
import { get, put } from "@vercel/blob";

export const PER_KEY = 40;
export const EVERYONE = 400;

const owners = () => String(process.env.HOPTRACK_OWNER_HASHES || "").split(",").map((s) => s.trim()).filter(Boolean);
export const hashKey = (key) => createHash("sha256").update(key).digest("hex");
export const isOwner = (key) => owners().includes(hashKey(key));

/**
 * Counts one bunny call for this key. Returns null when allowed, or a friendly reason when not.
 * If the counter can't be read or written, the call is allowed (a storage hiccup shouldn't break chat).
 */
export async function spend(key) {
  if (isOwner(key)) return null;
  const day = new Date().toISOString().slice(0, 10);
  const path = `usage/${day}.json`;
  let u = { keys: {}, total: 0 };
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (r && r.statusCode === 200) u = JSON.parse(await new Response(r.stream).text());
  } catch { /* first call today */ }
  const h = hashKey(key).slice(0, 16);
  if ((u.keys[h] || 0) >= PER_KEY) return "bunny's talked a lot today. back tomorrow!";
  if (u.total >= EVERYONE) return "bunny's resting for today. try again tomorrow";
  u.keys[h] = (u.keys[h] || 0) + 1;
  u.total += 1;
  try { await put(path, JSON.stringify(u), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" }); } catch { /* allow anyway */ }
  return null;
}
