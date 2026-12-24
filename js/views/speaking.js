// Speaking: repeating aloud and taking part in a dialogue.
import { SOURCE, topicName } from "../content.js";
import { player } from "../exercises.js";
import { canRecord, forget, startRecording, stopRecording } from "../recorder.js";
import { levelRank } from "../schedule.js";
import { stop } from "../speech.js";
import { button, fill, h, heading, link, plural, shuffle, target } from "../ui.js";

const PRIVACY = "Si te grabas, el audio no se guarda ni sale de tu dispositivo.";

const dialogues = ({ listening }) => listening.filter(({ lines }) => new Set(lines.map(({ speaker }) => speaker)).size === 2);

export function speaking(app) {
  const { course } = app;
  const levels = [...course.levels].sort((a, b) => levelRank(a, app.level) - levelRank(b, app.level));
  const list = levels.flatMap((level) => dialogues(course).filter((dialogue) => dialogue.level === level));
  const row = (href, title, detail) => h("li", {}, h("a", { href }, h("span", {}, h("strong", {}, title), h("small", {}, detail))));
  return h("div", {},
    heading("Voz", { back: "#/practicar", backText: "Practicar", lead: `Habla en voz alta desde el primer día. ${PRIVACY}` }),
    h("ul", { class: "index" }, row("#/voz/repetir", "Repetir frases", "Escucha, repite a la vez que la voz y luego sin ella")),
    list.length > 0 && h("section", {}, h("h2", {}, "Participar en un diálogo"),
      h("p", {}, "La voz hace un papel y tú el otro. Di tu parte y compárala con la original."),
      h("ul", { class: "index" }, list.map((dialogue) => row(`#/voz/${dialogue.id}`,
        target(course.id, dialogue.title),
        [topicName(course, dialogue.topic), course.levels.length > 1 && `nivel ${dialogue.level}`].filter(Boolean).join(", "))))));
}

export function speakingTask(app, id) {
  if (id === "repetir") return repeating(app);
  const dialogue = dialogues(app.course).find((each) => each.id === id);
  return dialogue ? rolePlay(app, dialogue) : null;
}

// Button to record oneself, with the audio to listen to it. It asks for permission when pressed.
function recording() {
  const message = h("p", { class: "message", role: "status" });
  const own = h("audio", { controls: true, hidden: true, "aria-label": "Tu grabación" });
  let active = false;
  const label = (text) => { record.lastChild.textContent = text; };
  const record = button("Grabar mi voz", async () => {
    if (active) return stopRecording();
    stop();
    own.pause();
    record.disabled = true;
    try {
      const started = await startRecording((url) => {
        active = false;
        label("Grabar otra vez");
        own.src = url;
        own.hidden = false;
        message.textContent = "Escúchate y compara con el modelo.";
      });
      if (!started) return;
      active = true;
      label("Parar la grabación");
      message.textContent = "Grabando…";
    } catch {
      message.textContent = "No hay permiso o micrófono. Puedes hablar en voz alta sin grabar.";
    } finally {
      record.disabled = false;
    }
  }, { iconName: "speaking" });
  return canRecord() ? h("div", { class: "recording" }, h("div", { class: "row" }, record), own, message) : null;
}

const finish = (app, box, text) => {
  const panel = h("div", { class: "panel done", tabindex: "-1" }, h("p", { class: "display" }, text),
    h("div", { class: "row" }, button("Repetir", () => app.show(), { kind: "light" }), link("Volver a Voz", "#/voz", { kind: "ghost" })));
  fill(box, panel);
  panel.focus({ preventScroll: true });
};

const ROUND = 5;

function repeating(app) {
  const { course, progress } = app;
  const seen = course.cards.filter(({ id }) => progress.cards[id]);
  const others = course.cards.filter(({ id, level }) => !progress.cards[id] && level === app.level);
  const cards = [...shuffle(seen), ...others].slice(0, ROUND);
  const box = h("section", { class: "runner" });
  const show = (index) => {
    stop();
    forget();
    if (index >= cards.length) return finish(app, box, "Ronda terminada");
    const card = cards[index];
    const isLast = index === cards.length - 1;
    const next = button(isLast ? "Terminar" : "Siguiente", () => show(index + 1), { kind: "primary" });
    fill(box,
      h("p", { class: "count" }, `${index + 1} de ${cards.length}`),
      target(course.id, card.sentence, "p", "sentence"),
      h("p", { class: "translation" }, card.translations[SOURCE].sentence),
      player(card.sentence, course), recording(),
      h("div", { class: "row actions" }, next));
    if (index > 0) next.focus({ preventScroll: true });
  };
  show(0);
  return h("div", {}, heading("Repetir frases", { back: "#/voz", backText: "Voz", lead: PRIVACY }), box);
}

// The learner is the second person. Their line stays hidden until they have tried.
function rolePlay(app, { title, situation, lines }) {
  const { course } = app;
  const [, own] = [...new Set(lines.map(({ speaker }) => speaker))];
  const box = h("section", { class: "runner" });
  const turns = lines.filter(({ speaker }) => speaker === own).length;
  let done = 0;

  const show = (index) => {
    stop();
    forget();
    if (index >= lines.length) return finish(app, box, "Diálogo terminado");
    const { speaker, text } = lines[index];
    const isOwn = speaker === own;
    if (isOwn) done += 1;
    const next = button("Continuar", () => show(index + 1), { kind: "primary", hidden: isOwn });
    const answer = h("div", { class: "back-face", hidden: isOwn }, target(course.id, text, "p", "sentence"), player([lines[index]], course, { compact: true }));
    const reveal = isOwn && button("Ver una respuesta", () => {
      answer.hidden = false;
      reveal.hidden = true;
      next.hidden = false;
      next.focus({ preventScroll: true });
    }, { kind: "primary" });
    // A few words are enough to know what to say without reading it.
    const words = text.split(/\s+/);
    fill(box,
      h("p", { class: "count" }, isOwn ? `Tu turno ${done} de ${turns}` : `Habla ${speaker}`),
      h("article", { class: "card" },
        isOwn && index > 0 && h("p", { class: "translation" }, `${lines[index - 1].speaker}: `, target(course.id, lines[index - 1].text)),
        isOwn && [h("p", { class: "prompt" }, "¿Qué dirías?"), h("p", { class: "hint" }, "Empieza así: ", target(course.id, `${words.slice(0, words.length > 5 ? 3 : 1).join(" ")}…`))],
        answer),
      isOwn && recording(), h("div", { class: "row actions" }, reveal, next));
    (isOwn ? reveal : next).focus({ preventScroll: true });
  };
  fill(box, h("div", { class: "row actions" }, button("Empezar el diálogo", () => show(0), { kind: "primary" })));
  return h("div", {},
    heading(title, { back: "#/voz", backText: "Voz", language: course.id, lead: situation }),
    h("p", {}, `Tu papel: ${own}. Hay ${plural(turns, "turno tuyo", "turnos tuyos")}: no hace falta decir lo mismo que el original.`), box);
}
