import { loadProgress, requestPersistence, saveCard } from "./progress.js";
import { buildSession, daysBetween, daysUntilNext, nextSessionDay, review, toDay } from "./schedule.js";
import { speak, stop } from "./speech.js";

// This file holds no sentences and knows nothing about a specific language:
// it only reads a file from "content/" and shows its cards.
const CONTENT_FILE = "content/de.json";

// Language the learner already speaks. Each card can hold several translations,
// so this can become a user setting later.
const SOURCE_LANGUAGE = "es";

const ANSWERS = ["wrong", "unsure", "right"];

const $ = (id) => document.getElementById(id);

let content;
let progress = {};
let queue = []; // Cards left today. The first one is on screen.
let sessionDay;

function flip(showBack) {
  $("card").classList.toggle("flipped", showBack);
  // Screen readers must not read the face that is out of sight.
  $("front").setAttribute("aria-hidden", showBack);
  $("back").setAttribute("aria-hidden", !showBack);
  // Listening or answering before flipping makes no sense.
  $("listen").disabled = !showBack;
  for (const answer of ANSWERS) $(answer).disabled = !showBack;
}

function listen() {
  const available = speak(queue[0].sentence, content.speechLocale, () => {
    $("message").textContent = "No se ha podido reproducir el audio. Inténtalo de nuevo.";
  });
  $("message").textContent = available
    ? ""
    : "Este dispositivo o navegador no tiene una voz para este idioma.";
}

function daysText(days) {
  if (days === 0) return "hoy";
  return days === 1 ? "1 día" : `${days} días`;
}

function showCard() {
  const { id, topic, sentence, noun, translations } = queue[0];
  const translation = translations[SOURCE_LANGUAGE];

  // Go back to the front face without animation when the card changes.
  // Otherwise the new answer would be visible for a moment during the turn.
  $("card").classList.add("no-animation");
  flip(false);

  $("topic").textContent = content.topics[topic][SOURCE_LANGUAGE];
  $("prompt").textContent = translation.sentence;
  $("answer").textContent = sentence;
  $("headword").textContent = `${noun.article} ${noun.singular}`;
  $("meaning").textContent = translation.noun;
  $("plural").textContent = `Plural: ${noun.plural}`;
  $("note").textContent = translation.note ?? "";
  $("note").hidden = !translation.note;

  $("position").textContent = queue.length === 1 ? "Queda 1" : `Quedan ${queue.length}`;
  for (const answer of ANSWERS) {
    $(`${answer}-days`).textContent = daysText(daysUntilNext(progress[id], answer));
  }

  $("card").offsetWidth; // Forces the browser to apply the change now.
  $("card").classList.remove("no-animation");
}

function showEnd() {
  const days = daysBetween(sessionDay, nextSessionDay(content.cards, progress, sessionDay));
  $("position").textContent = "";
  $("status").textContent = `Has terminado por hoy. Próxima sesión: ${days === 1 ? "mañana" : `en ${days} días`}.`;
}

// Shows the first card left, or the end of the session.
function show() {
  stop();
  $("message").textContent = "";
  const finished = queue.length === 0;
  for (const id of ["card", "audio", "controls"]) $(id).hidden = finished;
  $("status").hidden = !finished;
  if (finished) showEnd();
  else showCard();
}

function startSession() {
  sessionDay = toDay(new Date());
  progress = loadProgress(content.language);
  queue = buildSession(content.cards, progress, sessionDay);
  show();
}

function answerCard(answer) {
  const card = queue.shift();
  // The session day, not the clock, so a session that passes midnight stays consistent.
  const record = review(progress[card.id], answer, sessionDay);
  progress[card.id] = record;
  const saved = saveCard(content.language, card.id, record);
  if (answer === "wrong") queue.push(card);

  show();
  $("card").focus({ preventScroll: true });
  if (!saved) {
    $("message").textContent = "Este navegador no permite guardar tu progreso. Se perderá al cerrar la página.";
  }
  requestPersistence();
}

async function start() {
  try {
    const response = await fetch(CONTENT_FILE);
    if (!response.ok) throw new Error(`Response ${response.status}`);
    content = await response.json();

    $("language").textContent = content.names[SOURCE_LANGUAGE];
    // Tells the browser which language to use for pronunciation and hyphenation.
    $("answer").lang = content.language;
    $("headword").lang = content.language;

    startSession();
  } catch (error) {
    console.error(error);
    $("status").textContent = "No se han podido cargar las tarjetas. Recarga la página para intentarlo de nuevo.";
    return;
  }

  $("card").addEventListener("click", () => {
    flip(!$("card").classList.contains("flipped"));
  });
  $("listen").addEventListener("click", listen);
  for (const answer of ANSWERS) $(answer).addEventListener("click", () => answerCard(answer));

  // Keys 1, 2 and 3 answer. A disabled button ignores click(), so they need a flipped card.
  document.addEventListener("keydown", (event) => {
    const answer = ANSWERS[Number(event.key) - 1];
    if (answer && !event.repeat && queue.length > 0) $(answer).click();
  });

  // Phones keep pages open for days: start again if the day has changed.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && toDay(new Date()) !== sessionDay) startSession();
  });
  // Another tab has saved progress.
  window.addEventListener("storage", startSession);
}

start();
