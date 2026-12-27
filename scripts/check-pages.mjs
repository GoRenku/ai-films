// Opens built (or live) pages in headless Chrome and checks what a visitor would see.
//
//   pnpm check:pages                                     homepage + pages changed against origin/main, from dist/
//   pnpm check:pages --base https://latentmatinee.com --since HEAD~1     the same checks on the live site
//   pnpm check:pages /films/blackout/ /about/            extra pages
//
// Needs no packages, no running server and no approval: it serves dist/ itself on a random local
// port and stops when done. Only the checked site can be reached, so visits never count in analytics.
// Exit codes: 0 all checks passed, 1 a page has a problem, 2 the check itself could not run.
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SECTIONS = { films: "films", artists: "artists", festivals: "festivals", guides: "guides", updates: "journal" };
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800, mobile: false },
  { name: "mobile", width: 375, height: 812, mobile: true },
];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".avif": "image/avif", ".gif": "image/gif", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain",
};

export function parseArgs(argv) {
  const options = { base: null, since: "origin/main", out: null, pages: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--base" || arg === "--since" || arg === "--out") {
      if (!argv[i + 1]) throw new Error(`${arg} needs a value`);
      options[arg.slice(2)] = argv[++i];
    } else if (arg.startsWith("/")) options.pages.push(arg);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return options;
}

/** Content file path -> page path, or null when the file has no page of its own. */
export function pageFor(file) {
  const match = file.match(/^content\/(films|artists|festivals|guides|updates)\/([^/]+)\.md$/);
  return match ? `/${SECTIONS[match[1]]}/${match[2]}/` : null;
}

/** Reads a top-level list (inline or block form) from Markdown frontmatter. */
export function frontmatterList(markdown, key) {
  const front = markdown.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const inline = front.match(new RegExp(`^${key}:[ \\t]*\\[([\\s\\S]*?)\\]`, "m"));
  const block = front.match(new RegExp(`^${key}:[ \\t]*\\n((?:[ \\t]*- .*(?:\\n|$))+)`, "m"));
  const items = inline ? inline[1].split(",") : block ? block[1].split("\n").map((line) => line.replace(/^\s*- /, "")) : [];
  return items.map((item) => item.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
}

/** Turns what the page reported into a list of problems. */
export function problemsFor(report, expected) {
  const problems = [];
  if (report.status !== 200) return [`returned HTTP ${report.status}`];
  if (!report.h1) problems.push("has no visible page heading");
  if (report.scrollWidth > report.width + 1) problems.push(`is ${report.scrollWidth - report.width}px wider than the screen`);
  for (const src of report.brokenImages) problems.push(`image did not load: ${src}`);
  for (const error of report.errors) problems.push(`script error: ${error}`);
  if (expected.slate) {
    if (report.slides.join() !== expected.slate.join()) problems.push(`carousel shows [${report.slides.join(", ")}], expected [${expected.slate.join(", ")}]`);
    if (report.opening !== expected.slate[0]) problems.push(`opens on ${report.opening}, expected ${expected.slate[0]}`);
    if (report.afterClick !== expected.slate[1]) problems.push(`carousel control 2 shows ${report.afterClick}, expected ${expected.slate[1]}`);
  }
  if (expected.films && report.cards.join() !== expected.films.join()) problems.push(`film cards [${report.cards.join(", ")}] do not match films in the note [${expected.films.join(", ")}]`);
  if (expected.artists && report.artists.join() !== expected.artists.join()) problems.push(`artist sidebar [${report.artists.join(", ")}] does not match artists in the note [${expected.artists.join(", ")}]`);
  return problems;
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);
}

function changedPages(since) {
  const files = [...git("diff", "--name-only", "--diff-filter=d", since), ...git("ls-files", "--others", "--exclude-standard", "content")];
  return files.map(pageFor).filter(Boolean);
}

function findChrome() {
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  const bundled = existsSync(cache)
    ? readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().reverse()
        .flatMap((d) => readdirSync(join(cache, d)).map((inner) => join(cache, d, inner, "chrome-headless-shell")))
    : [];
  const found = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ...bundled].find((p) => p && existsSync(p));
  if (!found) throw new Error("No Chrome found; set CHROME_PATH");
  return found;
}

function serveDist() {
  const root = resolve("dist");
  if (!existsSync(join(root, "index.html"))) throw new Error("dist/ is missing; run pnpm build first");
  const server = createServer((request, response) => {
    let file;
    try {
      file = resolve(root, "." + decodeURIComponent(new URL(request.url, "http://localhost").pathname));
    } catch {
      return response.writeHead(400).end();
    }
    if (file !== root && !file.startsWith(root + sep)) return response.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return response.writeHead(404).end("Not found");
    response.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => ok(server));
  });
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function launchChrome(host, profile) {
  const chrome = spawn(findChrome(), [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-sync", "--mute-audio", "--hide-scrollbars", "--use-mock-keychain",
    `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${host}`, "about:blank",
  ], { stdio: "ignore" });
  let failure = null;
  chrome.once("error", (error) => (failure = error));
  chrome.once("exit", (code) => (failure ??= new Error(`Chrome exited early (code ${code})`)));
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 150; i++) {
    if (failure) throw failure;
    const [port, path] = existsSync(portFile) ? readFileSync(portFile, "utf8").split("\n") : [];
    if (path) return { chrome, endpoint: `ws://127.0.0.1:${port}${path}` };
    await sleep(100);
  }
  chrome.kill("SIGKILL");
  throw new Error("Chrome did not start within 15 seconds");
}

async function connect(endpoint) {
  const socket = new WebSocket(endpoint);
  await new Promise((ok, fail) => {
    socket.onopen = ok;
    socket.onerror = () => fail(new Error("Could not connect to Chrome"));
  });
  let id = 0;
  const waiting = new Map();
  const listeners = new Set();
  socket.onclose = () => {
    for (const { fail } of waiting.values()) fail(new Error("Chrome closed the connection"));
    waiting.clear();
  };
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const call = waiting.get(message.id);
    if (call) {
      waiting.delete(message.id);
      if (message.error) call.fail(new Error(message.error.message));
      else call.ok(message.result);
    } else for (const listener of listeners) listener(message);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, fail) => {
      waiting.set(++id, { ok, fail });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return { send, listeners, close: () => socket.close() };
}

// Runs inside the page.
async function inspect() {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const slug = (href) => new URL(href, location.href).pathname.split("/").filter(Boolean).pop();
  const active = () => document.querySelector(".hero .slide[data-active]")?.dataset.film ?? null;
  const opening = active();
  for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
    scrollTo({ top: y, behavior: "instant" });
    await wait(40);
  }
  const images = [...document.images].filter((img) => new URL(img.currentSrc || img.src, location.href).origin === location.origin);
  for (const img of images) img.loading = "eager";
  const deadline = Date.now() + 15000;
  while (images.some((img) => !img.complete) && Date.now() < deadline) await wait(100);
  const brokenImages = [...new Set(images.filter((img) => !img.complete || !img.naturalWidth).map((img) => new URL(img.src).pathname))];
  scrollTo({ top: 0, behavior: "instant" });
  let afterClick = null;
  const control = document.querySelector(".hero [data-slide='1']");
  if (control) {
    control.click();
    await wait(300);
    afterClick = active();
    document.querySelector(".hero [data-slide='0']").click();
    await wait(1200);
  }
  document.querySelector("#cookie-banner")?.remove(); // keep it out of the screenshots
  return {
    opening, afterClick, brokenImages,
    h1: document.querySelector("h1")?.textContent.trim() ?? "",
    scrollWidth: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    images: images.length,
    slides: [...document.querySelectorAll(".hero .slide")].map((slide) => slide.dataset.film),
    cards: [...document.querySelectorAll("a.note-film")].map((a) => slug(a.href)),
    artists: [...document.querySelectorAll("aside a.aside-note[href^='/artists/']")].map((a) => slug(a.href)),
  };
}

async function checkPage(browser, base, page, viewport, out) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  const errors = [];
  let status = 0;
  let loaded;
  const load = new Promise((done) => (loaded = done));
  const listener = (message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;
      errors.push((details.exception?.description ?? details.text).split("\n")[0]);
    }
    if (message.method === "Network.responseReceived" && message.params.type === "Document") status ||= message.params.response.status;
    if (message.method === "Page.loadEventFired") loaded();
  };
  browser.listeners.add(listener);
  try {
    await Promise.all([send("Page.enable"), send("Runtime.enable"), send("Network.enable")]);
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.mobile });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const navigation = await send("Page.navigate", { url: new URL(page, base).href });
    if (navigation.errorText) throw new Error(`${page}: ${navigation.errorText}`);
    await Promise.race([load, sleep(30000)]);
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${inspect})()`, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(`${page}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
    const report = { ...result.value, status, errors, width: viewport.width };
    const height = page === "/" ? viewport.height : Math.min(report.height, 6000);
    const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 70, captureBeyondViewport: true, clip: { x: 0, y: 0, width: viewport.width, height, scale: 1 } });
    writeFileSync(join(out, `${page.split("/").filter(Boolean).join("-") || "home"}-${viewport.name}.jpg`), Buffer.from(shot.data, "base64"));
    return report;
  } finally {
    browser.listeners.delete(listener);
    await browser.send("Target.closeTarget", { targetId }).catch(() => {});
  }
}

function expectedFor(page) {
  if (page === "/") return { slate: JSON.parse(readFileSync("content/featured.json", "utf8")).map((pick) => pick.film) };
  const note = page.match(/^\/journal\/([^/]+)\/$/);
  const file = note && `content/updates/${note[1]}.md`;
  if (!file || !existsSync(file)) return {};
  const markdown = readFileSync(file, "utf8");
  return { films: frontmatterList(markdown, "films"), artists: frontmatterList(markdown, "artists") };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const pages = [...new Set(["/", ...changedPages(options.since), ...options.pages])];
  const out = options.out ? resolve(options.out) : mkdtempSync(join(tmpdir(), "latent-matinee-pages-"));
  mkdirSync(out, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "latent-matinee-chrome-"));
  let server, chrome, browser;
  let failed = 0;
  try {
    if (!options.base) server = await serveDist();
    const base = options.base ?? `http://127.0.0.1:${server.address().port}`;
    const launched = await launchChrome(new URL(base).hostname, profile);
    chrome = launched.chrome;
    browser = await connect(launched.endpoint);
    for (const page of pages) {
      for (const viewport of VIEWPORTS) {
        const report = await checkPage(browser, base, page, viewport, out);
        const problems = problemsFor(report, expectedFor(page));
        failed += problems.length;
        console.log(`${problems.length ? "FAIL" : "ok  "} ${viewport.name.padEnd(7)} ${page} (${report.images} images${report.cards.length ? `, ${report.cards.length} film cards, ${report.artists.length} artists` : ""})`);
        for (const problem of problems) console.log(`       ${problem}`);
      }
    }
    console.log(`${failed ? `${failed} problem(s)` : "All checks passed"} on ${pages.length} page(s) at ${base}. Screenshots: ${out}`);
  } finally {
    browser?.close();
    if (chrome && chrome.exitCode === null) {
      const gone = new Promise((done) => chrome.once("exit", done));
      chrome.kill();
      await Promise.race([gone, sleep(3000)]);
      if (chrome.exitCode === null && chrome.signalCode === null) chrome.kill("SIGKILL");
    }
    server?.closeAllConnections();
    server?.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(`Page check could not run: ${error.message}`);
      process.exit(2);
    },
  );
}
