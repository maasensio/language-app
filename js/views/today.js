// "Hoy" and the guided session: reviews, earlier mistakes, new sentences and one activity.
import { findExercise, pendingMistakes } from "../content.js";
import { recordAnswer, runExercises } from "../exercises.js";
import { PASS, pickActivity, planToday } from "../session.js";
import { missedDay } from "../days.js";
import { daysBetween, nextSessionDay } from "../schedule.js";
import { h, heading, icon, lessonTitle, link, plural, scene } from "../ui.js";
import { contextOf, lessonFor } from "./lessons.js";
import { week, weekday } from "./days.js";
import { runCards } from "./vocabulary.js";

const KINDS = { grammar: "Un tema de gramática", listening: "Una escucha", reading: "Una lectura", writing: "Un texto tuyo", test: "La prueba de la unidad" };

const planFor = (app, day = app.today()) => planToday(app.course, app.progress, app.level, day, app.guide, app.settings.pace);
const activityOf = (app, { activity }) => activity && app.course[activity.kind].find(({ id }) => id === activity.id);

function markToday(app, day, changes) {
  app.save((progress) => {
    const before = progress.today?.day === day ? progress.today : { day };
    progress.today = { ...before, ...changes };
  });
}

const workedText = (count, activity) => {
  const parts = [count > 0 && plural(count, "frase", "frases"), activity && "una actividad"].filter(Boolean);
  return `Has trabajado ${parts.join(" y ") || "tus repasos"}.`;
};

function nextText(app) {
  const day = nextSessionDay(app.course.cards, app.progress.cards, app.today());
  const days = daysBetween(app.today(), day);
  if (days <= 0) return "Tienes más repasos para cuando quieras.";
  return days === 1 ? "Mañana habrá otra sesión." : `Los próximos repasos llegan en ${days} días.`;
}

// The landscape takes the space that is left, so that everything fits in one screen of a phone.
const view = (app) => h("div", { class: "view" }, scene(app.course));

// Only offered after the session of the day.
function recoverLink(app) {
  const missed = missedDay(app.history(), app.today());
  return missed && link(`Recuperar el ${weekday(missed)}`, "#/recuperar", { kind: "ghost" });
}

export function today(app) {
  const plan = planFor(app);
  const activity = activityOf(app, plan);
  const learned = app.progress.today?.day === app.today() ? app.progress.today.count ?? 0 : 0;
  const started = learned > 0 || plan.activityDone;

  if (plan.finished) {
    return h("div", { class: "today" },
      heading("Hoy"), week(app),
      h("section", { class: "panel pictured done" }, view(app), h("div", { class: "inside" },
        h("h2", {}, "Sesión de hoy terminada"),
        activity && lessonTitle(app.course, activity, "p", "display"),
        h("p", {}, `${workedText(learned, activity)} ${nextText(app)}`),
        h("div", { class: "row" }, link("Seguir practicando", "#/practicar", { kind: "light" }), recoverLink(app)))),
      extras(app, plan));
  }

  const steps = [
    [plan.reviews.length, "Repasar", plural(plan.reviews.length, "frase", "frases")],
    [plan.mistakes.length, "Corregir", plural(plan.mistakes.length, "error anterior", "errores anteriores")],
    [plan.fresh.length, "Aprender", plural(plan.fresh.length, "frase nueva", "frases nuevas")],
    [activity && !plan.activityDone, "Practicar", activity && KINDS[plan.activity.kind].toLowerCase()],
  ].filter(([needed]) => needed);

  return h("div", { class: "today" },
    heading("Hoy", { lead: app.guide && `Siguiendo el plan: ${app.guide.unit.title}` }), week(app),
    h("section", { class: "panel pictured" }, view(app), h("div", { class: "inside" },
      activity && !plan.activityDone && h("p", { class: "theme" }, KINDS[plan.activity.kind]),
      activity && !plan.activityDone && lessonTitle(app.course, activity, "p", "display"),
      h("ol", { class: "steps" }, steps.map(([, verb, what]) => h("li", {}, h("strong", {}, verb), " ", what))),
      h("div", { class: "row" },
        link(started ? "Continuar" : "Empezar", "#/sesion", { kind: "light" }),
        h("span", {}, `Unos ${plan.minutes} min`)))),
    extras(app, plan));
}

function extras(app, plan) {
  const mistakes = pendingMistakes(app.course, app.progress.mistakes).length;
  const due = plan.finished ? plan.reviews.length + plan.moreReviews : plan.moreReviews;
  const items = [
    due > 0 && ["#/repaso", "vocabulary", "Repasos pendientes", plural(due, "frase", "frases")],
    mistakes > 0 && ["#/errores", "mistakes", "Mis errores", plural(mistakes, "ejercicio", "ejercicios")],
  ].filter(Boolean);
  if (items.length === 0) return null;
  return h("ul", { class: "index" }, items.map(([href, name, title, detail]) =>
    h("li", {}, h("a", { href }, icon(name), h("span", {}, h("strong", {}, title), h("small", {}, detail))))));
}

export function session(app) {
  const first = planFor(app);
  if (first.finished) return today(app);
  const day = app.today(); // The day it started, in case it passes midnight.
  markToday(app, day, { activity: first.activity });
  const box = h("div", { class: "session" });
  const practised = [];
  let part = 0;

  const add = (...names) => () => markToday(app, day, Object.fromEntries(names.map((name) => [name, (app.progress.today?.[name] ?? 0) + 1])));
  const stage = (title, content) => {
    part += 1;
    const element = h("h1", { tabindex: "-1" }, title);
    box.replaceChildren(
      h("header", { class: "heading" }, h("a", { class: "back", href: "#/hoy" }, icon("back"), "Salir"), element), content);
    if (part > 1) {
      window.scrollTo(0, 0);
      element.focus({ preventScroll: true });
    }
  };

  // Each part is decided when it starts, from what is saved. That is why it can be left and resumed.
  const next = () => {
    const plan = planFor(app, day);
    const isReview = plan.reviews.length > 0 && !practised.includes("reviews");
    if (isReview) {
      practised.push("reviews");
      return stage("Repasar", runCards(app, plan.reviews, { onEnd: next, onCard: add("count", "reviewed"), day }));
    }
    if (plan.mistakes.length > 0 && !practised.includes("mistakes")) {
      practised.push("mistakes");
      const items = plan.mistakes.map((key) => ({ key, ...findExercise(app.course, key) })).filter(({ exercise }) => exercise);
      if (items.length > 0) {
        return stage("Corregir errores anteriores", runExercises(
          items.map((item) => ({ ...item, before: contextOf(app, item) })), app.course,
          { onAnswer: (key, ok) => recordAnswer(app, key, ok), onEnd: next, endText: "Continuar" }));
      }
    }
    if (plan.fresh.length > 0) {
      return stage("Aprender frases nuevas", runCards(app, plan.fresh, { onEnd: next, onCard: add("count"), day }));
    }
    const activity = activityOf(app, plan);
    if (activity && !plan.activityDone) {
      return stage(KINDS[plan.activity.kind], lessonFor(app, plan.activity.kind, activity, {
        onEnd: () => {
          markToday(app, day, { activity: plan.activity, activityDone: true });
          next();
        },
      }));
    }
    markToday(app, day, { finished: true });
    return closing(activity);
  };

  const closing = (activity) => {
    const count = app.progress.today.count ?? 0;
    const score = activity && app.progress.results[activity.id]?.last;
    const isWriting = app.course.writing.includes(activity);
    const can = score >= PASS ? activity.can : null; // The check of a unit has none.
    stage("Sesión terminada", h("section", { class: "panel done" },
      activity && lessonTitle(app.course, activity, "p", "display"),
      h("p", {}, workedText(count, activity)),
      score < PASS && (isWriting ? h("p", {}, "Ya sabes qué mejorar en tu texto. Queda guardado en Escritura.") : h("p", {}, `En la actividad has acertado un ${Math.round(score * 100)} %. Los fallos volverán en las próximas sesiones.`)),
      can && h("p", {}, "Hoy has demostrado esto: ", h("strong", {}, `${can.replace(/\.$/, "")}.`)),
      h("p", {}, nextText(app)),
      h("div", { class: "row" },
        link("Seguir practicando", "#/practicar", { kind: "light" }), recoverLink(app), link("Volver a Hoy", "#/hoy", { kind: "ghost" }))));
  };

  next();
  return box;
}

// One more activity, after the session of the day, makes up for a missed day.
export function recover(app) {
  const day = app.today();
  const missed = missedDay(app.history(), day);
  if (!missed || !planFor(app).finished) return today(app);
  const { kind, id } = app.guide?.activity ?? pickActivity(app.course, app.progress.results, app.level);
  const lesson = app.course[kind].find((item) => item.id === id);
  const box = h("div", { class: "session" });
  const back = () => h("a", { class: "back", href: "#/hoy" }, icon("back"), "Salir");
  box.append(h("header", { class: "heading" }, back(), h("h1", { tabindex: "-1" }, `Recuperar el ${weekday(missed)}`)),
    lessonFor(app, kind, lesson, {
      onEnd: () => {
        app.save((progress) => { progress.recovered[missed] = day; });
        const title = h("h1", { tabindex: "-1" }, "Día recuperado");
        box.replaceChildren(h("header", { class: "heading" }, title), h("section", { class: "panel done" },
          h("p", {}, `El ${weekday(missed)} ya cuenta en tu calendario.`),
          h("div", { class: "row" }, link("Volver a Hoy", "#/hoy", { kind: "light" }))));
        window.scrollTo(0, 0);
        title.focus({ preventScroll: true });
      },
    }));
  return box;
}
