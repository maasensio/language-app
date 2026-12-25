// Corrects written answers with some tolerance and says what was different.

const PUNCTUATION = /[.,;:!?¿¡"„“”»«…()]/g;
const JOINERS = /['’‘`´\-–—]/g; // They become spaces: "l'ami" and "l’ami" are the same.

// English writes many words together when speaking: "don't" and "do not" are the same answer.
// "'s" can be "is" or "has", and "'d" can be "would" or "had", so they are compared with both.
const SHORT_FORMS = [
  [/\bcan't\b|\bcannot\b/gi, "can not"], [/\bwon't\b/gi, "will not"], [/n't\b/gi, " not"], [/\blet's\b/gi, "let us"],
  [/'m\b/gi, " am"], [/'re\b/gi, " are"], [/'ll\b/gi, " will"], [/'ve\b/gi, " have"], [/'d\b/gi, " 'd"],
  // Only after these words: in "Anna's book" it means something else.
  [/\b(he|she|it|that|what|where|when|who|why|how|there|here)'s\b/gi, "$1 's"],
];
const APOSTROPHE = /['’‘`´]/g;
const longForm = (text) => SHORT_FORMS.reduce((result, [form, long]) => result.replace(form, long), text.replace(APOSTROPHE, "'"));
const SAME_SHORT = { "'s": ["is", "has"], "'d": ["would", "had"] };
// Without its apostrophe none of these is another word, unlike "its" or "well". Accepted with a note.
const NO_APOSTROPHE = /^((do|does|did|is|are|was|were|ca|could|should|would|wo|have|has|had|must|need)nt|im|ive|youre|theyre|youve|theyve|weve|thats|whats|lets)$/;
// American spelling, also right.
const american = (word) => word.replace(/^(col|fav|flav|neighb|behavi|hum|harb|rum|hon|lab|sav|vap|arm|endeav|glam)our/, "$1or").replace(/^(cent|theat|lit|met|kilomet|fib|somb)re(s?)$/, "$1er$2")
  .replace(/^(travel|cancel|label|model|signal|quarrel|marvel|counsel|level|fuel|jewel)l/, "$1").replace(/^grey/, "gray").replace(/^(\w{3,})is(e[ds]?|ing|ation)$/, "$1iz$2").replace(/^(anal|paral)ys(e[ds]?|ing)$/, "$1yz$2");

function sameEnglish(a, b, strict) {
  const [x, y] = [a, b].map((word) => american(word.toLowerCase()));
  return x === y || Boolean(SAME_SHORT[x]?.includes(y) || SAME_SHORT[y]?.includes(x)) ||
    (!strict && NO_APOSTROPHE.test(x) && x === y.replace("'", "")) || (!strict && withoutAccents(x) === withoutAccents(y));
}

const words = (text, language) =>
  // Old Romanian keyboards write a cedilla instead of a comma.
  text.normalize("NFC").replace(/[şţŞŢ]/g, (letter) => ({ ş: "ș", ţ: "ț", Ş: "Ș", Ţ: "Ț" })[letter]).replace(PUNCTUATION, " ")
    .replace(language === "en" ? /[\-–—]/g : JOINERS, " ").trim().split(/\s+/).filter(Boolean);

const spelling = (word) =>
  word.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/æ/g, "ae");

const withoutAccents = (word) => word.normalize("NFD").replace(/\p{M}/gu, "");

// In German "a" and "ä" are different letters ("Mutter", "Mütter"), so only other languages forgive accents.
const sameWord = (a, b, language, strict) => {
  if (language === "de") return spelling(a) === spelling(b);
  if (language === "en") return sameEnglish(a, b, strict);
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
  if (language !== "en") return compareWords(text, answer, language, strict);
  // As written, unless the full forms are closer: the correction shows what the learner recognises.
  const [plain, long] = [(each) => each.replace(APOSTROPHE, "'"), longForm]
    .map((form) => ({ ...compareWords(form(text), form(answer), language, strict), answer }));
  return long.errors < plain.errors ? long : plain;
}

function compareWords(text, answer, language, strict) {
  const typed = words(text, language);
  const expected = words(answer, language);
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
    const accent = pairs.find(([a, b]) => a.toLowerCase() !== b.toLowerCase() && !/^'/.test(a) && !/^'/.test(b));
    const signs = accent && (language !== "en" || accent[1].includes("'") || withoutAccents(accent[1]) !== accent[1]);
    if (signs) notes.push(`Fíjate en los signos: se escribe *${accent[1]}*.`);
    else if (accent) notes.push(`También se escribe *${accent[1]}*, que es la forma británica.`);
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
