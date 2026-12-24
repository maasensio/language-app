// Compares the article and plural of every German card with the German Wiktionary.
// Usage: node tools/check-german-nouns.mjs [100]   (100 checks only the last 100; needs an internet connection)
import { readFile } from 'node:fs/promises';

const API = 'https://de.wiktionary.org/w/api.php';
const BATCH = 50;
const ARTICLES = { m: 'der', f: 'die', n: 'das' };

const file = new URL('../content/de/cards.json', import.meta.url);
const cards = JSON.parse(await readFile(file, 'utf8')).cards.filter(({ noun }) => noun).slice(-(process.argv[2] ?? 0));

async function fetchEntries(titles) {
  const query = new URLSearchParams({
    action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json',
    titles: titles.join('|'),
  });
  const response = await fetch(`${API}?${query}`, { headers: { 'User-Agent': 'noun-checker/1.0' } });
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
  const { query: { pages } } = await response.json();
  return Object.values(pages).map((page) => [page.title, page.revisions?.[0].slots.main['*'] ?? '']);
}

// One entry can hold several nouns (der See, die See): read each declension table apart.
function readTables(text) {
  const tables = text.split('{{Deutsch Substantiv Übersicht').slice(1);
  return tables.map((part) => {
    const table = part.split(/\n\}\}/)[0];
    const values = (name) => [...table.matchAll(new RegExp(`\\|\\s*${name}[ \\d*]*=[ \\t]*([^\\n|]*)`, 'g'))]
      .map((match) => match[1].replace(/<[^>]*>|\(|\)/g, '').trim())
      .filter(Boolean);
    return {
      genders: values('Genus'),
      plurals: values('Nominativ Plural').filter((form) => !/^[-—–]$/.test(form)),
    };
  });
}

const entries = new Map();
const nouns = cards.map((card) => card.noun.singular);
for (let i = 0; i < nouns.length; i += BATCH) {
  // A short pause keeps the requests within the limits of Wiktionary.
  if (i > 0) await new Promise((resolve) => setTimeout(resolve, 2000));
  for (const [title, text] of await fetchEntries(nouns.slice(i, i + BATCH))) entries.set(title, text);
}

let mismatches = 0;
const rarePlurals = [];
for (const { id, noun } of cards) {
  const tables = readTables(entries.get(noun.singular) ?? '');
  const plural = noun.plural?.replace(/^die /, '') ?? null;
  const sameGender = tables.filter((table) => table.genders.includes(noun.gender));
  const matches = ARTICLES[noun.gender] === noun.article
    && sameGender.some(({ plurals }) => !plural || plurals.includes(plural));
  if (matches) {
    // Wiktionary lists plurals that are hardly ever used; the card may leave them out.
    if (!plural && sameGender.every(({ plurals }) => plurals.length > 0)) rarePlurals.push(noun.singular);
    continue;
  }
  mismatches += 1;
  const found = tables.map((table) => `${table.genders.join('/')}: ${table.plurals.join(', ') || 'no plural'}`);
  console.log(`${id} ${noun.article} ${noun.singular}, ${noun.plural ?? 'no plural'} | Wiktionary: ${found.join(' ; ') || 'not found'}`);
}
if (rarePlurals.length) console.log(`Without plural here, but listed in Wiktionary: ${rarePlurals.join(', ')}`);
console.log(`${cards.length} nouns checked, ${mismatches} to review.`);
