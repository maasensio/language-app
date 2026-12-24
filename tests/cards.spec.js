const { test, expect } = require("@playwright/test");
const { cards } = require("../content/de.json");

const total = cards.length;

test.describe("cards", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#card")).toBeVisible();
  });

  test("starts on the first card, showing Spanish", async ({ page }) => {
    await expect(page.locator("#position")).toHaveText(`1 de ${total}`);
    await expect(page.locator("#prompt")).toHaveText(cards[0].translations.es.sentence);
    await expect(page.locator("#card")).not.toHaveClass(/flipped/);
    await expect(page.locator("#back")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#previous")).toBeDisabled();
  });

  test("flips to the answer and back", async ({ page }) => {
    await page.locator("#card").click();
    await expect(page.locator("#card")).toHaveClass(/flipped/);
    await expect(page.locator("#front")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#answer")).toHaveText(cards[0].sentence);
    await expect(page.locator("#headword")).toHaveText(`${cards[0].noun.article} ${cards[0].noun.singular}`);
    await page.locator("#card").click();
    await expect(page.locator("#card")).not.toHaveClass(/flipped/);
  });

  test("never shows the next answer when the card changes", async ({ page }) => {
    await page.locator("#card").click();
    await expect(page.locator("#card")).toHaveClass(/flipped/);
    // Wait until the card has finished turning, or there is nothing to give away.
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    // Read the turn in the same instant as the change, before any animation.
    const turn = await page.evaluate(() => {
      document.getElementById("next").click();
      return getComputedStyle(document.querySelector(".inner")).transform;
    });
    expect(turn).toBe("none");
  });

  test("shows every card without cutting text or overflowing", async ({ page }) => {
    const { width, height } = page.viewportSize();
    for (const [index, card] of cards.entries()) {
      await expect(page.locator("#position")).toHaveText(`${index + 1} de ${total}`);
      await expect(page.locator("#prompt")).toHaveText(card.translations.es.sentence);
      await expect(page.locator("#answer")).toHaveText(card.sentence);
      const fits = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        faces: [...document.querySelectorAll(".face")].every(
          (face) => face.scrollHeight <= face.clientHeight && face.scrollWidth <= face.clientWidth,
        ),
      }));
      expect(fits.width, card.id).toBeLessThanOrEqual(width);
      expect(fits.height, `${card.id} needs scrolling`).toBeLessThanOrEqual(height);
      expect(fits.faces, card.id).toBe(true);
      if (index < total - 1) await page.locator("#next").click();
    }
    await expect(page.locator("#next")).toBeDisabled();
  });

  test("arrow keys change the card and stop at the start", async ({ page }) => {
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#position")).toHaveText(`2 de ${total}`);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("#position")).toHaveText(`1 de ${total}`);
  });
});

test("explains the problem if the content cannot be loaded", async ({ page }) => {
  await page.route("**/content/*.json", (route) => route.fulfill({ status: 500 }));
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("No se han podido cargar");
  await expect(page.locator("#card")).toBeHidden();
});
