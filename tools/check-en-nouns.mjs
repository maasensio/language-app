// Compares the plural of every English card with the English Wiktionary, and "a" or "an" with its pronunciation.
// Usage: node tools/check-en-nouns.mjs [100]   (100 checks only the last 100; needs an internet connection)
import { readFile } from 'node:fs/promises';

const API = 'https://en.wiktionary.org/w/api.php';
const file = new URL('../content/en/cards.json', import.meta.url);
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

// "s", "es", "+" and "-" are abbreviations of the template {{en-noun}}. "~" and "-" mean that it may be uncountable.
function plurals(word, template) {
  const parts = template.split('|').slice(1).filter((part) => !part.includes('='));
  const uncountable = parts.some((part) => part === '-' || part === '~');
  const regular = /[^aeiou]y$/.test(word) ? word.replace(/y$/, 'ies') : /(s|x|z|ch|sh)$/.test(word) ? `${word}es` : `${word}s`;
  const forms = parts.filter((part) => part !== '-' && part !== '~')
    .map((part) => (part === '+' ? regular : part === 's' || part === 'es' ? word + part : part));
  return { uncountable, forms: forms.length > 0 ? forms : [regular] };
}

const texts = new Map();
for (let start = 0; start < nouns.length; start += 40) {
  const titles = [...new Set(nouns.slice(start, start + 40).map(({ noun }) => noun.singular))];
  for (const [title, text] of await pages(titles)) texts.set(title, text.split('==English==')[1]?.split(/\n==[^=]/)[0] ?? '');
}

let mismatches = 0;
for (const { id, noun } of nouns) {
  const text = texts.get(noun.singular) ?? '';
  const templates = [...text.matchAll(/\{\{en-noun([^}]*)\}\}/g)].map(([, inside]) => plurals(noun.singular, inside));
  const plural = noun.plural === null ? templates.some(({ uncountable }) => uncountable) : templates.some(({ forms }) => forms.includes(noun.plural));
  const [, sound] = text.match(/\{\{IPA\|en\|[/[]([^/\]]*)/) ?? [];
  const vowel = sound && /^[ˈˌ(]*[aeiouæɑɒɔəɛɜɪʊʌɐ]/.test(sound);
  const article = noun.article === 'some' || sound === undefined || (noun.article === 'an') === vowel;
  if (!plural || !article) {
    mismatches += 1;
    console.log(`${id} ${noun.article} ${noun.singular}, ${noun.plural} | Wiktionary: ${templates.map(({ forms }) => forms.join('/')).join(' ; ') || 'not found'}, ${sound ?? 'no sound'}`);
  }
}
console.log(`${nouns.length} nouns checked, ${mismatches} to review.`);
