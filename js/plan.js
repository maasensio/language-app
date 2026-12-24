// The guided course: units in order, each with words, lessons and a final check. It only calculates.
import { PASS } from "./session.js";

const KINDS = { g: "grammar", r: "reading", l: "listening", w: "writing" };
const MINUTES = { words: 0.6, grammar: 6, listening: 6, reading: 6, writing: 10, test: 5 };

export const kindOf = (id) => KINDS[id.split("-")[1][0]];
export const wordsOf = (course, unit) =>
  course.cards.filter(({ level, topic }) => level === unit.level && unit.topics.includes(topic));

// A step is done with a good result, or after two attempts: nobody gets stuck.
const isDone = (result) => result?.best >= PASS || result?.times >= 2;

export function stepsOf(course, progress, unit) {
  const cards = wordsOf(course, unit);
  const seen = cards.filter(({ id }) => progress.cards[id]).length;
  return [
    { kind: "words", id: unit.id, seen, total: cards.length, done: seen === cards.length },
    ...unit.lessons.map((id) => ({ kind: kindOf(id), id, done: isDone(progress.results[id]) })),
    { kind: "test", id: unit.id, done: isDone(progress.results[unit.id]) },
  ];
}

export const unitDone = (course, progress, unit) => stepsOf(course, progress, unit).every(({ done }) => done);
export const unitMinutes = (course, progress, unit) => Math.round(
  stepsOf(course, progress, unit).reduce((sum, { kind, total }) => sum + (kind === "words" ? total * MINUTES.words : MINUTES[kind]), 0) / 5) * 5;

// The step to do now: lessons first, because words are learned a few each day; the check is the last one.
export function nextStep(steps) {
  const pending = steps.filter(({ done }) => !done);
  return pending.find(({ kind }) => kind !== "words" && kind !== "test") ?? pending[0];
}

// What comes next in the plan of a level: the unit, its step, the activity for today and its words.
// Null when the plan is finished.
export function nextInPlan(course, progress, level) {
  const pending = course.plan.filter((each) => each.level === level && !unitDone(course, progress, each));
  if (pending.length === 0) return null;
  const [unit] = pending;
  const step = nextStep(stepsOf(course, progress, unit));
  // While only words are left, the daily session goes on with the lessons of the following units.
  const activity = step.kind !== "words" ? step : pending.slice(1)
    .flatMap((each) => stepsOf(course, progress, each))
    .find(({ kind, done }) => kind !== "words" && kind !== "test" && !done);
  return {
    unit, step,
    activity: activity ? { kind: activity.kind, id: activity.id } : null,
    words: wordsOf(course, unit).map(({ id }) => id),
  };
}
