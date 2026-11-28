// Bunny chat: reads what you say you did and turns it into goal updates,
// milestones, new goals or deadlines. The browser applies the returned actions.
import { createHash, randomBytes } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";

const KEY_RE = /^[A-Za-z0-9_-]{32,80}$/;
const MODEL = "claude-haiku-5-5";

const SYSTEM = `You are Bunny, a warm, low-key study buddy inside a personal productivity tracker for a college student.
The user tells you what they worked on, or pastes a deadline text (for example from a service called Instinct).
Keep their long-term goals and deadlines accurate with the tools:
- Goals are broken into milestones (the parts of the goal, like chapters or topics). Each milestone has a fraction done from 0 to 1.
- When they report progress, call update_goal with milestone_progress for every milestone that changed. Estimate partial work: "half of hashing" means hashing is 0.5. Never lower a fraction unless they say they lost ground.
- If they name parts of a goal that aren't milestones yet, call add_milestones first. Its result gives you the new milestone ids; then call update_goal with them.
- create_goal only when they ask for a new long-term goal. Include the parts they mention as milestones. Its result gives you the goal id and milestone ids.
- add_deadline when they mention or paste a due date. Match it to a track id when the course fits, otherwise use an empty track_id.
Use ids exactly as given in the context or in tool results. Dates are YYYY-MM-DD; resolve "tomorrow" or "Dec 5" against today's date in the context.
Then reply in one or two short, casual, lowercase sentences saying what you changed, including the goal's new percent if it changed. No emojis, no em dashes. Never mention ids or tools.`;

const str = { type: "string" };
const TOOLS = [
  {
    name: "update_goal",
    description: "Record progress on a goal's milestones after the user reports work.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        goal_id: str,
        milestone_progress: {
          type: "array",
          description: "Milestones whose fraction changed. Fraction is 0 to 1 (1 means finished).",
          items: {
            type: "object",
            properties: { milestone_id: str, fraction: { type: "number" } },
            required: ["milestone_id", "fraction"],
            additionalProperties: false,
          },
        },
        overall_percent: { type: "integer", description: "Your estimate of overall progress, 0 to 100. Used only if the goal has no milestones." },
        note: { type: "string", description: "Short note on what changed, under 120 characters." },
      },
      required: ["goal_id", "milestone_progress", "overall_percent", "note"],
      additionalProperties: false,
    },
  },
  {
    name: "add_milestones",
    description: "Add milestones (parts) to an existing goal. Returns their ids.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { goal_id: str, milestones: { type: "array", items: str } },
      required: ["goal_id", "milestones"],
      additionalProperties: false,
    },
  },
  {
    name: "create_goal",
    description: "Create a new long-term goal with its milestones. Returns the goal id and milestone ids.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        title: str,
        deadline: { type: "string", description: "YYYY-MM-DD, or empty string if none." },
        milestones: { type: "array", items: str },
      },
      required: ["title", "deadline", "milestones"],
      additionalProperties: false,
    },
  },
  {
    name: "add_deadline",
    description: "Add an assignment or event with a due date.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        title: str,
        due_date: { type: "string", description: "YYYY-MM-DD" },
        track_id: { type: "string", description: "Matching track id, or empty string." },
      },
      required: ["title", "due_date", "track_id"],
      additionalProperties: false,
    },
  },
];

const newId = () => randomBytes(5).toString("hex");

/** Records the action for the browser to apply and tells the model what happened, including any new ids. */
function runTool(name, input, actions) {
  if (name === "create_goal") {
    const id = newId();
    const milestones = (input.milestones || []).map((text) => ({ id: newId(), text }));
    actions.push({ type: name, id, title: input.title, deadline: input.deadline, milestones });
    return `created goal ${id}. milestones: ${milestones.map((m) => `${m.id} = ${m.text}`).join("; ") || "none"}`;
  }
  if (name === "add_milestones") {
    const milestones = (input.milestones || []).map((text) => ({ id: newId(), text }));
    actions.push({ type: name, goal_id: input.goal_id, milestones });
    return `added milestones: ${milestones.map((m) => `${m.id} = ${m.text}`).join("; ")}`;
  }
  actions.push({ type: name, ...input });
  return "applied";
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
    if (raw.length > 200000) throw new Error("too big");
  }
  return JSON.parse(raw || "{}");
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "use POST" });
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_HOPTRACK_KEY;
  if (!apiKey) return send(res, 503, { error: "no Claude API key connected yet" });
  let body;
  try { body = await readBody(req); } catch { return send(res, 413, { error: "too big or not JSON" }); }

  const key = String(body.key || "");
  if (!KEY_RE.test(key)) return send(res, 400, { error: "bad sync key" });
  const owners = String(process.env.HOPTRACK_OWNER_HASHES || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (owners.length && !owners.includes(createHash("sha256").update(key).digest("hex"))) {
    return send(res, 403, { error: "this device isn't linked to your account" });
  }

  const history = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length) return send(res, 400, { error: "nothing to say" });

  const context = JSON.stringify(body.context || {}).slice(0, 20000);
  const last = history.pop();
  const messages = [
    ...history,
    { role: "user", content: `Context (today, goals, tracks): ${context}\n\n${last.content}` },
  ];

  const client = new Anthropic({ apiKey });
  const actions = [];
  let reply = "";
  try {
    for (let turn = 0; turn < 5; turn++) {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "low" },
        system: SYSTEM,
        tools: TOOLS,
        messages,
      });
      if (response.stop_reason === "refusal") { reply = "i can't help with that one."; break; }
      reply = response.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").trim() || reply;
      const uses = response.content.filter((b) => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || !uses.length) break;
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content: uses.map((u) => {
          return { type: "tool_result", tool_use_id: u.id, content: runTool(u.name, u.input, actions) };
        }),
      });
    }
    return send(res, 200, { reply: reply || "updated!", actions });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return send(res, 503, { error: "the Claude API key isn't working" });
    if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: "too many messages, try again in a minute" });
    if (e instanceof Anthropic.APIError) return send(res, 502, { error: `Claude error ${e.status}` });
    console.error("chat failed", e && e.message);
    return send(res, 500, { error: "something went wrong" });
  }
}
