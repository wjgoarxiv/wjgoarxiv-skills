// Headless Chrome over the DevTools pipe (fd 3/4, NUL-delimited JSON): no driver package and no
// open port. The approach follows lit-typographic-motion's engine in this repository, whose driver
// mechanism comes from mexicat/pdoom-video (MIT).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

export class BlockedError extends Error {}

const CANDIDATES = {
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    path.join(homedir(), "Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
  ],
  linux: ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]
    .flatMap((n) => (process.env.PATH ?? "").split(":").filter(Boolean).map((d) => path.join(d, n))),
  win32: [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ],
};

/** $CHROME_PATH, then the usual places. Null when there is no Chrome. */
export function findChrome(env = process.env) {
  if (env.CHROME_PATH) return existsSync(env.CHROME_PATH) ? env.CHROME_PATH : null;
  return (CANDIDATES[process.platform] ?? []).find((p) => existsSync(p)) ?? null;
}

const limit = (promise, ms, message) => {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

class Page {
  constructor(browser, targetId, sessionId) {
    Object.assign(this, { browser, targetId, sessionId });
  }
  send(method, params = {}) {
    return this.browser.send(method, params, this.sessionId);
  }
  async size(width, height, scale = 1) {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  }
  async reducedMotion(on) {
    await this.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: on ? "reduce" : "no-preference" }] });
  }
  /** Go to a URL, or load the present one again, and wait for its load event, its fonts and its pictures. */
  async goto(url) {
    const loaded = this.browser.once("Page.loadEventFired", this.sessionId);
    const { errorText } = await this.send(url ? "Page.navigate" : "Page.reload", url ? { url } : {});
    if (errorText) throw new Error(`cannot open ${url}: ${errorText}`);
    await limit(loaded, 30000, `${url ?? "the page"} did not finish loading`);
    await this.evaluate(`document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))).then(() => true)`);
  }
  async evaluate(expression) {
    const r = await limit(this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }), 60000, "the page did not answer");
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  /** Run a function inside the page with JSON arguments. */
  call(fn, ...args) {
    return this.evaluate(`(${fn})(${args.map((a) => JSON.stringify(a)).join(",")})`);
  }
  async key(key) {
    for (const type of ["keyDown", "keyUp"]) await this.send("Input.dispatchKeyEvent", { type, key, code: key });
  }
  async screenshot(clip) {
    const { data } = await this.send("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { scale: 1, ...clip } } : {}) });
    return Buffer.from(data, "base64");
  }
  /** Paper size in CSS pixels, margin in inches. */
  async pdf(widthPx, heightPx, margin = 0) {
    const { data } = await this.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: false, paperWidth: widthPx / 96, paperHeight: heightPx / 96, marginTop: margin, marginBottom: margin, marginLeft: margin, marginRight: margin });
    return Buffer.from(data, "base64");
  }
  close() {
    return this.browser.send("Target.closeTarget", { targetId: this.targetId });
  }
}

export class Browser {
  static async launch() {
    const chrome = findChrome();
    if (!chrome) throw new BlockedError("Chrome was not found. Install Google Chrome or set CHROME_PATH.");
    const profile = mkdtempSync(path.join(tmpdir(), "deck-chrome-"));
    const child = spawn(chrome, [
      "--headless", `--user-data-dir=${profile}`, "--remote-debugging-pipe", "--no-first-run", "--no-default-browser-check",
      "--use-mock-keychain", "--password-store=basic", "--disable-extensions", "--disable-background-networking", "--disable-sync",
      "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
      "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--autoplay-policy=no-user-gesture-required", "about:blank",
    ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
    const browser = new Browser(child, profile);
    try {
      await limit(browser.send("Browser.getVersion"), 30000, "no answer");
    } catch (error) {
      await browser.close();
      throw new BlockedError(`Chrome did not start: ${error.message}`);
    }
    return browser;
  }
  constructor(child, profile) {
    Object.assign(this, { child, profile, id: 0, pending: new Map(), waiting: [], parts: [], closed: false });
    const end = (error) => {
      this.closed = true;
      for (const { reject } of [...this.pending.values(), ...this.waiting]) reject(error);
      this.pending.clear();
      this.waiting = [];
    };
    child.on("error", end);
    child.on("exit", () => end(new Error("Chrome exited")));
    child.stdio[3].on("error", () => {});
    child.stdio[4].on("error", () => {});
    child.stdio[4].on("data", (chunk) => this.receive(chunk));
    this.killer = () => child.kill("SIGKILL");
    process.once("exit", this.killer);
  }
  receive(chunk) {
    let start = 0;
    for (let end; (end = chunk.indexOf(0, start)) >= 0; start = end + 1) {
      this.parts.push(chunk.subarray(start, end));
      const m = JSON.parse(Buffer.concat(this.parts).toString("utf8"));
      this.parts = [];
      const call = this.pending.get(m.id);
      if (call) {
        this.pending.delete(m.id);
        if (m.error) call.reject(new Error(m.error.message));
        else call.resolve(m.result);
      } else if (m.method) {
        const hit = this.waiting.filter((w) => w.method === m.method && w.sessionId === m.sessionId);
        this.waiting = this.waiting.filter((w) => !hit.includes(w));
        for (const w of hit) w.resolve(m.params);
      }
    }
    if (start < chunk.length) this.parts.push(chunk.subarray(start));
  }
  send(method, params = {}, sessionId) {
    if (this.closed) return Promise.reject(new Error("Chrome is closed"));
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.child.stdio[3].write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
    });
  }
  once(method, sessionId) {
    const p = new Promise((resolve, reject) => this.waiting.push({ method, sessionId, resolve, reject }));
    p.catch(() => {});
    return p;
  }
  async page(width = 1280, height = 720, scale = 1) {
    const { targetId } = await this.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true });
    const page = new Page(this, targetId, sessionId);
    await page.send("Page.enable");
    // Several tabs work at once: each must run its animations as if it were in front.
    await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await page.size(width, height, scale);
    return page;
  }
  async close() {
    process.removeListener("exit", this.killer);
    const exited = new Promise((resolve) => {
      if (this.closed) resolve();
      else this.child.once("exit", resolve);
    });
    if (!this.closed) this.send("Browser.close").catch(() => {});
    await limit(exited, 5000, "slow").catch(() => {
      this.child.kill("SIGKILL");
      return limit(exited, 5000, "slow").catch(() => {});
    });
    // On a busy computer Chrome's helpers may still write here: a folder left behind must not fail the check.
    try {
      rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch (error) {
      console.error(`note: the temporary folder ${this.profile} could not be removed (${error.code})`);
    }
  }
}

/** Run `work(item)` over items, at most `width` at a time, results in order. */
export async function inParallel(items, width, work) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i], i);
    }
  }));
  return out;
}
