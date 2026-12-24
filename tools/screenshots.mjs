// Takes pictures of the main screens to review the look: node tools/screenshots.mjs <folder> [language]
// Needs the test server: node tests/server.js 8130
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [folder, language = "de"] = process.argv.slice(2);
const { cards } = JSON.parse(readFileSync(`content/${language}/cards.json`, "utf8"));
const day = (days) => {
  const date = new Date(Date.now() + days * 86400000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const id = (kind) => `${language}-${kind}01`;
const progress = {
  version: 2, drafts: {}, today: null,
  cards: Object.fromEntries(cards.slice(0, 40).map((card, index) => [card.id, { step: index % 6, due: day(index % 5 === 0 ? 0 : 5), started: day(-30) }])),
  results: { [id("g")]: { best: 1, last: 1, day: day(-2), times: 1 }, [id("r")]: { best: 0.6, last: 0.6, day: day(-1), times: 1 } },
  mistakes: { [`${id("g")}:1`]: day(-1), [`${id("r")}:2`]: day(-1) },
};
const reveal = (page) => page.getByRole("button", { name: /Ver la respuesta|No lo sé/ }).first().click();
const SCREENS = [
  ["hoy"], ["plan"], [`plan/${language}-u01`], ["sesion", reveal], ["practicar"], ["progreso"], ["ajustes"], ["vocabulario/articulos", reveal], [`gramatica/${id("g")}`],
  [`gramatica/${id("g")}`, async (page) => { await page.getByRole("button", { name: /Practicar con/ }).click(); await reveal(page); }],
  [`lectura/${id("r")}`], [`escucha/${id("l")}`], [`escritura/${id("w")}`], ["voz"],
  [`examenes/${id("e")}`, (page) => page.getByRole("button", { name: "Empezar el examen" }).click()], [`videos/${id("v")}`],
];
const SIZES = [["phone", 390, 844, "light"], ["dark", 390, 844, "dark"], ["desktop", 1280, 800, "light"]];

const browser = await chromium.launch();
await Promise.all(SIZES.map(async ([name, width, height, theme]) => {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block" });
  await context.addInitScript(([lang, saved, theme]) => {
    localStorage.setItem("language-app:settings", JSON.stringify({ language: lang, levels: {}, theme }));
    localStorage.setItem(`language-app:progress:${lang}`, JSON.stringify(saved));
  }, [language, progress, theme]);
  const page = await context.newPage();
  for (const [index, [address, action]] of SCREENS.entries()) {
    await page.goto(`http://127.0.0.1:8130/#/${address}`);
    await page.reload();
    await page.locator("h1").first().waitFor();
    await action?.(page);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${folder}/${name}-${String(index).padStart(2, "0")}.png` });
  }
}));
await browser.close();
