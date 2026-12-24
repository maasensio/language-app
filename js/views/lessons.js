// Grammar, listening and reading, and the review of mistakes.
import { dictation, findExercise, topicName } from "../content.js";
import { player, recordAnswer, runExercises } from "../exercises.js";
import { PASS, nextLesson } from "../session.js";
import { addResult } from "../progress.js";
import { button, h, hasTargetTitle, heading, lessonTitle, link, plural, rich, target } from "../ui.js";
import { writingLesson } from "./writing.js";

const percent = (score) => `${Math.round(score * 100)} %`;

export function resultText(result) {
  if (!result) return "Sin empezar";
  return `${result.best >= PASS ? "Aprendido" : "En marcha"}, mejor resultado: ${percent(result.best)}`;
}

// List of lessons by level, the chosen level first.
export function lessonList(app, { title, address, lessons, detail, lead }) {
  const levels = [...app.course.levels].sort((a, b) => (b === app.level) - (a === app.level));
  const next = nextLesson(lessons, app.progress.results, app.level);
  return h("div", {},
    heading(title, { back: "#/practicar", backText: "Practicar", lead }),
    lessons.length === 0 && h("p", {}, "Todavía no hay contenido en esta sección."),
    levels.map((level) => {
      const own = lessons.filter((lesson) => lesson.level === level);
      if (own.length === 0) return null;
      return h("section", {},
        levels.length > 1 && h("h2", {}, `Nivel ${level}`),
        h("ul", { class: "index lessons" }, own.map((lesson) => {
          const result = app.progress.results[lesson.id];
          return h("li", { class: result?.best >= PASS ? "learned" : null },
            h("a", { href: `#/${address}/${lesson.id}` }, h("span", {},
              h("strong", {}, lessonTitle(app.course, lesson, "span")),
              h("small", {}, [detail?.(lesson), result ? resultText(result) : lesson === next && "Buen punto para seguir"].filter(Boolean).join(". ")))));
        })));
    }));
}

const byTopic = (app) => (lesson) => topicName(app.course, lesson.topic);

export const grammar = (app) => lessonList(app, {
  title: "Gramática", address: "gramatica", lessons: app.course.grammar, lead: "Una explicación corta y ocho ejercicios por tema." });
export const listening = (app) => lessonList(app, {
  title: "Escucha", address: "escucha", lessons: app.course.listening, detail: byTopic(app),
  lead: "Escucha, responde y termina con un dictado. La voz es la de tu dispositivo." });
export const reading = (app) => lessonList(app, {
  title: "Lectura", address: "lectura", lessons: app.course.reading, detail: byTopic(app),
  lead: "Textos breves con preguntas para comprobar qué has entendido." });

const glossary = (app, words) => words?.length > 0 && h("details", { class: "glossary" },
  h("summary", {}, "Vocabulario del texto"),
  h("dl", {}, words.map(({ word, translation }) => h("div", {}, h("dt", {}, target(app.course.id, word)), h("dd", {}, translation)))));

const passage = (app, text) => h("div", { class: "passage" }, text.map((paragraph) => target(app.course.id, paragraph, "p")));

const transcript = (app, lines, summary = "Leer lo que se dice") => h("details", { class: "transcript" },
  h("summary", {}, summary),
  lines.map(({ speaker, text }) => h("p", {}, speaker && h("b", {}, `${speaker}: `), target(app.course.id, text))));

// Runs the exercises of a lesson and saves the score. The first number of each key is its position.
function exercisesOf(app, lesson, items, { onEnd, endText }) {
  return runExercises(items, app.course, {
    endText,
    onAnswer: (key, ok) => recordAnswer(app, key, ok),
    onEnd: (score) => {
      app.save((progress) => addResult(progress, lesson.id, score, app.today()));
      onEnd(score);
    },
  });
}

function grammarLesson(app, lesson, options) {
  const { course } = app;
  const box = h("div", { class: "lesson" });
  const practise = () => {
    explanation.open = false;
    startRow.remove();
    box.append(exercisesOf(app, lesson, lesson.exercises.map((exercise, index) => ({ key: `${lesson.id}:${index}`, exercise })), options));
    box.lastChild.scrollIntoView({ block: "start" });
  };
  const explanation = h("details", { class: "explanation", open: true },
    h("summary", {}, "Explicación"),
    lesson.explanation.map((paragraph) => h("p", {}, rich(paragraph, course.id))),
    lesson.table && h("div", { class: "table", tabindex: "0", role: "region", "aria-label": "Tabla" }, h("table", {},
      h("thead", {}, h("tr", {}, lesson.table.head.map((cell) => h("th", { scope: "col" }, rich(cell, course.id))))),
      h("tbody", {}, lesson.table.rows.map((row) => h("tr", {}, row.map((cell) => h("td", {}, rich(cell, course.id)))))))),
    h("ul", { class: "examples" }, lesson.examples.map(({ text, translation }) =>
      h("li", {}, target(course.id, text), h("small", {}, translation)))),
    lesson.tip && h("p", { class: "tip" }, rich(lesson.tip, course.id)));
  const startRow = h("div", { class: "row actions" },
    button(`Practicar con ${plural(lesson.exercises.length, "ejercicio", "ejercicios")}`, practise, { kind: "primary" }));
  box.append(explanation, startRow);
  return box;
}

function readingLesson(app, lesson, options) {
  return h("div", { class: "lesson" },
    passage(app, lesson.text), glossary(app, lesson.glossary),
    exercisesOf(app, lesson, lesson.questions.map((exercise, index) => ({ key: `${lesson.id}:${index}`, exercise })), options));
}

function listeningLesson(app, lesson, options) {
  const text = transcript(app, lesson.lines, "Leer lo que se dice (mejor después de responder)");
  const items = [
    ...lesson.questions.map((exercise, index) => ({ key: `${lesson.id}:${index}`, exercise })),
    ...lesson.dictation.map((sentence, index) => ({ key: `${lesson.id}:d${index}`, exercise: dictation(sentence) })),
  ];
  return h("div", { class: "lesson" },
    h("p", {}, rich(lesson.situation, app.course.id)), player(lesson.lines, app.course),
    glossary(app, lesson.glossary), text, exercisesOf(app, lesson, items, options));
}

const LESSONS = { grammar: grammarLesson, reading: readingLesson, listening: listeningLesson, writing: writingLesson };
export const lessonFor = (app, kind, lesson, { onEnd }) => h("div", {},
  lessonTitle(app.course, lesson, "h2"),
  LESSONS[kind](app, lesson, { onEnd, endText: "Continuar" }));

// Screen of one lesson, with the result at the end.
const lessonScreen = (kind, list, address, name) => (app, id) => {
  const lesson = app.course[list].find((each) => each.id === id);
  if (!lesson) return null;
  const head = () => heading(lesson.title.replaceAll("*", ""), {
    back: `#/${address}`, backText: name, language: hasTargetTitle(app.course, lesson) ? app.course.id : null });
  const box = h("div", {}, head());
  const end = (score) => {
    const next = nextLesson(app.course[list].filter((each) => each !== lesson), app.progress.results, app.level);
    box.replaceChildren(head(), h("section", { class: "panel done" },
      h("p", { class: "display" }, score >= PASS ? "Aprendido" : "Buen repaso"),
      h("p", {}, `${percent(score)} de aciertos. ${score >= PASS
        ? lesson.can
        : "Los fallos están en «Mis errores» y volverán en tus próximas sesiones."}`),
      h("div", { class: "row" },
        next && link("Siguiente", `#/${address}/${next.id}`, { kind: "light" }),
        button("Repetir", () => app.show(), { kind: "ghost" }))));
    box.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };
  box.append(LESSONS[kind](app, lesson, { onEnd: end, endText: "Ver resultado" }));
  return box;
};

export const topic = lessonScreen("grammar", "grammar", "gramatica", "Gramática");
export const text = lessonScreen("reading", "reading", "lectura", "Lectura");
export const audio = lessonScreen("listening", "listening", "escucha", "Escucha");

// What a question needs to make sense outside its lesson: the text or the audio.
export function contextOf(app, { exercise, source, skill }) {
  if (exercise.type === "dictation") return null;
  if (skill === "reading" && source.text) return h("details", { class: "transcript" }, h("summary", {}, "Ver el texto"), passage(app, source.text));
  if (skill === "listening") return h("div", {}, player(source.lines, app.course, { compact: true }), transcript(app, source.lines));
  return null;
}

export function mistakes(app) {
  const items = Object.keys(app.progress.mistakes)
    .sort((a, b) => app.progress.mistakes[a].localeCompare(app.progress.mistakes[b]))
    .map((key) => ({ key, ...findExercise(app.course, key) }))
    .filter(({ exercise }) => exercise)
    .slice(0, 10)
    .map((item) => ({ ...item, before: contextOf(app, item) }));
  const head = () => heading("Mis errores", { back: "#/practicar", backText: "Practicar",
    lead: items.length > 0 ? "Lo que fallaste, para volver a intentarlo. Al acertar, desaparece de aquí." : null });
  if (items.length === 0) {
    return h("div", {}, head(), h("p", {}, "No tienes ejercicios pendientes. Cuando falles alguno en gramática, escucha, lectura o un examen, lo guardaré aquí."),
      link("Ir a practicar", "#/practicar", { kind: "primary" }));
  }
  const box = h("div", {}, head());
  box.append(runExercises(items, app.course, {
    onAnswer: (key, ok) => recordAnswer(app, key, ok),
    onEnd: (score) => {
      const left = Object.keys(app.progress.mistakes).length;
      box.replaceChildren(heading("Mis errores", { back: "#/practicar", backText: "Practicar" }),
        h("section", { class: "panel done" },
          h("p", { class: "display" }, `${Math.round(score * items.length)} de ${items.length} corregidos`),
          h("div", { class: "row" },
            left > 0 && button("Repetir los que quedan", () => app.show(), { kind: "light" }),
            link("Volver a Hoy", "#/hoy", { kind: left > 0 ? "ghost" : "light" }))));
    },
  }));
  return box;
}
