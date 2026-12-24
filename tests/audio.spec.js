// The real voice depends on each device, so these tests replace it with a fake one
// that writes down what the app asks it to say.
const { test, expect } = require("@playwright/test");
const { cards } = require("../content/de.json");

const SPANISH = { name: "Spanish", lang: "es-ES", localService: true };
const AUSTRIAN = { name: "Austrian", lang: "de-AT", localService: true };
const GERMAN_ONLINE = { name: "German online", lang: "de-DE", localService: false };
const GERMAN_LOCAL = { name: "German local", lang: "de_DE", localService: true };

async function openWithVoices(page, voices) {
  await page.addInitScript((voices) => {
    window.spoken = [];
    window.cancelled = 0;
    window.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; }
    };
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speaking: false,
        pending: false,
        getVoices: () => voices,
        speak(utterance) {
          this.speaking = true;
          window.utterance = utterance;
          window.spoken.push({ text: utterance.text, lang: utterance.lang, voice: utterance.voice?.name });
        },
        cancel() {
          this.speaking = false;
          window.cancelled++;
        },
      },
    });
  }, voices);
  await page.goto("/");
  await expect(page.locator("#card")).toBeVisible();
}

const spoken = (page) => page.evaluate(() => window.spoken);

test("can only listen after flipping the card", async ({ page }) => {
  await openWithVoices(page, [GERMAN_LOCAL]);
  await expect(page.locator("#listen")).toBeDisabled();
  await page.locator("#card").click();
  await expect(page.locator("#listen")).toBeEnabled();
  expect(await spoken(page)).toEqual([]);
  await page.locator("#right").click();
  await expect(page.locator("#listen")).toBeDisabled();
});

test("says the German sentence with the best voice", async ({ page }) => {
  await openWithVoices(page, [SPANISH, AUSTRIAN, GERMAN_ONLINE, GERMAN_LOCAL]);
  await page.locator("#card").click();
  await page.locator("#right").click();
  await page.locator("#card").click();
  await page.locator("#listen").click();
  expect(await spoken(page)).toEqual([{ text: cards[1].sentence, lang: "de-DE", voice: "German local" }]);
});

test("uses another German voice if there is no exact match", async ({ page }) => {
  await openWithVoices(page, [SPANISH, AUSTRIAN]);
  await page.locator("#card").click();
  await page.locator("#listen").click();
  expect((await spoken(page))[0].voice).toBe("Austrian");
});

test("still tries when the browser does not list its voices", async ({ page }) => {
  await openWithVoices(page, []);
  await page.locator("#card").click();
  await page.locator("#listen").click();
  expect(await spoken(page)).toEqual([{ text: cards[0].sentence, lang: "de-DE" }]);
});

test("explains it when there is no German voice, instead of using a Spanish one", async ({ page }) => {
  await openWithVoices(page, [SPANISH]);
  await page.locator("#card").click();
  await page.locator("#listen").click();
  await expect(page.locator("#message")).toContainText("no tiene una voz");
  expect(await spoken(page)).toEqual([]);
  await page.locator("#right").click();
  await expect(page.locator("#message")).toBeEmpty();
});

test("restarts when pressed twice and stops when the card changes", async ({ page }) => {
  await openWithVoices(page, [GERMAN_LOCAL]);
  await page.locator("#card").click();
  await page.locator("#listen").click();
  await page.locator("#listen").click();
  expect(await spoken(page)).toHaveLength(2);
  expect(await page.evaluate(() => window.cancelled)).toBe(1);
  await page.locator("#right").click();
  expect(await page.evaluate(() => window.cancelled)).toBe(2);
});

test("reports real voice errors but not interruptions", async ({ page }) => {
  await openWithVoices(page, [GERMAN_LOCAL]);
  await page.locator("#card").click();
  await page.locator("#listen").click();
  await page.evaluate(() => window.utterance.onerror({ error: "interrupted" }));
  await expect(page.locator("#message")).toBeEmpty();
  await page.evaluate(() => window.utterance.onerror({ error: "synthesis-failed" }));
  await expect(page.locator("#message")).toContainText("No se ha podido");
});

test("cards still work in a browser without voice", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
  });
  await page.goto("/");
  await page.locator("#card").click();
  await page.locator("#listen").click();
  await expect(page.locator("#message")).toContainText("no tiene una voz");
  await page.locator("#right").click();
  await expect(page.locator("#position")).toHaveText("Quedan 4");
});
