const TODAY = "2027-01-30";
const KEY = "language-app:progress:de";

const setDay = (page, day) => page.clock.setFixedTime(new Date(`${day}T10:00:00`));

// Opens a screen with the saved data it needs, as if the learner had used the app before.
async function open(page, address = "#/hoy", { progress, level = "B1", language = "de", theme } = {}) {
  await setDay(page, TODAY);
  await page.goto("/icons/icon.svg");
  await page.evaluate(([progressData, settings]) => {
    localStorage.clear();
    localStorage.setItem("language-app:settings", JSON.stringify(settings));
    if (progressData) localStorage.setItem(`language-app:progress:${settings.language}`, JSON.stringify(progressData));
  }, [progress && { version: 2, ...progress }, { language, levels: { [language]: level }, theme: theme ?? "auto" }]);
  await page.goto(`/${address}`);
  await page.locator("h1").first().waitFor();
}

const saved = (page, language = "de") =>
  page.evaluate((id) => JSON.parse(localStorage.getItem(`language-app:progress:${id}`)), language);

// Fills in the answer of the exercise on screen and checks it.
async function answer(page, exercise, right = true) {
  const box = page.locator(".exercise");
  if (exercise.type === "choice") {
    const index = right ? exercise.correct : (exercise.correct + 1) % exercise.options.length;
    await box.locator(`input[value="${index}"]`).check();
  } else if (exercise.type === "order") {
    const words = exercise.answer.replace(/[.,;:!?¿¡«»]/g, "").trim().split(/\s+/);
    for (const word of right ? words : words.reverse()) {
      await box.locator(".bank").getByRole("button", { name: word, exact: true }).first().click();
    }
  } else {
    await box.locator("input, textarea").fill(right ? exercise.answers[0] : "xyz");
  }
  await box.getByRole("button", { name: "Comprobar" }).click();
}

const FAKE_VOICES = {
  spanish: { name: "Spanish", lang: "es-ES", localService: true },
  austrian: { name: "Austrian", lang: "de-AT", localService: true },
  online: { name: "German online", lang: "de-DE", localService: false },
  odd: { name: "Eddy (German (Germany))", lang: "de-DE", localService: true },
  local: { name: "German local", lang: "de_DE", localService: true },
};

// Replaces the real voices, which depend on each device, and writes down what is said.
const fakeVoices = (page, names) => page.addInitScript((voices) => {
  window.spoken = [];
  window.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; this.pitch = 1; }
  };
  Object.defineProperty(window, "speechSynthesis", {
    value: {
      speaking: false,
      getVoices: () => voices,
      speak(utterance) {
        this.speaking = true;
        window.utterance = utterance;
        window.spoken.push({ text: utterance.text, lang: utterance.lang, voice: utterance.voice?.name, rate: utterance.rate, pitch: utterance.pitch });
      },
      cancel() { this.speaking = false; },
    },
  });
}, names.map((name) => FAKE_VOICES[name]));

module.exports = { KEY, TODAY, answer, fakeVoices, open, saved, setDay };
