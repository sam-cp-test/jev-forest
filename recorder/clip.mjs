// Renders the ?clip replay frame by frame (virtual clock, so speed changes land exactly) and encodes an mp4.
// Usage: node clip.mjs [out.mp4]   (needs server.mjs running)
import puppeteer from "puppeteer-core";
import ffmpeg from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
// Usage: node clip.mjs [out.mp4] [page-folder] [clip-param]
const OUT = path.resolve(HERE, process.argv[2] || "jev-forest.mp4"), PAGEDIR = process.argv[3] || "jev-forest-h3n8", CLIPQ = process.argv[4] ? "=" + process.argv[4] : "";
const FR = path.join(HERE, "frames"); rmSync(FR, { recursive: true, force: true }); mkdirSync(FR);
const FPS = 30, HOLD = 1.3, MAXF = 1500;
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true,
  args: ["--enable-gpu", "--use-angle=metal", "--ignore-gpu-blocklist", "--hide-scrollbars"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1.5 });
await page.evaluateOnNewDocument(() => {
  let now = 0, id = 1, rafs = []; const timers = [];
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { rafs.push(cb); return id++; };
  window.setTimeout = (cb, ms = 0) => { timers.push({ t: now + ms, cb }); return id++; };
  window.__tick = (dt) => { now += dt;
    for (;;) { const i = timers.findIndex((x) => x.t <= now); if (i < 0) break; timers.splice(i, 1)[0].cb(); }
    const r = rafs; rafs = []; r.forEach((cb) => cb(now)); };
});
await page.goto("http://127.0.0.1:" + (process.env.PORT || 8817) + "/lab/" + PAGEDIR + "/?clip" + CLIPQ, { waitUntil: "networkidle0" });
await page.waitForFunction("window.__jev", { timeout: 30000 });
let n = 0, doneAt = -1;
for (; n < MAXF; n++) {
  await page.evaluate((dt) => window.__tick(dt), 1000 / FPS);
  await page.evaluate(() => new Promise((r) => queueMicrotask(r)));
  await page.screenshot({ path: path.join(FR, String(n).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 93, clip: { x: 0, y: 0, width: 1280, height: 720 } });
  if (doneAt < 0 && await page.evaluate("!!window.__done")) doneAt = n;
  if (doneAt >= 0 && n - doneAt > HOLD * FPS) break;
}
await browser.close();
execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(FR, "%05d.jpg"),
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-preset", "slow", "-movflags", "+faststart", OUT]);
console.log("frames", n + 1, "seconds", ((n + 1) / FPS).toFixed(1), "done at frame", doneAt, "->", OUT);
