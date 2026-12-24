// Compares the gender and plural of every French card with the English Wiktionary.
// Usage: node tools/check-fr-nouns.mjs [100]   (100 checks only the last 100; needs an internet connection)
import { readFile } from 'node:fs/promises';

const API = 'https://en.wiktionary.org/w/api.php';
const BATCH = 50; // Many words in one request keep the load on Wiktionary low.
const ARTICLES = { m: 'un', f: 'une' };
const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

const file = new URL('../content/fr/cards.json', import.meta.url);
const cards = JSON.parse(await readFile(file, 'utf8')).cards.filter(({ noun }) => noun).slice(-(process.argv[2] ?? 0));

async function fetchEntries(titles, tries = 5) {
  const query = new URLSearchParams({
    action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json', formatversion: '2',
    titles: titles.join('|'),
  });
  const response = await fetch(`${API}?${query}`, { headers: { 'User-Agent': 'noun-checker/1.0' } });
  if (response.status === 429 && tries > 1) {
    // Too many requests: wait as long as the server asks.
    await pause(Number(response.headers.get('retry-after') || 30) + 1);
    return fetchEntries(titles, tries - 1);
  }
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
  const { query: { pages } } = await response.json();
  return pages.map((page) => [page.title, page.revisions?.[0].slots.main.content ?? '']);
}

// The plural that the headword template shows when the entry does not write one.
function regularPlural(word) {
  if (/[sxz]$/.test(word)) return word;
  if (/al$/.test(word)) return word.replace(/al$/, 'aux');
  return word + (/[ae]u$/.test(word) ? 'x' : 's');
}

// Reads the noun templates of the French section: {{fr-noun|m}}, {{fr-noun|m|pl=journaux}}...
function readNouns(word, text) {
  const french = text.split(/^==French==$/m)[1]?.split(/^==[^=]/m)[0] ?? '';
  return [...french.matchAll(/\{\{fr-noun\|?([^{}]*)\}\}/g)].map(([source, inside]) => {
    const fields = inside.split('|');
    const plain = fields.filter((field) => !field.includes('='));
    const named = fields.filter((field) => /^(pl|2|3)\d*=/.test(field)).map((field) => field.split('=')[1]);
    const gender = plain[0] || fields.find((field) => /^(g|1)=/.test(field))?.split('=')[1];
    // "~" and "-" only say that the noun is often uncountable.
    const written = [...plain.slice(1), ...named].flatMap((field) => field.split(',')).filter((field) => !['', '~', '-'].includes(field))
      .map((plural) => ({ '+': regularPlural(word), '#': word, s: `${word}s`, x: `${word}x`, '*': `${word}s` }[plural] ?? plural));
    return { source, gender, plurals: written.length ? written : [regularPlural(word)] };
  });
}

const nouns = cards.map((card) => card.noun.singular);
const entries = new Map();
for (let i = 0; i < nouns.length; i += BATCH) {
  if (i > 0) await pause(2);
  for (const [title, text] of await fetchEntries(nouns.slice(i, i + BATCH))) entries.set(title, text);
}

let mismatches = 0;
const bothGenders = [];
for (const { id, noun } of cards) {
  const found = readNouns(noun.singular, entries.get(noun.singular) ?? '');
  const plural = noun.plural?.replace(/^des /, '');
  // "mf" and "mfbysense": the noun is used with both genders.
  const both = found.some(({ gender }) => /^mf/.test(gender));
  if (both) bothGenders.push(noun.singular);
  const matches = ARTICLES[noun.gender] === noun.article
    && found.some(({ gender, plurals }) => (gender === noun.gender || /^mf/.test(gender)) && (!plural || plurals.includes(plural)));
  if (matches) continue;
  mismatches += 1;
  console.log(`${id} ${noun.article} ${noun.singular}, ${noun.plural} | Wiktionary: ${found.map(({ source }) => source).join(' ; ') || 'not found'}`);
}
if (bothGenders.length) console.log(`Both genders in Wiktionary: ${bothGenders.join(', ')}`);
console.log(`${cards.length} nouns checked, ${mismatches} to review.`);
