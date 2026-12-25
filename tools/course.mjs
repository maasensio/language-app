// Turns the short text files of a new level into the files of content/, and checks everything a program can check.
// The format and the whole process are in docs/NEW_COURSE.md.
//   node tools/course.mjs check <folder> [B1.units]   shows the problems (only those of one file), writes nothing
//   node tools/course.mjs install <folder>   writes content/ (it can be repeated: it starts from the last commit)
//   node tools/course.mjs ideas [language]   titles already used, not to repeat them
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

process.removeAllListeners("warning"); // Node warns about the modules of the app, which are for browsers.
const { checkText } = await import("../js/check.js");

const [, , command, folder, only = ""] = process.argv;
const FILES = { grammar: ["grammar", "topics", "g"], reading: ["reading", "texts", "r"], listening: ["listening", "audios", "l"], writing: ["writing", "tasks", "w"] };
// Usual lengths in words, from the first courses.
const LENGTHS = {
  A1: { text: [75, 130], lines: [60, 100], model: [35, 60], talk: [50, 75], card: [4, 10], questions: [4, 5] },
  A2: { text: [115, 160], lines: [90, 130], model: [60, 85], talk: [70, 95], card: [6, 13], questions: [4, 5] },
  B1: { text: [140, 200], lines: [100, 160], model: [75, 100], talk: [80, 110], card: [7, 15], questions: [5, 5] },
  B2: { text: [190, 240], lines: [125, 195], model: [115, 145], talk: [100, 125], card: [8, 18], questions: [5, 5] },
};
const GENDER = { der: "m", die: "f", das: "n", il: "m", lo: "m", la: "f", le: "m", o: "m", a: "f", un: "m", una: "f", une: "f" };
const J = JSON.stringify;
const committed = (path) => { try { return execFileSync("git", ["show", `HEAD:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }); } catch { return null; } };
const read = (path) => { const text = committed(path); return text ? JSON.parse(text) : null; };
const index = read("content/index.json");
const count = (text) => text.split(/\s+/).filter(Boolean).length;

if (command === "ideas") {
  for (const { id } of index.languages.filter((each) => !folder || each.id === folder)) {
    const get = (name) => Object.values(read(`content/${id}/es/${name}.json`)).find(Array.isArray);
    console.log(`${id}: ${["reading", "listening", "writing", "speaking"].flatMap((name) => get(name).map(({ title }) => title)).join("; ")}; ${get("exams").flatMap(({ sections }) => sections.map(({ title }) => title)).filter((title) => !/^(Gramática|Lectura|Escucha|Escritura)/.test(title)).join("; ")}`);
  }
  process.exit();
}

const problems = [];
const say = (where, text) => problems.push(`${where}: ${text}`);
const { language, levels } = JSON.parse(readFileSync(`${folder}/course.json`, "utf8"));
const base = `content/${language}`;
const info = index.languages.find(({ id }) => id === language);
const oldCards = read(`${base}/cards.json`);
const topics = (oldCards ?? read("content/fr/cards.json")).topics;
const old = Object.fromEntries(["grammar", "reading", "listening", "writing", "speaking", "exams", "videos"].map((name) => [name, Object.values(read(`${base}/es/${name}.json`) ?? {}).find(Array.isArray) ?? []]));
for (const level of levels) if (info?.levels.includes(level) && old.grammar.some((topic) => topic.level === level)) throw new Error(`${language} ${level} is already published: change its files in content/ directly, ids must not move.`);

const parts = (text, by = " | ") => text.split(by).map((part) => part.trim());
const rows = (name) => (existsSync(`${folder}/${name}`) ? readFileSync(`${folder}/${name}`, "utf8").split(/\r?\n/).map((text, i) => ({ text: text.trim(), at: `${name}:${i + 1}` })).filter(({ text }) => text && !text.startsWith("//")) : []);

let turn = 0;
const PLACES = [1, 0, 2, 1, 2, 0, 0, 2, 1];
function exercise(mark, body, at) {
  const [main, why] = parts(body, " >> ");
  if (!why) say(at, "no ' >> why'");
  const cells = parts(main);
  if (mark === "?") {
    const [question, ...options] = cells;
    const right = options.findIndex((option) => option.startsWith("="));
    if (right < 0 || options.filter((option) => option.startsWith("=")).length > 1) say(at, "mark one right option with '='");
    const texts = options.map((option) => option.replace(/^=/, "").trim());
    if (options.length < 2 || options.length > 4 || new Set(texts).size !== texts.length) say(at, "options");
    let correct = right;
    if (texts.length > 2) {
      // The writer can always put the right one first: here it gets a varied place.
      const [answer] = texts.splice(right, 1);
      correct = PLACES[turn++ % PLACES.length];
      texts.splice(correct, 0, answer);
    }
    return { type: "choice", question, options: texts, correct, why };
  }
  if (mark === "_") {
    const [text, answers, hint] = cells;
    if (text.split("___").length !== 2) say(at, "one ___");
    return { type: "gap", text, answers: parts(answers ?? "", " // "), ...(hint && { hint }), why };
  }
  if (mark === "@") {
    const [answers, translation] = cells;
    const [answer, ...also] = parts(answers, " // ");
    const bag = (text) => text.toLowerCase().replace(/[.,;:!?¿¡«»“”]/g, "").split(/\s+/).sort().join(" ");
    for (const other of also) if (bag(other) !== bag(answer)) say(at, `other words: ${other}`);
    if (!translation) say(at, "no translation");
    return { type: "order", answer, ...(also.length > 0 && { also }), translation, why };
  }
  const [first, second, third] = cells;
  const result = mark === "~" ? { type: "transform", prompt: first, source: second, answers: parts(third ?? "", " // "), why } : { type: "fix", text: first, answers: parts(second ?? "", " // "), why };
  if (checkText(result.source ?? result.text, result.answers, language).ok) say(at, "the sentence without changes would be accepted");
  return result;
}

// "[kind] Title | topic" opens a block; the first character of each line says what it is.
function block(lines, kind) {
  const it = { list: [], table: [], pairs: [], exercises: [], says: [], dictation: [], points: [], checks: [] };
  for (const { text, at } of lines) {
    const field = text.match(/^(can|tip|situation|task|instructions): (.+)$/);
    const said = text.match(/^([AB]): (.+)$/);
    const [mark, body] = [text[0], text.slice(1).trim()];
    if (field) it[field[1]] = field[2];
    else if (said) it.says.push({ speaker: said[1], text: said[2] });
    else if (mark === "|") it.table.push(parts(body.replace(/\s*\|$/, "")));
    else if (mark === "-") it.list.push(body);
    else if (mark === "+") { const [a, b] = parts(body, " => "); if (!b) say(at, "no ' => '"); it.pairs.push([a, b]); }
    else if (mark === '"') it.dictation.push(body.replace(/"$/, ""));
    else if (mark === "*") it.points.push(body);
    else if (mark === "&") it.checks.push(body);
    else if ("?_~!@".includes(mark)) it.exercises.push(exercise(mark, body, at));
    else say(at, `what is this? ${text.slice(0, 40)}`);
    if ((text.match(/\*/g) ?? []).length % 2 !== (mark === "*" ? 1 : 0)) say(at, "odd number of *");
  }
  const missing = { grammar: ["can"], reading: ["can"], listening: ["can", "situation"], writing: ["can", "task"], speaking: ["can", "task"] }[kind] ?? [];
  for (const name of missing) if (!it[name]) say(lines[0]?.at ?? kind, `${kind} without ${name}`);
  return it;
}
const blocks = (lines) => {
  const all = [];
  for (const line of lines) {
    const start = line.text.match(/^\[(\w+)\] ?(.*)$/);
    if (start) all.push({ kind: start[1], head: parts(start[2]), at: line.at, lines: [] });
    else if (all.length) all.at(-1).lines.push(line);
    else say(line.at, "outside a block");
  }
  return all;
};
const between = (where, what, value, [low, high], margin = 0.1) => { if (value < low * (1 - margin) || value > high * (1 + margin)) say(where, `${what}: ${value}, usual ${low}-${high}`); };
const pairsOf = (list, a, b) => list.map(([x, y]) => ({ [a]: x, [b]: y }));
const learned = (level) => level >= "B1"; // From B1 on, the questions are in the language learned.

const out = { grammar: [], reading: [], listening: [], writing: [], speaking: [], exams: [], videos: [], units: [], cards: [] };
const next = Object.fromEntries(Object.entries({ ...FILES, speaking: [0, 0, "s"], exams: [0, 0, "e"], videos: [0, 0, "v"] }).map(([name, [, , letter]]) => [letter, Math.max(0, ...old[name].map(({ id }) => Number(id.slice(4))))]));
const number = (letter) => `${language}-${letter}${String(++next[letter]).padStart(2, "0")}`;

function questionsOf(it, where, level, range) {
  between(where, "questions", it.exercises.length, range, 0);
  for (const { question } of it.exercises) if (question && /¿/.test(question) === learned(level)) say(where, `language of the question: ${question}`);
  return it.exercises;
}
const listen = (it, where) => { if (it.says.length === 0) say(where, "no lines"); return it.says; };

for (const level of levels) {
  const size = LENGTHS[level];
  let unit;
  const unitLines = [];
  for (const line of rows(`${level}.units.txt`)) {
    if (line.text.startsWith("# ")) unitLines.push((unit = { head: parts(line.text.slice(2)), at: line.at, lines: [] }));
    else if (unit) unit.lines.push(line);
  }
  for (const { head: [title, list], at, lines } of unitLines) {
    const all = blocks(lines);
    if (all.map(({ kind }) => kind).join() !== "grammar,reading,listening,writing") say(at, `blocks: ${all.map(({ kind }) => kind)}`);
    const ids = [];
    for (const { kind, head: [name, topic], lines: own, at: where } of all) {
      const it = block(own, kind);
      const id = number(FILES[kind][2]);
      ids.push(id);
      if (kind !== "grammar" && !topics[topic]) say(where, `topic ${topic}`);
      const start = { id, level, ...(kind !== "grammar" && { topic }), title: name };
      if (kind === "grammar") {
        between(where, "exercises", it.exercises.length, [8, 8], 0);
        if (new Set(it.exercises.map(({ type }) => type)).size < 4) say(where, "less than four types of exercise");
        between(where, "examples", it.pairs.length, [3, 4], 0);
        between(where, "paragraphs", it.list.length, [2, 4], 0);
        const [head, ...body] = it.table;
        if (body.some((row) => row.length !== head.length)) say(where, "table");
        out.grammar.push({ ...start, can: it.can, explanation: it.list, ...(head && { table: { head, rows: body } }), examples: pairsOf(it.pairs, "text", "translation"), ...(it.tip && { tip: it.tip }), exercises: it.exercises });
      } else if (kind === "reading") {
        between(where, "words", count(it.list.join(" ")), size.text);
        between(where, "glossary", it.pairs.length, [7, 12], 0);
        out.reading.push({ ...start, can: it.can, text: it.list, glossary: pairsOf(it.pairs, "word", "translation"), questions: questionsOf(it, where, level, size.questions) });
      } else if (kind === "listening") {
        const lineList = listen(it, where);
        const said = lineList.map(({ text }) => text).join(" ");
        between(where, "words", count(said), size.lines);
        between(where, "dictation", it.dictation.length, [3, 3], 0);
        for (const sentence of it.dictation) if (!said.includes(sentence)) say(where, `not in the lines: ${sentence}`);
        if (/\d|&|%|€|£/.test(said)) say(where, "numbers or symbols in the lines");
        out.listening.push({ ...start, situation: it.situation, can: it.can, lines: lineList, glossary: pairsOf(it.pairs, "word", "translation"), questions: questionsOf(it, where, level, size.questions), dictation: it.dictation });
      } else out.writing.push(task(it, start, where, size.model));
    }
    out.units.push({ id: `${language}-u${ids[0]?.slice(4)}`, level, title, topics: parts(list ?? "", ","), lessons: ids });
  }
  for (const { kind, head: [name, topic], lines, at } of blocks(rows(`${level}.speaking.txt`))) {
    if (!topics[topic]) say(at, `topic ${topic}`);
    out.speaking.push(task(block(lines, kind), { id: number("s"), level, topic, title: name }, at, size.talk));
  }
  let exam;
  for (const line of rows(`${level}.exams.txt`)) {
    if (line.text.startsWith("# ")) out.exams.push((exam = { id: number("e"), level, title: line.text.slice(2).split(" | ")[0], minutes: Number(line.text.split(" | ")[1]), lines: [] }));
    else exam.lines.push(line);
  }
  for (const each of out.exams.filter((one) => one.lines)) {
    each.sections = blocks(each.lines).map(({ kind, head: [title, instructions], lines, at }) => {
      const it = block(lines, "exam");
      const start = { skill: kind, title, instructions };
      if (kind === "reading") { between(at, "words", count(it.list.join(" ")), size.text, 0.2); return { ...start, text: it.list, questions: questionsOf(it, at, level, size.questions) }; }
      if (kind === "listening") return { ...start, lines: listen(it, at), questions: questionsOf(it, at, level, [4, 4]) };
      if (kind === "grammar") { between(at, "exercises", it.exercises.length, [10, 10], 0); return { ...start, questions: it.exercises }; }
      between(at, "model", count(it.list.join(" ")), size.model);
      return { ...start, task: it.task, points: it.points, model: it.list.join("\n\n"), checklist: it.checks };
    });
    delete each.lines;
    if (each.sections.map(({ skill }) => skill).join() !== "reading,reading,listening,listening,grammar,writing") say(each.id, "sections");
  }
  cards(level, size.card);
}

function task(it, start, where, range) {
  between(where, "model", count(it.list.join(" ")), range);
  between(where, "points", it.points.length, [3, 4], 0);
  between(where, "useful", it.pairs.length, [4, 5], 0);
  between(where, "checklist", it.checks.length, [4, 5], 0);
  return { ...start, can: it.can, task: it.task, points: it.points, useful: pairsOf(it.pairs, "text", "translation"), model: it.list.join("\n\n"), checklist: it.checks };
}

// topic | n, v or w | forms | sentence with [the word] | Spanish sentence | Spanish word | key: value ; key: value
function cards(level, range) {
  for (const { text, at } of rows(`${level}.cards.txt`)) {
    const [topic, kind, forms, marked, spanish, word, extra = ""] = parts(text);
    const used = marked?.match(/\[(.+?)\]/)?.[1];
    if (!used || !word || !topics[topic] || !"nvw".includes(kind)) { say(at, "fields"); continue; }
    const sentence = marked.replace(/[[\]]/g, "");
    const more = Object.fromEntries(parts(extra, " ; ").filter(Boolean).map((each) => { const [, key, value] = each.match(/^(\w+): (.+)$/) ?? []; if (!key) say(at, `extra: ${each}`); return [key, value]; }));
    const list = (value) => value && parts(value, ",");
    for (const key of Object.keys(more)) if (!["with", "also", "note", "opposite", "oppositeAlso", "comparative", "perfectAlso", "gender"].includes(key)) say(at, `extra: ${key}`);
    const [one, ...others] = parts(forms, ",");
    const also = more.also && { also: list(more.also) };
    const content = {};
    if (kind === "n") {
      const [, article, singular] = one.match(/^(l'|\S+ )(.+)$/) ?? [];
      const plural = others[0] === "-" ? null : others[0];
      if (!singular || plural === undefined) say(at, "article singular, plural");
      if (used !== singular) say(at, `[${used}] is not ${singular}`);
      content.noun = { article: article?.trim(), singular, plural, ...(language !== "en" && { gender: more.gender ?? GENDER[article?.trim()] }), ...also };
      if (language === "en" && article !== "some " && (/^(?!uni|us[eu]|uti|eu|one)[aeiou]|^(hour|hono|heir|hones)/i.test(singular) !== (article === "an "))) say(at, `check: ${one}`);
    } else if (kind === "v") {
      const names = level === "A1" ? ["present"] : language === "de" ? ["past", "perfect"] : language === "en" ? ["perfect", "participle"] : ["perfect"];
      if (others.length !== names.length) say(at, `forms: infinitive, ${names}`);
      content.verb = { infinitive: one, ...(more.with && { with: more.with }), ...Object.fromEntries(names.map((name, i) => [name, others[i]])), ...(more.perfectAlso && { perfectAlso: list(more.perfectAlso) }), used, ...also };
    } else content.word = { base: one, ...(more.with && { with: more.with }), ...(more.comparative && { comparative: more.comparative }), ...(more.opposite && { opposite: more.opposite }), ...(more.oppositeAlso && { oppositeAlso: list(more.oppositeAlso) }), used, ...also };
    if (sentence.toLowerCase().split(/[^\p{L}'-]+/u).join(" ").split(used.toLowerCase()).length > 2) say(at, `twice: ${used}`);
    between(at, "words", count(sentence), range);
    if (!/[.!?…]$/.test(sentence) || !/[.!?…]$/.test(spanish)) say(at, "final mark");
    out.cards.push({ at, level, topic, sentence, ...content, translations: { es: { sentence: spanish, [Object.keys(content)[0]]: word, ...(more.note && { note: more.note }) } } });
  }
}

// Words and sentences repeated in this course, and sentences almost equal to those of any other course.
const nameOf = ({ noun, verb, word }) => (noun?.singular ?? (verb ? `verb ${verb.infinitive}` : `word ${word.base}`)).toLowerCase();
const names = new Map((oldCards?.cards ?? []).map((card) => [nameOf(card), card.id]));
const bag = (text) => new Set(text.toLowerCase().split(/[^\p{L}]+/u).filter((word) => word.length > 3));
const known = index.languages.flatMap(({ id }) => read(`content/${id}/cards.json`).cards.map((card) => ({ id: card.id, words: bag(card.translations.es.sentence) })));
for (const card of out.cards) {
  const name = nameOf(card);
  if (names.has(name)) say(card.at, `word already in ${names.get(name)}: ${name}`);
  names.set(name, card.at);
  const words = bag(card.translations.es.sentence);
  const twin = known.find((other) => { const same = [...words].filter((word) => other.words.has(word)).length; return same >= 3 && same / (words.size + other.words.size - same) >= 0.6; });
  if (twin) say(card.at, `sentence like ${twin.id}`);
  known.push({ id: card.at, words });
}
const first = Number(oldCards?.cards.at(-1).id.slice(3) ?? 0);
out.cards = out.cards.map(({ at, ...card }, i) => ({ id: `${language}-${String(first + i + 1).padStart(3, "0")}`, ...card }));
for (const level of levels) {
  const used = new Set(out.cards.filter((card) => card.level === level).map(({ topic }) => topic));
  const planned = out.units.filter((unit) => unit.level === level).flatMap((unit) => unit.topics);
  if (used.size && planned.length && [...used].sort().join() !== [...planned].sort().join()) say(level, `topics of the units (${[...planned].sort()}) and of the cards (${[...used].sort()})`);
}
const extra = (name) => (existsSync(`${folder}/${name}`) ? JSON.parse(readFileSync(`${folder}/${name}`, "utf8")) : null);
out.videos = (extra("videos.json")?.videos ?? []).map(({ id, ...video }) => ({ id: number("v"), ...video }));
const media = extra("media.json");

const total = (list) => levels.map((level) => list.filter((each) => each.level === level).length).join("+");
console.log(`${language} ${levels.join(", ")}: ${total(out.units)} units, ${total(out.cards)} cards, ${total(out.speaking)} topics to talk about, ${total(out.exams)} exams, ${total(out.videos)} videos`);
const shown = problems.filter((text) => text.startsWith(only));
console.log(shown.length ? shown.join("\n") : "No problems found.");
if (command !== "install") process.exit(shown.length ? 1 : 0);

// --- Writing: new elements go at the end of each list, so the rest of the file does not change. ---
const element = (item) => `    {\n${Object.entries(item).map(([key, value]) => `      ${J(key)}: ${Array.isArray(value) && value.length > 0 && !(typeof value[0] === "string" && J(value).length < 100) ? `[\n${value.map((each) => `        ${J(each)}`).join(",\n")}\n      ]` : J(value)}`).join(",\n")}\n    }`;
const line = (item) => `    ${J(item)}`;
function add(path, key, items, print, empty) {
  const text = files[path] ?? (committed(path) ?? empty).replaceAll("\r\n", "\n");
  const start = text.indexOf(`"${key}": [`);
  const end = text.indexOf("\n  ]", start);
  if (start < 0 || end < 0) throw new Error(`${path}: no list "${key}"`);
  const isEmpty = text.slice(start, end).trim().endsWith("[");
  files[path] = items.length === 0 ? text : `${text.slice(0, end)}${isEmpty ? "" : ","}\n${items.map(print).join(",\n")}${text.slice(end)}`;
}
const files = {};
const single = (key) => `{\n  "${key}": [\n  ]\n}\n`;
for (const [name, [file, key]] of Object.entries(FILES)) add(`${base}/es/${file}.json`, key, out[name], element, single(key));
add(`${base}/es/speaking.json`, "tasks", out.speaking, element, single("tasks"));
add(`${base}/es/exams.json`, "exams", out.exams, element, single("exams"));
add(`${base}/es/videos.json`, "videos", out.videos, element, single("videos"));
const plan = `${base}/es/plan.json`;
add(plan, "units", out.units, line, `{\n  "units": [\n  ],\n  "media": [\n  ],\n  "sources": [\n  ],\n  "note": ""\n}\n`);
if (media) {
  add(plan, "media", media.media, line);
  add(plan, "sources", (media.sources ?? []).filter(({ url }) => !files[plan].includes(url)), line);
  if (media.note) files[plan] = files[plan].replace(/"note": ".*"\n/, () => `"note": ${J(media.note)}\n`);
}
const { speechLocale, names: called } = info;
add(`${base}/cards.json`, "cards", out.cards, line, `{\n  "language": ${J(language)},\n  "speechLocale": ${J(speechLocale)},\n  "names": ${J(called)},\n  "topics": {\n${Object.entries(topics).map(([key, value]) => `    ${J(key)}: ${J(value)}`).join(",\n")}\n  },\n  "cards": [\n  ]\n}\n`);
mkdirSync(`${base}/es`, { recursive: true });
for (const [path, text] of Object.entries(files)) { JSON.parse(text); writeFileSync(path, text); }
console.log("Written. Now: levels in content/index.json, npm run build and npm run release.");
