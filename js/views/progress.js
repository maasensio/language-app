// What the learner already knows, by skill.
import { pendingMistakes } from "../content.js";
import { PASS } from "../session.js";
import { h, heading, icon, link, plural, rich } from "../ui.js";
import { KNOWN_STEP } from "./vocabulary.js";

const SKILLS = [["grammar", "Gramática", "gramatica"], ["listening", "Escucha", "escucha"], ["reading", "Lectura", "lectura"], ["writing", "Escritura", "escritura"], ["exams", "Exámenes", "examenes"]];

const bar = (name, href, done, started, total, text) => h("li", {},
  h("a", { href }, name), h("span", {}, text),
  h("span", { class: "bar", "aria-hidden": "true" },
    part("full", done, total), part("half", started, total)));

function part(kind, count, total) {
  const element = h("span", { class: kind });
  element.style.width = `${total === 0 ? 0 : (count / total) * 100}%`;
  return element;
}

export function progress(app) {
  const { course, progress: saved } = app;
  const records = course.cards.map(({ id }) => saved.cards[id]).filter(Boolean);
  const known = records.filter(({ step }) => step >= KNOWN_STEP).length;
  const isLearned = ({ id }) => saved.results[id]?.best >= PASS;
  const lessons = SKILLS.flatMap(([kind]) => course[kind]).filter(({ can }) => can);
  const able = lessons.filter(isLearned);
  const next = lessons.filter((lesson) => !isLearned(lesson) && lesson.level === app.level).slice(0, 3);
  const mistakes = pendingMistakes(course, saved.mistakes).length;

  return h("div", {},
    heading("Progreso", { lead: `Lo que llevas aprendido de ${course.names.es.toLowerCase()} en este dispositivo.` }),
    h("section", {}, h("h2", {}, "Por destreza"),
      h("ul", { class: "bars" },
        bar("Vocabulario", "#/vocabulario", known, records.length - known, course.cards.length,
          `${known} de ${course.cards.length} aprendidas, ${records.length - known} en repaso`),
        SKILLS.filter(([kind]) => course[kind].length > 0).map(([kind, name, address]) => {
          const done = course[kind].filter(isLearned).length;
          const started = course[kind].filter(({ id }) => saved.results[id]).length - done;
          return bar(name, `#/${address}`, done, started, course[kind].length,
            `${done} de ${course[kind].length} con buen resultado${started > 0 ? `, ${started} en marcha` : ""}`);
        })),
      h("p", { class: "aside" }, "Una palabra cuenta como aprendida cuando la recuerdas varias veces a lo largo de más de una semana. Una actividad, con un 80 % de aciertos.")),
    h("section", {}, h("h2", {}, "Lo que ya sé hacer"),
      able.length > 0
        ? h("ul", { class: "able" }, able.map(({ can }) => h("li", {}, icon("check"), h("span", {}, rich(can, course.id)))))
        : h("p", {}, "Aquí aparecerá cada cosa que demuestres en gramática, escucha, lectura y escritura."),
      next.length > 0 && [h("h3", {}, "Lo siguiente"),
        h("ul", { class: "able next" }, next.map(({ can }) => h("li", {}, h("span", {}, rich(can, course.id)))))]),
    mistakes > 0 && link(`Repasar ${plural(mistakes, "error", "errores")}`, "#/errores", { kind: "primary" }));
}
