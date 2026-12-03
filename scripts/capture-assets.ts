#!/usr/bin/env tsx
/**
 * Regenerates the README images from the running playground and fails if the
 * interface logs a warning, throws, overflows, requests anything from another
 * origin, or has a control without a name or shorter than 44px.
 *
 * It drives a browser that is already installed (Chrome by default) through
 * playwright-core, which downloads nothing.
 *
 *   pnpm capture
 *   pnpm capture --channel msedge
 *   pnpm capture --executable "C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"
 */
import { spawn, type ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium, type Browser, type Page } from "playwright-core";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(repoRoot, "docs", "assets");

const { values } = parseArgs({
  options: {
    channel: { type: "string", default: "chrome" },
    executable: { type: "string" },
    port: { type: "string", default: "43129" },
    "no-sandbox": { type: "boolean", default: false },
  },
});
const base = `http://127.0.0.1:${values.port}`;
const problems: string[] = [];

function startPlayground(): Promise<ChildProcess> {
  const child = spawn(process.execPath, [fileURLToPath(import.meta.resolve("tsx/cli")), "src/web/server.ts"], {
    cwd: repoRoot,
    env: { ...process.env, PORT: values.port, HOST: "127.0.0.1" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The playground did not start within 30 seconds.")), 30_000);
    child.stderr!.setEncoding("utf8").on("data", (chunk: string) => {
      if (chunk.includes("waylucid local playground")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`The playground exited early with code ${code}. Is port ${values.port} already in use?`));
    });
  });
}

async function open(browser: Browser, width: number, height: number, scale: number, route = "/"): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error") problems.push(`${route} console ${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`${route} page error: ${error.message}`));
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(base) && !url.startsWith("data:")) problems.push(`${route} requested another origin: ${new URL(url).origin}`);
  });
  await page.goto(base + route, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return page;
}

async function resetDesk(): Promise<void> {
  const response = await fetch(`${base}/api/reset?role=supervisor`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  if (!response.ok) throw new Error(`Could not reset the desk: HTTP ${response.status}`);
}

/** Every page is checked before it is closed: no horizontal overflow, every control named and at least 44px tall. */
async function finish(page: Page, label: string): Promise<void> {
  const audit = await page.evaluate(() => {
    // Callbacks stay inline: this function is serialized into the page, where a build-time helper for named functions does not exist.
    const controls = [...document.querySelectorAll<HTMLElement>("button, summary, textarea, input, select, a[href]")];
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      unnamed: controls.filter((control) => {
        const own = (control.getAttribute("aria-label") ?? control.textContent ?? "").trim();
        const label = control.id ? document.querySelector(`label[for="${control.id}"]`)?.textContent?.trim() : "";
        return !own && !label;
      }).length,
      short: controls.filter((control) => control.getBoundingClientRect().height < 44).length,
    };
  });
  if (audit.overflow > 0) problems.push(`${label} overflows horizontally by ${audit.overflow}px.`);
  if (audit.unnamed > 0) problems.push(`${label} has ${audit.unnamed} control(s) without an accessible name.`);
  if (audit.short > 0) problems.push(`${label} has ${audit.short} control(s) shorter than 44px.`);
  await page.close();
}

async function press(page: Page, name: RegExp): Promise<void> {
  await page.getByRole("button", { name }).first().click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
}

async function figure(browser: Browser, route: string, width: number, height: number, scale: number, file: string): Promise<void> {
  const page = await open(browser, width, height, scale, route);
  await page.waitForSelector('[data-ready="true"]');
  await page.screenshot({ path: path.join(outDir, file) });
  await finish(page, route);
}

async function capture(browser: Browser): Promise<void> {
  await figure(browser, "/?view=hero", 1280, 640, 2, "hero.png");
  await figure(browser, "/?view=hero", 1280, 640, 1, "social-preview.png");
  await figure(browser, "/?view=architecture", 1280, 600, 2, "architecture.png");

  await resetDesk();
  let page = await open(browser, 1440, 1000, 1);
  await press(page, /^S-01/);
  await page.screenshot({ path: path.join(outDir, "playground-operator.png") });
  await finish(page, "S-01 at 1440px");

  await resetDesk();
  page = await open(browser, 1440, 1100, 1);
  await press(page, /^S-05/);
  await page.screenshot({ path: path.join(outDir, "playground-confirmation.png") });
  await press(page, /^Approve and run/);
  if (!(await page.getByRole("status").innerText()).includes("COMPLETED")) problems.push("Approving the S-05 plan did not complete it.");
  await finish(page, "S-05 at 1440px");

  // One strip per scheme, stacked into a single image inside the browser.
  await resetDesk();
  const strips: string[] = [];
  for (const scheme of ["Amber", "Phosphor", "Ice"]) {
    page = await open(browser, 1200, 372, 1);
    await press(page, new RegExp(`^${scheme}$`));
    strips.push((await page.screenshot()).toString("base64"));
    await page.evaluate(() => window.localStorage.clear());
    await finish(page, `${scheme} scheme at 1200px`);
  }
  page = await browser.newPage({ viewport: { width: 1200, height: 372 * 3 + 12 } });
  await page.setContent(
    `<body style="margin:0;background:#000;display:grid;gap:6px">${strips.map((strip) => `<img alt="" width="1200" height="372" src="data:image/png;base64,${strip}">`).join("")}</body>`,
  );
  await page.screenshot({ path: path.join(outDir, "schemes.png") });
  await page.close();

  // Phone width: checked, not published.
  await resetDesk();
  page = await open(browser, 390, 844, 2);
  await press(page, /^S-02/);
  if (!(await page.getByRole("status").innerText()).includes("BLOCKED")) problems.push("The viewer scenario was not blocked at 390px.");
  await finish(page, "S-02 at 390px");
  await resetDesk();
}

async function main(): Promise<void> {
  await mkdir(outDir, { recursive: true });
  const playground = await startPlayground();
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({
      ...(values.executable ? { executablePath: values.executable } : { channel: values.channel }),
      args: values["no-sandbox"] ? ["--no-sandbox"] : [],
    });
    await capture(browser);
  } finally {
    await browser?.close();
    playground.kill();
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL  ${problem}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Wrote 6 images to ${path.relative(repoRoot, outDir)}. No console warnings, page errors, cross-origin requests, unnamed or undersized controls, or horizontal overflow at 1440px, 1200px, or 390px.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
