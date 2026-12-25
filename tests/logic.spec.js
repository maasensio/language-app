// Checks the parts that only calculate: correction and the daily session.
const { test, expect } = require("@playwright/test");

const course = {
  cards: Array.from({ length: 30 }, (_, index) => ({ id: `de-${index}`, level: index < 15 ? "B1" : "B2" })),
  grammar: [{ id: "g1", level: "B1", exercises: [{}, {}] }, { id: "g2", level: "B2", exercises: [] }],
  listening: [{ id: "l1", level: "B1" }],
  reading: [],
  writing: [{ id: "w1", level: "B1" }],
  exams: [],
};
const DAY = "2027-01-30";
const progress = (changes) => ({ cards: {}, results: {}, mistakes: {}, today: null, ...changes });

test("accepts other spellings, capitals and punctuation in German", async () => {
  const { checkText } = await import("../js/check.js");
  const ok = (text, answer) => checkText(text, [answer], "de").ok;
  expect(ok("ich fahre ueber die strasse", "Ich fahre über die Straße.")).toBe(true);
  expect(ok("Sie sagt „ja“ ", "Sie sagt: „Ja.“")).toBe(true);
  expect(ok("Mutter", "Mütter")).toBe(false);
  expect(ok("", "Haus")).toBe(false);
  expect(checkText("ich sehe das haus", ["Ich sehe das Haus."], "de").notes[0]).toContain("mayúscula");
  expect(checkText("Ich sehe das Haus", ["Ich sehe das Haus."], "de").notes).toEqual([]);
});

test("forgives accents in other languages with a note, unless they are the point", async () => {
  const { checkText } = await import("../js/check.js");
  const forgiven = checkText("l'ete arrive", ["L’été arrive."], "fr");
  expect(forgiven.ok).toBe(true);
  expect(forgiven.notes[0]).toContain("été");
  expect(checkText("si", ["sì"], "it", true).ok).toBe(false);
  expect(checkText("ma soeur", ["ma sœur"], "fr").ok).toBe(true);
  expect(checkText("oras", ["oraș"], "ro").ok).toBe(true);
  expect(checkText("oraş", ["oraș"], "ro", true)).toMatchObject({ ok: true, notes: [] });
});

test("in English, short and long forms and both spellings are the same answer", async () => {
  const { checkText } = await import("../js/check.js");
  const right = [["I do not like it", "I don't like it."], ["He has got a dog", "He's got a dog."], ["he is late", "He's late."],
    ["I would like a coffee", "I'd like a coffee."], ["He cannot swim", "He can't swim."], ["Let us go", "Let's go!"], ["doesn´t", "doesn't"]];
  for (const [typed, answer] of right) expect.soft(checkText(typed, [answer], "en"), typed).toMatchObject({ ok: true, notes: [] });
  expect(checkText("I dont like it", ["I don't like it."], "en")).toMatchObject({ ok: true, notes: ["Fíjate en los signos: se escribe *don't*."] });
  expect(checkText("my favorite color", ["My favourite colour."], "en").ok).toBe(true);
  // These are other words, or change the meaning.
  for (const [typed, answer] of [["Its raining", "It's raining."], ["my sisters phone", "My sister's phone."], ["Anna is book", "Anna's book"],
    ["She do not work here", "She doesn't work here."], ["for", "four"]]) expect.soft(checkText(typed, [answer], "en").ok, typed).toBe(false);
});

test("shows which words are wrong, compared with the closest answer", async () => {
  const { checkText } = await import("../js/check.js");
  const result = checkText("Ich warte für den Bus", ["Auf den Bus warte ich.", "Ich warte auf den Bus."], "de");
  expect(result.answer).toBe("Ich warte auf den Bus.");
  expect(result.typed.filter(({ ok }) => !ok).map(({ word }) => word)).toEqual(["für"]);
  expect(result.expected.filter(({ ok }) => !ok).map(({ word }) => word)).toEqual(["auf"]);
  expect(checkText("Hauss", ["Haus"], "de").close).toBe(true);
  expect(checkText("", ["a"], "fr").close, "nothing written").toBe(false);
});

test("the daily session mixes reviews, mistakes, new cards and one activity", async () => {
  const { planToday } = await import("../js/session.js");
  const cards = Object.fromEntries(course.cards.slice(0, 15).map(({ id }) => [id, { step: 1, due: DAY, started: "2027-01-01" }]));
  const plan = planToday(course, progress({ cards, mistakes: { "gone:0": "2027-01-01", "g1:7": "2027-01-01", "g1:0": "2027-01-29", "g1:1": DAY } }), "B2", DAY);
  expect(plan.reviews.length).toBe(12);
  expect(plan.moreReviews).toBe(3);
  expect(plan.mistakes).toEqual(["g1:0"]);
  expect(plan.fresh.map(({ level }) => level)).toEqual(["B2", "B2", "B2", "B2", "B2"]);
  expect(plan.activity).toEqual({ kind: "grammar", id: "g2" });
  const faster = planToday(course, progress({ cards }), "B2", DAY, null, "steady");
  expect([faster.reviews.length, faster.moreReviews, faster.fresh.length]).toEqual([15, 0, 10]);
  expect(planToday(course, progress({ cards }), "B2", DAY, null, "unknown").fresh).toHaveLength(5);
  // Coming back after ten reviews leaves two of the twelve.
  const resumed = planToday(course, progress({ cards, today: { day: DAY, reviewed: 10 } }), "B2", DAY);
  expect([resumed.reviews.length, resumed.moreReviews]).toEqual([2, 13]);
});

test("the activity changes of skill, and stays the same during the day", async () => {
  const { planToday } = await import("../js/session.js");
  const result = (best, day) => ({ best, last: best, day, times: 1 });
  expect(planToday(course, progress({ results: { g1: result(1, DAY) } }), "B1", DAY).activity.kind).toBe("listening");
  const results = { g1: result(1, "2027-01-28"), l1: result(1, "2027-01-29"), w1: result(1, "2027-01-29") };
  expect(planToday(course, progress({ results }), "B1", DAY).activity).toEqual({ kind: "grammar", id: "g2" });
  const activity = { kind: "writing", id: "w1" };
  expect(planToday(course, progress({ today: { day: DAY, activity } }), "B1", DAY).activity).toEqual(activity);
  expect(planToday(course, progress({ today: { day: DAY, activity } }), "B2", DAY).activity, "another level").not.toEqual(activity);
  const removed = { kind: "writing", id: "gone" };
  expect(planToday(course, progress({ today: { day: DAY, activity: removed } }), "B1", DAY).activity.kind).toBe("grammar");
});

test("only asks to write a word that appears in the sentence", async () => {
  const { cardMode, clozeOf } = await import("../js/session.js");
  const card = (sentence, singular) => ({ sentence, noun: { singular } });
  expect(clozeOf(card("Das Haus ist alt.", "Haus"))).toBe("Das ___ ist alt.");
  expect(clozeOf(card("Die Haustür ist zu.", "Haus"))).toBeNull();
  expect(cardMode(card("Das Haus ist alt.", "Haus"), { step: 1 })).toBe("write");
  expect(cardMode(card("Das Haus ist alt.", "Haus"), { step: 0 })).toBe("flip");
  expect(cardMode({ ...card("Das Haus ist alt.", "Haus"), level: "A1" }, undefined)).toBe("meet");
  expect(cardMode({ ...card("Das Haus ist alt.", "Haus"), level: "B1" }, undefined)).toBe("flip");
  expect(cardMode(card("Die Häuser sind alt.", "Haus"), { step: 1 })).toBe("flip");
});

test("the corrector accepts every stored answer and rejects the sentence with the mistake", async () => {
  const { answersOf, grade } = await import("../js/check.js");
  const { languages } = require("../content/index.json");
  for (const { id } of languages) {
    const read = (name) => require(`../content/${id}/es/${name}.json`);
    const exercises = [
      ...read("grammar").topics.flatMap((topic) => topic.exercises.map((exercise) => [topic.id, exercise])),
      ...read("reading").texts.flatMap((text) => text.questions.map((exercise) => [text.id, exercise])),
      ...read("listening").audios.flatMap((audio) => audio.questions.map((exercise) => [audio.id, exercise])),
      ...read("exams").exams.flatMap((exam) => exam.sections.flatMap(({ questions = [] }) => questions.map((exercise) => [exam.id, exercise]))),
    ];
    for (const [where, exercise] of exercises) {
      if (exercise.type === "choice") continue;
      const label = `${where}: ${exercise.text ?? exercise.source ?? exercise.answer}`;
      for (const answer of answersOf(exercise)) {
        const result = grade(exercise, answer, id);
        expect.soft(result.ok, label).toBe(true);
        expect.soft(result.notes, label).toEqual([]);
      }
      // Otherwise the learner could send the mistake back and be told it is right.
      if (exercise.type === "fix") expect.soft(grade(exercise, exercise.text, id).ok, `${label} (mistake not seen)`).toBe(false);
      if (exercise.type === "transform") expect.soft(grade(exercise, exercise.source, id).ok, `${label} (nothing to change)`).toBe(false);
    }
  }
});

// Hidden windows of the installed Edge cause failed Windows sign-ins and can lock the account.
test("tests and tools never open the installed Edge", () => {
  const { readFileSync, readdirSync } = require("node:fs");
  const files = ["playwright.config.js", ...readdirSync("tools").map((name) => `tools/${name}`), ...readdirSync("tests").map((name) => `tests/${name}`)];
  for (const file of files.filter((name) => /\.m?js$/.test(name))) {
    expect.soft(readFileSync(file, "utf8"), file).not.toMatch(/channel["']?\s*:/);
  }
});

test("the plan holds the check until its words are started, and goes on meanwhile", async () => {
  const { nextInPlan } = await import("../js/plan.js");
  const { planToday } = await import("../js/session.js");
  const card = (id, topic) => ({ id, topic, level: "A1" });
  const small = {
    cards: [card("fr-001", "food"), card("fr-002", "home")], writing: [], listening: [], reading: [],
    grammar: [{ id: "fr-g01", level: "A1", exercises: [] }, { id: "fr-g02", level: "A1", exercises: [] }],
    test: [{ id: "fr-u01", level: "A1" }, { id: "fr-u02", level: "A1" }],
    plan: [{ id: "fr-u01", level: "A1", topics: ["food"], lessons: ["fr-g01"] }, { id: "fr-u02", level: "A1", topics: ["home"], lessons: ["fr-g02"] }],
  };
  const good = { best: 1, times: 1 };
  const progress = (cards, results, today = null) => ({ cards, results, mistakes: {}, today });
  const next = (...data) => nextInPlan(small, progress(...data), "A1");
  expect(next({}, {}).activity.id).toBe("fr-g01");
  expect(next({}, { "fr-g01": good })).toMatchObject({ unit: { id: "fr-u01" }, step: { kind: "words" }, activity: { id: "fr-g02" } });
  const started = { "fr-001": { step: 0, due: "2030-01-01" } };
  expect(next(started, { "fr-g01": good }).activity).toEqual({ kind: "test", id: "fr-u01" });
  expect(next(started, { "fr-g01": good, "fr-u01": { best: 0.2, times: 2 } }).unit.id).toBe("fr-u02");
  const all = { "fr-g01": good, "fr-g02": good, "fr-u01": good, "fr-u02": good };
  expect(next({ ...started, "fr-002": started["fr-001"] }, all)).toBeNull();
  // An activity left without finishing gives way to the plan; a finished one stays.
  const saved = (activityDone) => progress({}, {}, { day: "2027-01-30", activity: { kind: "grammar", id: "fr-g02" }, activityDone });
  const planned = (activityDone) => planToday(small, saved(activityDone), "A1", "2027-01-30", nextInPlan(small, saved(activityDone), "A1")).activity.id;
  expect(planned(false)).toBe("fr-g01");
  expect(planned(true)).toBe("fr-g02");
});

test("after the chosen level come the next ones, and then the nearest ones below", async () => {
  const { levelRank } = await import("../js/schedule.js");
  const from = (chosen) => ["B2", "A1", "B1", "A2"].sort((a, b) => levelRank(a, chosen) - levelRank(b, chosen)).join(" ");
  expect(from("A1")).toBe("A1 A2 B1 B2");
  expect(from("A2")).toBe("A2 B1 B2 A1");
  expect(from("B2")).toBe("B2 B1 A2 A1");
});

test("questions are in Spanish for beginners and in German from B1 on", async () => {
  const { reading, listening, exams } = Object.fromEntries(["reading", "listening", "exams"].map((name) => [name, require(`../content/de/es/${name}.json`)]));
  const spanish = (question) => /¿/.test(question);
  for (const { id, level, questions } of [...reading.texts, ...listening.audios]) {
    for (const { question } of questions) if (question) expect.soft(spanish(question), id).toBe(level < "B1");
  }
  expect(exams.exams.length).toBeGreaterThan(2);
});

test("days in a row: any language counts, today is not lost until midnight and a missed day can be recovered", async () => {
  const { bestStreak, joinDays, missedDay, streak, weekOf } = await import("../js/days.js");
  const history = (days, recovered = {}, others = []) => joinDays({ de: { days, recovered }, it: { days: others, recovered: {} } });
  const DAY_30 = "2027-01-30";
  expect(joinDays({ de: { days: [DAY_30], recovered: {} }, it: { days: [DAY_30], recovered: {} } }).practised).toEqual({ [DAY_30]: ["de", "it"] });
  expect(streak(history(["2027-01-28"], {}, ["2027-01-29"]), DAY_30), "not practised yet today").toBe(2);
  expect(streak(history(["2027-01-28"]), DAY_30)).toBe(0);
  const gap = history(["2027-01-27", "2027-01-28", DAY_30]);
  expect([streak(gap, DAY_30), bestStreak(gap), missedDay(gap, DAY_30)]).toEqual([1, 2, "2027-01-29"]);
  const healed = history(["2027-01-27", "2027-01-28", DAY_30], { "2027-01-29": DAY_30 });
  expect([streak(healed, DAY_30), bestStreak(healed), missedDay(healed, DAY_30)]).toEqual([4, 4, null]);
  expect(missedDay(history(["2027-01-27", DAY_30]), DAY_30), "two days missed").toBeNull();
  expect(missedDay(history([]), DAY_30)).toBeNull();
  expect(bestStreak(history(["2026-12-31", "2027-01-01"]))).toBe(2);
  expect([weekOf(DAY_30)[0], weekOf("2027-01-31")[6]]).toEqual(["2027-01-25", "2027-01-31"]);
});

test("American spelling is right in English, and other words are still different", async () => {
  const { checkText } = await import("../js/check.js");
  const ok = (typed, answer) => checkText(typed, [answer], "en").ok;
  for (const [typed, answer] of [["rumor", "rumour"], ["apologized", "apologised"], ["memorizing", "memorising"], ["analyze", "analyse"], ["quarreling", "quarrelling"], ["fiber", "fibre"], ["organization", "organisation"]]) expect(ok(typed, answer), typed).toBe(true);
  for (const [typed, answer] of [["for", "four"], ["filed", "filled"], ["wise", "wish"]]) expect(ok(typed, answer), typed).toBe(false);
});
