// Compares the article, gender and plural of every Italian card with the English Wiktionary.
// Usage: node tools/check-it-nouns.mjs [100]   (100 checks only the last 100; needs an internet connection)
import { readFile } from 'node:fs/promises';

const API = 'https://en.wiktionary.org/w/api.php';
const file = new URL('../content/it/cards.json', import.meta.url);
const cards = JSON.parse(await readFile(file, 'utf8')).cards.filter(({ noun }) => noun).slice(-(process.argv[2] ?? 0));

// Rules of the definite article: they depend on the gender and on the first letters.
const VOWEL = /^h?[aeiouàèéìòù]/i;
const SPECIAL = /^(s[^aeiouàèéìòù]|z|gn|ps|pn|x|y)/i; // lo studente, lo zio, lo gnomo
function articles(gender, singular, plural) {
  const one = VOWEL.test(singular) ? "l'" : gender === 'f' ? 'la' : SPECIAL.test(singular) ? 'lo' : 'il';
  // "uovo" is masculine, but its plural "le uova" is feminine.
  const feminine = gender === 'f' || plural === 'uova';
  const many = feminine ? 'le' : VOWEL.test(plural) || SPECIAL.test(plural) ? 'gli' : 'i';
  return { one, many };
}

// Reads the rendered headwords of the Italian section, such as "casa f (plural case)".
async function headwords(page, tries = 6) {
  const query = new URLSearchParams({ action: 'parse', prop: 'text', format: 'json', page });
  const response = await fetch(`${API}?${query}`, { headers: { 'User-Agent': 'noun-checker/1.0' } });
  if (response.status === 429 && tries > 1) {
    // Too many requests: wait as long as the server asks for.
    const seconds = Number(response.headers.get('retry-after')) || 60;
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    return headwords(page, tries - 1);
  }
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status} for ${page}`);
  const html = (await response.json()).parse?.text['*'] ?? '';
  return [...html.matchAll(/<span class="headword-line">(.*?)(?:<\/p>|\n)/gs)]
    .map((match) => match[1])
    .filter((line) => line.includes('lang="it"'))
    .map((line) => line.replace(/<[^>]*>/g, '').replace(/&#160;/g, ' ').trim());
}

let mismatches = 0;
for (const { id, noun } of cards) {
  const [many, plural] = noun.plural?.split(' ') ?? [];
  const lines = await headwords(noun.singular);
  const found = lines.some((line) => {
    const [, genders, details] = line.match(/^\S+ ([mf](?: or [mf])*)\b[^(]*(?:\((.*)\))?/) ?? [];
    if (!genders?.includes(noun.gender)) return false;
    if (!plural) return true;
    if (/invariable/.test(details)) return plural === noun.singular;
    const plurals = [...(details ?? '').matchAll(/plural ([^,)]*)/g)].flatMap((match) => match[1].split(/ or | /));
    return plurals.includes(plural);
  });
  const rule = articles(noun.gender, noun.singular, plural ?? '');
  if (!found || noun.article !== rule.one || (plural && many !== rule.many)) {
    mismatches += 1;
    console.log(`${id} ${noun.article} ${noun.singular}, ${noun.plural} | Wiktionary: ${lines.join(' ; ') || 'not found'}`);
  }
  // A short pause keeps the requests within the limits of Wiktionary.
  await new Promise((resolve) => setTimeout(resolve, 1500));
}
console.log(`${cards.length} nouns checked, ${mismatches} to review.`);
