// First visit: choose language and level.
import { SOURCE } from "../content.js";
import { button, flag, h, target } from "../ui.js";

const LEVELS = {
  A1: "Empiezo de cero o sé muy poco",
  A2: "Me presento y resuelvo cosas sencillas",
  B1: "Me defiendo en situaciones del día a día",
  B2: "Converso con soltura y quiero más precisión",
};
export const levelText = (level) => LEVELS[level];

export function welcome(app) {
  const box = h("section", { class: "welcome" });

  const start = async (language, level, guided) => {
    app.changeSettings({
      language: language.id, levels: { ...app.settings.levels, [language.id]: level }, guided: { ...app.settings.guided, [language.id]: guided } });
    try {
      await app.openCourse();
      app.go("#/hoy");
    } catch (error) {
      console.error(error);
      app.warn("No se ha podido cargar el curso. Comprueba la conexión e inténtalo de nuevo.");
    }
  };

  const choosePath = (language, level) => {
    const title = h("h1", { tabindex: "-1" }, "¿Cómo quieres aprender?");
    const option = (guided, name, text) => h("button", { type: "button", onclick: () => start(language, level, guided) },
      h("strong", {}, name), h("span", {}, text));
    box.replaceChildren(title,
      h("p", { class: "lead" }, "Puedes cambiar de idea cuando quieras en «Plan»."),
      h("div", { class: "choices" },
        option(true, "Con un plan", "Unidades en orden, con objetivos y una prueba al final, como en una academia"),
        option(false, "A mi aire", "La sesión de cada día varía sola, y practicas lo que te apetezca")),
      button("Volver", () => (language.levels.length > 1 ? chooseLevel(language) : chooseLanguage()), { kind: "quiet" }));
    title.focus({ preventScroll: true });
  };

  const chooseLevel = (language) => {
    const title = h("h1", { tabindex: "-1" }, "¿Qué nivel tienes?");
    box.replaceChildren(
      title,
      h("p", { class: "lead" }, `Puedes cambiarlo cuando quieras. Si dudas, elige el más bajo.${language.levels[0].startsWith("A") ? "" : " Este curso todavía no tiene nivel inicial."}`),
      h("div", { class: "choices" }, language.levels.map((level) =>
        h("button", { type: "button", onclick: () => choosePath(language, level) },
          h("strong", {}, level), h("span", {}, levelText(level))))),
      button("Elegir otro idioma", chooseLanguage, { kind: "quiet" }));
    title.focus({ preventScroll: true });
  };

  const chooseLanguage = () => {
    box.replaceChildren(
      h("h1", { tabindex: "-1" }, "¿Qué idioma quieres aprender?"),
      h("p", { class: "lead" }, "Sesiones de 5 a 10 minutos. Gratis, sin cuentas, y tu progreso no sale de este dispositivo."),
      h("div", { class: "choices" }, app.languages.map((language) =>
        h("button", { type: "button", onclick: () =>
          (language.levels.length > 1 ? chooseLevel(language) : choosePath(language, language.levels[0])) },
        flag(language), target(language.id, language.nativeName, "strong"),
        h("span", {}, `${language.names[SOURCE]}, ${language.levels.length > 1 ? "niveles" : "nivel"} ${language.levels.join(" y ")}`)))));
  };
  chooseLanguage();
  return box;
}
