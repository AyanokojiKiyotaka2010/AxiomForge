// Start the production app first (npm run build, then npm start -w @axiom/web), then: npm run perf
import { writeFileSync } from "node:fs";
import os from "node:os";
import { chromium } from "playwright-core";

const url = process.env.APP_URL ?? "http://localhost:3000";
const runs = Number(process.env.RUNS ?? 3);
const sizes = (process.env.SIZES ?? "500,2000,5000").split(",").map(Number);
const budgets = { render: [1000, 2000, 5000], settled: [2000, 5000, 15000], frame: [20, 33, 50], select: [50, 100, 200], minimap: [50, 100, 200], block: [100, 100, 200], heap: [150, 300, 600] };
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH, args: (process.env.CHROME_ARGS ?? "").split(" ").filter(Boolean) }
  : { channel: process.env.CHANNEL ?? "chrome", headless: false });
let gpu = "unknown";

async function measure(size) {
  const page = await browser.newPage({ viewport: { width: 1710, height: 860 } });
  await page.addInitScript(() => {
    window.__tasks = [];
    new PerformanceObserver((l) => window.__tasks.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ entryTypes: ["longtask"] });
  });
  await page.goto(`${url}/?bench=${size}`);
  await page.waitForFunction(() => performance.getEntriesByName("graph:settled").length > 0, null, { timeout: 120_000 });
  const load = await page.evaluate(() => {
    const at = (n) => performance.getEntriesByName(n)[0].startTime;
    const start = at("graph:start"), rendered = at("graph:rendered"), settled = at("graph:settled");
    const block = Math.max(0, ...window.__tasks.filter(([t, d]) => t + d > rendered && t < settled).map(([, d]) => d));
    return { render: rendered - start, settled: settled - start, block };
  });
  gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  });
  await page.waitForTimeout(1000);
  const canvas = await page.getByTestId("graph-canvas").boundingBox();
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (t) => { window.__frames.push(t - last); last = t; window.__loop = requestAnimationFrame(tick); };
    window.__loop = requestAnimationFrame(tick);
  });
  await page.mouse.move(canvas.x + 80, canvas.y + 80);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 500, canvas.y + 300, { steps: 60 });
  await page.mouse.up();
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, i < 10 ? -120 : 120); await page.waitForTimeout(50); }
  const frame = await page.evaluate(() => {
    cancelAnimationFrame(window.__loop);
    const f = window.__frames.slice(1).sort((a, b) => a - b);
    return f[Math.floor(f.length * 0.95)];
  });
  // Time from the action until the second following frame.
  const timed = (kind, i = 0) => page.evaluate(([kind, i]) => new Promise((done) => {
    const t = performance.now();
    if (kind === "select") window.__bench.select(i);
    else document.querySelector("[data-testid=minimap]").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, clientX: 0, clientY: 0, bubbles: true }));
    requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - t)));
  }), [kind, i]);
  await page.evaluate(() => { const m = document.querySelector("[data-testid=minimap]"); m.setPointerCapture = () => {}; });
  const selections = [];
  for (let i = 1; i <= 20; i++) selections.push(await timed("select", i));
  const select = selections.sort((a, b) => a - b)[18]; // 95th percentile of 20
  const minimap = await timed("minimap");
  const heap = await page.evaluate(() => performance.memory.usedJSHeapSize / 1048576);
  await page.close();
  return { ...load, frame, select, minimap, heap };
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const results = [];
for (const size of sizes) {
  const all = [];
  for (let i = 0; i < runs; i++) all.push(await measure(size));
  results.push(Object.fromEntries(Object.keys(budgets).map((k) => [k, median(all.map((r) => r[k]))])));
}
const rows = Object.keys(budgets).map((k) => `| ${k} | ${results.map((r, i) => {
  const limit = budgets[k][[500, 2000, 5000].indexOf(sizes[i])];
  return `${r[k].toFixed(0)} / ${limit} ${r[k] <= limit ? "PASS" : "FAIL"}`;
}).join(" | ")} |`);
const report = [`# Graph performance`, ``, `${new Date().toISOString()}, median of ${runs}. Times in ms, heap in MB (measured / budget).`,
  `CPU: ${os.cpus()[0].model}. RAM: ${Math.round(os.totalmem() / 2 ** 30)} GB. GPU: ${gpu}. Browser: ${browser.version()}.`, ``,
  `| Measure | ${sizes.map((s) => `${s} nodes`).join(" | ")} |`, `|---${"|---".repeat(sizes.length)}|`, ...rows, ``].join("\n");
writeFileSync(process.env.OUT ?? "docs/performance.md", report);
console.log(report);
await browser.close();
