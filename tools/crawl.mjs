// Opens every screen of some courses on a small phone and looks for errors, wide screens and requests to other sites.
// Usage: node tools/crawl.mjs <address> en:B1 en:B2
import { chromium } from "@playwright/test";

const [, , base, ...courses] = process.argv;
const { host } = new URL(base);
const browser = await chromium.launch();
let failed = false;
async function crawl(course) {
  const [language, level] = course.split(":");
  const problems = new Set();
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  await context.addInitScript(([id, chosen]) => {
    if (!localStorage.getItem("language-app:settings")) localStorage.setItem("language-app:settings", JSON.stringify({ language: id, levels: { [id]: chosen }, guided: { [id]: true }, theme: "light" }));
  }, [language, level]);
  const page = await context.newPage();
  let now = "";
  page.on("console", (message) => message.type() === "error" && problems.add(`${now} console: ${message.text().slice(0, 150)}`));
  page.on("pageerror", (error) => problems.add(`${now} error: ${error.message}`));
  page.on("request", (request) => { const url = new URL(request.url()); if (/^http/.test(url.protocol) && url.host !== host) problems.add(`${now} external: ${url.host}`); });
  page.on("response", (response) => response.status() >= 400 && problems.add(`${now} ${response.status()} ${response.url()}`));
  const todo = ["#/hoy"];
  const seen = new Set(todo);
  await page.goto(`${base}#/hoy`);
  await page.locator("h1").first().waitFor();
  while (todo.length > 0 && seen.size < 600) {
    now = todo.shift();
    await page.evaluate((hash) => { location.hash = hash; }, now);
    await page.waitForTimeout(90);
    const screen = await page.evaluate(() => ({
      title: document.querySelector("h1")?.textContent ?? "",
      over: document.documentElement.scrollWidth - innerWidth,
      odd: /undefined|\[object|NaN/.test(document.body.innerText),
      links: [...document.querySelectorAll('a[href^="#/"]')].map((link) => link.getAttribute("href")),
    }));
    if (!screen.title) problems.add(`${now} no title`);
    if (screen.over > 0) problems.add(`${now} too wide: ${screen.over}`);
    if (screen.odd) problems.add(`${now} odd text`);
    for (const link of screen.links) if (!seen.has(link)) { seen.add(link); todo.push(link); }
  }
  await context.close();
  failed ||= problems.size > 0;
  console.log([`${course}: ${seen.size} screens, ${problems.size} problems`, ...[...problems].slice(0, 12)].join("\n"));
}
await Promise.all(courses.map(crawl));
await browser.close();
process.exit(failed ? 1 : 0);
