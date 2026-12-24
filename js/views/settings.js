// Settings: appearance, backup, installation and information.
import { SOURCE } from "../content.js";
import { createBackup, dataBeforeRestore, readBackup, restoreBackup, undoRestore } from "../progress.js";
import { PACES } from "../session.js";
import { button, h, heading, plural } from "../ui.js";

const THEMES = [["auto", "Como el dispositivo"], ["light", "Claro"], ["dark", "Oscuro"]];

const PACE_TEXTS = [
  ["calm", `Suave: ${PACES.calm.fresh} frases nuevas, unos 10 minutos`],
  ["steady", `Medio: ${PACES.steady.fresh} frases nuevas, unos 20 minutos`],
  ["intense", `Intenso: ${PACES.intense.fresh} frases nuevas, unos 30 minutos`],
];

const options = (name, legend, values, chosen, onchange) => h("fieldset", { class: "options" },
  h("legend", {}, legend),
  values.map(([value, text]) => h("label", {},
    h("input", { type: "radio", name, value, checked: value === chosen, onchange: () => onchange(value) }),
    h("span", {}, text))));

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

  // Nothing changes until the learner confirms, and the current data is always kept.
  const ask = (question, backup, replace) => {
    const summary = Object.entries(backup.progress).map(([id, { cards }]) => {
      const name = app.languages.find((language) => language.id === id)?.names[SOURCE] ?? id;
      return `${name}, ${plural(Object.keys(cards).length, "frase", "frases")}`;
    }).join("; ");
    message.textContent = "";
    confirmBox.replaceChildren(
      h("p", {}, h("strong", {}, question)),
      h("p", {}, `${backup.exported ? `Son datos del ${backup.exported}. ` : ""}Contienen: ${summary || "nada"}. Podrás deshacerlo.`),
      h("div", { class: "row" },
        button("Sustituir", () => {
          try {
            replace();
            location.reload();
          } catch (error) {
            console.error(error);
            message.textContent = "No se han podido cambiar los datos. Tu progreso sigue como estaba.";
          }
        }, { kind: "primary" }),
        button("Cancelar", () => { confirmBox.hidden = true; })));
    confirmBox.hidden = false;
    confirmBox.querySelector("button").focus();
  };
  const previous = dataBeforeRestore();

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
    ask("¿Sustituir tu progreso actual por el de la copia?", backup, () => restoreBackup(backup, app.today()));
  } });

  return h("section", {}, h("h2", {}, "Copia de seguridad"),
    h("p", {}, "El progreso vive solo en este dispositivo. Descarga una copia de vez en cuando, o para pasarlo a otro."),
    h("div", { class: "row" }, button("Descargar copia", download), button("Importar copia", () => input.click()), input,
      previous && button("Volver a los datos de antes de importar", () =>
        ask("¿Cambiar tu progreso actual por el que había antes de importar?", previous, () => undoRestore(app.today())), { kind: "quiet" })),
    confirmBox, message);
}

export function settings(app) {
  const { course } = app;
  return h("div", {},
    heading("Ajustes", { lead: "Para cambiar de idioma o de nivel, pulsa la bandera de arriba." }),
    options("pace", "Ritmo de cada día", PACE_TEXTS, app.settings.pace ?? "calm", (pace) => app.changeSettings({ pace })),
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
