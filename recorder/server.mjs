// Local-only recorder for the JEV forest page. Never deployed.
// Serves the repository folder on http://127.0.0.1:8817 and answers
//   POST /jev-step  { frame: "data:image/jpeg;base64,..." }  -> JEV's answers for one step
//   POST /save-run  { ...run }                               -> writes lab/jev-forest-h3n8/run.json
// The TypeSafe key is read from jev-key.txt in this folder (never printed, never committed).
import http from "node:http";
import { readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { box, choice, image, noul, TypeSafeClient } from "@typesafe-ai/sdk";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, "..");
const PAGE = path.join(SITE, "lab/jev-forest-h3n8");
const PORT = +(process.env.PORT || 8817);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".css": "text/css", ".svg": "image/svg+xml" };

let client = null, logo = null;
async function getClient() {
  if (client) return client;
  let key = "";
  try { key = (await readFile(path.join(HERE, "jev-key.txt"), "utf8")).trim(); } catch {}
  if (!key) throw Object.assign(new Error("No key yet: paste your Jev API key into jev-key.txt in the recorder folder."), { status: 503 });
  client = new TypeSafeClient({ apiKey: key, baseURL: "https://api.typesafe.ai",
    defaultHeaders: { "TypeSafe-Danger-Zone-Images": "true" } });
  logo = await readFile(path.join(HERE, "jev-logo.png"));
  return client;
}

const QUESTIONS = {
  seen: noul("Is the symbol <logo> painted on top of one of the round plinths in <view>?"),
  go: choice(
    "<view> is what an explorer sees while searching a field of round plinths for the one with <logo> painted on top. " +
    "Plinths with white sides have already been checked. Plinths with dark sides have not been checked yet. " +
    "A tall grey wall marks the edge of the field. Which way should the explorer walk next to reach unchecked plinths?",
    {
      left: "Turn left: the logo, or the most dark-sided unchecked plinths, are on the left of the view",
      straight: "Keep straight: the logo, or the most dark-sided unchecked plinths, are in the middle of the view",
      right: "Turn right: the logo, or the most dark-sided unchecked plinths, are on the right of the view",
      turn_around: "Turn around: the view ahead is only wall or white-sided checked plinths",
    }),
};

// three-way version (left, straight, right), as in the original brief: no "turn around" for the model to bounce on
const QUESTIONS3 = { seen: QUESTIONS.seen, go: choice(
  "<view> is what an explorer sees while searching a field of round plinths for the one with <logo> painted on top. " +
  "Plinths with white sides have already been checked. Plinths with dark sides have not been checked yet. " +
  "A tall grey wall marks the edge of the field. Which way should the explorer walk next to reach unchecked plinths?",
  { left: "Turn left: the logo, or the most dark-sided unchecked plinths, are on the left of the view, or there is wall ahead and more open field to the left",
    straight: "Keep straight: the logo, or the most dark-sided unchecked plinths, are in the middle of the view",
    right: "Turn right: the logo, or the most dark-sided unchecked plinths, are on the right of the view, or there is wall ahead and more open field to the right" }) };
async function step(frameDataUrl, model, three) {
  const c = await getClient();
  const bytes = Buffer.from(frameDataUrl.split(",")[1], "base64");
  const view = image(bytes);
  const r = await c.systemOne({ state: "The explorer's current view is <view>. The logo being searched for is <logo>.",
    questions: three ? QUESTIONS3 : QUESTIONS, assets: { "<view>": view, "<logo>": image(logo) },
    ...(/^jev-[\w.-]+$/.test(model || "") ? { model } : {}) });
  const out = { model: r.model, seen: r.answers.seen.noul, go: r.answers.go, usage: r.usage };
  if (out.seen >= 0.5) {
    try {
      const b = await c.systemOne({ state: image(bytes),
        questions: { where: box("The round plinth whose top shows an outlined symbol of two interlocking hexagonal blocks") },
        model: "jev-preview" });
      out.box = b.answers.where.box; out.boxConfidence = b.answers.where.confidence;
    } catch (e) { out.boxError = String(e.message).slice(0, 200); }
  }
  return out;
}

// ---- "Where's Prod?" page: find the hard-hat worker in a crowd of tech gods ----
const PROD_Q = {
  seen: noul("Is the worker shown in <prod> (yellow hard hat, orange hi-vis vest, standing on the ground) one of the figures in <view>?"),
  go: choice(
    "<view> is what an explorer sees while searching a crowd of cardboard cut-out figures for the worker shown in <prod>. " +
    "Figures in full colour have not been checked yet. Figures faded to dark grey have already been checked. " +
    "A tall grey wall marks the edge of the field. Which way should the explorer walk next to reach unchecked figures?",
    {
      left: "Turn left: the worker, or the most full-colour unchecked figures, are on the left of the view",
      straight: "Keep straight: the worker, or the most full-colour unchecked figures, are in the middle of the view",
      right: "Turn right: the worker, or the most full-colour unchecked figures, are on the right of the view",
      turn_around: "Turn around: the view ahead is only wall or grey checked figures",
    }),
};
async function prodStep(frameDataUrl, refDataUrl, model) {
  const c = await getClient();
  const bytes = Buffer.from(frameDataUrl.split(",")[1], "base64");
  const r = await c.systemOne({ state: "The explorer's current view is <view>. The worker being searched for is <prod>.",
    questions: PROD_Q, assets: { "<view>": image(bytes), "<prod>": image(Buffer.from(refDataUrl.split(",")[1], "base64")) },
    ...(/^jev-[\w.-]+$/.test(model || "") ? { model } : {}) });
  const out = { model: r.model, seen: r.answers.seen.noul, go: r.answers.go, usage: r.usage };
  if (out.seen >= 0.5) {
    try {
      const b = await c.systemOne({ state: image(bytes),
        questions: { where: box("The construction worker figure wearing a yellow hard hat and an orange hi-vis vest") }, model: "jev-preview" });
      out.box = b.answers.where.box; out.boxConfidence = b.answers.where.confidence;
    } catch (e) { out.boxError = String(e.message).slice(0, 200); }
  }
  return out;
}

const readBody = (req) => new Promise((res, rej) => { const ch = []; req.on("data", (d) => ch.push(d));
  req.on("end", () => res(Buffer.concat(ch).toString("utf8"))); req.on("error", rej); });

http.createServer(async (req, res) => {
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    const url = new URL(req.url, "http://x");
    if (req.method === "POST" && url.pathname === "/jev-step") {
      const { frame, model, three } = JSON.parse(await readBody(req));
      return send(200, await step(frame, model, three));
    }
    if (req.method === "POST" && url.pathname === "/prod-step") {
      const { frame, ref, model } = JSON.parse(await readBody(req));
      return send(200, await prodStep(frame, ref, model));
    }
    if (req.method === "POST" && url.pathname === "/save-run") {
      const body = await readBody(req); JSON.parse(body);
      const want = url.searchParams.get("page");
      const pg = ["prod-not-god-w6k2", "prod-two-diogos-r5t9", "jev-forest-two-k8d3"].includes(want) ? path.join(SITE, "lab", want) : PAGE;
      await writeFile(path.join(pg, "run.json"), body);
      return send(200, { saved: true });
    }
    let p = path.normalize(path.join(SITE, decodeURIComponent(url.pathname)));
    if (!p.startsWith(path.join(SITE, "lab") + path.sep)) return send(403, { error: "no" });   // pages only: never the key or anything else
    if ((await stat(p)).isDirectory()) p = path.join(p, "index.html");
    res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(await readFile(p));
  } catch (e) {
    send(e.status || (e.code === "ENOENT" ? 404 : 500), { error: String(e.message).slice(0, 300) });
  }
}).listen(PORT, "127.0.0.1", () => console.log("JEV forest recorder on http://127.0.0.1:" + PORT + "/lab/jev-forest-h3n8/?live=1"));
