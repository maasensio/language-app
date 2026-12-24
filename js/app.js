import { speak, stop } from "./speech.js";

// This file holds no sentences and knows nothing about a specific language:
// it only reads a file from "content/" and shows its cards.
const CONTENT_FILE = "content/de.json";

// Language the learner already speaks. Each card can hold several translations,
// so this can become a user setting later.
const SOURCE_LANGUAGE = "es";

const $ = (id) => document.getElementById(id);

let content;
let current = 0;

function flip(showBack) {
  $("card").classList.toggle("flipped", showBack);
  // Screen readers must not read the face that is out of sight.
  $("front").setAttribute("aria-hidden", showBack);
  $("back").setAttribute("aria-hidden", !showBack);
  // Listening before flipping would give the answer away.
  $("listen").disabled = !showBack;
}

function listen() {
  const available = speak(content.cards[current].sentence, content.speechLocale, () => {
    $("audio-message").textContent = "No se ha podido reproducir el audio. Inténtalo de nuevo.";
  });
  $("audio-message").textContent = available
    ? ""
    : "Este dispositivo o navegador no tiene una voz para este idioma.";
}

function show(index) {
  stop();
  $("audio-message").textContent = "";
  current = index;
  const { topic, sentence, noun, translations } = content.cards[current];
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

  $("position").textContent = `${current + 1} de ${content.cards.length}`;
  $("previous").disabled = current === 0;
  $("next").disabled = current === content.cards.length - 1;

  $("card").offsetWidth; // Forces the browser to apply the change now.
  $("card").classList.remove("no-animation");
}

function move(steps) {
  const target = current + steps;
  if (target >= 0 && target < content.cards.length) show(target);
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

    show(0);
    $("status").hidden = true;
    $("card").hidden = false;
    $("audio").hidden = false;
    $("controls").hidden = false;
  } catch (error) {
    console.error(error);
    $("status").textContent = "No se han podido cargar las tarjetas. Recarga la página para intentarlo de nuevo.";
    return;
  }

  $("card").addEventListener("click", () => {
    flip(!$("card").classList.contains("flipped"));
  });
  $("listen").addEventListener("click", listen);
  $("previous").addEventListener("click", () => move(-1));
  $("next").addEventListener("click", () => move(1));
  document.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") move(-1);
    if (event.key === "ArrowRight") move(1);
  });
}

start();
