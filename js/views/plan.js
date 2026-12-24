// Study plan: the course in units, for those who prefer to be guided as in a language school.
import { SOURCE } from "../content.js";
import { nextInPlan, nextStep, stepsOf, unitDone, unitMinutes, wordsOf } from "../plan.js";
import { NEW_CARDS_PER_DAY } from "../schedule.js";
import { button, h, heading, icon, lessonTitle, link, plural, rich } from "../ui.js";
import { resultText, unitTest } from "./lessons.js";
import { runCards } from "./vocabulary.js";

const STEPS = {
  words: ["vocabulary", "Palabras de la unidad"], grammar: ["grammar", "Gramática", "gramatica"], listening: ["listening", "Escucha", "escucha"],
  reading: ["reading", "Lectura", "lectura"], writing: ["writing", "Escritura", "escritura"], test: ["exams", "Prueba de la unidad"],
};

const addressOf = ({ kind, id }) =>
  (kind === "words" ? `#/plan/${id}-palabras` : kind === "test" ? `#/plan/${id}-prueba` : `#/${STEPS[kind][2]}/${id}`);
const lessonOf = (course, { kind, id }) => (kind === "words" || kind === "test" ? null : course[kind].find((each) => each.id === id));
const numberOf = (course, unit) => course.plan.filter(({ level }) => level === unit.level).indexOf(unit) + 1;

export function plan(app) {
  const { course, progress, level } = app;
  const guide = nextInPlan(course, progress, level);
  const guided = Boolean(app.settings.guided?.[course.id]);
  const follow = (value) => {
    app.changeSettings({ guided: { ...app.settings.guided, [course.id]: value } });
    app.show();
  };
  const units = course.plan.filter((unit) => unit.level === level);
  const exam = course.exams.find((each) => each.level === level);

  return h("div", {},
    heading("Tu plan", { lead: `El curso ${level} de ${course.names[SOURCE].toLowerCase()}, paso a paso, como en una academia.` }),
    h("section", { class: "panel" },
      guide
        ? [h("p", { class: "theme" }, `Unidad ${numberOf(course, guide.unit)} de ${units.length}`), h("p", { class: "display" }, guide.unit.title),
          h("p", {}, "Ahora toca: ", h("strong", {}, STEPS[guide.step.kind][1].toLowerCase()), "."),
          h("div", { class: "row" }, link("Seguir", addressOf(guide.step), { kind: "light" }), link("Ver la unidad", `#/plan/${guide.unit.id}`, { kind: "ghost" }))]
        : [h("p", { class: "display" }, `Plan ${level} terminado`), h("p", {}, "Comprueba lo aprendido con el examen, o cambia de nivel con la bandera."),
          exam && link("Hacer el examen", `#/examenes/${exam.id}`, { kind: "light" })]),
    h("section", { class: "tip" },
      h("p", {}, guided
        ? "Estás siguiendo el plan: la sesión de «Hoy» trae las palabras y la actividad que tocan."
        : "Si sigues el plan, la sesión de «Hoy» irá trayendo las palabras y la actividad que tocan. Puedes dejarlo cuando quieras."),
      button(guided ? "Dejar de seguir el plan" : "Seguir este plan", () => follow(!guided), { kind: guided ? "quiet" : "primary" })),
    h("section", {}, h("h2", {}, `Unidades de ${level}`),
      h("ol", { class: "index units" }, units.map((unit) => {
        const steps = stepsOf(course, progress, unit);
        const done = steps.filter((step) => step.done).length;
        return h("li", { class: unitDone(course, progress, unit) ? "learned" : null },
          h("a", { href: `#/plan/${unit.id}`, "aria-current": unit === guide?.unit ? "step" : null },
            h("span", {}, h("strong", {}, unit.title),
              h("small", {}, `${done} de ${steps.length} pasos, unos ${unitMinutes(course, progress, unit)} min en total`))));
      }),
      exam && h("li", { class: progress.results[exam.id]?.best >= 0.6 ? "learned" : null }, h("a", { href: `#/examenes/${exam.id}` },
        h("span", {}, h("strong", {}, `Examen de ${level}`), h("small", {}, "Para terminar: todas las destrezas, con tiempo")))))),
    media(course, level), basis(course));
}

const outside = (title, url) => h("a", { href: url, target: "_blank", rel: "noopener" }, title);

const media = (course, level) => h("section", {}, h("h2", {}, "Para escuchar fuera de la app"),
  h("p", {}, "Pódcast y canales gratuitos de otras personas e instituciones. Se abren en otra página, con sus propias normas y publicidad, solo si pulsas el enlace."),
  h("ul", { class: "sources" }, course.planBasis.media.filter((each) => each.level === level).map(({ title, by, url, kind, use, start }) => h("li", {},
    outside(title, url), h("small", {}, ` ${by === title ? "" : `${by}. `}${kind}. ${use}`),
    start && h("p", { class: "start" }, "Para empezar: ", outside(start.title, start.url))))));

const basis = (course) => h("section", {}, h("h2", {}, "En qué se basa"),
  h("p", {}, "Los temas y su orden se apoyan en estos programas reconocidos. El plan, los textos y los ejercicios son nuestros: ninguna de estas instituciones los ha revisado ni los avala."),
  h("ul", { class: "sources" }, course.planBasis.sources.map(({ title, url, use }) => h("li", {},
    outside(title, url), h("small", {}, ` ${use}`)))),
  h("p", { class: "aside" }, rich(course.planBasis.note, course.id)));

export function unit(app, address) {
  const [, id, part] = address.match(/^(\w+-u\d+)(?:-(palabras|prueba))?$/) ?? [];
  const own = app.course.plan.find((each) => each.id === id);
  if (!own) return null;
  if (part === "palabras") return words(app, own);
  if (part === "prueba") return test(app, own);

  const { course, progress } = app;
  const steps = stepsOf(course, progress, own);
  const next = nextStep(steps);
  const goals = own.lessons.map((lesson) => lessonOf(course, { kind: stepKind(steps, lesson), id: lesson })?.can).filter(Boolean);
  return h("div", {},
    heading(own.title, { back: "#/plan", backText: "Plan", lead: `Unidad ${numberOf(course, own)}, nivel ${own.level}` }),
    h("section", {}, h("h2", {}, "Al terminar"),
      h("ul", { class: "able" }, goals.map((can) => h("li", {}, icon("check"), h("span", {}, rich(can, course.id)))))),
    h("section", {}, h("h2", {}, "Pasos"),
      h("ol", { class: "index units" }, steps.map((step) => {
        const lesson = lessonOf(course, step);
        const [iconName, name] = STEPS[step.kind];
        const result = progress.results[step.id];
        const detail = step.kind === "words" ? `${step.seen} de ${step.total} empezadas`
          : step.kind === "test" ? `Diez preguntas de toda la unidad. ${resultText(result)}` : `${name}. ${resultText(result)}`;
        return h("li", { class: step.done ? "learned" : null },
          h("a", { href: addressOf(step), "aria-current": step === next ? "step" : null }, icon(iconName),
            h("span", {}, h("strong", {}, lesson ? lessonTitle(course, lesson, "span") : name), h("small", {}, detail))));
      })),
      h("p", { class: "aside" }, "El orden es una recomendación: puedes entrar en cualquier paso.")));
}

const stepKind = (steps, id) => steps.find((step) => step.id === id).kind;

function words(app, own) {
  const back = { back: `#/plan/${own.id}`, backText: own.title };
  const pending = wordsOf(app.course, own).filter(({ id }) => !app.progress.cards[id]);
  const box = h("div", {}, heading("Palabras de la unidad", back));
  const end = () => {
    const left = wordsOf(app.course, own).filter(({ id }) => !app.progress.cards[id]).length;
    box.replaceChildren(heading("Palabras de la unidad", back), h("section", { class: "panel done" },
      h("p", { class: "display" }, left > 0 ? "Por hoy, suficiente" : "Todas empezadas"),
      h("p", {}, left > 0 ? `Quedan ${plural(left, "palabra", "palabras")}. Es mejor aprender unas pocas cada día.` : "Volverán en tus repasos para que no se olviden."),
      h("div", { class: "row" }, link("Volver a la unidad", `#/plan/${own.id}`, { kind: "light" }),
        left > 0 && button(`Otras ${Math.min(left, NEW_CARDS_PER_DAY)}`, () => app.show(), { kind: "ghost" }))));
    box.querySelector("h1").focus({ preventScroll: true });
  };
  if (pending.length === 0) end();
  else box.append(runCards(app, pending.slice(0, NEW_CARDS_PER_DAY), { onEnd: end }));
  return box;
}

function test(app, own) {
  const head = () => heading("Prueba de la unidad", { back: `#/plan/${own.id}`, backText: own.title });
  const box = h("div", {}, head());
  box.append(unitTest(app, own, { endText: "Ver resultado", onEnd: (score) => {
    const next = nextInPlan(app.course, app.progress, own.level);
    box.replaceChildren(head(), h("section", { class: "panel done" },
      h("p", { class: "display" }, `${Math.round(score * 100)} % de aciertos`),
      h("p", {}, score >= 0.8 ? "Buen dominio de la unidad." : "Repasa los pasos que más te hayan costado. Los fallos de los ejercicios volverán en tus sesiones."),
      h("div", { class: "row" },
        score >= 0.8 && next && next.unit !== own
          ? link("Siguiente unidad", `#/plan/${next.unit.id}`, { kind: "light" }) : link("Volver a la unidad", `#/plan/${own.id}`, { kind: "light" }),
        button("Repetir la prueba", () => app.show(), { kind: "ghost" }))));
    box.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } }));
  return box;
}
