// Compares the gender and plural of every Portuguese card with the English Wiktionary.
// Usage: node tools/check-pt-nouns.mjs [100]   (100 checks only the last 100; needs an internet connection)
import { readFile } from 'node:fs/promises';

const API = 'https://en.wiktionary.org/w/api.php';
const ARTICLES = { m: ['o', 'os'], f: ['a', 'as'] };
const file = new URL('../content/pt/cards.json', import.meta.url);
const nouns = JSON.parse(await readFile(file, 'utf8')).cards.filter(({ noun }) => noun).slice(-(process.argv[2] ?? 0));

// The source text of many pages at once, so the whole course needs only a few requests.
async function pages(titles, tries = 6) {
  const query = new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json', formatversion: '2', titles: titles.join('|') });
  const response = await fetch(`${API}?${query}`, { headers: { 'User-Agent': 'noun-checker/1.0' } });
  if (response.status === 429 && tries > 1) {
    // Too many requests: wait as long as the server asks for.
    const seconds = Number(response.headers.get('retry-after')) || 60;
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    return pages(titles, tries - 1);
  }
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
  return (await response.json()).query.pages.map((page) => [page.title, page.revisions?.[0].slots.main.content ?? '']);
}

// The plural that the headword template shows when the entry does not write one.
// "-ão" and "-l" with an accent have exceptions, and the entries always write those.
function regularPlural(word) {
  if (/ão$/.test(word)) return word.replace(/ão$/, 'ões');
  if (/m$/.test(word)) return word.replace(/m$/, 'ns');
  if (/[aou]l$/.test(word)) return word.replace(/l$/, 'is').replace(/ois$/, 'óis');
  if (/el$/.test(word)) return word.replace(/el$/, 'éis');
  if (/il$/.test(word)) return word.replace(/il$/, 'is');
  if (/[rz]$/.test(word)) return `${word}es`;
  if (/[^s]s$/.test(word) && /[áéíóúâêô]/.test(word)) return word;
  return `${word}s`;
}

const texts = new Map();
for (let start = 0; start < nouns.length; start += 40) {
  const titles = [...new Set(nouns.slice(start, start + 40).map(({ noun }) => noun.singular))];
  for (const [title, text] of await pages(titles)) texts.set(title, text.split('==Portuguese==')[1]?.split(/\n==[^=]/)[0] ?? '');
}

let mismatches = 0;
for (const { id, noun } of nouns) {
  const [many, ...rest] = noun.plural?.split(' ') ?? [];
  const plural = rest.join(' ');
  const found = [...(texts.get(noun.singular) ?? '').matchAll(/\{\{pt-noun\|?([^{}]*)\}\}/g)].map(([, inside]) => {
    const fields = inside.split('|');
    const [gender, ...written] = fields.filter((field) => !field.includes('='));
    // "~" and "-" only say that the noun is often uncountable.
    const plurals = written.flatMap((field) => field.split(',')).filter((field) => !['', '~', '-', '+'].includes(field)).map((field) => (field === '#' ? noun.singular : field));
    return { gender: gender ?? '', plurals: plurals.length > 0 ? plurals : [regularPlural(noun.singular)] };
  });
  const [one, several] = ARTICLES[noun.gender];
  const rule = noun.article === one && (!plural || many === several);
  if (rule && found.some(({ gender, plurals }) => gender.includes(noun.gender) && (!plural || plurals.includes(plural)))) continue;
  mismatches += 1;
  console.log(`${id} ${noun.article} ${noun.singular}, ${noun.plural} | Wiktionary: ${found.map(({ gender, plurals }) => `${gender} ${plurals.join('/')}`).join(' ; ') || 'not found'}`);
}
console.log(`${nouns.length} nouns checked, ${mismatches} to review.`);
