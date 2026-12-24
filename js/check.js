// Corrects written answers with some tolerance and says what was different.

const PUNCTUATION = /[.,;:!?¿¡"„“”»«…()]/g;
const JOINERS = /['’‘`\-–—]/g; // They become spaces: "l'ami" and "l’ami" are the same.

const words = (text) =>
  // Old Romanian keyboards write a cedilla instead of a comma.
  text.normalize("NFC").replace(/[şţŞŢ]/g, (letter) => ({ ş: "ș", ţ: "ț", Ş: "Ș", Ţ: "Ț" })[letter]).replace(PUNCTUATION, " ").replace(JOINERS, " ").trim().split(/\s+/).filter(Boolean);

const spelling = (word) =>
  word.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/æ/g, "ae");

const withoutAccents = (word) => word.normalize("NFD").replace(/\p{M}/gu, "");

// In German "a" and "ä" are different letters ("Mutter", "Mütter"), so only other languages forgive accents.
const sameWord = (a, b, language, strict) => {
  if (language === "de") return spelling(a) === spelling(b);
  const [x, y] = [a.toLowerCase(), b.toLowerCase()].map((word) => word.replace(/œ/g, "oe").replace(/æ/g, "ae"));
  return x === y || (!strict && withoutAccents(x) === withoutAccents(y));
};

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// Longest common subsequence: which words of each sentence have a partner in the other.
function align(typed, expected, same) {
  const table = Array.from({ length: typed.length + 1 }, () => new Array(expected.length + 1).fill(0));
  for (let i = typed.length - 1; i >= 0; i--) {
    for (let j = expected.length - 1; j >= 0; j--) {
      table[i][j] = same(typed[i], expected[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < typed.length && j < expected.length) {
    if (same(typed[i], expected[j])) pairs.push([i++, j++]);
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

function compare(text, answer, language, strict) {
  const typed = words(text);
  const expected = words(answer);
  const pairs = align(typed, expected, (a, b) => sameWord(a, b, language, strict));
  const typedOk = new Set(pairs.map(([index]) => index));
  const expectedOk = new Set(pairs.map(([, index]) => index));
  return {
    answer,
    pairs: pairs.map(([i, j]) => [typed[i], expected[j]]),
    ok: typed.length === expected.length && pairs.length === expected.length,
    errors: typed.length + expected.length - 2 * pairs.length,
    close: typed.length > 0 && distance(typed.map(spelling).join(" "), expected.map(spelling).join(" ")) <= 1,
    typed: typed.map((word, index) => ({ word, ok: typedOk.has(index) })),
    expected: expected.map((word, index) => ({ word, ok: expectedOk.has(index) })),
  };
}

function notesFor({ pairs }, language) {
  const notes = [];
  if (language === "de") {
    // The first word is left out: a capital there only marks the start of the sentence.
    const small = pairs.slice(1).concat(pairs.length === 1 ? pairs : [])
      .find(([a, b]) => /^\p{Lu}/u.test(b) && /^\p{Ll}/u.test(a));
    if (small) notes.push(`Fíjate en la mayúscula: se escribe *${small[1]}*. En alemán la llevan todos los sustantivos.`);
  } else {
    const accent = pairs.find(([a, b]) => a.toLowerCase() !== b.toLowerCase());
    if (accent) notes.push(`Fíjate en los signos: se escribe *${accent[1]}*.`);
  }
  return notes;
}

// Compares a written text with every valid answer and explains the closest one.
export function checkText(text, answers, language, strict = false) {
  const results = answers.map((answer) => compare(text, answer, language, strict));
  // Two answers may differ only in a capital after a full stop or a comma: the one without notes wins.
  const right = results.filter(({ ok }) => ok).map((result) => ({ ...result, close: false, notes: notesFor(result, language) }));
  if (right.length > 0) return right.find(({ notes }) => notes.length === 0) ?? right[0];
  return { ...results.sort((a, b) => a.errors - b.errors)[0], notes: [] };
}

// All the valid texts of an exercise.
export function answersOf(exercise) {
  if (exercise.type === "order") return [exercise.answer, ...(exercise.also ?? [])];
  return exercise.answers;
}

// Grades any exercise. "value" is an index for "choice" and a text for the others.
export function grade(exercise, value, language) {
  if (exercise.type === "choice") {
    return { ok: value === exercise.correct, answer: exercise.options[exercise.correct], notes: [] };
  }
  return checkText(value ?? "", answersOf(exercise), language, exercise.strict);
}
