// Starts the app: loads the course, shows the screen of each address and keeps the menu.
import { loadCourse, loadLanguages } from "./content.js";
import { addDay, loadHistory, loadProgress, loadSettings, requestPersistence, saveSettings, updateProgress } from "./progress.js";
import { forget } from "./recorder.js";
import { daysBetween, toDay } from "./schedule.js";
import { stop } from "./speech.js";
import { art, h, icon } from "./ui.js";
import { watchForUpdates } from "./updates.js";
import { exam, exams } from "./views/exams.js";
import { audio, grammar, listening, mistakes, reading, text, topic } from "./views/lessons.js";
import { nextInPlan } from "./plan.js";
import { drawLanguage } from "./views/language.js";
import { plan, unit } from "./views/plan.js";
import { practice } from "./views/practice.js";
import { progress } from "./views/progress.js";
import { settings } from "./views/settings.js";
import { recover, session, today } from "./views/today.js";
import { video, videos } from "./views/videos.js";
import { review, vocabulary, words } from "./views/vocabulary.js";
import { welcome } from "./views/welcome.js";
import { speaking, speakingTask } from "./views/speaking.js";
import { task, writing } from "./views/writing.js";

// Address of each screen: "#/gramatica/de-g01" opens topic(app, "de-g01").
const SCREENS = {
  hoy: [today], sesion: [session], recuperar: [recover], plan: [plan, unit], practicar: [practice], progreso: [progress], ajustes: [settings],
  vocabulario: [vocabulary, words], repaso: [review], gramatica: [grammar, topic], escucha: [listening, audio],
  lectura: [reading, text], escritura: [writing, task], voz: [speaking, speakingTask], examenes: [exams, exam],
  videos: [videos, video], errores: [mistakes], bienvenida: [welcome],
};

const MENU = [["hoy", "Hoy", "today"], ["plan", "Plan", "plan"], ["practicar", "Practicar", "practice"], ["progreso", "Progreso", "progress"], ["ajustes", "Ajustes", "settings"]];
const IN_MENU = { sesion: "hoy", recuperar: "hoy", hoy: "hoy", plan: "plan", progreso: "progreso", ajustes: "ajustes" };

// Screens with a picture of the country next to the title. Each day they show a different one.
const WITH_ART = ["plan", "practicar", "vocabulario", "gramatica", "escucha", "lectura", "escritura", "voz", "videos", "examenes", "progreso", "errores", "ajustes"];

const main = document.getElementById("main");
const nav = document.getElementById("nav");
const notice = document.getElementById("notice");
const languageBox = document.getElementById("language");

export const app = {
  languages: [],
  course: null,
  settings: loadSettings(),
  progress: null,
  cleanups: [],
  leaveWarning: null, // Question to ask before leaving the screen, if there is something to lose.

  // "defaultLevel" keeps the level of whoever used the app before a lower one was added.
  get level() {
    const saved = this.settings.levels[this.course.id];
    return this.course.levels.includes(saved) ? saved : this.course.defaultLevel ?? this.course.levels[0];
  },
  today: () => toDay(new Date()),

  // Next step of the study plan, only for those who follow it.
  get guide() {
    return this.settings.guided?.[this.course.id] ? nextInPlan(this.course, this.progress, this.level) : null;
  },
  origin: null, // Unit from which a lesson was opened, to go back to it.
  backTo(back, backText) {
    return this.origin ? { back: this.origin, backText: "Plan" } : { back, backText };
  },

  // Changes the saved progress and warns if the browser does not allow it.
  save(change) {
    const { progress: next, saved } = updateProgress(this.course.id, (data) => {
      if (!this.canSave) Object.assign(data, this.progress); // Keep this visit going in memory.
      change(data);
    });
    this.canSave = saved;
    this.progress = next;
    if (saved) requestPersistence();
    else this.warn("Este navegador no permite guardar tu progreso. Se perderá al cerrar la página.");
  },
  // Marks today as a day with practice. What is saved with addResult() is already marked.
  practised() {
    if (!this.progress.days.includes(this.today())) this.save((progress) => addDay(progress, this.today()));
  },
  history() {
    return loadHistory(this.course.id, this.progress);
  },
  canSave: true,
  settingsSaved: true,

  changeSettings(changes) {
    // Another tab may have changed something else in the meantime.
    const saved = this.settingsSaved ? loadSettings() : this.settings;
    this.settings = { ...saved, ...changes };
    // One value for each language: a change in one keeps the others.
    for (const key of ["levels", "guided"]) if (changes[key]) this.settings[key] = { ...saved[key], ...changes[key] };
    this.settingsSaved = saveSettings(this.settings);
    applyTheme();
  },
  warn(message) {
    notice.replaceChildren(message);
  },
  onLeave(callback) {
    this.cleanups.push(callback);
  },
  async openCourse() {
    const language = this.languages.find(({ id }) => id === this.settings.language);
    if (!language) return false;
    this.course = await loadCourse(language);
    this.progress = loadProgress(language.id);
    applyTheme();
    return true;
  },
  go(address) {
    if (location.hash === address) show();
    else location.hash = address;
  },
  show: () => show(),
  // After changing the language: the same section, or "Hoy" if the address belongs to the other course.
  restart() {
    if (/^#\/(sesion|recuperar|[a-z]+\/.+)$/.test(location.hash)) this.go("#/hoy");
    else show();
  },
};

const darkDevice = window.matchMedia("(prefers-color-scheme: dark)");

// The look depends on the language (css/themes.css) and on light or dark.
function applyTheme() {
  const { theme, language } = app.settings;
  const { dataset } = document.documentElement;
  if (app.course ?? language) dataset.language = app.course?.id ?? language;
  dataset.scheme = theme === "auto" ? (darkDevice.matches ? "dark" : "light") : theme;
  if (theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  // Colour of the bar of the phone.
  const colour = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = colour;
}

function drawMenu(screen) {
  const current = IN_MENU[screen] ?? "practicar";
  nav.hidden = screen === "bienvenida";
  drawLanguage(app, languageBox);
  nav.replaceChildren(
    ...MENU.map(([address, name, iconName]) =>
      h("a", { href: `#/${address}`, "aria-current": address === current ? "page" : null }, icon(iconName), h("span", {}, name))));
}

function leaveScreen() {
  stop();
  forget();
  for (const callback of app.cleanups.splice(0)) callback();
  app.leaveWarning = null;
}

let shown = ""; // Address on screen, to go back to it if the learner decides to stay.

function show() {
  const [, screen = "hoy", id] = location.hash.match(/^#\/([a-z]+)(?:\/([\w-]+))?$/) ?? [];
  if (app.leaveWarning && location.hash !== shown && !confirm(app.leaveWarning)) {
    history.replaceState(null, "", shown);
    return;
  }
  leaveScreen();
  notice.replaceChildren();
  const name = !app.course ? "bienvenida" : SCREENS[screen] ? screen : "hoy";
  const [list, detail] = SCREENS[name];
  shown = location.hash;
  if (name === "plan") app.origin = id ? `#/plan/${id.replace(/-(palabras|prueba)$/, "")}` : "#/plan";
  else if (!id || name === "bienvenida") app.origin = null;
  drawMenu(name);
  if (app.course) app.progress = app.canSave ? loadProgress(app.course.id) : app.progress;
  document.body.dataset.screen = name;
  const inside = id && detail && detail(app, id);
  main.replaceChildren(inside || list(app));
  if (!inside && WITH_ART.includes(name)) {
    const turn = WITH_ART.indexOf(name) + daysBetween("2020-01-01", app.today());
    main.querySelector(".heading")?.append(art(app.course, turn));
  }
  const title = main.querySelector("h1");
  document.title = title ? `${title.textContent} · Idiomas` : "Idiomas";
  window.scrollTo(0, 0);
  title?.focus({ preventScroll: true });
}

async function start() {
  applyTheme();
  darkDevice.addEventListener("change", applyTheme);
  // The address is used by the screens, so this link moves the focus instead.
  document.getElementById("skip").addEventListener("click", (event) => {
    event.preventDefault();
    (main.querySelector("h1") ?? main).focus();
  });
  try {
    app.languages = await loadLanguages();
    await app.openCourse();
  } catch (error) {
    console.error(error);
    main.replaceChildren(h("p", { class: "loading", role: "alert" },
      "No se ha podido cargar el curso. Comprueba la conexión y recarga la página."));
    return;
  }
  show();
  window.addEventListener("hashchange", show);
  window.addEventListener("beforeunload", (event) => {
    if (app.leaveWarning) event.preventDefault();
  });

  // Phones keep pages open for days, and another tab may have saved progress.
  let day = app.today();
  const refresh = () => {
    if (document.body.dataset.screen === "hoy") show();
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && app.today() !== day) {
      day = app.today();
      refresh();
    }
  });
  window.addEventListener("storage", () => {
    // Only the pace: the language of this tab must still match the course it has loaded.
    app.settings.pace = loadSettings().pace;
    refresh();
  });
  watchForUpdates(app);
}

start();
