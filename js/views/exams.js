// Practice exams: against the clock, corrected and explained at the end.
import { createField, feedback, player } from "../exercises.js";
import { grade } from "../check.js";
import { addResult } from "../progress.js";
import { stop } from "../speech.js";
import { button, fill, h, heading, link, plural, rich, target } from "../ui.js";
import { lessonList, resultText } from "./lessons.js";
import { checklist } from "./writing.js";

const LISTENS = 2;
const SKILLS = { reading: "Lectura", listening: "Escucha", grammar: "Gramática y vocabulario", writing: "Escritura" };
const NOTICE = "Son exámenes propios, orientados a los niveles del MCER. No son oficiales ni sirven como certificado.";

export const exams = (app) => lessonList(app, {
  title: "Exámenes de prueba", address: "examenes", lessons: app.course.exams, lead: NOTICE });

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function exam(app, id) {
  const lesson = app.course.exams.find((each) => each.id === id);
  if (!lesson) return null;
  const { course } = app;
  const head = () => heading(lesson.title, { back: "#/examenes", backText: "Exámenes" });
  const box = h("div", { class: "exam" });
  const questions = lesson.sections.reduce((sum, section) => sum + (section.questions?.length ?? 0), 0);
  const result = app.progress.results[id];

  fill(box, head(),
    h("p", {}, NOTICE),
    h("ul", {},
      h("li", {}, `${lesson.minutes} minutos y ${questions} preguntas, más un texto que valoras tú.`),
      h("li", {}, `Cada audio se puede escuchar ${LISTENS} veces.`),
      h("li", {}, "La corrección y las explicaciones salen al final.")),
    result && h("p", {}, resultText(result)),
    h("div", { class: "row actions" }, button("Empezar el examen", () => run(), { kind: "primary" })));

  const run = () => {
    const end = Date.now() + lesson.minutes * 60000;
    const time = h("strong", {}, clock(lesson.minutes * 60));
    const spoken = h("span", { class: "visually-hidden", role: "status" });
    const parts = lesson.sections.map((section, index) => ({
      section, index, fields: (section.questions ?? []).map((exercise) => createField(exercise, course)),
      area: section.skill === "writing" &&
        h("textarea", { rows: "9", class: "target", lang: course.id, spellcheck: "false", "aria-label": "Tu texto" }),
    }));
    const finish = (timeOver = false) => {
      stop();
      clearInterval(timer);
      app.leaveWarning = null;
      correct(parts, timeOver);
    };
    const timer = setInterval(() => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      time.textContent = clock(left);
      if (left === 300) spoken.textContent = "Quedan 5 minutos";
      if (left === 0) finish(true);
    }, 1000);
    app.onLeave(() => clearInterval(timer));
    app.leaveWarning = "Si sales ahora, se pierde este examen. ¿Quieres salir?";

    const message = h("p", { class: "message", role: "status" });
    let asked = false;
    fill(box, head(),
      h("p", { class: "timer" }, "Tiempo: ", time, spoken),
      parts.map(({ section, fields, area }) => h("section", {},
        h("h2", {}, section.title),
        h("p", {}, rich(section.instructions, course.id)),
        section.text && h("div", { class: "passage" }, section.text.map((text) => target(course.id, text, "p"))),
        section.lines && player(section.lines, course, { limit: LISTENS }),
        section.task && [h("p", {}, rich(section.task, course.id)), h("ul", {}, section.points.map((point) => h("li", {}, rich(point, course.id))))],
        area,
        fields.length > 0 && h("ol", { class: "questions" }, fields.map(({ element }) => h("li", {}, element))))),
      message,
      h("div", { class: "row actions" }, button("Entregar y corregir", () => {
        const empty = parts.flatMap(({ fields }) => fields).filter((field) => field.value() === null).length;
        if (empty > 0 && !asked) {
          asked = true;
          message.textContent = `${plural(empty, "pregunta está", "preguntas están")} sin responder. Pulsa otra vez para entregar.`;
          return;
        }
        finish();
      }, { kind: "primary" })));
    box.querySelector("h1").focus();
    window.scrollTo(0, 0);
  };

  const correct = (parts, timeOver) => {
    const day = app.today();
    let right = 0;
    const wrongKeys = [];
    const rightKeys = [];
    const bySkill = {};
    const sections = parts.map(({ section, index, fields, area }) => {
      const list = area && checklist(section.checklist, course.id);
      return h("section", {},
        h("h2", {}, section.title),
        section.text && h("details", { class: "transcript" }, h("summary", {}, "Ver el texto"),
          section.text.map((text) => target(course.id, text, "p"))),
        section.lines && [player(section.lines, course, { compact: true }), h("details", { class: "transcript" }, h("summary", {}, "Leer lo que se dice"),
          section.lines.map(({ speaker, text }) => h("p", {}, speaker && h("b", {}, `${speaker}: `), target(course.id, text))))],
        area && [h("h3", {}, "Tu texto"), target(course.id, area.value || "Sin texto", "p", "passage"),
          h("h3", {}, "Un texto posible"), target(course.id, section.model, "p", "passage"), list.element],
        fields.length > 0 && h("ol", { class: "questions" }, fields.map((field, number) => {
          const exercise = section.questions[number];
          const value = field.value();
          const graded = grade(exercise, value, course.id);
          const total = (bySkill[section.skill] ??= { right: 0, count: 0 });
          total.count += 1;
          if (graded.ok) { right += 1; total.right += 1; }
          (graded.ok ? rightKeys : wrongKeys).push(`${lesson.id}:${index}:${number}`);
          field.lock(true);
          return h("li", {}, field.element, feedback(exercise, value, graded, course));
        })));
    });
    const score = right / questions;
    app.save((progress) => {
      addResult(progress, lesson.id, score, day);
      for (const key of wrongKeys) progress.mistakes[key] = day;
      for (const key of rightKeys) delete progress.mistakes[key];
    });
    fill(box, head(),
      h("section", { class: "panel done" },
        timeOver && h("p", {}, "Se ha acabado el tiempo. Esto es lo que habías respondido."),
        h("p", { class: "display" }, `${right} de ${questions} aciertos`),
        h("ul", {}, Object.entries(bySkill).map(([skill, { right: own, count }]) => h("li", {}, `${SKILLS[skill]}: ${own} de ${count}`))),
        h("p", {}, "La escritura no suma: la valoras tú más abajo. Los fallos se guardan en «Mis errores»."),
        link("Volver a los exámenes", "#/examenes", { kind: "light" })),
      sections);
    box.querySelector("h1").focus();
    window.scrollTo(0, 0);
  };
  return box;
}
