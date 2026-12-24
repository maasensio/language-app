// Settings: language, level, appearance, backup, installation and information.
import { SOURCE } from "../content.js";
import { canUndoRestore, createBackup, readBackup, restoreBackup, undoRestore } from "../progress.js";
import { button, h, heading, plural } from "../ui.js";
import { levelText } from "./welcome.js";

const THEMES = [["auto", "Como el dispositivo"], ["light", "Claro"], ["dark", "Oscuro"]];

const options = (name, legend, values, chosen, onchange) => h("fieldset", { class: "options" },
  h("legend", {}, legend),
  values.map(([value, text, language]) => h("label", {},
    h("input", { type: "radio", name, value, checked: value === chosen, onchange: () => onchange(value) }),
    h("span", { lang: language }, text))));

const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

function backupSection(app) {
  const message = h("p", { class: "message", role: "status" });
  const confirmBox = h("div", { class: "confirm", hidden: true });

  const download = () => {
    const day = app.today();
    const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(day), null, 1)], { type: "application/json" }));
    h("a", { href: url, download: `idiomas-${day}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    message.textContent = "Copia creada. Guárdala donde puedas encontrarla.";
  };

  const input = h("input", { type: "file", accept: ".json,application/json", id: "backup-file", hidden: true, onchange: async () => {
    const [file] = input.files;
    input.value = "";
    if (!file) return;
    let backup;
    try {
      backup = readBackup(await file.text());
    } catch {
      message.textContent = "Ese archivo no es una copia de esta app o está dañado. No se ha cambiado nada.";
      return;
    }
    const summary = Object.entries(backup.progress).map(([id, { cards }]) => {
      const name = app.languages.find((language) => language.id === id)?.names[SOURCE] ?? id;
      return `${name}, ${plural(Object.keys(cards).length, "frase", "frases")}`;
    }).join("; ");
    message.textContent = "";
    confirmBox.replaceChildren(
      h("p", {}, h("strong", {}, "¿Sustituir tu progreso actual por el de la copia?")),
      h("p", {}, `La copia${backup.exported ? ` es del ${backup.exported} y` : ""} contiene: ${summary || "nada"}. Podrás deshacerlo.`),
      h("div", { class: "row" },
        button("Sustituir", () => {
          try {
            restoreBackup(backup, app.today());
            location.reload();
          } catch (error) {
            console.error(error);
            message.textContent = "No se ha podido importar. Tu progreso sigue como estaba.";
          }
        }, { kind: "primary" }),
        button("Cancelar", () => { confirmBox.hidden = true; })));
    confirmBox.hidden = false;
    confirmBox.querySelector("button").focus();
  } });

  return h("section", {}, h("h2", {}, "Copia de seguridad"),
    h("p", {}, "El progreso vive solo en este dispositivo. Descarga una copia de vez en cuando, o para pasarlo a otro."),
    h("div", { class: "row" }, button("Descargar copia", download), button("Importar copia", () => input.click()), input,
      canUndoRestore() && button("Deshacer la última importación", () => {
        undoRestore();
        location.reload();
      }, { kind: "quiet" })),
    confirmBox, message);
}

export function settings(app) {
  const { course } = app;
  const changeLanguage = async (language) => {
    app.changeSettings({ language });
    try {
      await app.openCourse();
      app.show();
    } catch (error) {
      console.error(error);
      app.changeSettings({ language: course.id });
      app.warn("No se ha podido cargar ese idioma. Comprueba la conexión.");
    }
  };
  return h("div", {},
    heading("Ajustes"),
    app.languages.length > 1 && options("language", "Idioma que aprendo",
      app.languages.map(({ id, names }) => [id, names[SOURCE]]), course.id, changeLanguage),
    course.levels.length > 1 && options("level", "Nivel", course.levels.map((level) => [level, `${level}: ${levelText(level).toLowerCase()}`]),
      app.level, (level) => app.changeSettings({ levels: { ...app.settings.levels, [course.id]: level } })),
    options("theme", "Aspecto", THEMES, app.settings.theme, (theme) => app.changeSettings({ theme })),
    backupSection(app),
    !isInstalled() && h("section", {}, h("h2", {}, "Instalar la app"),
      h("p", {}, "Instalada, se abre como cualquier otra app y funciona sin conexión, salvo los vídeos."),
      h("ul", {},
        h("li", {}, h("strong", {}, "iPhone: "), "en Safari, pulsa Compartir y «Añadir a pantalla de inicio». La app instalada puede empezar sin tu progreso del navegador; pásalo con una copia."),
        h("li", {}, h("strong", {}, "PC: "), "en Edge o Chrome, usa el icono de instalar de la barra de direcciones."))),
    h("section", {}, h("h2", {}, "Sobre el contenido"),
      !course.reviewedByNatives && h("p", {}, "Los textos y ejercicios son originales y se han contrastado con diccionarios, pero ",
        h("strong", {}, "todavía no los ha revisado ninguna persona nativa"), ". Puede haber errores o frases poco naturales."),
      h("p", {}, "Los audios usan la voz de tu dispositivo. Si suena mal, busca una voz mejor en los ajustes del sistema."),
      h("p", {}, "Sin cuentas, sin anuncios y sin seguimiento. ",
        h("a", { href: "https://github.com/maasensio/language-app/blob/main/docs/LEARNING.md", target: "_blank", rel: "noopener" }, "En qué se basa el método"),
        " (en inglés).")));
}
