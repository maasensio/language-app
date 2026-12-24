// Small helpers to build the page. Text always goes in as text, never as HTML.

// h("p", { class: "note" }, "Hello", otherElement)
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else if (name in element && !["list", "form", "lang"].includes(name) && typeof value !== "string") element[name] = value;
    else element.setAttribute(name === "className" ? "class" : name, value === true ? "" : value);
  }
  element.append(...present(children));
  return element;
}

const present = (children) => children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false);

// Replaces everything inside an element. Accepts lists and skips what is missing, like h().
export const fill = (element, ...children) => element.replaceChildren(...present(children));

// *...* is text in the language being learned and **...** is emphasis.
export function rich(text, language) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((part) => {
    if (part.startsWith("**")) return h("strong", {}, part.slice(2, -2));
    if (part.length > 2 && part.startsWith("*")) return h("i", { class: "target", lang: language }, part.slice(1, -1));
    return part;
  });
}

// Text in the language being learned: its own typeface and the right pronunciation.
export const target = (language, text, tag = "span", className = "") =>
  h(tag, { class: `target ${className}`.trim(), lang: language }, text);

const GENDERS = { m: "masculino", f: "femenino", n: "neutro" };

// Colour and shape show the gender; the article or the label say it too. English nouns have none.
export function nounTag(language, noun) {
  const joined = /['’]$/.test(noun.article);
  return h("span", { class: noun.gender ? `noun gender-${noun.gender}` : "noun", lang: language },
    h("span", { class: "article" }, noun.article), joined ? "" : " ", h("span", { class: "target" }, noun.singular));
}
export const genderName = (noun) => GENDERS[noun.gender];

const ICONS = {
  today: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8.5 15l2.5 2.5 4.5-4.5",
  plan: "M4 18.500a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0M15 5.500a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0M9 18.500h6.500a3.250 3.250 0 0 0 0-6.500h-7a3.250 3.250 0 0 1 0-6.500H15",
  practice: "M7 6v12M4 9v6M17 6v12M20 9v6M7 12h10",
  progress: "M4 20h16M5 15l5-5 4 3 6-8M15.5 5H20v4.5",
  settings: "M12 8.700a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600zM10.300 3h3.400l.5 2.600 1.700 1 2.500-.900 1.700 2.900-2 1.800v2.200l2 1.800-1.700 2.900-2.500-.900-1.700 1-.5 2.600h-3.400l-.5-2.600-1.700-1-2.500.900-1.700-2.900 2-1.800v-2.200l-2-1.800 1.700-2.900 2.500.900 1.700-1z",
  vocabulary: "M5 4h11l3 3v13H5zM9 10h6M9 14h4",
  grammar: "M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5",
  listening: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z",
  reading: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  writing: "M4 20l1-4L16 5l3 3L8 19zM13 8l3 3M13 20h7",
  speaking: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  videos: "M3 5h18v14H3zM10 9l5 3-5 3z",
  exams: "M12 8a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM12 11v3.500l2 1.500M10 3h4M12 3v5",
  mistakes: "M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4",
  play: "M7 4.500v15l12-7.500z",
  stop: "M6 6h12v12H6z",
  check: "M5 12.500l4.500 4.500L19 7",
  cross: "M6 6l12 12M18 6L6 18",
  back: "M15 5l-7 7 7 7",
};

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

// Flags are drawn by hand: Windows does not show the flag emoji.
export const flag = ({ id }) => h("img", { class: "flag", src: `icons/flags/${id}.svg`, alt: "", width: "30", height: "20" });

// Landscape of the country, and one of its places, dishes or traditions with its name.
export const scene = ({ id }) => h("img", { class: "scene", src: `themes/${id}/scene.svg`, alt: "", width: "640", height: "240" });
export function art({ id, pictures }, turn) {
  const { file, name, es } = pictures[turn % pictures.length];
  return h("figure", { class: "art" },
    h("img", { src: `themes/${id}/${file}.svg`, alt: "", width: "88", height: "88" }),
    h("figcaption", {}, target(id, name), h("small", {}, es)));
}

export const button = (text, onclick, { kind = "secondary", iconName, ...props } = {}) =>
  h("button", { type: "button", class: `button ${kind}`, onclick, ...props }, iconName && icon(iconName), h("span", {}, text));

export const link = (text, href, { kind = "secondary", ...props } = {}) =>
  h("a", { class: `button ${kind}`, href, ...props }, h("span", {}, text));

// Texts and audios have their title in the language being learned; grammar, writing and exams, in Spanish.
export const hasTargetTitle = (course, lesson) => course.reading.includes(lesson) || course.listening.includes(lesson);
export const lessonTitle = (course, lesson, tag, className) =>
  (!hasTargetTitle(course, lesson) ? h(tag, { class: className }, rich(lesson.title, course.id)) : target(course.id, lesson.title, tag, className));

// Shows the end of an activity and moves the focus to its title.
export function showEnd(box, ...content) {
  box.replaceChildren(...content);
  box.querySelector("h1").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// Title of a screen, with the way back to the previous level.
export const heading = (title, { back, backText, lead, language } = {}) =>
  h("header", { class: "heading" },
    back && h("a", { class: "back", href: back }, icon("back"), backText ?? "Volver"),
    h("h1", { tabindex: "-1", class: language ? "target" : null, lang: language }, title),
    lead && h("p", { class: "lead" }, lead));

export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

export function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
