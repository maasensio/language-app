// Index of everything that can be practised freely.
import { pendingMistakes } from "../content.js";
import { PASS } from "../session.js";
import { h, heading, icon, plural } from "../ui.js";

export function practice(app) {
  const { course, progress } = app;
  const done = (list) => list.filter(({ id }) => progress.results[id]?.best >= PASS).length;
  const count = (list, one, many) => `${plural(list.length, one, many)}, ${done(list)} con buen resultado`;
  const mistakes = pendingMistakes(course, progress.mistakes).length;
  const sections = [
    ["vocabulario", "vocabulary", "Vocabulario", `${course.cards.length} frases con su palabra, artículo y plural`],
    ["gramatica", "grammar", "Gramática", count(course.grammar, "tema", "temas")],
    ["escucha", "listening", "Escucha", count(course.listening, "audio", "audios")],
    ["lectura", "reading", "Lectura", count(course.reading, "texto", "textos")],
    ["escritura", "writing", "Escritura", `${plural(course.writing.length, "propuesta", "propuestas")} con modelo`],
    ["voz", "speaking", "Voz", "Repite frases, habla de un tema y participa en diálogos"],
    course.videos.length > 0 && ["videos", "videos", "Vídeos", `${plural(course.videos.length, "vídeo", "vídeos")} de canales oficiales`],
    ["examenes", "exams", "Exámenes de prueba", plural(course.exams.length, "examen con tiempo y corrección", "exámenes con tiempo y corrección")],
    ["errores", "mistakes", "Mis errores", mistakes > 0 ? plural(mistakes, "ejercicio para repetir", "ejercicios para repetir") : "Nada pendiente"],
  ].filter(Boolean);
  return h("div", {},
    heading("Practicar", { lead: "Elige lo que te apetezca, en el orden que quieras." }),
    h("ul", { class: "index" }, sections.map(([address, name, title, detail]) =>
      h("li", {}, h("a", { href: `#/${address}` }, icon(name), h("span", {}, h("strong", {}, title), h("small", {}, detail)))))));
}
