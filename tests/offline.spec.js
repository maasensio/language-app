// Checks that the app works without connection and offers new versions.
// Each test has its own server, so it can really be switched off or updated.
const { test, expect } = require("@playwright/test");
const { TODAY } = require("./helpers.js");
const { createServer } = require("./server.js");

test.use({ serviceWorkers: "allow" });

let server;
let address;
let version; // Set it to publish a new version of the app.

test.beforeEach(async ({ page }) => {
  version = undefined;
  server = createServer((pathname, data) =>
    (pathname === "/sw.js" && version ? data.toString().replace(/VERSION = "\w+"/, `VERSION = "${version}"`) : data));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  address = `http://localhost:${server.address().port}`;
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00`));
  await page.addInitScript(() => localStorage.setItem("language-app:settings", '{"language":"de","levels":{}}'));
  await page.goto(address);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
});

const switchOff = () => {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
};
test.afterEach(() => server.listening && switchOff());

test("works offline after the first visit", async ({ page }) => {
  await switchOff();
  await page.goto(`${address}/#/gramatica/de-g01`);
  await page.reload();
  await expect(page.getByRole("button", { name: /Practicar con/ })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.load("1em Literata").then((list) => list.length))).toBeGreaterThan(0);
  await page.goto(`${address}/#/hoy`);
  await expect(page.locator(".steps")).toBeVisible();
});

test("offers a new version and only then changes", async ({ page }) => {
  await expect(page.locator("#update")).toBeHidden();
  version = "next";
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((registration) => registration.update()).then(() => {}));
  await expect(page.locator("#update")).toContainText("versión nueva");
  expect(await page.evaluate(() => caches.keys())).toHaveLength(2);
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Actualizar" }).click()]);
  await expect(page.locator("h1")).toHaveText("Hoy");
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(["language-app-next"]);
});

test("an exam is kept when another tab updates, and its button still works", async ({ page, context }) => {
  await page.goto(`${address}/#/examenes/de-e01`);
  await page.getByRole("button", { name: "Empezar" }).click();
  version = "next";
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((registration) => registration.update()).then(() => {}));
  await expect(page.locator("#update")).toContainText("versión nueva");
  const other = await context.newPage();
  await other.goto(`${address}/#/hoy`);
  await Promise.all([other.waitForEvent("load"), other.getByRole("button", { name: "Actualizar" }).click()]);
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(["language-app-next"]);
  await expect(page.getByRole("button", { name: "Empezar" })).toBeHidden(); // The exam goes on.
  page.on("dialog", (dialog) => dialog.accept());
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Actualizar" }).click()]);
  await expect(page.getByRole("button", { name: "Empezar" })).toBeVisible();
});
