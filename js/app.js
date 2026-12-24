// Starts the app: loads the course, shows the screen of each address and keeps the menu.
import { loadCourse, loadLanguages } from "./content.js";
import { loadProgress, loadSettings, requestPersistence, saveSettings, updateProgress } from "./progress.js";
import { forget } from "./recorder.js";
import { toDay } from "./schedule.js";
import { stop } from "./speech.js";
import { h, icon } from "./ui.js";
import { watchForUpdates } from "./updates.js";
import { exam, exams } from "./views/exams.js";
import { audio, grammar, listening, mistakes, reading, text, topic } from "./views/lessons.js";
import { practice } from "./views/practice.js";
import { progress } from "./views/progress.js";
import { settings } from "./views/settings.js";
import { session, today } from "./views/today.js";
import { video, videos } from "./views/videos.js";
import { review, vocabulary, words } from "./views/vocabulary.js";
import { welcome } from "./views/welcome.js";
import { speaking, speakingTask } from "./views/speaking.js";
import { task, writing } from "./views/writing.js";

// Address of each screen: "#/gramatica/de-g01" opens topic(app, "de-g01").
const SCREENS = {
  hoy: [today], sesion: [session], practicar: [practice], progreso: [progress], ajustes: [settings],
  vocabulario: [vocabulary, words], repaso: [review], gramatica: [grammar, topic], escucha: [listening, audio],
  lectura: [reading, text], escritura: [writing, task], voz: [speaking, speakingTask], examenes: [exams, exam],
  videos: [videos, video], errores: [mistakes], bienvenida: [welcome],
};

const MENU = [["hoy", "Hoy", "today"], ["practicar", "Practicar", "practice"], ["progreso", "Progreso", "progress"], ["ajustes", "Ajustes", "settings"]];
const IN_MENU = { sesion: "hoy", hoy: "hoy", progreso: "progreso", ajustes: "ajustes" };

const main = document.getElementById("main");
const nav = document.getElementById("nav");
const notice = document.getElementById("notice");

export const app = {
  languages: [],
  course: null,
  settings: loadSettings(),
  progress: null,
  cleanups: [],
  leaveWarning: null, // Question to ask before leaving the screen, if there is something to lose.

  get level() {
    const saved = this.settings.levels[this.course.id];
    return this.course.levels.includes(saved) ? saved : this.course.levels[0];
  },
  today: () => toDay(new Date()),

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
  canSave: true,

  changeSettings(changes) {
    this.settings = { ...this.settings, ...changes };
    saveSettings(this.settings);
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
    return true;
  },
  go(address) {
    if (location.hash === address) show();
    else location.hash = address;
  },
  show: () => show(),
};

function applyTheme() {
  const { theme } = app.settings;
  if (theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function drawMenu(screen) {
  const current = IN_MENU[screen] ?? "practicar";
  nav.hidden = screen === "bienvenida";
  nav.replaceChildren(
    h("p", { class: "brand" }, h("img", { src: "icons/icon.svg", alt: "", width: "36", height: "36" }), app.course?.names.es ?? "Idiomas"),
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
  drawMenu(name);
  if (app.course) app.progress = app.canSave ? loadProgress(app.course.id) : app.progress;
  document.body.dataset.screen = name;
  main.replaceChildren((id && detail && detail(app, id)) || list(app));
  const title = main.querySelector("h1");
  document.title = title ? `${title.textContent} · Idiomas` : "Idiomas";
  window.scrollTo(0, 0);
  title?.focus({ preventScroll: true });
}

async function start() {
  applyTheme();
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
  window.addEventListener("storage", refresh);
  watchForUpdates();
}

start();
