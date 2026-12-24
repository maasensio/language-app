// Checks every content file, so a mistake is found before publishing.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const FOLDER = path.join(__dirname, "..", "content");
const read = (...parts) => JSON.parse(fs.readFileSync(path.join(FOLDER, ...parts), "utf8"));
const { languages } = read("index.json");

const filled = (value) => typeof value === "string" && value.trim() === value && value.length > 0;
const allFilled = (list) => Array.isArray(list) && list.length > 0 && list.every(filled);
const pairs = (list, a, b) => Array.isArray(list) && list.length > 0 && list.every((item) => filled(item[a]) && filled(item[b]));

function checkExercise(exercise, where) {
  const { type } = exercise;
  const ok = (value, what) => expect.soft(value, `${where}: ${what}`).toBeTruthy();
  ok(filled(exercise.why), "why");
  if (type === "choice") {
    ok(filled(exercise.question), "question");
    ok(allFilled(exercise.options) && exercise.options.length >= 2, "options");
    ok(new Set(exercise.options).size === exercise.options.length, "options must differ");
    ok(exercise.correct >= 0 && exercise.correct < exercise.options.length, "correct");
  } else if (type === "gap") {
    ok(exercise.text.split("___").length === 2, "one gap");
    ok(allFilled(exercise.answers), "answers");
  } else if (type === "order") {
    ok(filled(exercise.answer) && filled(exercise.translation), "answer and translation");
    const words = (text) => text.toLowerCase().replace(/[.,;:!?¿¡]/g, "").split(/\s+/).sort().join(" ");
    for (const other of exercise.also ?? []) ok(words(other) === words(exercise.answer), `same words in "${other}"`);
  } else if (type === "transform") {
    ok(filled(exercise.prompt) && filled(exercise.source) && allFilled(exercise.answers), "prompt, source and answers");
  } else if (type === "fix") {
    ok(filled(exercise.text) && allFilled(exercise.answers), "text and answers");
  } else ok(false, `unknown type ${type}`);
}

for (const { id, speechLocale, names, nativeName, articles, levels } of languages) {
  test.describe(id, () => {
    const lessons = (name) => read(id, "es", `${name}.json`);
    const common = (list, kind) => {
      for (const item of list) {
        expect.soft(item.id).toMatch(new RegExp(`^${id}-${kind}\\d{2}$`));
        expect.soft(levels, item.id).toContain(item.level);
        expect.soft(filled(item.title), `${item.id}: title`).toBe(true);
      }
      expect(new Set(list.map((item) => item.id)).size).toBe(list.length);
    };

    test("cards", () => {
      expect(speechLocale).toMatch(new RegExp(`^${id}-[A-Z]{2}$`));
      expect(names.es && nativeName).toBeTruthy();
      const { topics, cards } = read(id, "cards.json");
      for (const field of ["id"]) expect(new Set(cards.map((card) => card[field])).size).toBe(cards.length);
      expect(new Set(cards.map(({ noun, verb, word }) => noun?.singular ?? (verb ? `verb ${verb.infinitive}` : `word ${word.base}`))).size, "repeated words").toBe(cards.length);
      for (const card of cards) {
        const { noun, verb, word, translations: { es } } = card;
        expect.soft(card.id).toMatch(new RegExp(`^${id}-\\d{3,4}$`));
        expect.soft(levels, card.id).toContain(card.level);
        expect.soft(topics[card.topic]?.es, `${card.id}: topic`).toBeTruthy();
        expect.soft(card.sentence, card.id).toMatch(/[.!?…]$/);
        expect.soft(es.sentence, card.id).toMatch(/[.!?…]$/);
        if (verb) {
          expect.soft(allFilled([verb.infinitive, verb.used, es.verb, ...(card.level === "A1" ? [verb.present] : [verb.perfect]), ...(id === "de" && card.level !== "A1" ? [verb.past] : []), ...(id === "en" && card.level !== "A1" ? [verb.participle] : [])]), `${card.id}: verb`).toBe(true);
          expect.soft(card.sentence.match(new RegExp(`(?<!\\p{L})${verb.used}(?!\\p{L})`, "gu")), `${card.id}: used once`).toHaveLength(1);
          if (id === "de") expect.soft(verb.infinitive.startsWith("sich "), `${card.id}: reflexive`).toBe(/ sich( |$)/.test(verb.perfect ?? verb.present));
          continue;
        }
        if (word) {
          expect.soft(allFilled([word.base, word.used, es.word, ...(word.also ?? [])]), `${card.id}: word`).toBe(true);
          expect.soft(card.sentence.match(new RegExp(`(?<!\\p{L})${word.used}(?!\\p{L})`, "giu")), `${card.id}: used once`).toHaveLength(1);
          continue;
        }
        expect.soft(filled(noun.singular) && filled(es.noun), `${card.id}: noun`).toBe(true);
        expect.soft(noun.plural === null || filled(noun.plural), `${card.id}: plural`).toBe(true);
        expect.soft((noun.also ?? []).every((word) => filled(word) && word !== noun.singular), `${card.id}: also`).toBe(true);
        expect.soft(articles, card.id).toContain(noun.article);
        if (id === "en") {
          // No gender in English. What is not counted has "some" and no plural.
          expect.soft(noun.gender, card.id).toBeUndefined();
          expect.soft(noun.article === "some", `${card.id}: some`).toBe(noun.plural === null);
        } else expect.soft(["m", "f", "n"], card.id).toContain(noun.gender);
      }
      if (id === "de") {
        const gender = { der: "m", die: "f", das: "n" };
        for (const { id: card, noun } of cards.filter((each) => each.noun)) expect.soft(gender[noun.article], card).toBe(noun.gender);
      }
    });

    test("grammar", () => {
      const { topics } = lessons("grammar");
      common(topics, "g");
      for (const topic of topics) {
        expect.soft(topic.can).toMatch(/^Puedo /);
        expect.soft(allFilled(topic.explanation) && pairs(topic.examples, "text", "translation"), topic.id).toBe(true);
        expect.soft(topic.exercises.length, topic.id).toBeGreaterThanOrEqual(6);
        for (const row of topic.table?.rows ?? []) expect.soft(row.length, `${topic.id}: table`).toBe(topic.table.head.length);
        topic.exercises.forEach((exercise, index) => checkExercise(exercise, `${topic.id}:${index}`));
      }
    });

    test("reading, listening, writing and speaking", () => {
      const { topics } = read(id, "cards.json");
      const { texts } = lessons("reading");
      const { audios } = lessons("listening");
      const written = lessons("writing").tasks;
      const spoken = lessons("speaking").tasks;
      const tasks = [...written, ...spoken];
      common(texts, "r");
      common(audios, "l");
      common(written, "w");
      common(spoken, "s");
      for (const lesson of [...texts, ...audios, ...tasks]) {
        expect.soft(lesson.can, lesson.id).toMatch(/^Puedo /);
        expect.soft(topics[lesson.topic]?.es, `${lesson.id}: topic`).toBeTruthy();
      }
      for (const text of texts) {
        expect.soft(allFilled(text.text) && pairs(text.glossary, "word", "translation"), text.id).toBe(true);
        text.questions.forEach((exercise, index) => checkExercise(exercise, `${text.id}:${index}`));
      }
      for (const audio of audios) {
        expect.soft(filled(audio.situation) && pairs(audio.glossary, "word", "translation"), audio.id).toBe(true);
        const said = audio.lines.map(({ text }) => text).join(" ");
        for (const sentence of audio.dictation) expect.soft(said, audio.id).toContain(sentence);
        expect.soft(new Set(audio.lines.map(({ speaker }) => speaker)).size, `${audio.id}: speakers`).toBeLessThanOrEqual(2);
        audio.questions.forEach((exercise, index) => checkExercise(exercise, `${audio.id}:${index}`));
      }
      for (const task of tasks) {
        expect.soft(filled(task.task) && filled(task.model) && allFilled(task.points) && allFilled(task.checklist), task.id).toBe(true);
        expect.soft(pairs(task.useful, "text", "translation"), task.id).toBe(true);
      }
    });

    test("exams and videos", () => {
      const { exams } = lessons("exams");
      common(exams, "e");
      for (const exam of exams) {
        expect(exam.minutes).toBeGreaterThan(0);
        exam.sections.forEach((section, index) => {
          const where = `${exam.id}:${index}`;
          expect.soft(filled(section.title) && filled(section.instructions), where).toBe(true);
          if (section.skill === "reading") expect.soft(allFilled(section.text), where).toBe(true);
          if (section.skill === "listening") expect.soft(section.lines?.length, where).toBeGreaterThan(0);
          if (section.skill === "writing") {
            expect.soft(filled(section.task) && filled(section.model) && allFilled(section.points) && allFilled(section.checklist), where).toBe(true);
          } else section.questions.forEach((exercise, number) => checkExercise(exercise, `${where}:${number}`));
        });
      }
      const { videos } = lessons("videos");
      for (const video of videos) {
        expect.soft(video.id).toMatch(new RegExp(`^${id}-v\\d{2}$`));
        expect.soft(video.youtube, video.id).toMatch(/^[\w-]{11}$/);
        expect.soft(video.channelUrl, video.id).toMatch(/^https:\/\/www\.youtube\.com\/[@\w./-]+$/);
        expect.soft(["title", "channel", "about", "kind", "level"].every((field) => filled(video[field])), video.id).toBe(true);
        expect.soft([video.before, video.during, video.after].every(allFilled), video.id).toBe(true);
      }
    });
  });
}

test("the offline list is up to date (npm run build)", async () => {
  const { buildWorker } = await import("../tools/build.mjs");
  const text = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8").replaceAll("\r\n", "\n");
  expect(text("sw.js")).toBe(buildWorker());
});

test("the study plan of each language uses every lesson and topic once, in its level", () => {
  const { languages: all } = require("../content/index.json");
  for (const { id, levels } of all) {
    const read = (name) => require(`../content/${id}/${name}.json`);
    const { units, sources, note, media } = read("es/plan");
    const lessons = [...read("es/grammar").topics, ...read("es/reading").texts, ...read("es/listening").audios, ...read("es/writing").tasks];
    expect(units.flatMap((unit) => unit.lessons).sort(), id).toEqual(lessons.map((lesson) => lesson.id).sort());
    expect(new Set(units.map((unit) => unit.id)).size, id).toBe(units.length);
    for (const unit of units) {
      expect(unit.lessons[0], unit.id).toMatch(/-g\d+$/); // The new structure first, then using it.
      for (const lesson of unit.lessons) expect(lessons.find((each) => each.id === lesson).level, lesson).toBe(unit.level);
    }
    for (const level of levels) {
      const topics = new Set(read("cards").cards.filter((card) => card.level === level).map(({ topic }) => topic));
      expect(units.filter((unit) => unit.level === level).flatMap((unit) => unit.topics).sort(), `${id} ${level}`).toEqual([...topics].sort());
    }
    for (const level of levels) expect(media.some((each) => each.level === level), `media of ${id} ${level}`).toBe(true);
    for (const { level, title, by, kind, use, url, start } of media) {
      expect.soft(levels.includes(level) && Boolean(title && by && kind) && use.length > 20, title).toBe(true);
      for (const address of [url, start?.url].filter(Boolean)) expect.soft(address).toMatch(/^https:\/\//);
    }
    expect(note.length).toBeGreaterThan(20);
    for (const { url } of sources) expect(url).toMatch(/^https:\/\//);
  }
});
