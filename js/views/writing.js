// Writing with a model and a checklist.
import { topicName } from "../content.js";
import { player } from "../exercises.js";
import { addResult } from "../progress.js";
import { stop } from "../speech.js";
import { button, h, heading, link, rich, target } from "../ui.js";
import { lessonList } from "./lessons.js";

export const writing = (app) => lessonList(app, {
  title: "Escritura", address: "escritura", lessons: app.course.writing, detail: (lesson) => topicName(app.course, lesson.topic),
  lead: "Escribe, compara con un modelo y revisa tu texto. Nadie más lo lee." });

export const checklist = (questions, language, title = "Revisa tu texto y marca lo que cumple") => {
  const inputs = questions.map(() => h("input", { type: "checkbox" }));
  return {
    element: h("fieldset", { class: "checklist" }, h("legend", {}, title),
      questions.map((question, index) => h("label", {}, inputs[index], h("span", {}, rich(question, language))))),
    score: () => inputs.filter(({ checked }) => checked).length / inputs.length,
  };
};

export function writingLesson(app, lesson, { onEnd, endText }) {
  const { course } = app;
  const area = h("textarea", { id: "draft", rows: "9", class: "target", lang: course.id, spellcheck: "false" });
  area.value = app.progress.drafts[lesson.id] ?? "";
  const message = h("p", { class: "message", role: "status" });
  let timer;
  const keep = () => {
    clearTimeout(timer);
    if (app.course.id !== course.id) return; // The language has just been changed.
    if (area.value !== (app.progress.drafts[lesson.id] ?? "")) app.save((progress) => { progress.drafts[lesson.id] = area.value; });
  };
  area.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(keep, 800);
  });
  area.addEventListener("change", keep); // On leaving the field.
  app.onLeave(keep);

  const compare = button("Comparar con el modelo", () => {
    if (area.value.trim().split(/\s+/).length < 10) {
      message.textContent = "Escribe al menos un par de frases antes de ver el modelo.";
      return;
    }
    keep();
    message.textContent = "";
    compare.remove();
    const list = checklist(lesson.checklist, course.id);
    box.append(
      h("section", {}, h("h2", { tabindex: "-1" }, "Un texto posible"), target(course.id, lesson.model, "p", "passage"),
        player(lesson.model, course, { compact: true })),
      list.element,
      h("div", { class: "row actions" }, button(endText, () => {
        stop();
        const score = list.score();
        app.save((progress) => addResult(progress, lesson.id, score, app.today()));
        onEnd(score);
      }, { kind: "primary" })));
    box.querySelector("section h2").focus();
  }, { kind: "primary" });

  const box = h("div", { class: "lesson" },
    h("p", {}, rich(lesson.task, course.id)),
    h("ul", {}, lesson.points.map((point) => h("li", {}, rich(point, course.id)))),
    h("details", { class: "glossary" }, h("summary", {}, "Expresiones útiles"),
      h("dl", {}, lesson.useful.map(({ text, translation }) => h("div", {}, h("dt", {}, target(course.id, text)), h("dd", {}, translation))))),
    h("label", { class: "question", for: "draft" }, "Tu texto"), area, message, compare);
  return box;
}

export function task(app, id) {
  const lesson = app.course.writing.find((each) => each.id === id);
  if (!lesson) return null;
  const head = () => heading(lesson.title, app.backTo("#/escritura", "Escritura"));
  const box = h("div", {}, head());
  box.append(writingLesson(app, lesson, {
    endText: "Guardar mi revisión",
    onEnd: (score) => {
      box.replaceChildren(head(), h("section", { class: "panel done" },
        h("p", { class: "display" }, score >= 0.8 ? "Texto revisado" : "Ya sabes qué mejorar"),
        h("p", {}, "Tu texto queda guardado en este dispositivo. Puedes volver y mejorarlo otro día."),
        h("div", { class: "row" }, button("Seguir editando", () => app.show(), { kind: "light" }), app.origin ? link("Volver al plan", app.origin, { kind: "ghost" }) : link("Otros textos", "#/escritura", { kind: "ghost" }))));
      box.querySelector("h1").focus();
    },
  }));
  return box;
}
