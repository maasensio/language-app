# Add a language or a level

The writers only write short text files. `tools/course.mjs` gives them ids, turns them into JSON and checks everything
a program can check, so nobody has to read or write the files of `content/`.

## Steps

1. Make a folder outside the repository with `course.json`, `{ "language": "en", "levels": ["B1"] }`, and `plan.md`: for each
   unit, its heading (`# Title | topics`), its structure and one scene for the reading and one for the listening.
   Every topic is in one unit of the level. `node tools/course.mjs ideas <language>` lists the titles already used.
   A new language also needs its entry in `content/index.json`, its drawings in `themes/`, its colours in `css/themes.css`
   and its rules at the end of this file.
2. Write `<level>.units.txt`, `<level>.cards.txt`, `<level>.speaking.txt` and `<level>.exams.txt`. One writer can do the units
   and another the other three. `node tools/course.mjs check <folder> [file]` must say "No problems found." (a length or a
   likeness that is right on purpose can stay).
3. Keep a copy. Somebody who did not write a level reviews it and corrects the text files directly.
4. Look for videos on official channels with `node tools/videos.mjs`. Add `videos.json` and `media.json` (`media`, `sources`, `note`), with the fields of [CONTENT.md](CONTENT.md) and no ids.
5. `node tools/course.mjs install <folder>`, add the level to `content/index.json`, `npm run build`, commit, and
   `npm run release -- en:B1`, which tests everything, publishes and visits the public site.

After publishing, corrections go directly in `content/`: ids never move.

## Size of a level

8 to 16 units. 205 cards (150 nouns, 30 verbs, 25 other words), 3 to 5 topics to talk about, 2 exams, 4 videos, 2 podcasts or channels.

| Words in | A1 | A2 | B1 | B2 |
|---|---|---|---|---|
| Reading | 75-130 | 115-160 | 140-200 | 190-240 |
| Listening | 60-100 | 90-130 | 100-160 | 125-195 |
| Model of writing | 35-60 | 60-85 | 75-100 | 115-145 |
| Model of speaking | 50-75 | 70-95 | 80-110 | 100-125 |
| Sentence of a card | 4-10 | 6-13 | 7-15 | 8-18 |

## Format

One element per line; the start of the line says what it is. ` | ` separates fields, ` // ` separates right answers and ` >> ` comes
before the reason (in Spanish). Empty lines and lines that start with `//` do not count. `*...*` marks the language learned inside Spanish text.

```
# Contar una historia | conversation, nature
[grammar] El pasado con *was -ing*
can: Puedo contar qué estaba pasando cuando ocurrió algo.
- Paragraph of the explanation (2 to 4)
| Head | Head
| cell | cell
+ I was reading when the lights went out. => Estaba leyendo cuando se fue la luz.
tip: Optional.
? Question or sentence with ___ | =right option | wrong | wrong >> why
_ She ___ when I called. | was sleeping // was asleep | sleep, en pasado continuo >> why
~ Instruction in Spanish | Sentence to change. | Right answer. // Another right answer. >> why
! Sentence with one mistake. | Corrected sentence. // Another correction. >> why
@ The whole sentence in order. // Another right order. | Traducción. >> why
[reading] Title | topic
can: Puedo …
- Paragraph
+ word => traducción
? Question | =right | wrong | wrong >> why
[listening] Title | topic
situation: Spanish; sets the scene and gives nothing away.
can: Puedo …
A: Line of the first speaker (at most two speakers, A and B)
+ word => traducción
? Question | =right | wrong | wrong >> why
" A whole sentence, copied exactly from the lines
[writing] Title | topic
can: Puedo …
task: Spanish; it says how many words.
* Point to include, in Spanish
+ Useful phrase … => Traducción…
- Paragraph of the model
& ¿Question of the checklist, in Spanish?
```

- Grammar: 3 or 4 examples and 8 exercises of at least 4 types. The right option can always go first: the program moves it. The hint of `_` is optional.
- Reading and listening: 7 to 12 words in the glossary, 4 or 5 questions (5 from B1 on), mostly `?`, and 3 dictations. Up to A2 the questions are in Spanish; from B1 on, in the language learned.
- Writing: 3 or 4 points, 4 or 5 useful phrases, 4 or 5 questions in the checklist.
- `speaking.txt`: only blocks `[speaking] Title | topic`, with the fields of writing. The model is spoken style, and it is read aloud.
- `exams.txt`: `# Examen de práctica B1 | 40` (minutes) and then `[reading]`, `[reading]`, `[listening]`, `[listening]`, `[grammar]`, `[writing]`, each one
  `[kind] Title in Spanish | Instructions in Spanish`. Without `can`, `situation` or glossary. 5 questions in readings, 4 in listenings, 10 exercises in grammar. The writing has `task:`, `*`, `-` and `&`.
- `cards.txt`, one card per line: `topic | kind | forms | sentence with [the word] | Spanish sentence | Spanish word | extras`

```
home | n | a shelf, shelves | The top [shelf] is for books nobody admits reading. | El estante de arriba es para los libros que nadie reconoce leer. | el estante, la balda | also: ledge ; note: Plural irregular.
travel | v | set off, set off, set off | We [set off] before sunrise and still missed the ferry. | Salimos antes del amanecer y aun así perdimos el ferri. | salir, ponerse en camino | also: started
feelings | w | proud | Dad is so [proud] of his one tomato. | Papá está orgullosísimo de su único tomate. | orgulloso | with: of ; opposite: ashamed
```

  Kind: `n` noun (article singular, plural, or `-` without a plural), `v` verb (A1: infinitive, present; later: infinitive and past; in English also the participle; in German also the past before the perfect) or `w` another word.
  The word in brackets appears once, in one piece; a noun, exactly as in its singular. Extras, all optional, separated by ` ; `: `with` (preposition), `also` (other words
  that fit the gap with the same meaning), `note`, `opposite`, `oppositeAlso` (same first letter), `comparative` (irregular), `perfectAlso` (another right past), `gender` (when the article does not show it).

## Quality

- Everything is original: no textbooks, exams, lyrics, real private people, brands, politics or medical advice beyond common sense.
- Everyday, warm or funny situations for any adult, in many places and with names of many origins; work is a small minority. Each text has something that makes one want to go on reading: a small twist, a joke, a surprise. No clichés of the country. Nothing already in `ideas`.
- A learner of a unit has only seen the grammar up to that unit. Other phrases may appear if the glossary explains them.
- Explain grammar by comparing with Spanish: what is the same and what is different. Aim at what Spanish speakers really get wrong. Spanish of Spain, plain, "tú". Neither the Spanish nor the models show the gender of the learner or of the writer.
- Each exercise has one right answer, or all the right variants after ` // ` (word order, moved time expressions, another person when it is not known). Give what is needed (person, verb, first word) in the instruction or the hint. Questions need the text; wrong options are plausible but clearly wrong.
- Speakers can be told apart by what they say. No abbreviations, symbols or figures in what is read aloud.
- Cards: useful words of the level first, topics mixed, a verb or another word after every two or three nouns. Prefer words that are different from Spanish. Each word can be guessed from the Spanish sentence; the translation is natural. A note in one card of four, only when it helps: false friends, prepositions, usage.

## Review

Solve each exercise yourself. Look for: unnatural or wrong language; false rules or notes; two right options; missing right variants; questions without support
in the text; hints that mislead; unnatural Spanish or Spanish that shows a gender; scenes that repeat; structures not yet seen. Correct the files with small edits, not matters of taste, and run the check again.

## Rules of each language

- **English**: current standard British English. The app already accepts short and full forms and the regular American spellings (*color, rumor, center, apologize, traveled*): never list them, and never make an exercise depend on them. Others (*curb, spoiled*) go in `also`. A different American word goes in ` // ` or `also`. Irregular participles that differ in America (*gotten*) are not needed.
- **Portuguese**: European Portuguese, spelling of 1990 (*facto, receção*), *estar a* + infinitive, pronouns after the verb. The Brazilian form goes in ` // ` or `also`.
- **German, French, Italian, Romanian**: standard language, the spelling now in force (*ș, ț* with a comma). Differences of Austria, Switzerland, Belgium… only in `also` or a note.
