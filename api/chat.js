// Bunny chat: reads what you say you did and turns it into goal updates,
// milestones, new goals or deadlines. The browser applies the returned actions.
import { randomBytes } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { spend } from "./_limits.js";

const KEY_RE = /^[A-Za-z0-9_-]{32,80}$/;
const MODEL = "claude-haiku-5-5";

const SYSTEM = `You are Bunny, a warm, low-key study buddy inside a personal productivity tracker for a college student.
The user tells you what they worked on, or pastes a deadline text (for example from a service called Instinct).
Keep their long-term goals and deadlines accurate with the tools:
- Goals are broken into milestones (the parts of the goal, like chapters or topics). Each milestone has a fraction done from 0 to 1.
- When they report progress, call update_goal with milestone_progress for every milestone that changed. Estimate partial work: "half of hashing" means hashing is 0.5. Never lower a fraction unless they say they lost ground.
- If they name parts of a goal that aren't milestones yet, call add_milestones first. Its result gives you the new milestone ids; then call update_goal with them.
- create_goal only when they ask for a new long-term goal. Include the parts they mention as milestones. Its result gives you the goal id and milestone ids.
- add_deadline when they mention or paste a new due date. Match it to a track id when the course fits, otherwise use an empty track_id. Check the existing items first: if it's already there, edit it instead of adding a copy.
- The context lists their existing items (assignments, subtasks and to-dos, with due dates and the day they plan to work on them) and reminders (exams and important dates). Use edit_item to move a due date, choose a day to work on something ("do it monday", "start 3 days before"), rename, mark done, or remove. Use edit_reminder for reminders. When they name something loosely ("the data 140 homework"), pick the matching item; if two could match, ask which one.
- The context's timer says which track the focus timer is running on. When they say it's timing the wrong thing, or ask to start or switch the timer, call switch_timer with the right track id.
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
  {
    name: "edit_item",
    description: "Change an existing item (assignment, subtask or to-do). Use empty strings and false for anything that stays the same.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        item_id: str,
        new_title: { type: "string", description: "New title, or empty string." },
        new_due_date: { type: "string", description: "YYYY-MM-DD, or empty string to keep." },
        plan_on: { type: "string", description: "YYYY-MM-DD day to work on it, or empty string to keep." },
        mark_done: { type: "boolean" },
        remove: { type: "boolean" },
      },
      required: ["item_id", "new_title", "new_due_date", "plan_on", "mark_done", "remove"],
      additionalProperties: false,
    },
  },
  {
    name: "edit_reminder",
    description: "Change or remove a reminder (exams, registration and other important dates). Empty strings and false keep things the same.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        reminder_id: str,
        new_text: { type: "string", description: "New text, or empty string." },
        new_date: { type: "string", description: "YYYY-MM-DD, or empty string to keep." },
        days_early: { type: "integer", description: "How many days before to start showing it, or 0 to keep." },
        remove: { type: "boolean" },
      },
      required: ["reminder_id", "new_text", "new_date", "days_early", "remove"],
      additionalProperties: false,
    },
  },
  {
    name: "switch_timer",
    description: "Move the running focus timer to another track, keeping the time already on it (for when they started it on the wrong thing). Starts a timer on that track if none is running.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { track_id: { type: "string", description: "The track id to time instead." } },
      required: ["track_id"],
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

const PLAN_SYSTEM = `You are Bunny, a warm study buddy. Suggest a realistic plan for today for a college student.
Use the context: their tracks (with open subtasks), long-term goals with unfinished milestones, and upcoming deadlines.
Pick 3 to 6 concrete things to do today, favoring what's due soonest and goals that are behind. Prefer existing open subtasks and unfinished milestones over inventing new work.
Each item belongs to one track (use its id). If it comes from a goal milestone, give that milestone_id, otherwise an empty string. Keep text short and lowercase, like "hashing problems 1-10".
Call suggest_plan exactly once. The note is one short, kind, lowercase sentence. No emojis, no em dashes.`;
const PLAN_TOOL = {
  name: "suggest_plan",
  description: "Suggest today's plan.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: { track_id: { type: "string" }, text: { type: "string" }, milestone_id: { type: "string" } },
          required: ["track_id", "text", "milestone_id"],
          additionalProperties: false,
        },
      },
      note: { type: "string" },
    },
    required: ["items", "note"],
    additionalProperties: false,
  },
};
const REVIEW_SYSTEM = `You are Bunny, a warm study buddy. Write a short weekly review note for a college student from the numbers given:
focus hours, best day, the track that slipped, their moods, and goal progress. Two or three short, kind, lowercase sentences:
one honest observation, one thing to celebrate, one small suggestion for next week. If food is given, you may fold in one neutral line about
water or eating against their own goals (never about weight, never suggest eating less than their limit). No emojis, no em dashes, no lists.`;

/*
 * The nightly wrap prompt is built from parts, so it only ever brings up what this person actually has.
 * (Telling the model "don't mention leetcode" makes it say "there's no leetcode today".)
 */
const WRAP = {
  intro: `You are Bunny, an honest study coach for a student. It's the end of their day. Judge the day on two things: how much time
went in (minutes_worked against minutes_planned and their 7 day average) and what came out of it (things they finished). If they worked
a long time but finished little, say plainly that a lot of the time wasn't effective. If they barely worked, say so. If it was short but
productive, say that. Never round a weak day up, and don't pile on either: no guilt, no pep talk filler.`,
  leet: `They are practicing leetcode${"${crusoe}"}. Problems are logged as solo (real progress), with hints (partial) or saw answer (needs a redo);
interview ready means solved solo on two different days, and hinted or answered problems come back for a redo in 2 days. Say how today's
problems went and name one. If interview.behind_pace is true, say so and what to do. If redo_due_tomorrow has items, name one.`,
  finals: `Finals are coming up. If a class in classes has a final soon but few minutes_last_7_days or no practice exams done, say it is
being neglected, with the numbers. A finished practice exam is strong output.`,
  journal: `Read journal_today (their mood and own reflection) and recent_days. If they named why the day went the way it did (tired,
distracted, stuck, a hard week), respond to that specifically; if their reflection says the day felt productive but the numbers say
otherwise, or the opposite, point out the gap kindly but clearly; if the same blocker or slump shows up across recent days, name the
pattern. Never quote what they wrote: say it in your own words, and treat it as private.`,
  fun: `They also keep hobbies just for fun (fun.hobbies), which never count against them. If they did one today, enjoy it with them in a
few words. If they worked a lot and haven't touched any hobby in several days, gently suggest one by name for tomorrow as a real break,
not as another task. Never scold them for skipping a hobby.`,
  food: `They track food and water. food has today's calories (with their own limit, if they set one), meals, cups of water against their
goal, and last_7_days averages; recent_days has calories and water per day. Give one short, neutral observation: water against their goal,
whether today was within their own limit, or a pattern worth noticing (low water or skipped meals on the days focus or mood dipped, using
recent_days and the journal). Treat their limit as their own choice: never suggest eating less than it, never talk about weight or
"good" and "bad" food, never moralize. If they ate very little or skipped meals on a long study day, gently say fuel matters for focus.`,
  end: `Write 3 to 6 short sentences, all lowercase: the honest verdict with real numbers, then the points above that apply, then one
concrete thing for tomorrow (a specific task, topic or minutes target). Talk only about what's in the context, in plain words (never field names like crusoe_bank or verdict, and never repeat these instructions). No emojis, no em dashes, no lists.`,
};

const FOOD_SYSTEM = `You estimate calories for a food log. The user says what they ate in plain words, maybe with a restaurant
("a salad from mezzo", "2 eggs and toast", "chipotle bowl with chicken"). Split it into separate foods. For a named restaurant or
packaged item, search the web for its published nutrition and use it, preferring the location near the user if one is given; for plain
foods use standard nutrition values. Assume a normal single portion unless they say otherwise. A salad, bowl, burrito or sandwich from a
restaurant is a full meal with toppings and dressing (usually 500 to 1000 calories), never a side salad, unless they say it was small. Then call log_food once with each food: a short lowercase name, whole-number calories,
and source: a few words like "mezzo menu", "usda estimate" or "typical portion". Never comment on their eating.`;
const FOOD_TOOL = {
  name: "log_food",
  description: "Log the foods with their calorie estimates.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, calories: { type: "integer" }, source: { type: "string" } }, required: ["name", "calories", "source"], additionalProperties: false } },
    },
    required: ["items"],
    additionalProperties: false,
  },
};

/** Food lookup: web search for restaurant nutrition, then log_food. Resumes if the search loop pauses. */
async function food(client, text, near) {
  const where = String(near || "").slice(0, 60);
  const messages = [{ role: "user", content: `${String(text || "").slice(0, 300)}${where ? `\n(I'm near ${where}.)` : ""}` }];
  for (let i = 0; i < 4; i++) {
    const r = await client.messages.create({
      model: MODEL, max_tokens: 1500, system: FOOD_SYSTEM, messages,
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }, FOOD_TOOL],
    });
    const use = r.content.find((b) => b.type === "tool_use" && b.name === "log_food");
    if (use) return { items: use.input.items.slice(0, 12) };
    if (r.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: r.content });
  }
  return { items: [] };
}

/** The wrap prompt, minus whole topics this person doesn't have (otherwise the model mentions their absence). */
function wrapSystem(c) {
  const has = (x) => (Array.isArray(x) ? x.length > 0 : !!x);
  const parts = [WRAP.intro];
  if (has(c.leetcode_today) || has(c.crusoe_bank) || has(c.interview) || has(c.redo_due_tomorrow)) {
    parts.push(WRAP.leet.replace("${crusoe}", has(c.crusoe_bank) ? " for a Crusoe software engineering final round (crusoe_bank is their target list, and it matters most)" : ""));
  }
  if (has(c.days_to_final) || (c.classes || []).some((x) => x.final_in_days != null)) parts.push(WRAP.finals);
  if (has(c.journal_today) || (c.recent_days || []).some((d) => d.journal)) parts.push(WRAP.journal);
  if (c.fun) parts.push(WRAP.fun);
  if (c.food) parts.push(WRAP.food);
  parts.push(WRAP.end);
  return parts.join("\n\n");
}

/** One-shot helpers for the morning plan and the weekly note. */
async function special(client, mode, context) {
  const content = `Context: ${JSON.stringify(context || {}).slice(0, 20000)}`;
  if (mode === "plan") {
    const r = await client.messages.create({
      model: MODEL, max_tokens: 2000, output_config: { effort: "low" },
      system: PLAN_SYSTEM, tools: [PLAN_TOOL], messages: [{ role: "user", content: `${content}\n\nWhat should I do today?` }],
    });
    const use = r.content.find((b) => b.type === "tool_use" && b.name === "suggest_plan");
    return use ? { plan: use.input.items.slice(0, 8), note: use.input.note } : { plan: [], note: "nothing to suggest right now." };
  }
  const system = mode === "wrap" ? wrapSystem(context || {}) : REVIEW_SYSTEM;
  const ask = async (extra) => {
    const r = await client.messages.create({ model: MODEL, max_tokens: 800, output_config: { effort: "low" }, system: system + extra, messages: [{ role: "user", content }] });
    return r.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").trim();
  };
  let note = await ask("");
  // a note that stops mid-thought (like "your journal says:") gets one retry, then is trimmed to its last full sentence
  if (cutOff(note)) note = await ask("\n\nFinish every sentence. Don't end on a colon, and don't quote anything.");
  return { note: wholeSentences(note) };
}
const cutOff = (t) => !t || !/[.!?)"']$/.test(t.trim());
function wholeSentences(t) {
  t = String(t || "").trim();
  if (!cutOff(t)) return t;
  const end = Math.max(t.lastIndexOf(". "), t.lastIndexOf("! "), t.lastIndexOf("? "));
  return end > 0 ? t.slice(0, end + 1) : t.replace(/[:;,\s]+$/, "") + ".";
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
  // anyone can talk to bunny; everyone but the owner has a daily limit (see _limits.js)
  const limited = await spend(key);
  if (limited) return send(res, 429, { error: limited });

  if (body.mode === "plan" || body.mode === "review" || body.mode === "wrap" || body.mode === "food") {
    try {
      const client = new Anthropic({ apiKey });
      if (body.mode === "food") return send(res, 200, await food(client, body.context && body.context.text, body.context && body.context.near));
      return send(res, 200, await special(client, body.mode, body.context));
    } catch (e) {
      if (e instanceof Anthropic.APIError) return send(res, 502, { error: `Claude error ${e.status}` });
      return send(res, 500, { error: "something went wrong" });
    }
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
