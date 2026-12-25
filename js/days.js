// The days with practice, in any language, and how many come in a row. It only calculates.
import { addDays, daysBetween } from "./schedule.js";

const CAN_RECOVER = 7; // How far back a missed day can be, in days.

// Joins the progress of every language: { practised: { "2027-01-30": ["de", "it"] }, recovered: { missed: extra } }
export function joinDays(progressOf) {
  const practised = {};
  const recovered = {};
  for (const [language, { days, recovered: own }] of Object.entries(progressOf)) {
    for (const day of days) (practised[day] ??= []).push(language);
    Object.assign(recovered, own);
  }
  return { practised, recovered };
}

const counts = ({ practised, recovered }) => (day) => Boolean(practised[day] || recovered[day]);

// Days in a row up to today. Until midnight, a day without practice yet does not break it.
export function streak(history, today) {
  const counted = counts(history);
  let day = counted(today) ? today : addDays(today, -1);
  let length = 0;
  for (; counted(day); day = addDays(day, -1)) length += 1;
  return length;
}

export function bestStreak({ practised, recovered }) {
  let [best, length, before] = [0, 0, null];
  for (const day of [...new Set([...Object.keys(practised), ...Object.keys(recovered)])].sort()) {
    length = before && daysBetween(before, day) === 1 ? length + 1 : 1;
    best = Math.max(best, length);
    before = day;
  }
  return best;
}

// The missed day that an extra session today can recover, or null. Only a single day between two with
// practice, from the last week, and one extra session a day: it forgives, it does not ask for more and more.
export function missedDay(history, today) {
  const counted = counts(history);
  if (Object.values(history.recovered).includes(today)) return null;
  for (let back = 1; back <= CAN_RECOVER; back += 1) {
    const day = addDays(today, -back);
    if (!counted(day)) return counted(addDays(day, -1)) ? day : null;
  }
  return null;
}

// Monday to Sunday of the week of a day.
export function weekOf(day) {
  const fromMonday = (new Date(`${day}T12:00:00`).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => addDays(day, index - fromMonday));
}
