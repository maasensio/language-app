// The flag at the top: a window to change language and level in one step.
import { SOURCE } from "../content.js";
import { button, flag, h } from "../ui.js";
import { levelText } from "./welcome.js";

export function drawLanguage(app, box) {
  const { course } = app;
  box.hidden = !course;
  if (!course) return box.replaceChildren();
  const name = course.names[SOURCE];
  box.replaceChildren(h("button", { type: "button", class: "language", "aria-haspopup": "dialog", onclick: () => choose(app) },
    flag(course), h("span", { class: "name" }, name), " ", h("span", {}, app.level),
    h("span", { class: "hidden" }, ". Cambiar idioma o nivel"), h("span", { class: "arrow" })));
}

function choose(app) {
  const message = h("p", { class: "message", role: "alert" });
  const change = async (language, level) => {
    const before = app.settings;
    if (language.id === app.course.id && level === app.level) return dialog.close();
    if (app.leaveWarning && !confirm(app.leaveWarning)) return;
    app.changeSettings({ language: language.id, levels: { ...before.levels, [language.id]: level } });
    try {
      await app.openCourse();
    } catch (error) {
      console.error(error);
      app.changeSettings(before);
      message.textContent = "No se ha podido cargar ese idioma. Comprueba la conexión.";
      return;
    }
    dialog.close();
    app.leaveWarning = null;
    app.restart();
  };
  const dialog = h("dialog", { class: "choose", "aria-labelledby": "choose-title", onclose: () => dialog.remove() },
    h("h2", { id: "choose-title" }, "Idioma y nivel"),
    app.languages.map((language) => h("div", { class: "option", role: "group", "aria-label": language.names[SOURCE] },
      flag(language), h("strong", {}, language.names[SOURCE]),
      h("div", { class: "levels" }, language.levels.map((level) => h("button", {
        type: "button", class: "button", title: levelText(level),
        "aria-label": `${language.names[SOURCE]} ${level}: ${levelText(level).toLowerCase()}`,
        "aria-pressed": String(language.id === app.course.id && level === app.level),
        onclick: () => change(language, level),
      }, level))))),
    h("p", { class: "note" }, "Cada idioma guarda su propio progreso."),
    message, button("Cerrar", () => dialog.close(), { kind: "quiet" }));
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('[aria-pressed="true"]')?.focus();
}
