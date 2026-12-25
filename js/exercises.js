// Shows exercises, corrects them and explains the answer.
import { grade } from "./check.js";
import { SLOW, speak, stop } from "./speech.js";
import { button, h, icon, plural, rich, shuffle, target } from "./ui.js";

const NO_VOICE = "Este dispositivo no tiene una voz para este idioma. Puedes instalarla en los ajustes del sistema.";

// Buttons to listen to a text or a dialogue at two speeds. "limit" is the number of times, for exams.
export function player(content, course, { limit = Infinity, compact = false } = {}) {
  const message = h("p", { class: "message", role: "status" });
  let left = limit;
  let playing = null;
  const make = (text, rate) => {
    const label = h("span", {}, text);
    const symbol = h("span", { class: "symbol" }, icon("play"));
    const element = h("button", { type: "button", class: "button secondary", onclick: () => {
      if (playing === element) return stop();
      if (left <= 0) return;
      const ok = speak(content, course.speechLocale, {
        rate,
        onEnd: () => {
          playing = null;
          symbol.replaceChildren(icon("play"));
          label.textContent = text;
          if (left <= 0) for (const each of box.querySelectorAll("button")) each.disabled = true;
        },
        onError: () => {
          left += 1; // It was not heard, so it does not count.
          for (const each of box.querySelectorAll("button")) each.disabled = false;
          message.textContent = "No se ha podido reproducir el audio. Inténtalo de nuevo.";
        },
      });
      message.textContent = ok ? "" : NO_VOICE;
      if (!ok) return;
      left -= 1;
      if (limit !== Infinity) message.textContent = left > 0 ? `Puedes escucharlo ${plural(left, "vez", "veces")} más.` : "Era la última escucha.";
      playing = element;
      symbol.replaceChildren(icon("stop"));
      label.textContent = "Parar";
    } }, symbol, label);
    return element;
  };
  const box = h("div", { class: compact ? "player compact" : "player" },
    h("div", { class: "row" }, make("Escuchar", 1), make("Más lento", SLOW)), message);
  return box;
}

// Text with a gap, filled with an input or, once corrected, with the answer.
const withGap = (text, inside) => {
  const [before, after] = text.split("___");
  return [before, inside, after];
};

let fieldNumber = 0;

const letters = (course) => h("p", { class: "tip-small" },
  course.id === "de" ? "Sin teclado alemán, escribe ae, oe, ue y ss."
    : course.id === "en" ? ["Da igual escribir ", target("en", "don't"), " o ", target("en", "do not"), "."] : "Si falta algún acento, se acepta igual y se te avisa.");

function textInput(course, props = {}) {
  return h("input", {
    type: "text", class: "target", lang: course.id, autocomplete: "off", autocapitalize: "off",
    autocorrect: "off", spellcheck: "false", enterkeyhint: "done", ...props,
  });
}

// Builds the part where the learner answers: { element, value(), focus(), lock() }.
export function createField(exercise, course) {
  const name = `field-${fieldNumber++}`;
  const { type } = exercise;

  if (type === "choice") {
    const inputs = exercise.options.map((_, index) => h("input", { type: "radio", name, value: String(index) }));
    const { language, optionLanguage = language } = exercise;
    const element = h("fieldset", { class: "choice" },
      h("legend", { class: language && "target", lang: language }, rich(exercise.question, course.id)),
      exercise.options.map((option, index) => h("label", {}, inputs[index], h("span", { class: optionLanguage && "target", lang: optionLanguage }, rich(option, course.id)))));
    const chosen = () => inputs.findIndex((input) => input.checked);
    return {
      element,
      value: () => (chosen() < 0 ? null : chosen()),
      focus: () => inputs[0].focus({ preventScroll: true }),
      lock: (showResult) => {
        inputs.forEach((input, index) => {
          input.disabled = true;
          if (showResult && index === exercise.correct) input.parentElement.classList.add("right");
          else if (showResult && input.checked) input.parentElement.classList.add("wrong");
        });
      },
    };
  }

  if (type === "order") {
    // The end punctuation and the commas would give the order away.
    const chips = shuffle(exercise.answer.replace(/[.,;:!?¿¡«»]/g, "").trim().split(/\s+/)).map((word) => {
      const chip = h("button", { type: "button", class: "chip target", lang: course.id, onclick: () => {
        const goesUp = chip.parentElement === bank;
        (goesUp ? line : bank).append(chip);
        chip.focus({ preventScroll: true });
      } }, word);
      return chip;
    });
    const line = h("div", { class: "line", role: "group", "aria-label": "Tu frase" });
    const bank = h("div", { class: "bank", role: "group", "aria-label": "Palabras disponibles" }, chips);
    const element = h("div", { class: "order" },
      h("p", { class: "question" }, "Ordena la frase"),
      exercise.translation && h("p", { class: "translation" }, `«${exercise.translation}»`),
      exercise.hint && h("p", { class: "hint" }, rich(exercise.hint, course.id)),
      line, bank);
    return {
      element,
      value: () => [...line.children].map((chip) => chip.textContent).join(" ") || null,
      focus: () => chips[0].focus({ preventScroll: true }),
      lock: () => { for (const chip of chips) chip.disabled = true; },
    };
  }

  // The rest are answered by writing.
  const long = type !== "gap";
  const id = name;
  const input = long
    ? h("textarea", { id, rows: "2", class: "target", lang: course.id, autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "done" })
    : textInput(course, { "aria-label": "Palabra que falta", size: String(Math.max(6, ...exercise.answers.map(({ length }) => length))) });
  if (long) {
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
      event.preventDefault();
      // Without "requestSubmit()": iPhones before iOS 16 do not have it.
      input.form?.querySelector('[type="submit"]')?.click();
    });
  }
  const parts = {
    gap: () => [
      h("p", { class: "question" }, exercise.question ?? "Completa la frase"),
      exercise.translation && h("p", { class: "translation" }, `«${exercise.translation}»`),
      h("p", { class: "sentence target", lang: course.id }, withGap(exercise.text, input)),
      exercise.hint && h("p", { class: "hint" }, "Pista: ", rich(exercise.hint, course.id)),
    ],
    transform: () => [
      h("label", { class: "question", for: id }, rich(exercise.prompt, course.id)),
      target(course.id, exercise.source, "p", "sentence"), input,
    ],
    fix: () => [
      h("label", { class: "question", for: id }, "Hay un error. Escribe la frase correcta"),
      target(course.id, exercise.text, "p", "sentence"), input,
    ],
    dictation: () => [
      h("label", { class: "question", for: id }, "Escucha y escribe la frase"),
      player(exercise.text, course, { compact: true }), input,
    ],
  };
  if (type === "fix") input.value = exercise.text;
  return {
    element: h("div", { class: `write ${type}` }, parts[type](), letters(course)),
    value: () => input.value.trim() || null,
    focus: () => input.focus({ preventScroll: true }),
    lock: () => { input.readOnly = true; },
  };
}

const marked = (list, kind, language) =>
  h("span", { class: "target", lang: language }, list.flatMap(({ word, ok }) => [ok ? word : h(kind, {}, word), " "]));

// Explains the result: what was wrong, the right answer and why.
export function feedback(exercise, value, result, course) {
  const written = exercise.type !== "choice";
  const full = exercise.type === "gap" ? withGap(exercise.text, result.answer).join("") : result.answer;
  return h("div", { class: `feedback ${result.ok ? "ok" : "ko"}`, tabindex: "-1" },
    h("p", { class: "verdict" }, icon(result.ok ? "check" : "cross"),
      result.ok ? "Correcto" : value === null ? "Sin respuesta" : result.close ? "Casi: revisa una letra" : "No es correcto"),
    !result.ok && written && value !== null && h("p", {}, "Tu respuesta: ", marked(result.typed, "del", course.id)),
    !result.ok && h("p", {}, "Respuesta correcta: ",
      written && value !== null && exercise.type !== "gap" ? marked(result.expected, "mark", course.id) : target(course.id, full, "strong")),
    result.ok && exercise.type === "gap" && target(course.id, full, "p"),
    result.notes.map((note) => h("p", {}, rich(note, course.id))),
    exercise.why && h("p", { class: "why" }, rich(exercise.why, course.id)));
}

// Goes through a list of exercises one by one: [{ key, exercise, before }].
// "before" is an optional element shown above, for example the text of a question.
// onAnswer(key, ok, exercise, close) is called after each one, and onEnd(score) at the end.
export function runExercises(items, course, { onAnswer, onEnd, endText = "Terminar" }) {
  const box = h("section", { class: "runner", "aria-label": "Ejercicios" });
  let right = 0;

  const show = (index) => {
    const { key, exercise, before } = items[index];
    const field = createField(exercise, course);
    const isLast = index === items.length - 1;
    const message = h("p", { class: "message", role: "status" });
    const result = h("div", { "aria-live": "polite" });
    const check = h("button", { type: "submit", class: "button primary" }, "Comprobar");
    const skip = button("No lo sé", () => correct(null), { kind: "quiet" });
    const actions = h("div", { class: "row actions" }, check, skip);

    const correct = (value) => {
      stop();
      const graded = grade(exercise, value, course.id);
      if (graded.ok) right += 1;
      field.lock(true);
      message.textContent = "";
      result.append(feedback(exercise, value, graded, course));
      const next = button(isLast ? endText : "Siguiente", () => {
        stop();
        if (isLast) onEnd(right / items.length);
        else show(index + 1);
      }, { kind: "primary" });
      actions.replaceChildren(next);
      onAnswer?.(key, graded.ok, exercise, graded.close);
      next.focus({ preventScroll: true });
      actions.scrollIntoView({ block: "nearest" });
    };

    box.replaceChildren(
      h("p", { class: "count" }, `${index + 1} de ${items.length}`),
      before ?? "",
      h("form", { class: "exercise", onsubmit: (event) => {
        event.preventDefault();
        if (check.isConnected === false) return;
        const value = field.value();
        if (value === null) message.textContent = "Escribe o elige una respuesta, o pulsa «No lo sé».";
        else correct(value);
      } }, field.element, message, result, actions));
    // On phones the keyboard would cover the text, so the field is only focused from the second one on.
    if (index > 0) {
      field.focus();
      box.scrollIntoView({ block: "nearest" });
    }
  };
  show(0);
  return box;
}

// Saves an answer: mistakes stay in the list until they are answered well.
export function recordAnswer(app, key, ok) {
  app.practised();
  if (ok && !app.progress.mistakes[key]) return;
  app.save((progress) => {
    if (ok) delete progress.mistakes[key];
    else progress.mistakes[key] = app.today();
  });
}
