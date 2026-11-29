// Where Google sends the browser back after someone signs in to connect Google Classroom.
// Parks the token for the app to pick up (see _google.js) and shows a little "go back" page.
import { finishLink } from "./_google.js";

const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>hop to it</title><style>body{font:18px/1.5 -apple-system,system-ui,sans-serif;background:#d6e1ea;color:#2f3f5c;display:grid;place-items:center;min-height:100vh;margin:0}
main{background:#fbf8f2;border-radius:24px;padding:32px 36px;max-width:340px;text-align:center}h1{font-size:22px;margin:0 0 8px}p{margin:0;opacity:.8}</style></head>
<body><main><h1>${title}</h1><p>${body}</p></main></body></html>`;

export default async function handler(req, res) {
  const u = new URL(req.url, `https://${req.headers.host}`);
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  if (u.searchParams.get("error")) {
    res.statusCode = 200;
    return res.end(page("not connected", "Google Classroom wasn't connected. you can close this tab and try again from the app."));
  }
  try {
    await finishLink(req.headers.host, u.searchParams.get("state"), u.searchParams.get("code"));
    res.statusCode = 200;
    res.end(page("Google Classroom connected!", "you can close this tab and go back to hop to it. your assignments will show up in a moment."));
  } catch (e) {
    res.statusCode = 400;
    res.end(page("hmm, that didn't work", String(e.message).replace(/[<>&]/g, "")));
  }
}
