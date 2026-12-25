// Vocabulary: spaced cards, writing the word, articles, plurals and the list of words.
import { addDay } from "../progress.js";
import { SOURCE, topicName } from "../content.js";
import { player, runExercises } from "../exercises.js";
import { cardMode, clozeOf, paceOf, withGap, wordOf } from "../session.js";
import { INTERVALS, buildSession, daysUntilNext, review as schedule } from "../schedule.js";
import { stop } from "../speech.js";
import { button, genderName, h, heading, link, nounTag, plural, rich, showEnd, shuffle, target } from "../ui.js";

const ANSWERS = [["wrong", "No la sabía"], ["unsure", "Con dudas"], ["right", "La sabía"]];
export const KNOWN_STEP = INTERVALS.indexOf(14); // Remembered after at least a week.
const SET = 10;

const daysText = (days) => (days === 0 ? "hoy" : plural(days, "día", "días"));

// A card teaches a noun, a verb or another word, such as an adjective.
const kindOf = (card) => ["noun", "verb", "word"].find((kind) => card[kind]);
const meaning = (card) => card.translations[SOURCE][kindOf(card)];

// The word with what has to be learned with it: the article, or the preposition and its case.
const wordTag = (course, { noun, verb, word }) => {
  if (noun) return nounTag(course.id, noun);
  const { with: preposition } = verb ?? word;
  return h("span", {}, target(course.id, verb?.infinitive ?? word.base), preposition && h("small", { class: "word-with" }, ` ${preposition}`));
};

const wordDetails = (course, card) => h("div", { class: "details" },
  h("p", { class: "headword" }, wordTag(course, card)),
  h("p", {}, meaning(card)),
  card.verb?.present && h("p", {}, "Presente: ", target(course.id, card.verb.present)),
  card.verb?.perfect && h("p", {}, "Pasado: ", target(course.id, [card.verb.past, card.verb.perfect, card.verb.participle].filter(Boolean).join(", "))),
  card.noun && (card.noun.plural
    ? h("p", {}, "Plural: ", target(course.id, card.noun.plural))
    : h("p", {}, "Sin plural habitual")),
  card.word?.comparative && h("p", {}, "Comparativo: ", target(course.id, card.word.comparative)),
  card.word?.opposite && h("p", {}, "Contrario: ", target(course.id, card.word.opposite)),
  card.translations[SOURCE].note && h("p", { class: "note" }, rich(card.translations[SOURCE].note, course.id)));

// Goes through the cards and saves when each one comes back. Wrong ones return at the end.
// "day" is when it started, in case it passes midnight.
export function runCards(app, cards, { onEnd, onCard, day = app.today() }) {
  const { course } = app;
  const box = h("section", { class: "cards", "aria-label": "Tarjetas" });
  let queue = cards.map((card) => ({ card, again: false }));

  const answer = (item, result) => {
    stop();
    app.save((progress) => {
      progress.cards[item.card.id] = schedule(progress.cards[item.card.id], result, day);
      addDay(progress, day);
    });
    if (!item.again) onCard?.(item.card, result);
    queue = queue.slice(1);
    if (result === "wrong") queue.push({ card: item.card, again: true });
    if (queue.length > 0) return show();
    document.removeEventListener("keydown", keys);
    onEnd();
  };

  const show = () => {
    const [item] = queue;
    const { card } = item;
    const record = app.progress.cards[card.id];
    const top = h("p", { class: "count" }, h("span", {}, topicName(course, card.topic)),
      h("span", {}, queue.length === 1 ? "Queda 1" : `Quedan ${queue.length}`));

    if (!item.met && cardMode(card, record) === "meet") {
      const next = button("Siguiente", () => {
        stop();
        queue = [...queue.slice(1), { card, met: true }];
        show();
      }, { kind: "primary" });
      box.replaceChildren(top,
        h("article", { class: "card" }, target(course.id, card.sentence, "p", "sentence"),
          h("p", {}, card.translations[SOURCE].sentence), wordDetails(course, card), player(card.sentence, course, { compact: true }),
          h("p", { class: "hint" }, "Escúchala y repítela en voz alta. Luego te la preguntaré.")), next);
      if (box.isConnected) next.focus({ preventScroll: true });
      return;
    }

    if (!item.again && cardMode(card, record) === "write") {
      box.replaceChildren(top, writeCard(card, item));
      if (box.isConnected) box.querySelector("input").focus({ preventScroll: true });
      return;
    }

    const back = h("div", { class: "back-face", hidden: true },
      target(course.id, card.sentence, "p", "sentence"), wordDetails(course, card),
      player(card.sentence, course, { compact: true }));
    const flip = button("Ver la respuesta", () => {
      back.hidden = false;
      flip.hidden = true;
      hint.hidden = true;
      controls.hidden = false;
      controls.lastChild.focus({ preventScroll: true });
      controls.scrollIntoView({ block: "nearest" });
    }, { kind: "primary" });
    const hint = h("p", { class: "hint" }, `Dilo en ${course.names[SOURCE].toLowerCase()} antes de mirar.`);
    const controls = h("div", { class: "answers", role: "group", "aria-label": "¿La sabías?", hidden: true },
      ANSWERS.map(([result, text]) => h("button", { type: "button", class: `button secondary ${result}`, "data-answer": result, onclick: () => answer(item, result) },
        h("span", {}, text), h("small", {}, daysText(daysUntilNext(record, result))))));
    box.replaceChildren(top,
      h("article", { class: "card" }, h("p", { class: "prompt" }, card.translations[SOURCE].sentence), hint, back), flip, controls);
    if (box.isConnected) flip.focus({ preventScroll: true });
  };

  // Known words are written in their sentence. The answer decides when the card comes back.
  const writeCard = (card, item) => runExercises([{ key: card.id, exercise: writeExercise(card) }], course, {
    endText: "Continuar",
    onAnswer: (_, ok, exercise, close) => {
      // One wrong letter is not the same as having forgotten the word.
      item.result = ok ? "right" : close ? "unsure" : "wrong";
      box.append(h("div", { class: "card small" }, wordDetails(course, card)));
    },
    onEnd: () => answer(item, item.result),
  });

  // Keys 1, 2 and 3 answer once the solution is on screen.
  const keys = ({ key, repeat, ctrlKey, metaKey, altKey, target: element }) => {
    if (repeat || ctrlKey || metaKey || altKey || element.matches("input, textarea")) return;
    const controls = box.querySelector(".answers:not([hidden])");
    controls?.children[Number(key) - 1]?.click();
  };
  document.addEventListener("keydown", keys);
  app.onLeave(() => document.removeEventListener("keydown", keys));

  show();
  return box;
}

export const writeExercise = (card) => ({
  type: "gap", question: "Escribe la palabra que falta", text: clozeOf(card), answers: [wordOf(card), ...(card[kindOf(card)].also ?? [])],
  translation: card.translations[SOURCE].sentence,
  // The first letter rules out synonyms that would also fit.
  hint: `${meaning(card)}, empieza por *${wordOf(card)[0]}*`,
});

const articleExercise = (course, { noun, translations }) => ({
  type: "choice", question: `¿Qué artículo lleva *${noun.singular}* (${translations[SOURCE].noun})?`,
  optionLanguage: course.id, options: course.articles, correct: course.articles.indexOf(noun.article),
  why: `*${noun.article}${/['’]$/.test(noun.article) ? "" : " "}${noun.singular}*${noun.gender ? ` es ${genderName(noun)}.` : `: ${course.articleNotes[noun.article][SOURCE]}`}${noun.plural ? ` Plural: *${noun.plural}*.` : ""}`,
});

const pluralExercise = ({ noun, translations }) => {
  // English plurals have no article: "ice creams" are two words of the same noun.
  const [first, ...rest] = noun.gender ? noun.plural.split(" ") : [noun.plural];
  return {
    type: "transform", prompt: `Escribe el plural (${translations[SOURCE].noun})${rest.length > 0 ? `, con *${first}* o sin artículo` : ""}`,
    source: `${noun.article}${/['’]$/.test(noun.article) ? "" : " "}${noun.singular}`,
    answers: rest.length > 0 ? [noun.plural, rest.join(" ")] : [first],
    why: `Una forma de recordarlo: repite juntos *${noun.singular}* y *${noun.plural}*.`,
  };
};

const pastExercise = ({ past: { name, subjects } }, card) => ({
  type: "transform", prompt: `Escribe el ${name} con ${subjects.map((word) => `*${word}*`).join(" o ")} (${meaning(card)})`, source: card.verb.infinitive,
  answers: [card.verb.perfect, ...(card.verb.perfectAlso ?? [])].flatMap((form) => [...subjects.map((word) => `${word} ${form}`), form]),
  why: `Apréndelos juntos: ${[card.verb.infinitive, card.verb.past, card.verb.perfect, card.verb.participle].filter(Boolean).map((form) => `*${form}*`).join(", ")}.`,
});

// The first letter rules out most of the other opposites that would also fit. The card lists the rest.
const oppositeExercise = ({ word, sentence, translations }) => ({
  type: "transform", prompt: `Escribe lo contrario de «${translations[SOURCE].word}». Empieza por *${word.opposite[0]}*`, source: word.base,
  answers: [word.opposite, ...(word.oppositeAlso ?? [])],
  why: `*${word.base}* (${translations[SOURCE].word}) es lo contrario de *${word.opposite}*. Ejemplo: *${sentence}*`,
});

// In its own sentence, because only one preposition fits there. Contractions such as "vom" are left out.
const prepositionExercise = (card) => {
  const { base, infinitive, with: rule } = card.word ?? card.verb ?? {};
  const [, preposition] = rule?.match(/^(\p{L}+) \+ (?:Dativ|Akkusativ)$/u) ?? [];
  const text = preposition && withGap(card.sentence, preposition);
  return text && {
    type: "gap", question: "Escribe la preposición que falta", text, answers: [preposition],
    hint: base ?? infinitive, translation: card.translations[SOURCE].sentence, why: `Apréndelos juntos: *${base ?? infinitive} ${rule}*.`,
  };
};

const PRACTICE = {
  escribir: ["Escribir la palabra", "Completa frases con la palabra que falta", (card) => clozeOf(card) && writeExercise(card)],
  articulos: ["Artículo", "Elige el artículo de cada palabra", (card, course) => course.articles.includes(card.noun?.article) && articleExercise(course, card)],
  plurales: ["Plural", "Escribe el plural de cada palabra", (card) => card.noun?.plural && pluralExercise(card)],
  contrarios: ["Contrario", "Escribe lo contrario de cada palabra", (card) => card.word?.opposite && oppositeExercise(card)],
  preposiciones: ["Preposición", "Completa cada verbo o adjetivo con su preposición", prepositionExercise],
  pasado: ["Pasado", "Escribe cada verbo en pasado", (card, course) => card.verb?.perfect && pastExercise(course, card)],
};

// Words already seen and, until there are enough, some of the chosen level.
const usableCards = ({ course, progress, level }, make) =>
  course.cards.filter((card) => (progress.cards[card.id] || card.level === level) && make(card, course));

export function vocabulary(app) {
  const { course, progress } = app;
  const session = buildSession(course.cards, progress.cards, app.today(), app.level, app.guide?.words, paceOf(app.settings.pace).fresh);
  const learning = course.cards.filter(({ id }) => progress.cards[id]).length;
  return h("div", {},
    heading("Vocabulario", { back: "#/practicar", backText: "Practicar",
      lead: `Has empezado ${learning} de ${course.cards.length} frases.` }),
    h("ul", { class: "index" },
      session.length > 0 && item("#/repaso", "Tarjetas", `${plural(session.length, "frase", "frases")} para hoy, entre repasos y nuevas`),
      Object.entries(PRACTICE).filter(([, [, , make]]) => usableCards(app, make).length > 0).map(([id, [title, detail]]) => item(`#/vocabulario/${id}`, title, detail)),
      item("#/vocabulario/lista", "Lista de palabras", "Todas las palabras por temas, con lo que ya sabes")),
    h("p", { class: "aside" }, "Solo las tarjetas cambian tus repasos. El resto es práctica libre."));
}

const item = (href, title, detail) =>
  h("li", {}, h("a", { href }, h("span", {}, h("strong", {}, title), h("small", {}, detail))));

// Free practice, or the list of words.
export function words(app, id) {
  if (id === "lista") return list(app);
  if (!PRACTICE[id]) return null;
  const { course, progress } = app;
  const [title, , make] = PRACTICE[id];
  const usable = usableCards(app, make);
  if (usable.length === 0) return null; // Not every language and level has verbs in the past.
  const seen = usable.filter((card) => progress.cards[card.id]);
  const others = usable.filter((card) => !progress.cards[card.id]);
  const cards = shuffle([...shuffle(seen), ...shuffle(others)].slice(0, SET));
  const box = h("div", {});
  box.append(heading(title, { back: "#/vocabulario", backText: "Vocabulario" }),
    runExercises(cards.map((card) => ({ key: card.id, exercise: make(card, course) })), course, {
      onAnswer: () => app.practised(),
      onEnd: (score) => showEnd(box,
        heading(title, { back: "#/vocabulario", backText: "Vocabulario" }),
        h("section", { class: "panel done" },
          h("p", { class: "display" }, `${Math.round(score * cards.length)} de ${cards.length}`),
          h("div", { class: "row" }, button("Otra ronda", () => app.show(), { kind: "light" }), link("Terminar", "#/vocabulario", { kind: "ghost" })))),
    }));
  return box;
}

function status(record) {
  if (!record) return ["new", "Sin empezar"];
  return record.step >= KNOWN_STEP ? ["known", "Aprendida"] : ["learning", "En repaso"];
}

// Without accents or capitals, so that "tur" finds "Tür" and "arbol" finds "árbol".
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/ß/g, "ss").replace(/['’‘]\s*/g, "'");
// How German is written without its keyboard, as the exercises suggest.
const withoutUmlauts = (text) => text.normalize("NFC").replace(/[äöü]/gi, (letter) => `${letter.normalize("NFD")[0]}e`);

function list(app) {
  const { course, progress } = app;
  const topics = Object.keys(course.topics).map((topic) => {
    const rows = course.cards.filter((card) => card.topic === topic).map((card) => {
      const [name, label] = status(progress.cards[card.id]);
      const word = card.noun ? `${card.noun.article} ${card.noun.singular}` : card.verb?.infinitive ?? card.word.base;
      return {
        text: plain(`${word} ${course.id === "de" ? withoutUmlauts(word) : ""} ${meaning(card)}`),
        element: h("li", {},
          h("span", {}, wordTag(course, card), h("small", {}, meaning(card))),
          h("small", { class: `status ${name}` }, label)),
      };
    });
    const count = h("small", {});
    const element = h("details", { class: "word-list" },
      h("summary", {}, h("strong", {}, topicName(course, topic)), count),
      h("ul", {}, rows.map((row) => row.element)));
    return { rows, count, element };
  }).filter(({ rows }) => rows.length > 0);

  const message = h("p", { class: "message", role: "status" });
  const filter = (text) => {
    let total = 0;
    for (const { rows, count, element } of topics) {
      const found = rows.filter((row) => {
        row.element.hidden = !row.text.includes(text);
        return !row.element.hidden;
      }).length;
      count.textContent = plural(found, "palabra", "palabras");
      element.hidden = found === 0;
      element.open = text !== "";
      total += found;
    }
    message.textContent = text === "" ? "" : total === 0 ? "No hay ninguna palabra así en el curso." : `${plural(total, "palabra encontrada", "palabras encontradas")}.`;
  };
  filter("");
  return h("div", {},
    heading("Lista de palabras", { back: "#/vocabulario", backText: "Vocabulario" }),
    h("label", { class: "question", for: "search" }, `Buscar en ${course.names[SOURCE].toLowerCase()} o en español`),
    h("input", { id: "search", type: "search", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false",
      oninput: ({ target: field }) => filter(plain(field.value.trim())) }),
    message, topics.map(({ element }) => element));
}

// Cards of today outside the guided session.
export function review(app) {
  const cards = buildSession(app.course.cards, app.progress.cards, app.today(), app.level, app.guide?.words, paceOf(app.settings.pace).fresh);
  const box = h("div", {});
  const end = () => showEnd(box,
    heading("Tarjetas", { back: "#/vocabulario", backText: "Vocabulario" }),
    h("section", { class: "panel done" },
      h("p", { class: "display" }, "No quedan tarjetas para hoy"),
      link("Seguir practicando", "#/practicar", { kind: "light" })));
  if (cards.length === 0) end();
  else box.append(heading("Tarjetas", { back: "#/vocabulario", backText: "Vocabulario" }), runCards(app, cards, { onEnd: end }));
  return box;
}
