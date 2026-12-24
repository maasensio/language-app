// Checks every content file, so a mistake in one card is found before publishing.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const FOLDER = path.join(__dirname, "..", "content");
const ARTICLES = { de: ["der", "die", "das"] };

for (const file of fs.readdirSync(FOLDER)) {
  test(`${file} is complete and consistent`, () => {
    const content = JSON.parse(fs.readFileSync(path.join(FOLDER, file), "utf8"));
    const { language, speechLocale, names, topics, cards } = content;

    expect(file).toBe(`${language}.json`);
    expect(speechLocale).toMatch(new RegExp(`^${language}-[A-Z]{2}$`));
    expect(names.es).toBeTruthy();
    expect(cards.length).toBeGreaterThan(0);

    const ids = cards.map((card) => card.id);
    expect(new Set(ids).size, "ids must be unique").toBe(ids.length);

    for (const { id, topic, sentence, noun, translations } of cards) {
      expect.soft(id).toMatch(new RegExp(`^${language}-\\d{3}$`));
      expect.soft(topics[topic]?.es, `${id}: topic name`).toBeTruthy();
      expect.soft(sentence, `${id}: sentence`).toMatch(/[.!?]$/);
      expect.soft(noun.singular, `${id}: noun`).toBeTruthy();
      expect.soft(noun.plural, `${id}: plural`).toBeTruthy();
      expect.soft(translations.es.sentence, `${id}: translation`).toMatch(/[.!?]$/);
      expect.soft(translations.es.noun, `${id}: noun translation`).toBeTruthy();
      if (ARTICLES[language]) expect.soft(ARTICLES[language], id).toContain(noun.article);
    }
  });
}
