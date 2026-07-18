import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(".");
const outDir = join(root, "artifacts", "mobile");
const port = Number(process.env.PORT || 4173);

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
  [".zip", "application/zip"],
  [".exe", "application/vnd.microsoft.portable-executable"],
  [".txt", "text/plain; charset=utf-8"]
]);

function resolveRequestPath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const requested = normalize(join(root, relative));
  if (!requested.startsWith(root + sep) && requested !== root) {
    return null;
  }
  return requested.endsWith(sep) ? join(requested, "index.html") : requested;
}

function createStaticServer() {
  return createServer(async (req, res) => {
    try {
      const filePath = resolveRequestPath(req.url || "/");
      if (!filePath) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }

      let target = filePath;
      if (!existsSync(target) && !extname(target)) {
        target = join(target, "index.html");
      }
      if (!existsSync(target)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const type = mimeTypes.get(extname(target).toLowerCase()) || "application/octet-stream";
      res.writeHead(200, { "content-type": type });
      createReadStream(target).pipe(res);
    } catch (error) {
      res.writeHead(500);
      res.end(String(error));
    }
  });
}

async function listen(server) {
  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, "127.0.0.1", resolveListen);
  });
}

async function close(server) {
  await new Promise((resolveClose) => server.close(resolveClose));
}

async function assertPage(page, label) {
  const checks = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const cards = Array.from(document.querySelectorAll(".card"));
    const firstCard = cards[0];
    const filter = document.querySelector(".filter-bar");
    const heroActions = document.querySelector(".hero-actions");
    const cardActions = firstCard?.querySelector(".card-actions");
    const viewportWidth = window.innerWidth;
    const overflow = Math.max(doc.scrollWidth, body.scrollWidth) - viewportWidth;

    return {
      viewportWidth,
      scrollWidth: Math.max(doc.scrollWidth, body.scrollWidth),
      overflow,
      cardCount: cards.length,
      firstCardWidth: firstCard?.getBoundingClientRect().width || 0,
      filterTop: filter ? getComputedStyle(filter).position : "",
      heroActionDirection: heroActions ? getComputedStyle(heroActions).flexDirection : "",
      cardActionsDisplay: cardActions ? getComputedStyle(cardActions).display : "",
      cardActionsColumns: cardActions ? getComputedStyle(cardActions).gridTemplateColumns : "",
      navLinksDisplay: getComputedStyle(document.querySelector(".nav-links")).display
    };
  });

  const failures = [];
  if (checks.overflow > 1) failures.push(`horizontal overflow ${checks.overflow}px`);
  if (checks.cardCount < 20) failures.push(`expected many cards, got ${checks.cardCount}`);
  if (checks.firstCardWidth > checks.viewportWidth - 24) failures.push(`first card too wide: ${checks.firstCardWidth}px`);
  if (checks.heroActionDirection !== "column") failures.push(`hero actions not stacked: ${checks.heroActionDirection}`);
  if (checks.cardActionsDisplay !== "grid") failures.push(`card actions not grid: ${checks.cardActionsDisplay}`);
  if (checks.navLinksDisplay !== "none") failures.push(`mobile nav links still visible: ${checks.navLinksDisplay}`);

  if (failures.length) {
    throw new Error(`${label}: ${failures.join("; ")}`);
  }

  return checks;
}

await mkdir(outDir, { recursive: true });

const server = createStaticServer();
await listen(server);

const browser = await chromium.launch();
try {
  const viewports = [
    { label: "mobile-390", width: 390, height: 844 },
    { label: "narrow-360", width: 360, height: 740 }
  ];

  const results = [];
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, isMobile: true });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "127.0.0.1") {
        await route.continue();
      } else {
        await route.abort();
      }
    });
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    const checks = await assertPage(page, viewport.label);
    const screenshot = join(outDir, `${viewport.label}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    await page.close();
    results.push({ ...viewport, screenshot, checks });
  }

  const summary = results.map((result) => ({
    label: result.label,
    viewport: `${result.width}x${result.height}`,
    screenshot: result.screenshot,
    cards: result.checks.cardCount,
    scrollWidth: result.checks.scrollWidth,
    overflow: result.checks.overflow
  }));

  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
  await close(server);
}

process.exit(0);
