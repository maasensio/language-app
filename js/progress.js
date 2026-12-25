// Saves progress and settings in this browser. Nothing leaves the device.
//
// Progress of one language, version 2:
//   cards:    { "de-001": { step, due, started } }           see schedule.js
//   results:  { "de-g01": { best, last, day, times } }       scores from 0 to 1
//   mistakes: { "de-g01:3": "2027-01-30" }                   exercises to repeat
//   today:    { day, activity, reviewed, finished }          guided session of that day
//   drafts:   { "de-w01": "text" }                           writing tasks
//   days:     ["2027-01-30"]                                 days with practice, see days.js
//   recovered: { "2027-01-29": "2027-01-30" }                missed day and day of the extra session
// "days" was added later without a new version: migrate() works them out from the rest.
// Version 1 only had "cards".
import { joinDays } from "./days.js";
import { INTERVALS, addDays } from "./schedule.js";
import { PACES } from "./session.js";

export const VERSION = 2;
const PREFIX = "language-app:";
const SETTINGS = `${PREFIX}settings`;
const BEFORE_IMPORT = `${PREFIX}before-import`;
const progressKey = (language) => `${PREFIX}progress:${language}`;

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isScore = (value) => typeof value === "number" && value >= 0 && value <= 1;
const isCard = (record) =>
  isObject(record) && Number.isInteger(record.step) && record.step >= -1 && record.step < INTERVALS.length &&
  isDay(record.due) && isDay(record.started);
const isResult = (result) =>
  isObject(result) && isScore(result.best) && isScore(result.last) && isDay(result.day) && Number.isInteger(result.times);

const empty = () => ({ version: VERSION, cards: {}, results: {}, mistakes: {}, today: null, drafts: {}, days: [], recovered: {} });

// The days that can still be known from progress saved before "days" existed: the last answer of each card,
// the day it was started and the last time of each lesson and mistake.
function knownDays({ cards, results, mistakes }) {
  const days = Object.values(cards).flatMap(({ step, due, started }) => [started, addDays(due, -(INTERVALS[step] ?? 0))]);
  return [...new Set([...days, ...Object.values(results).map(({ day }) => day), ...Object.values(mistakes)])].sort();
}

// Turns saved data of any known version into the current one. Throws if it is not valid.
export function migrate(data) {
  if (!isObject(data) || ![1, VERSION].includes(data.version)) throw new Error("Unknown progress format");
  const progress = { ...empty(), ...data, version: VERSION };
  const valid =
    ["cards", "results", "mistakes", "drafts", "recovered"].every((part) => isObject(progress[part])) &&
    Object.values(progress.cards).every(isCard) &&
    Object.values(progress.results).every(isResult) &&
    Object.values(progress.mistakes).every(isDay) &&
    Object.values(progress.drafts).every((draft) => typeof draft === "string") &&
    Array.isArray(progress.days) && progress.days.every(isDay) &&
    Object.entries(progress.recovered).flat().every(isDay) &&
    (progress.today === null || (isObject(progress.today) && isDay(progress.today.day)));
  if (!valid) throw new Error("Unknown progress format");
  if (!data.days) progress.days = knownDays(progress);
  return progress;
}

export function loadProgress(language) {
  const key = progressKey(language);
  let text = null;
  try {
    text = localStorage.getItem(key);
    return text === null ? empty() : migrate(JSON.parse(text));
  } catch (error) {
    console.error(error);
    // Keep unreadable data aside instead of overwriting it with the next answer.
    try {
      if (text !== null) localStorage.setItem(`${key}:unreadable`, text);
    } catch {
      // Storage is blocked or full. updateProgress() will report it.
    }
    return empty();
  }
}

// Applies a change to the saved progress. "saved" is false if the browser does not allow saving.
export function updateProgress(language, change) {
  const key = progressKey(language);
  // Read again before writing, in case another tab has saved something.
  const progress = loadProgress(language);
  change(progress);
  try {
    const old = localStorage.getItem(key);
    // The first time, the version 1 data is kept as it was, just in case.
    if (old?.includes('"version":1,')) localStorage.setItem(`${key}:v1`, old);
    localStorage.setItem(key, JSON.stringify(progress));
    return { progress, saved: true };
  } catch (error) {
    console.error(error);
    return { progress, saved: false };
  }
}

export function addDay(progress, day) {
  if (!progress.days.includes(day)) progress.days.push(day);
}

export function addResult(progress, id, score, day) {
  addDay(progress, day);
  const before = progress.results[id];
  progress.results[id] = { best: Math.max(score, before?.best ?? 0), last: score, day, times: (before?.times ?? 0) + 1 };
}

// --- Settings ---

export function loadSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS));
    if (isObject(settings)) return { levels: {}, guided: {}, theme: "auto", ...settings };
    // Progress from before settings existed: that person was learning German.
    if (localStorage.getItem(progressKey("de")) !== null) return { language: "de", levels: {}, theme: "auto" };
  } catch (error) {
    console.error(error);
  }
  return { levels: {}, theme: "auto" };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(settings));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

// --- Backup ---

const savedLanguages = () =>
  Object.keys(localStorage)
    .map((key) => key.match(/^language-app:progress:([a-z]{2})$/)?.[1])
    .filter(Boolean);

// Days with practice in any language. "current" is the progress on screen, in case it could not be saved.
export const loadHistory = (language, current) =>
  joinDays({ ...Object.fromEntries(savedLanguages().map((id) => [id, loadProgress(id)])), [language]: current });

export function createBackup(day) {
  const progress = Object.fromEntries(savedLanguages().map((language) => [language, loadProgress(language)]));
  return { app: "language-app", format: 1, exported: day, settings: loadSettings(), progress };
}

// Checks the text of a backup file. Throws if it is not one.
export function readBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.app !== "language-app" || backup.format !== 1 || !isObject(backup.progress)) throw new Error("Not a backup");
  const progress = {};
  for (const [language, data] of Object.entries(backup.progress)) {
    if (!/^[a-z]{2}$/.test(language)) throw new Error("Not a backup");
    progress[language] = migrate(data);
  }
  const { language, levels, guided, theme, pace } = isObject(backup.settings) ? backup.settings : {};
  const settings = {
    ...(typeof language === "string" && { language }),
    levels: isObject(levels) ? levels : {},
    guided: isObject(guided) ? guided : {},
    theme: ["auto", "light", "dark"].includes(theme) ? theme : "auto",
    ...(Object.keys(PACES).includes(pace) && { pace }),
  };
  return { ...backup, settings, progress };
}

function replaceAll(backup) {
  for (const language of savedLanguages()) localStorage.removeItem(progressKey(language));
  for (const [language, progress] of Object.entries(backup.progress)) {
    localStorage.setItem(progressKey(language), JSON.stringify(progress));
  }
  saveSettings(backup.settings);
}

// Replaces everything, keeping what there was so it can be undone.
export function restoreBackup(backup, day) {
  const before = createBackup(day);
  localStorage.setItem(BEFORE_IMPORT, JSON.stringify(before));
  try {
    replaceAll(backup);
  } catch (error) {
    replaceAll(before);
    throw error;
  }
}

// Data kept before the last import, or null.
export function dataBeforeRestore() {
  try {
    return readBackup(localStorage.getItem(BEFORE_IMPORT));
  } catch {
    return null;
  }
}

// Changes the current data for the data before the import. Nothing is deleted:
// doing it again goes back.
export function undoRestore(day) {
  restoreBackup(readBackup(localStorage.getItem(BEFORE_IMPORT)), day);
}

// Asks the browser not to delete the data when it needs space. It may refuse.
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {});
}
