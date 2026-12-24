// Decides which cards to study each day. It only calculates: it does not touch
// the page or the saved data, so it is easy to test.
//
// Progress is an object with one record per card already seen:
//   { "de-001": { step: 0, due: "2027-01-31", started: "2027-01-30" } }
// "step" is a position in INTERVALS, or -1 if the last answer was wrong.
// Days are text in local time, so a new day starts at midnight for the learner.

export const INTERVALS = [1, 3, 7, 14, 30, 60, 120];
export const NEW_CARDS_PER_DAY = 5;

export function toDay(date) {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Midday avoids mistakes on the days when the clocks change.
function toDate(day, extraDays = 0) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date + extraDays, 12);
}

export function addDays(day, days) {
  return toDay(toDate(day, days));
}

export function daysBetween(from, to) {
  return Math.round((toDate(to) - toDate(from)) / 86400000);
}

function nextStep(record, answer) {
  const step = record?.step ?? -1;
  if (answer === "wrong") return -1;
  if (answer === "unsure") return Math.max(step, 0);
  return Math.min(step + 1, INTERVALS.length - 1);
}

// Days until the card comes back. 0 means again today.
export function daysUntilNext(record, answer) {
  return INTERVALS[nextStep(record, answer)] ?? 0;
}

export function review(record, answer, today) {
  return {
    step: nextStep(record, answer),
    due: addDays(today, daysUntilNext(record, answer)),
    started: record?.started ?? today,
  };
}

// 0 for the chosen level, then the ones above it, and last the ones below. The nearest go first.
export function levelRank(own, chosen) {
  const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const distance = LEVELS.indexOf(own) - LEVELS.indexOf(chosen);
  return distance >= 0 ? distance : LEVELS.length - distance;
}

// Cards for today: first the reviews, the oldest ones first, then the new cards.
// New cards go in this order: the ones in "first" (the unit of the plan), the chosen level, the next ones, the previous ones.
export function buildSession(cards, progress, today, level, first = [], limit = NEW_CARDS_PER_DAY) {
  const rank = (card) => (first.includes(card.id) ? 0 : 1 + levelRank(card.level, level));
  const reviews = cards
    .filter(({ id }) => progress[id]?.due <= today)
    .sort((a, b) => progress[a.id].due.localeCompare(progress[b.id].due));
  const startedToday = Object.values(progress).filter(({ started }) => started === today).length;
  const newCards = cards
    .filter(({ id }) => !progress[id])
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, Math.max(0, limit - startedToday));
  return [...reviews, ...newCards];
}

// Day of the next session, once today's is finished.
export function nextSessionDay(cards, progress, today) {
  if (cards.some(({ id }) => !progress[id])) return addDays(today, 1);
  return cards.map(({ id }) => progress[id].due).sort()[0];
}
