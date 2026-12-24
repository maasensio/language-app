// Compares the gender and plural of every Romanian card with the English Wiktionary.
// Usage: node tools/check-ro-nouns.mjs [100]   (100 checks only the last 100; needs an internet connection)
import { readFile } from 'node:fs/promises';

const API = 'https://en.wiktionary.org/w/api.php';
const BATCH = 25;
const DETERMINERS = { m: ['un', 'doi'], f: ['o', 'două'], n: ['un', 'două'] };

const file = new URL('../content/ro/cards.json', import.meta.url);
const cards = JSON.parse(await readFile(file, 'utf8')).cards.filter(({ noun }) => noun).slice(-(process.argv[2] ?? 0));

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchEntries(titles, attempts = 4) {
  const query = new URLSearchParams({
    action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json',
    titles: titles.join('|'),
  });
  const response = await fetch(`${API}?${query}`, { headers: { 'User-Agent': 'noun-checker/1.0' } });
  if (response.status === 429 && attempts > 1) {
    // Too many requests: wait as long as the server asks before trying again.
    await pause(1000 * (Number(response.headers.get('retry-after')) || 30));
    return fetchEntries(titles, attempts - 1);
  }
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
  const { query: { pages } } = await response.json();
  return Object.values(pages).map((page) => [page.title, page.revisions?.[0].slots.main['*'] ?? '']);
}

// The headword line looks like {{ro-noun|f|case}} or, with only the ending, {{ro-noun|n|uri}}.
function readHeadwords(text) {
  const section = text.split(/^==Romanian==\s*$/m)[1]?.split(/^==[^=]/m)[0] ?? '';
  return [...section.matchAll(/\{\{ro-noun\|([^{}]*)\}\}/g)].map(([, line]) => line);
}

const entries = new Map();
const nouns = cards.map((card) => card.noun.singular);
for (let i = 0; i < nouns.length; i += BATCH) {
  // A short pause keeps the requests within the limits of Wiktionary.
  if (i > 0) await pause(1000);
  for (const [title, text] of await fetchEntries(nouns.slice(i, i + BATCH))) entries.set(title, text);
}

let mismatches = 0;
for (const { id, noun } of cards) {
  const [article, number] = DETERMINERS[noun.gender];
  const [first, plural] = noun.plural?.split(' ') ?? [number, null];
  const lines = readHeadwords(entries.get(noun.singular) ?? '');
  const found = lines.some((line) => {
    const [gender, ...forms] = line.split('|').map((part) => part.replace(/^\w+=/, '').trim());
    return gender === noun.gender && (!plural || forms.some((form) => form === plural || noun.singular + form === plural));
  });
  if (found && noun.article === article && first === number) continue;
  mismatches += 1;
  console.log(`${id} ${noun.article} ${noun.singular}, ${noun.plural} | Wiktionary: ${lines.join(' ; ') || 'not found'}`);
}
console.log(`${cards.length} nouns checked, ${mismatches} to review.`);
