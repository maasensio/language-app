const { test, expect } = require("@playwright/test");
const { cards } = require("../content/de.json");

const KEY = "language-app:progress:de";
const TODAY = "2027-01-30";

const spanish = (index) => cards[index].translations.es.sentence;
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.cards ?? {}, KEY);
const setDay = (page, day) => page.clock.setFixedTime(new Date(`${day}T10:00:00`));

async function open(page, progress) {
  await setDay(page, TODAY);
  await page.goto("/");
  if (progress) {
    await page.evaluate(
      ([key, cards]) => localStorage.setItem(key, JSON.stringify({ version: 1, cards })),
      [KEY, progress],
    );
    await page.reload();
  }
}

async function answer(page, button) {
  await page.locator("#card").click();
  await page.locator(`#${button}`).click();
}

test("starts with 5 new cards, showing Spanish", async ({ page }) => {
  await open(page);
  await expect(page.locator("#position")).toHaveText("Quedan 5");
  await expect(page.locator("#prompt")).toHaveText(spanish(0));
  await expect(page.locator("#card")).not.toHaveClass(/flipped/);
  await expect(page.locator("#back")).toHaveAttribute("aria-hidden", "true");
});

test("flips to the answer and back", async ({ page }) => {
  await open(page);
  await page.locator("#card").click();
  await expect(page.locator("#card")).toHaveClass(/flipped/);
  await expect(page.locator("#front")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#answer")).toHaveText(cards[0].sentence);
  await expect(page.locator("#headword")).toHaveText(`${cards[0].noun.article} ${cards[0].noun.singular}`);
  await page.locator("#card").click();
  await expect(page.locator("#card")).not.toHaveClass(/flipped/);
});

test("can only answer after flipping, with buttons or keys", async ({ page }) => {
  await open(page);
  for (const button of ["wrong", "unsure", "right"]) await expect(page.locator(`#${button}`)).toBeDisabled();
  await page.keyboard.press("3");
  await expect(page.locator("#prompt")).toHaveText(spanish(0));
  await page.locator("#card").press("Enter");
  await page.keyboard.press("3");
  await expect(page.locator("#prompt")).toHaveText(spanish(1));
  // The keyboard stays on the card, ready for the next one.
  await page.keyboard.press("Enter");
  await expect(page.locator("#card")).toHaveClass(/flipped/);
});

test("never shows the next answer when the card changes", async ({ page }) => {
  await open(page);
  await page.locator("#card").click();
  await expect(page.locator("#card")).toHaveClass(/flipped/);
  // Wait until the card has finished turning, or there is nothing to give away.
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
  // Read the turn in the same instant as the change, before any animation.
  const turn = await page.evaluate(() => {
    document.getElementById("right").click();
    return getComputedStyle(document.querySelector(".inner")).transform;
  });
  expect(turn).toBe("none");
});

test("each button says when the card will come back", async ({ page }) => {
  await open(page, { [cards[0].id]: { step: 1, due: TODAY, started: "2027-01-01" } });
  await expect(page.locator("#wrong-days")).toHaveText("hoy");
  await expect(page.locator("#unsure-days")).toHaveText("3 días");
  await expect(page.locator("#right-days")).toHaveText("7 días");
  await answer(page, "right");
  await expect(page.locator("#right-days")).toHaveText("1 día");
  expect((await saved(page))[cards[0].id]).toEqual({ step: 2, due: "2027-02-06", started: "2027-01-01" });
});

test("a wrong card comes back at the end of the session", async ({ page }) => {
  await open(page);
  await answer(page, "wrong");
  await expect(page.locator("#position")).toHaveText("Quedan 5");
  for (let i = 1; i < 5; i++) {
    await expect(page.locator("#prompt")).toHaveText(spanish(i));
    await answer(page, "right");
  }
  await expect(page.locator("#position")).toHaveText("Queda 1");
  await expect(page.locator("#prompt")).toHaveText(spanish(0));
  await answer(page, "right");
  await expect(page.locator("#status")).toContainText("Has terminado por hoy");
  await expect(page.locator("#status")).toContainText("mañana");
  await expect(page.locator("#card")).toBeHidden();
  await expect(page.locator("#controls")).toBeHidden();
});

test("remembers progress after closing, and brings cards back on their day", async ({ page }) => {
  await open(page);
  await answer(page, "right");
  await answer(page, "unsure");
  await page.reload();
  await expect(page.locator("#position")).toHaveText("Quedan 3");
  await expect(page.locator("#prompt")).toHaveText(spanish(2));
  for (let i = 2; i < 5; i++) await answer(page, "right");
  await page.reload();
  await expect(page.locator("#status")).toContainText("Has terminado por hoy");

  await setDay(page, "2027-01-31");
  await page.reload();
  await expect(page.locator("#position")).toHaveText("Quedan 10");
  await expect(page.locator("#prompt")).toHaveText(spanish(0));
});

test("starts a new session if the page stays open until the next day", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 5; i++) await answer(page, "right");
  await expect(page.locator("#card")).toBeHidden();
  await setDay(page, "2027-01-31");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator("#card")).toBeVisible();
  await expect(page.locator("#position")).toHaveText("Quedan 10");
});

test("shows every card without cutting text or scrolling", async ({ page }) => {
  const progress = Object.fromEntries(cards.map(({ id }) => [id, { step: 6, due: TODAY, started: "2027-01-01" }]));
  await open(page, progress);
  const { width, height } = page.viewportSize();
  for (const [index, card] of cards.entries()) {
    await expect(page.locator("#prompt")).toHaveText(spanish(index));
    await expect(page.locator("#answer")).toHaveText(card.sentence);
    const fits = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
      boxes: [...document.querySelectorAll(".face, #controls button")].every(
        (box) => box.scrollHeight <= box.clientHeight && box.scrollWidth <= box.clientWidth,
      ),
    }));
    expect(fits.width, card.id).toBeLessThanOrEqual(width);
    expect(fits.height, `${card.id} needs scrolling`).toBeLessThanOrEqual(height);
    expect(fits.boxes, card.id).toBe(true);
    await answer(page, "right");
  }
  await expect(page.locator("#status")).toContainText("en 120 días");
});

test("keeps unreadable progress aside instead of losing it", async ({ page }) => {
  await open(page);
  await page.evaluate((key) => localStorage.setItem(key, "{broken"), KEY);
  await page.reload();
  await expect(page.locator("#position")).toHaveText("Quedan 5");
  await answer(page, "right");
  expect(await page.evaluate((key) => localStorage.getItem(`${key}:unreadable`), KEY)).toBe("{broken");
  expect(Object.keys(await saved(page))).toEqual([cards[0].id]);
});

test("warns if the browser does not allow saving, and still works", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error("blocked"); };
  });
  await open(page);
  await answer(page, "right");
  await expect(page.locator("#message")).toContainText("no permite guardar");
  await expect(page.locator("#prompt")).toHaveText(spanish(1));
});

test("explains the problem if the content cannot be loaded", async ({ page }) => {
  await page.route("**/content/*.json", (route) => route.fulfill({ status: 500 }));
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("No se han podido cargar");
  await expect(page.locator("#card")).toBeHidden();
});
