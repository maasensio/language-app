// Checks what can be measured of the look: contrast, labels and that nothing sticks out.
const { test, expect } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");
const { cards } = require("../content/de/cards.json");
const { languages } = require("../content/index.json");
const { TODAY, open } = require("./helpers.js");

const SCREENS = ["hoy", "sesion", "plan", "plan/de-u01", "plan/de-u01-palabras", "plan/de-u02-prueba", "practicar", "progreso", "ajustes", "vocabulario", "vocabulario/lista", "vocabulario/articulos",
  "repaso", "gramatica", "gramatica/de-g01", "escucha", "escucha/de-l01", "lectura", "lectura/de-r01", "escritura",
  "escritura/de-w01", "voz", "voz/repetir", "voz/temas", "voz/de-s05", "voz/de-l02", "examenes", "examenes/de-e01", "videos", "videos/de-v01", "errores"];
const progress = {
  cards: Object.fromEntries(cards.slice(0, 8).map(({ id }, index) => [id, { step: index % 6, due: TODAY, started: "2027-01-01" }])),
  mistakes: { "de-g01:1": "2027-01-29" },
  results: { "de-g01": { best: 1, last: 1, day: "2027-01-29", times: 1 } },
};
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// The dark theme only changes colours, so there only the contrast has to be checked again.
function problems(page, theme) {
  const axe = new AxeBuilder({ page }).setLegacyMode(true);
  return (theme === "dark" ? axe.withRules(["color-contrast"]) : axe.withTags(TAGS)).analyze();
}

for (const screen of SCREENS) {
  test(`accessible and fits: ${screen}`, async ({ page }) => {
    for (const theme of ["light", "dark"]) {
      await open(page, `#/${screen}`, { progress, theme });
      const { violations } = await problems(page, theme);
      expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), `${screen}, ${theme}`).toEqual([]);
      const { wide, width } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, width: innerWidth }));
      expect.soft(wide, `${screen} is too wide`).toBeLessThanOrEqual(width);
    }
  });
}

test("answers and corrections are accessible, light and dark", async ({ page }) => {
  for (const theme of ["light", "dark"]) {
    await open(page, "#/vocabulario/articulos", { theme });
    await page.getByRole("button", { name: "No lo sé" }).click();
    const { violations } = await problems(page, theme);
    expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
  }
});

test("works on a narrow phone with large text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, "#/hoy", { progress });
  await page.evaluate(() => { document.documentElement.style.fontSize = "125%"; });
  for (const screen of ["hoy", "plan", "plan/de-u05", "repaso", "gramatica/de-g04", "progreso", "ajustes"]) {
    await page.evaluate((address) => { location.hash = `#/${address}`; }, screen);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: screen }).toBeLessThanOrEqual(320);
  }
});

test("every language has its screens", async ({ page }) => {
  for (const { id, levels } of languages) {
    await open(page, "#/hoy", { language: id, level: levels[0] });
    await expect(page.locator(".steps")).toContainText("5 frases nuevas");
    for (const screen of [`gramatica/${id}-g01`, `escucha/${id}-l01`, `lectura/${id}-r01`, `escritura/${id}-w01`, `examenes/${id}-e01`]) {
      await page.goto(`/#/${screen}`);
      await expect(page.locator(".back"), screen).toBeVisible();
      await expect(page.locator("main"), screen).not.toContainText("undefined");
    }
  }
});

test("every language has its own look, readable in light and dark", async ({ page }) => {
  test.setTimeout(120_000);
  const looks = new Set();
  for (const { id, levels } of languages) {
    for (const theme of ["light", "dark"]) {
      for (const screen of ["hoy", "sesion", "practicar", "ajustes", `lectura/${id}-r01`]) {
        await open(page, `#/${screen}`, { language: id, level: levels[0], theme });
        const { violations } = await problems(page, "dark");
        expect.soft(violations.map(({ id: rule, nodes }) => `${rule}: ${nodes[0].html}`), `${id}, ${screen}, ${theme}`).toEqual([]);
      }
    }
    looks.add(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--petrol")));
  }
  expect(looks.size).toBe(languages.length);
});

test("the pictures of each country exist and have their name", async ({ page }) => {
  for (const { id, levels, pictures } of languages) {
    expect(pictures.length, id).toBeGreaterThanOrEqual(6);
    for (const file of ["scene", "frieze", ...pictures.map((picture) => picture.file)]) {
      expect((await page.request.get(`/themes/${id}/${file}.svg`)).status(), `${id}/${file}`).toBe(200);
    }
    await open(page, "#/hoy", { language: id, level: levels[0] });
    await expect.poll(() => page.locator(".scene").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await page.goto("/#/practicar");
    await expect(page.locator(".art .target")).toHaveAttribute("lang", id);
    expect(pictures.map(({ name }) => name)).toContain(await page.locator(".art .target").textContent());
  }
});

test("changing the language changes the look at once", async ({ page }) => {
  await open(page, "#/ajustes");
  await expect(page.locator("html")).toHaveAttribute("data-language", "de");
  await page.locator("button.language").click();
  const { violations } = await problems(page, "light");
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
  await page.getByRole("button", { name: /Italiano A2/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-language", "it");
});
