// Expression: writing with a model and a checklist, and repeating aloud.
import { SOURCE, topicName } from "../content.js";
import { player } from "../exercises.js";
import { addResult } from "../progress.js";
import { canRecord, forget, startRecording, stopRecording } from "../recorder.js";
import { stop } from "../speech.js";
import { button, fill, h, heading, link, rich, shuffle, target } from "../ui.js";
import { lessonList } from "./lessons.js";

export const writing = (app) => lessonList(app, {
  title: "Escritura", address: "escritura", lessons: app.course.writing, detail: (lesson) => topicName(app.course, lesson.topic),
  lead: "Escribe, compara con un modelo y revisa tu texto. Nadie más lo lee." });

export const checklist = (questions, language) => {
  const inputs = questions.map(() => h("input", { type: "checkbox" }));
  return {
    element: h("fieldset", { class: "checklist" }, h("legend", {}, "Revisa tu texto y marca lo que cumple"),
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
    if (area.value !== (app.progress.drafts[lesson.id] ?? "")) app.save((progress) => { progress.drafts[lesson.id] = area.value; });
  };
  area.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(keep, 800);
  });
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
  const head = () => heading(lesson.title, { back: "#/escritura", backText: "Escritura" });
  const box = h("div", {}, head());
  box.append(writingLesson(app, lesson, {
    endText: "Guardar mi revisión",
    onEnd: (score) => {
      box.replaceChildren(head(), h("section", { class: "panel done" },
        h("p", { class: "display" }, score >= 0.8 ? "Texto revisado" : "Ya sabes qué mejorar"),
        h("p", {}, "Tu texto queda guardado en este dispositivo. Puedes volver y mejorarlo otro día."),
        h("div", { class: "row" }, button("Seguir editando", () => app.show(), { kind: "light" }), link("Otros textos", "#/escritura", { kind: "ghost" }))));
      box.querySelector("h1").focus();
    },
  }));
  return box;
}

const ROUND = 5;

// Repeating aloud. Recording is optional and the audio disappears when leaving.
export function speaking(app) {
  const { course, progress } = app;
  const seen = course.cards.filter(({ id }) => progress.cards[id]);
  const others = course.cards.filter(({ id, level }) => !progress.cards[id] && level === app.level);
  const cards = [...shuffle(seen), ...others].slice(0, ROUND);
  const box = h("section", { class: "runner" });

  const show = (index) => {
    stop();
    forget();
    const card = cards[index];
    const isLast = index === cards.length - 1;
    const message = h("p", { class: "message", role: "status" });
    const own = h("audio", { controls: true, hidden: true, "aria-label": "Tu grabación" });
    let recording = false;
    const label = (text) => { record.lastChild.textContent = text; };
    const record = button("Grabar mi voz", async () => {
      if (recording) return stopRecording();
      stop();
      own.pause();
      try {
        await startRecording((url) => {
          recording = false;
          label("Grabar otra vez");
          own.src = url;
          own.hidden = false;
          message.textContent = "Escúchate y compara con el modelo.";
        });
        recording = true;
        label("Parar la grabación");
        message.textContent = "Grabando…";
      } catch {
        message.textContent = "No hay permiso o micrófono. Puedes repetir en voz alta sin grabar.";
      }
    }, { iconName: "speaking" });
    const next = button(isLast ? "Terminar" : "Siguiente", () => (isLast ? end() : show(index + 1)), { kind: "primary" });
    fill(box,
      h("p", { class: "count" }, `${index + 1} de ${cards.length}`),
      target(course.id, card.sentence, "p", "sentence"),
      h("p", { class: "translation" }, card.translations[SOURCE].sentence),
      player(card.sentence, course), canRecord() && h("div", { class: "row" }, record), own, message,
      h("div", { class: "row actions" }, next));
    if (index > 0) next.focus({ preventScroll: true });
  };
  const end = () => {
    forget();
    box.replaceChildren(h("div", { class: "panel done" }, h("p", { class: "display" }, "Ronda terminada"),
      h("div", { class: "row" }, button("Otra ronda", () => app.show(), { kind: "light" }), link("Terminar", "#/practicar", { kind: "ghost" }))));
  };
  show(0);
  return h("div", {},
    heading("Voz", { back: "#/practicar", backText: "Practicar",
      lead: "Escucha, repite a la vez que la voz y luego sin ella. Si te grabas, el audio no se guarda ni sale de tu dispositivo." }), box);
}
