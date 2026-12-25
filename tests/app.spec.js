// Uses the app as a learner would.
const { test, expect } = require("@playwright/test");
const { cards } = require("../content/de/cards.json");
const { languages } = require("../content/index.json");
const grammar = require("../content/de/es/grammar.json").topics;
const reading = require("../content/de/es/reading.json").texts;
const listening = require("../content/de/es/listening.json").audios;
const writing = require("../content/de/es/writing.json").tasks;
const speaking = require("../content/de/es/speaking.json").tasks;
const exams = require("../content/de/es/exams.json").exams;
const { TODAY, KEY, answer, fakeVoices, open, saved, setDay } = require("./helpers.js");

const spanish = (card) => card.translations.es.sentence;
const button = (page, name) => page.getByRole("button", { name, exact: true });
const next = (page) => page.locator(".runner .actions button").first();
const card = (step, due = TODAY) => ({ step, due, started: "2027-01-01" });

async function answerCard(page, result) {
  await button(page, "Ver la respuesta").click();
  await page.locator(`[data-answer=${result}]`).click();
}

test("first visit: choose language and level", async ({ page }) => {
  await setDay(page, TODAY);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("¿Qué idioma quieres aprender?");
  await expect(page.locator("#nav")).toBeHidden();
  await page.getByRole("button", { name: /Deutsch/ }).click();
  await page.getByRole("button", { name: /B2/ }).click();
  await page.getByRole("button", { name: /A mi aire/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy");
  await expect(page.locator("button.language")).toHaveAccessibleName(/Alemán B2/);
});

test("keeps the progress of the first version of the app", async ({ page }) => {
  await setDay(page, TODAY);
  await page.goto("/icons/icon.svg");
  const old = { version: 1, cards: { [cards[0].id]: card(2, "2027-02-05"), [cards[1].id]: card(0) } };
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [KEY, old]);
  await page.goto("/");
  // Nobody who already used the app has to choose again.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy");
  await expect(page.locator(".steps")).toContainText("1 frase");
  // Adding lower levels does not move anybody down.
  await expect(page.locator("button.language")).toHaveAccessibleName(/Alemán B1/);
  await page.goto("/#/repaso");
  await expect(page.locator(".prompt")).toHaveText(spanish(cards[1]));
  await answerCard(page, "right");
  const data = await saved(page);
  expect(data.version).toBe(2);
  expect(data.cards[cards[0].id]).toEqual(old.cards[cards[0].id]);
  expect(data.cards[cards[1].id]).toEqual({ step: 1, due: "2027-02-02", started: "2027-01-01" });
  expect(JSON.parse(await page.evaluate((key) => localStorage.getItem(`${key}:v1`), KEY))).toEqual(old);
});

test("the whole guided session, with a clear end", async ({ page }) => {
  test.setTimeout(90_000); // The longest walk through the app.
  const [topic] = grammar;
  await open(page, "#/hoy", { progress: { cards: { [cards[0].id]: card(0) }, mistakes: { [`${topic.id}:0`]: "2027-01-29" } } });
  await expect(page.locator(".steps li")).toHaveCount(4);
  await page.getByRole("link", { name: "Empezar" }).click();

  await expect(page.locator("h1")).toHaveText("Repasar");
  await answerCard(page, "right");
  await expect(page.locator("h1")).toHaveText("Corregir errores anteriores");
  await answer(page, topic.exercises[0]);
  await next(page).click();
  expect((await saved(page)).mistakes).toEqual({});

  await expect(page.locator("h1")).toHaveText("Aprender frases nuevas");
  for (let i = 0; i < 2; i++) await answerCard(page, "right");
  // Leaving halfway does not lose anything.
  await page.getByRole("link", { name: "Salir" }).click();
  await expect(page.locator(".steps")).toContainText("3 frases nuevas");
  await page.getByRole("link", { name: "Continuar" }).click();
  for (let i = 0; i < 3; i++) await answerCard(page, "right");

  await expect(page.locator("h1")).toHaveText("Un tema de gramática");
  await page.getByRole("button", { name: /Practicar con/ }).click();
  for (const exercise of topic.exercises) {
    await answer(page, exercise);
    await expect(page.locator(".feedback.ok")).toBeVisible();
    await next(page).click();
  }
  await expect(page.locator("h1")).toHaveText("Sesión terminada");
  await expect(page.locator(".panel")).toContainText("6 frases");
  await expect(page.locator(".panel")).toContainText("Mañana");
  await page.getByRole("link", { name: "Volver a Hoy" }).click();
  await expect(page.locator("h2")).toHaveText("Sesión de hoy terminada");

  await setDay(page, "2027-01-31");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".steps")).toContainText("5 frases");
});

test("a wrong card comes back at the end and starts again", async ({ page }) => {
  await open(page, "#/repaso", { progress: { cards: { [cards[0].id]: card(2), [cards[1].id]: card(0) } } });
  await expect(page.locator(".prompt")).toHaveText(spanish(cards[0]));
  await button(page, "Ver la respuesta").click();
  await expect(page.locator(".answers")).toContainText("14 días");
  await page.keyboard.press("1");
  expect((await saved(page)).cards[cards[0].id].step).toBe(-1);
  for (let i = 0; i < 6; i++) await answerCard(page, "right");
  await expect(page.locator(".prompt")).toHaveText(spanish(cards[0]));
  await expect(page.locator(".count")).toContainText("Queda 1");
  await answerCard(page, "right");
  await expect(page.locator(".panel")).toContainText("No quedan tarjetas");
});

test("known words are written, and the answer decides the next review", async ({ page }) => {
  const [first] = cards;
  await open(page, "#/repaso", { progress: { cards: { [first.id]: card(1) } } });
  await page.locator(".exercise input").fill(first.noun.singular.toLowerCase());
  await page.keyboard.press("Enter");
  await expect(page.locator(".feedback.ok")).toContainText("mayúscula");
  await next(page).click();
  expect((await saved(page)).cards[first.id].step).toBe(2);
});

test("a synonym listed in the card is a right answer", async ({ page }) => {
  await open(page, "#/repaso", { language: "it", level: "A2", progress: { cards: { "it-160": card(1) } } });
  await page.locator(".exercise input").fill("caricabatterie");
  await button(page, "Comprobar").click();
  await expect(page.locator(".feedback.ok")).toBeVisible();
});

test("opposites can be practised in every language", async ({ page }) => {
  for (const language of ["de", "fr", "en", "it", "pt", "ro"]) {
    await open(page, "#/vocabulario", { language, level: "A2" });
    await page.getByRole("link", { name: /Contrario/ }).click();
    const word = await page.locator(".exercise .sentence").innerText();
    const { cards } = require(`../content/${language}/cards.json`);
    await page.locator(".exercise input, .exercise textarea").first().fill(cards.find((item) => item.word?.base === word && item.word.opposite).word.opposite);
    await button(page, "Comprobar").click();
    await expect(page.locator(".feedback.ok")).toBeVisible();
  }
});

test("German prepositions are practised in their sentence, and only when they are known by the course", async ({ page }) => {
  await open(page, "#/vocabulario/preposiciones", { level: "B2" });
  const infinitive = (await page.locator(".exercise .hint").first().innerText()).replace("Pista: ", "").trim();
  const card = cards.find(({ verb, word }) => (verb ?? word)?.with && infinitive === (verb?.infinitive ?? word.base));
  await page.locator(".exercise input").fill((card.verb ?? card.word).with.split(" ")[0]);
  await button(page, "Comprobar").click();
  await expect(page.locator(".feedback.ok")).toBeVisible();
  await expect(page.locator(".why")).toContainText("Apréndelos juntos");
  await open(page, "#/vocabulario", { language: "it", level: "A1" });
  await expect(page.getByRole("link", { name: /Preposición/ })).toHaveCount(0);
});

test("free vocabulary practice does not change the reviews", async ({ page }) => {
  await open(page, "#/vocabulario/articulos");
  for (let i = 0; i < 10; i++) {
    await page.locator('.exercise input[value="0"]').check();
    await button(page, "Comprobar").click();
    await expect(page.locator(".why")).toBeVisible();
    await next(page).click();
  }
  await expect(page.locator(".panel")).toContainText("de 10");
  expect(await saved(page)).toMatchObject({ cards: {}, results: {}, mistakes: {} });
  await page.goto("/#/vocabulario/plurales");
  await button(page, "No lo sé").click();
  await expect(page.locator(".feedback.ko")).toContainText("Respuesta correcta");
  await page.goto("/#/vocabulario/lista");
  await page.locator("summary").first().click();
  await expect(page.locator(".word-list li").first()).toContainText("Sin empezar");
});

for (const topic of grammar) {
  test(`every exercise accepts its own answers: ${topic.id}`, async ({ page }) => {
    await open(page, `#/gramatica/${topic.id}`);
    await page.getByRole("button", { name: /Practicar con/ }).click();
    for (const [index, exercise] of topic.exercises.entries()) {
      await answer(page, exercise);
      await expect(page.locator(".feedback.ok"), `${topic.id}:${index}`).toBeVisible();
      await next(page).click();
    }
    await expect(page.locator(".panel")).toContainText("100 %");
    await page.goto("/#/progreso");
    await expect(page.locator(".able").first()).toContainText(topic.can.replaceAll("*", ""));
  });
}

test("mistakes are explained, saved and removed once corrected", async ({ page }) => {
  const text = reading[0];
  await open(page, `#/lectura/${text.id}`);
  for (const [index, exercise] of text.questions.entries()) {
    await answer(page, exercise, index !== 0);
    if (index === 0) await expect(page.locator(".feedback.ko .why")).toBeVisible();
    await next(page).click();
  }
  expect(Object.keys((await saved(page)).mistakes)).toEqual([`${text.id}:0`]);
  await page.goto("/#/errores");
  await page.getByText("Ver el texto").click();
  await expect(page.locator(".passage")).toBeVisible();
  await answer(page, text.questions[0]);
  await next(page).click();
  expect((await saved(page)).mistakes).toEqual({});
  await expect(page.locator(".panel")).toContainText("1 de 1");
});

test("a listening lesson: dialogue at two speeds, questions and dictation", async ({ page }) => {
  await fakeVoices(page, ["spanish", "austrian", "online", "local"]);
  const audio = listening[0];
  await open(page, `#/escucha/${audio.id}`);
  await button(page, "Más lento").first().click();
  const spoken = await page.evaluate(() => window.spoken);
  expect(spoken.map(({ text }) => text).join(" ")).toBe(audio.lines.map(({ text }) => text).join(" "));
  expect(spoken[0]).toMatchObject({ lang: "de-DE", voice: "German local", rate: 0.7 });
  await button(page, "Parar").click();
  await expect(button(page, "Más lento").first()).toBeVisible();
  for (const exercise of audio.questions) {
    await answer(page, exercise);
    await next(page).click();
  }
  for (const sentence of audio.dictation) {
    await page.locator(".exercise").getByRole("button", { name: "Escuchar" }).click();
    expect(await page.evaluate(() => window.spoken.map(({ text }) => text).join(" "))).toContain(sentence);
    await answer(page, { type: "dictation", answers: [sentence] });
    await expect(page.locator(".feedback.ok")).toBeVisible();
    await next(page).click();
  }
  expect((await saved(page)).results[audio.id].best).toBe(1);
});

test("voices: another country is fine, another language is not, and errors are told", async ({ page }) => {
  await fakeVoices(page, ["spanish", "austrian"]);
  await open(page, "#/voz/repetir");
  await button(page, "Escuchar").click();
  expect((await page.evaluate(() => window.spoken))[0].voice).toBe("Austrian");
  await page.evaluate(() => window.utterance.onerror({ error: "network" }));
  await expect(page.locator(".player .message")).toContainText("No se ha podido");
});

test("voices that sound like a robot are the last choice", async ({ page }) => {
  await fakeVoices(page, ["odd", "local"]);
  await open(page, "#/voz/repetir");
  await button(page, "Escuchar").click();
  expect((await page.evaluate(() => window.spoken))[0].voice).toBe("German local");
});

test("without a voice for the language, it says so", async ({ page }) => {
  await fakeVoices(page, ["spanish"]);
  await open(page, "#/voz/repetir");
  await button(page, "Escuchar").click();
  await expect(page.locator(".player .message")).toContainText("no tiene una voz");
  expect(await page.evaluate(() => window.spoken)).toEqual([]);
});

test("writing: the draft is kept, then the model and the checklist", async ({ page }) => {
  const [task] = writing;
  await open(page, `#/escritura/${task.id}`);
  await page.locator("#draft").fill("Hallo");
  await button(page, "Comparar con el modelo").click();
  await expect(page.locator(".message")).toContainText("Escribe al menos");
  await page.locator("#draft").fill("Hallo Anna, ich schreibe dir, weil ich am Samstag nicht kommen kann.");
  await page.goto("/#/escritura");
  await expect(page.locator("h1")).toHaveText("Escritura");
  await page.goto(`/#/escritura/${task.id}`);
  await expect(page.locator("#draft")).toHaveValue(/Hallo Anna/);
  await button(page, "Comparar con el modelo").click();
  await expect(page.getByText(task.model.slice(0, 30))).toBeVisible();
  for (const box of await page.locator(".checklist input").all()) await box.check();
  await button(page, "Guardar mi revisión").click();
  expect((await saved(page)).results[task.id].best).toBe(1);
});

test("recording says what happens if there is no permission", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => Promise.reject(new Error("denied")) } });
    window.MediaRecorder ??= class {};
  });
  await open(page, "#/voz/repetir");
  await button(page, "Grabar mi voz").click();
  await expect(page.locator(".recording .message")).toContainText("sin grabar");
});

test("an exam: warns before leaving, corrects at the end and explains", async ({ page }) => {
  const [exam] = exams;
  await open(page, `#/examenes/${exam.id}`);
  await expect(page.locator("main")).toContainText("No son oficiales");
  await button(page, "Empezar el examen").click();
  await expect(page.locator(".timer")).toContainText(`${exam.minutes}:00`);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.locator("#nav").getByRole("link", { name: "Hoy" }).click();
  await expect(page.locator(".timer")).toBeVisible();

  const questions = exam.sections.flatMap((section) => section.questions ?? []);
  const items = page.locator(".questions > li");
  await expect(items).toHaveCount(questions.length);
  const first = questions[0];
  if (first.type === "choice") await items.first().locator(`input[value="${first.correct}"]`).check();
  else await items.first().locator("input, textarea").fill(first.answers[0]);
  await button(page, "Entregar y corregir").click();
  await expect(page.getByText("sin responder")).toBeVisible();
  await button(page, "Entregar y corregir").click();
  await expect(page.locator(".panel")).toContainText(`1 de ${questions.length} aciertos`);
  await expect(page.locator(".feedback")).toHaveCount(questions.length);
  expect(Object.keys((await saved(page)).mistakes)).toHaveLength(questions.length - 1);
});

test("an exam ends by itself when the time is over", async ({ page }) => {
  const [exam] = exams;
  await page.clock.install({ time: new Date(`${TODAY}T10:00:00`) });
  await page.addInitScript(() => localStorage.setItem("language-app:settings", '{"language":"de","levels":{}}'));
  await page.goto(`/#/examenes/${exam.id}`);
  await button(page, "Empezar el examen").click();
  await page.clock.fastForward(exam.minutes * 60000 + 1000);
  await expect(page.locator(".panel")).toContainText("aciertos");
});

test("exports and imports progress, asking first, and it can be undone", async ({ page }) => {
  await open(page, "#/ajustes", { progress: { cards: { [cards[0].id]: card(3) } } });
  const [download] = await Promise.all([page.waitForEvent("download"), button(page, "Descargar copia").click()]);
  expect(download.suggestedFilename()).toBe(`idiomas-${TODAY}.json`);
  const backup = JSON.parse(require("fs").readFileSync(await download.path(), "utf8"));
  expect(backup.progress.de.cards[cards[0].id].step).toBe(3);

  backup.settings.guided = { de: true };
  backup.settings.pace = "intense";
  // A backup made from version 1 data is also valid.
  backup.progress.de = { version: 1, cards: { [cards[4].id]: card(5), [cards[5].id]: card(5) } };
  const file = (text) => ({ name: "copia.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await page.locator("#backup-file").setInputFiles(file("{broken"));
  await expect(page.locator("main")).toContainText("No se ha cambiado nada");
  await page.locator("#backup-file").setInputFiles(file(JSON.stringify(backup)));
  await expect(page.locator(".confirm")).toContainText("2 frases");
  await button(page, "Cancelar").click();
  expect(Object.keys((await saved(page)).cards)).toEqual([cards[0].id]);

  await page.locator("#backup-file").setInputFiles(file(JSON.stringify(backup)));
  await button(page, "Sustituir").click();
  const back = button(page, "Volver a los datos de antes de importar");
  await back.waitFor();
  expect(Object.keys((await saved(page)).cards)).toEqual([cards[4].id, cards[5].id]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("language-app:settings")))).toMatchObject({ guided: { de: true }, pace: "intense" });
  // Going back also asks first, and what is replaced is kept.
  await back.click();
  await expect(page.locator(".confirm")).toContainText("1 frase.");
  await Promise.all([page.waitForEvent("load"), button(page, "Sustituir").click()]);
  expect(Object.keys((await saved(page)).cards)).toEqual([cards[0].id]);
  await back.click();
  await expect(page.locator(".confirm")).toContainText("2 frases");
});

test("keeps unreadable progress aside instead of losing it", async ({ page }) => {
  await open(page);
  await page.evaluate((key) => localStorage.setItem(key, "{broken"), KEY);
  await page.goto("/#/repaso");
  await page.reload();
  await answerCard(page, "right");
  expect(await page.evaluate((key) => localStorage.getItem(`${key}:unreadable`), KEY)).toBe("{broken");
  expect(Object.keys((await saved(page)).cards)).toEqual([cards[0].id]);
});

test("warns if the browser does not allow saving, and still works", async ({ page }) => {
  await open(page, "#/repaso");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("blocked"); }; });
  await answerCard(page, "right");
  await expect(page.locator("#notice")).toContainText("no permite guardar");
  await expect(page.locator(".prompt")).toHaveText(spanish(cards[1]));
  await answerCard(page, "wrong");
  await expect(page.locator(".prompt")).toHaveText(spanish(cards[2]));
});

test("explains the problem if the content cannot be loaded", async ({ page }) => {
  await page.route("**/content/**", (route) => route.fulfill({ status: 500 }));
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("No se ha podido cargar");
});

test("no external request until a video is loaded", async ({ page }) => {
  const outside = [];
  await page.route(/^https:/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  await open(page, "#/plan");
  await expect(page.getByRole("link", { name: "Nicos Weg A1" }).or(page.getByRole("link", { name: "Top-Thema" }))).toHaveAttribute("rel", "noopener");
  await page.goto("/#/videos");
  const video = page.locator(".index a").first();
  test.skip((await video.count()) === 0, "no videos yet");
  await video.click();
  await expect(page.locator(".video")).toContainText("te conectas a YouTube");
  expect(outside).toEqual([]);
  await button(page, "Cargar el vídeo de YouTube").click();
  await expect.poll(() => outside[0]).toContain("https://www.youtube-nocookie.com/embed/");
});

test("each language opens its own course and keeps its own progress", async ({ page }) => {
  await open(page, "#/repaso");
  await answerCard(page, "right");
  for (const { id, names } of languages.slice(1)) {
    await page.locator("button.language").click();
    await page.getByRole("group", { name: names.es }).getByRole("button").first().click();
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator("button.language")).toHaveAccessibleName(new RegExp(names.es));
    expect(await saved(page, id)).toBeNull();
  }
  expect(Object.keys((await saved(page)).cards)).toHaveLength(1);
});

test("beginners see each new sentence before being asked", async ({ page }) => {
  const { cards: french } = require("../content/fr/cards.json");
  await open(page, "#/repaso", { language: "fr", level: "A1" });
  for (let i = 0; i < 5; i++) {
    await expect(page.locator(".card .sentence")).toHaveText(french[i].sentence);
    await button(page, "Siguiente").click();
  }
  expect(await saved(page, "fr")).toBeNull();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator(".prompt")).toHaveText(spanish(french[i]));
    await answerCard(page, "right");
  }
  expect(Object.keys((await saved(page, "fr")).cards)).toHaveLength(5);
});

test("talking about a topic: first the learner, then an example and a checklist", async ({ page }) => {
  await fakeVoices(page, ["local"]);
  await open(page, "#/voz");
  await page.getByRole("link", { name: /Hablar de un tema/ }).click();
  await page.locator(".index a").first().click();
  const topic = speaking.find(({ id }) => id === page.url().split("/").at(-1));
  expect(topic.level).toBe("B1"); // The chosen level goes first.
  await expect(page.locator("h1")).toHaveText(topic.title);
  await expect(page.getByText("Un ejemplo posible")).toBeHidden();
  await button(page, "Ya he hablado: ver un ejemplo").click();
  await expect(page.getByRole("heading", { name: "Un ejemplo posible" })).toBeFocused();
  await expect(page.locator(".passage")).toHaveText(topic.model);
  await expect(page.locator(".checklist input")).toHaveCount(topic.checklist.length);
  await button(page, "Hablar otra vez").click();
  await expect(page.getByText("Un ejemplo posible")).toBeHidden();
});

test("a dialogue: the voice plays one part and the learner the other", async ({ page }) => {
  await fakeVoices(page, ["local"]);
  await open(page, "#/voz");
  await page.locator("section .index a").first().click();
  const id = page.url().split("/").at(-1);
  const { lines } = listening.find((audio) => audio.id === id);
  const own = lines.find(({ speaker }) => speaker !== lines[0].speaker).speaker;
  await button(page, "Empezar el diálogo").click();
  for (const { speaker, text } of lines) {
    const sentence = page.locator(".card .sentence");
    if (speaker === own) {
      await expect(sentence).toBeHidden();
      await button(page, "Ver una respuesta").click();
    }
    await expect(sentence).toHaveText(text);
    await button(page, "Continuar").click();
  }
  await expect(page.locator(".panel")).toContainText("Diálogo terminado");
});

test("keys never answer a card that has already left", async ({ page }) => {
  await open(page, "#/sesion", { progress: { cards: { [cards[0].id]: card(0) } } });
  await button(page, "Ver la respuesta").click();
  await page.keyboard.press("Control+3");
  await expect(page.locator("h1")).toHaveText("Repasar");
  await page.keyboard.press("3");
  await expect(page.locator("h1")).toHaveText("Aprender frases nuevas");
  await page.keyboard.press("1");
  expect((await saved(page)).cards[cards[0].id].step).toBe(1);
  await expect(page.locator(".prompt")).toHaveText(spanish(cards[1]));
});

test("one wrong letter repeats the interval instead of starting again", async ({ page }) => {
  await open(page, "#/repaso", { progress: { cards: { [cards[0].id]: card(3) } } });
  await page.locator(".exercise input").fill(`${cards[0].noun.singular}x`);
  await page.keyboard.press("Enter");
  await expect(page.locator(".feedback")).toContainText("Casi");
  await next(page).click();
  expect((await saved(page)).cards[cards[0].id]).toMatchObject({ step: 3, due: "2027-02-13" });
});

test("a session that passes midnight still belongs to its day", async ({ page }) => {
  const activity = { kind: "writing", id: writing[0].id };
  await open(page, "#/hoy", { progress: { cards: {}, today: { day: TODAY, activity } } });
  await page.goto("/#/sesion");
  await setDay(page, "2027-01-31");
  for (let i = 0; i < 5; i++) await answerCard(page, "right");
  await expect(page.locator("h1")).toHaveText("Un texto tuyo");
  expect((await saved(page)).today).toMatchObject({ day: TODAY, count: 5, activity });
});

test("verbs: the card shows preposition and past, and the past can be practised", async ({ page }) => {
  const card = cards.find(({ verb }) => verb?.with);
  await open(page, "#/repaso", { progress: { cards: { [card.id]: { step: 0, due: TODAY, started: "2027-01-01" } } } });
  await button(page, "Ver la respuesta").click();
  await expect(page.locator(".details")).toContainText(card.verb.infinitive);
  await expect(page.locator(".details")).toContainText(card.verb.with);
  await expect(page.locator(".details")).toContainText(card.verb.perfect);
  await page.goto("/#/vocabulario/pasado");
  const infinitive = await page.locator(".exercise .sentence").textContent();
  const { verb } = cards.find((each) => each.verb?.infinitive === infinitive);
  await answer(page, { type: "transform", answers: [`Er ${verb.perfect}.`] });
  await expect(page.locator(".feedback.ok")).toBeVisible();
});

test("the list of words can be searched in both languages, without accents", async ({ page }) => {
  await open(page, "#/vocabulario/lista");
  const found = page.locator(".word-list li:visible");
  await page.getByRole("searchbox").fill("tur");
  await expect(found.filter({ hasText: "Tür" })).toHaveCount(1);
  await page.getByRole("searchbox").fill("árbol");
  await expect(found).toHaveCount(1);
  await expect(found).toContainText("Baum");
  for (const typed of ["Tuer", "strasse"]) { // Without a German keyboard.
    await page.getByRole("searchbox").fill(typed);
    await expect(found.first()).toBeVisible();
  }
  await page.getByRole("searchbox").fill("xyz");
  await expect(found).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "ninguna palabra" })).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await expect(page.locator(".word-list").first()).toBeVisible();
  await expect(found).toHaveCount(0);
});

test("a word with an apostrophe is found as it is shown or typed on a phone", async ({ page }) => {
  await open(page, "#/vocabulario/lista", { language: "it", level: "A1" });
  for (const typed of ["l'acqua", "l’acqua", "acqua"]) {
    await page.getByRole("searchbox").fill(typed);
    await expect(page.locator(".word-list li:visible").filter({ hasText: "acqua" }).first()).toBeVisible();
  }
});

test("the past is practised with the name it has in each language", async ({ page }) => {
  const { cards: french } = require("../content/fr/cards.json");
  await open(page, "#/vocabulario/pasado", { language: "fr", level: "A2" });
  await expect(page.locator(".exercise .question")).toContainText("passé composé con il");
  const infinitive = await page.locator(".exercise .sentence").textContent();
  const { verb } = french.find((each) => each.verb?.infinitive === infinitive);
  await answer(page, { type: "transform", answers: [`Il ${verb.perfect}.`] });
  await expect(page.locator(".feedback.ok")).toBeVisible();
});

test("English nouns have no gender: a, an or some, with the reason", async ({ page }) => {
  const { cards: english } = require("../content/en/cards.json");
  await open(page, "#/vocabulario/articulos", { language: "en", level: "A1" });
  const word = await page.locator(".exercise legend .target").textContent();
  const { noun } = english.find((each) => each.noun?.singular === word);
  await page.getByRole("radio", { name: noun.article, exact: true }).check();
  await button(page, "Comprobar").click();
  await expect(page.locator(".feedback.ok .why")).toContainText(noun.article === "some" ? "no se suele contar" : "se puede contar");
  await expect(page.locator(".feedback")).not.toContainText(/undefined|masculino|neutro/);
});

test("an English verb shows its past and its participle", async ({ page }) => {
  const { cards: english } = require("../content/en/cards.json");
  await open(page, "#/vocabulario/pasado", { language: "en", level: "A2" });
  await expect(page.locator(".exercise .question")).toContainText("past simple con he o she");
  const infinitive = await page.locator(".exercise .sentence").textContent();
  const { verb } = english.find((each) => each.verb?.infinitive === infinitive);
  await answer(page, { type: "transform", answers: [`She ${verb.perfect}`] });
  await expect(page.locator(".feedback.ok")).toContainText(verb.participle);
});

test("a card can teach an adjective, with its preposition and its opposite", async ({ page }) => {
  const card = cards.find(({ word }) => word?.with) ?? cards.find(({ word }) => word?.opposite);
  const opposite = cards.find(({ word }) => word?.opposite);
  const due = { step: 0, due: TODAY, started: "2027-01-01" };
  await open(page, "#/repaso", { progress: { cards: { [card.id]: due } } });
  await button(page, "Ver la respuesta").click();
  await expect(page.locator(".headword")).toContainText(card.word.base);
  if (card.word.with) await expect(page.locator(".headword")).toContainText(card.word.with);
  await expect(page.locator(".details")).toContainText(card.translations.es.word);
  await expect(page.locator(".details")).not.toContainText("plural");
  await open(page, "#/repaso", { progress: { cards: { [opposite.id]: due } } });
  await button(page, "Ver la respuesta").click();
  await expect(page.locator(".details")).toContainText(`Contrario: ${opposite.word.opposite}`);
});

test("beginners learn verbs in the present, without practice of the past", async ({ page }) => {
  const card = cards.find(({ verb, level }) => verb && level === "A1");
  await open(page, "#/repaso", { level: "A1", progress: { cards: { [card.id]: { step: 0, due: TODAY, started: "2027-01-01" } } } });
  await button(page, "Ver la respuesta").click();
  await expect(page.locator(".details")).toContainText(`Presente: ${card.verb.present}`);
  await expect(page.locator(".details")).not.toContainText("Pasado");
  await page.goto("/#/vocabulario");
  await expect(page.getByRole("link", { name: /Plural/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Pasado/ })).toHaveCount(0);
});

test("reviews that end after midnight do not bring new cards again and again", async ({ page }) => {
  const [card] = cards;
  await open(page, "#/hoy", { progress: { cards: { [card.id]: { step: 0, due: TODAY, started: "2027-01-01" } }, results: {}, mistakes: {} } });
  await page.goto("/#/sesion");
  await expect(page.locator("h1")).toHaveText("Repasar");
  await setDay(page, "2027-01-31");
  for (let i = 0; i < 6; i++) await answerCard(page, "right");
  await expect(page.locator(".lesson")).toBeVisible();
  expect(Object.keys((await saved(page)).cards)).toHaveLength(6);
});

test("changing a setting keeps what another tab changed", async ({ page }) => {
  await open(page, "#/ajustes");
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("language-app:settings"));
    localStorage.setItem("language-app:settings", JSON.stringify({ ...settings, guided: { de: true } }));
  });
  await page.getByRole("radio", { name: "Oscuro" }).check();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("language-app:settings")))).toMatchObject({ theme: "dark", guided: { de: true } });
});

test("the pace of each day can be raised in the settings", async ({ page }) => {
  await open(page, "#/ajustes");
  await expect(page.getByRole("radio", { name: /Suave/ })).toBeChecked();
  await page.getByRole("radio", { name: /Medio/ }).check();
  await page.locator("#nav").getByRole("link", { name: "Hoy" }).click();
  await expect(page.locator(".steps")).toContainText("Aprender 10 frases nuevas");
});

test("following a plan keeps the plan another tab chose for another language", async ({ page }) => {
  await open(page, "#/plan");
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("language-app:settings"));
    localStorage.setItem("language-app:settings", JSON.stringify({ ...settings, guided: { it: true }, levels: { ...settings.levels, it: "A2" } }));
  });
  await button(page, "Seguir este plan").click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("language-app:settings")))).toMatchObject({ guided: { de: true, it: true }, levels: { it: "A2" } });
});

test("the end of an activity takes the focus to its title", async ({ page }) => {
  await open(page, "#/vocabulario/articulos");
  for (let i = 0; i < 10; i++) {
    await page.locator(".exercise input").first().check();
    await button(page, "Comprobar").click();
    await page.locator(".exercise .button.primary").click();
  }
  await expect(page.locator(".panel.done")).toBeVisible();
  await expect(page.locator("h1")).toBeFocused();
});

test("the microphone is switched off when leaving, even if permission comes late", async ({ page }) => {
  await page.addInitScript(() => {
    window.tracks = [];
    const stream = () => {
      const track = { on: true, stop() { this.on = false; } };
      window.tracks.push(track);
      return { getTracks: () => [track] };
    };
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: () => new Promise((resolve) => { window.allow = () => resolve(stream()); }) },
    });
    window.MediaRecorder = class {
      state = "inactive";
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.onstop(); }
    };
  });
  await open(page, "#/voz/repetir");
  await button(page, "Grabar mi voz").click();
  await expect(button(page, "Grabar mi voz")).toBeDisabled();
  await page.evaluate(() => window.allow());
  await expect(page.locator(".recording .message")).toHaveText("Grabando…");
  await button(page, "Siguiente").click();
  await button(page, "Grabar mi voz").click();
  await page.goto("/#/hoy");
  await expect(page.locator("h1")).toHaveText("Hoy");
  await page.evaluate(() => window.allow());
  await expect.poll(() => page.evaluate(() => window.tracks.map(({ on }) => on))).toEqual([false, false]);
});

test("the study plan guides the session of the day and remembers where to go on", async ({ page }) => {
  await open(page, "#/plan");
  await expect(page.locator(".panel")).toContainText(`Unidad 1 de ${require("../content/de/es/plan.json").units.filter(({ level }) => level === "B1").length}`);
  await button(page, "Seguir este plan").click();
  await expect(button(page, "Dejar de seguir el plan")).toBeVisible();
  await page.goto("/#/hoy");
  await expect(page.locator(".lead")).toContainText("Quedar con alguien");
  await expect(page.locator(".panel .display")).toContainText("orden de la frase");
  await page.goto("/#/sesion");
  // The new words belong to the unit.
  const { units } = require("../content/de/es/plan.json");
  const [first] = cards.filter(({ level, topic }) => level === "B1" && units[0].topics.includes(topic));
  await expect(page.locator(".prompt")).toHaveText(spanish(first));
});

test("a lesson opened from the plan goes back to its unit, and a finished step is marked", async ({ page }) => {
  const done = { best: 1, last: 1, day: "2027-01-29", times: 1 };
  await open(page, "#/plan/de-u01", { progress: { results: { "de-g17": done } } });
  await expect(page.locator(".units .learned")).toHaveCount(1);
  await page.getByRole("link", { name: /Das Picknick zieht um/ }).click();
  await page.locator(".back").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Quedar con alguien");
  // From its own section, the same lesson goes back there.
  await page.goto("/#/escucha");
  await page.getByRole("link", { name: /Das Picknick zieht um/ }).click();
  await expect(page.locator(".back")).toHaveText("Escucha");
});

test("the check of a unit mixes ten questions and saves its result", async ({ page }) => {
  await open(page, "#/plan/de-u01-prueba");
  await expect(page.locator(".runner")).toContainText("1 de 10");
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: "No lo sé" }).click();
    await next(page).click();
  }
  await expect(page.locator(".panel")).toContainText("0 % de aciertos");
  const data = await saved(page);
  expect(data.results["de-u01"].times).toBe(1);
  // Words of the check are not mistakes of a lesson.
  expect(Object.keys(data.mistakes).every((key) => /^de-[glr]\d+:/.test(key))).toBe(true);
});

test("the week shows the days practised, the calendar their languages, and an extra activity recovers a day", async ({ page }) => {
  // Progress saved before the days existed: they come from the cards and the results.
  const old = { cards: { [cards[0].id]: { step: 0, due: "2027-01-29", started: "2027-01-27" } }, results: { [grammar[0].id]: { best: 1, last: 1, day: TODAY, times: 1 } } };
  await open(page, "#/hoy", { progress: { ...old, today: { day: TODAY, finished: true } } });
  await page.evaluate((day) => localStorage.setItem("language-app:progress:it", JSON.stringify({ version: 2, days: [day], recovered: {} })), TODAY);
  await page.reload();
  await expect(page.locator(".week .stamp.on")).toHaveCount(3);
  await expect(page.locator(".week strong")).toHaveText("Hoy has practicado");
  await page.locator(".week").click();
  await expect(page.locator(".days td.now img")).toHaveCount(2);
  await expect(page.locator(".days")).toContainText("Puedes recuperar el viernes");
  await page.getByRole("button", { name: "Mes siguiente" }).isDisabled();
  await page.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("link", { name: "Recuperar el viernes" }).click();
  await expect(page.locator("h1")).toHaveText("Recuperar el viernes");
  await page.evaluate(() => { location.hash = "#/hoy"; });
  expect((await saved(page)).recovered ?? {}, "leaving it does not count").toEqual({});
  await page.evaluate(({ key, day }) => {
    const data = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...data, recovered: { "2027-01-29": day } }));
  }, { key: KEY, day: TODAY });
  await page.reload();
  await expect(page.locator(".week strong")).toHaveText("4 días seguidos");
  await expect(page.locator(".week .stamp.recovered")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Recuperar/ })).toHaveCount(0);
});

test("practising marks the day, and an extra activity done to the end recovers the missed one", async ({ page }) => {
  const guided = grammar.find(({ level }) => level === "B1");
  await open(page, "#/vocabulario/articulos", { progress: { cards: { [cards[0].id]: { step: 0, due: TODAY, started: "2027-01-01" } }, days: ["2027-01-28"], recovered: {}, today: { day: TODAY, finished: true } } });
  await page.locator(".exercise input").first().check();
  await button(page, "Comprobar").click();
  expect((await saved(page)).days).toEqual(["2027-01-28", TODAY]);
  await page.goto("/#/recuperar");
  await expect(page.locator("h1")).toHaveText("Recuperar el viernes");
  await button(page, /Practicar con/).click();
  for (const exercise of guided.exercises) {
    await answer(page, exercise);
    await next(page).click();
  }
  await expect(page.locator("h1")).toHaveText("Día recuperado");
  expect((await saved(page)).recovered).toEqual({ "2027-01-29": TODAY });
});

test("Hoy fits in one screen of a phone in every language, with everything on it", async ({ page }) => {
  test.setTimeout(90_000);
  const { languages } = require("../content/index.json");
  await page.setViewportSize({ width: 375, height: 667 });
  for (const { id, levels } of languages) {
    const lessons = require(`../content/${id}/es/grammar.json`);
    const [topic] = Object.values(lessons).find(Array.isArray);
    const list = require(`../content/${id}/cards.json`).cards.slice(0, 20);
    const progress = {
      cards: Object.fromEntries(list.map((card) => [card.id, { step: 0, due: "2027-01-29", started: "2027-01-28" }])),
      mistakes: { [`${topic.id}:0`]: "2027-01-28", [`${topic.id}:1`]: "2027-01-28" },
    };
    for (const level of levels) {
      await open(page, "#/hoy", { language: id, level, progress });
      const over = await page.evaluate(() => document.querySelector(".today").getBoundingClientRect().bottom - document.getElementById("nav").getBoundingClientRect().top);
      expect.soft(over, `${id} ${level}`).toBeLessThanOrEqual(0);
    }
  }
});
