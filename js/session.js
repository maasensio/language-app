// Decides what goes in the guided session of each day. It only calculates.
import { pendingMistakes } from "./content.js";
import { NEW_CARDS_PER_DAY, buildSession, levelRank } from "./schedule.js";

// How much to do each day, chosen in the settings. More new sentences bring more reviews later.
export const PACES = {
  calm: { fresh: NEW_CARDS_PER_DAY, reviews: 12 },
  steady: { fresh: 10, reviews: 24 },
  intense: { fresh: 15, reviews: 36 },
};
export const paceOf = (name) => PACES[name] ?? PACES.calm;
export const MAX_MISTAKES = 3;
export const PASS = 0.8; // From this score on, an activity counts as learned.

// Kinds of activity and the part of the course they come from, in order of preference.
export const ACTIVITIES = ["grammar", "listening", "reading", "writing"];

const MINUTES = { review: 0.35, fresh: 0.6, mistake: 0.4, grammar: 4, listening: 4, reading: 5, writing: 6, test: 4 };

// How to show a card: "meet", "flip" or "write". Known cards alternate recognising the whole sentence and writing the word.
export function cardMode(card, record) {
  // Beginners see each sentence before being asked about it.
  if (!record && card.level?.startsWith("A")) return "meet";
  return record?.step >= 1 && record.step % 2 === 1 && clozeOf(card) ? "write" : "flip";
}

// What a card teaches: a noun, or a verb or another word with the form it has in the sentence.
export const wordOf = ({ noun, verb, word }) => (noun ? noun.singular : (verb ?? word).used);

// The sentence with a gap instead of the word, or null if a noun appears in another form.
export function clozeOf(card) {
  return withGap(card.sentence, wordOf(card));
}

// Null if the word is not there in that form.
export function withGap(sentence, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Without "(?<!": iPhones before iOS 16.4 do not understand it.
  const match = sentence.match(new RegExp(`(^|[^\\p{L}])${escaped}(?!\\p{L})`, "iu"));
  if (!match) return null;
  return `${sentence.slice(0, match.index)}${match[1]}___${sentence.slice(match.index + match[0].length)}`;
}

// Next lesson of one kind: first the chosen level, first the ones not learned, first the oldest.
export function nextLesson(lessons, results, level) {
  const rank = ({ id, level: own }) => [
    results[id]?.best >= PASS ? 1 : 0,
    levelRank(own, level),
    results[id]?.day ?? "",
  ];
  return [...lessons].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
  })[0];
}

// The kind practised the longest ago, so that all skills get their turn.
export function pickActivity(course, results, level) {
  const lastDay = (kind) => course[kind].map(({ id }) => results[id]?.day ?? "").sort().at(-1) ?? "";
  const kind = ACTIVITIES.filter((name) => course[name].length > 0)
    .sort((a, b) => lastDay(a).localeCompare(lastDay(b)))[0];
  return kind ? { kind, id: nextLesson(course[kind], results, level).id } : null;
}

// "guide" comes from nextInPlan() when the learner follows the study plan.
export function planToday(course, progress, level, today, guide = null, pace = "calm") {
  const most = paceOf(pace);
  const cards = buildSession(course.cards, progress.cards, today, level, guide?.words, most.fresh);
  const due = cards.filter(({ id }) => progress.cards[id]);
  const saved = progress.today?.day === today ? progress.today : null;
  // Leaving the session and coming back does not start the reviews of the day again.
  const reviews = due.slice(0, Math.max(0, most.reviews - (saved?.reviewed ?? 0)));
  const lesson = saved?.activity && course[saved.activity.kind]?.find(({ id }) => id === saved.activity.id);
  // An activity that was not finished gives way to the next step of the plan, or to another one if the level changes.
  const keep = lesson && (saved.activityDone || (!guide?.activity && lesson.level === level));
  const activity = keep ? saved.activity : guide?.activity ?? pickActivity(course, progress.results, level);
  const activityDone = Boolean(keep && saved.activityDone);
  const plan = {
    reviews,
    moreReviews: due.length - reviews.length,
    // Mistakes from earlier days: repeating them at once would only test short-term memory.
    mistakes: pendingMistakes(course, progress.mistakes).filter((key) => progress.mistakes[key] < today).slice(0, MAX_MISTAKES),
    fresh: cards.filter(({ id }) => !progress.cards[id]),
    activity,
    activityDone,
    finished: Boolean(saved?.finished),
  };
  plan.minutes = Math.max(1, Math.round(
    plan.reviews.length * MINUTES.review + plan.mistakes.length * MINUTES.mistake +
    plan.fresh.length * MINUTES.fresh + (activity && !activityDone ? MINUTES[activity.kind] : 0),
  ));
  return plan;
}
