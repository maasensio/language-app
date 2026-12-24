// Draws the PNG icons from icons/icon.svg. Only needed when the drawing changes: node tools/make-icons.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const svg = readFileSync("icons/icon.svg", "utf8");
const browser = await chromium.launch({ channel: "msedge" });
// iPhone and Android cut the corners themselves, so those icons fill the whole square.
const ICONS = [["icon-180", 180, true, 0], ["icon-192", 192, false, 0], ["icon-512", 512, false, 0], ["icon-maskable-512", 512, true, 0.1]];
for (const [name, size, filled, margin] of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inner = size * (1 - 2 * margin);
  await page.setContent(`<body style="margin:0;background:${filled ? "#17474b" : "transparent"}"><div style="width:${inner}px;margin:${size * margin}px">${svg}</div>`);
  await page.screenshot({ path: `icons/${name}.png`, omitBackground: true });
}
await browser.close();
