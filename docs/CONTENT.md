# Content format

Each language to learn has a folder in `content/`. The code never contains sentences.

- `content/index.json`: list of languages, their levels, voice, articles and pictures (`file`, `name`, `es`).
- `themes/<language>/`: original drawings of the country: `scene.svg` (640 × 240), `frieze.svg` (strip that
  repeats, 24 high) and one square SVG per picture. Colours and typeface are in `css/themes.css`.
- `content/<language>/cards.json`: vocabulary cards. Translations are stored by language code.
- `content/<language>/<source>/*.json`: lessons written for speakers of one language
  (`es` = Spanish), because explanations depend on what the learner already speaks.

`npm test` checks every file against these rules. Ids are never changed or reused:
saved progress depends on them.

## Rules for the text

- Everything is original. Never copy textbooks, exams, subtitles, news or lyrics.
- Everyday, varied and interesting contexts. Work is a small minority.
- Natural, standard language of the level. No stereotypes, brands or real private people.
- Spanish explanations are short, friendly and gender-neutral, and address the learner as "tú".
- In Spanish texts, `*...*` marks words in the language being learned and `**...**` marks emphasis.
- `can` starts with "Puedo" and describes something the learner can do.

## Cards (`cards.json`)

`{ "topics": { "food": { "es": "Comida" } }, "cards": [ ... ] }`, each card:

```json
{ "id": "de-001", "level": "B1", "topic": "paperwork",
  "sentence": "Ich möchte gern einen Termin für nächste Woche vereinbaren.",
  "noun": { "article": "der", "singular": "Termin", "plural": "die Termine", "gender": "m" },
  "translations": { "es": { "sentence": "Quisiera pedir cita para la semana que viene.", "noun": "la cita", "note": "optional" } } }
```

A card teaches a noun, a verb or another word. For a verb, `noun` changes to:
`"verb": { "infinitive": "sich verlassen", "with": "auf + Akkusativ", "past": "verließ sich", "perfect": "hat sich verlassen", "used": "verlassen" }`,
and its translation is `translations.es.verb`. `with` is optional and `used` is the form in the sentence.
Cards of level A1 have `"present": "schläft"` (third person) instead of the past, and A2 has the three forms.
Only German uses `past`; `perfect` is the everyday past of each language, and `content/index.json` gives its `name` and `subjects`.

English nouns have no `gender`: `article` is `a`, `an` or, when they are not counted, `some` with `"plural": null`
(`articleNotes` in `content/index.json` explains each one). In English `perfect` is the past simple, and `participle` goes with it from A2 on.
`perfectAlso` lists another right past (`burned` for `burnt`).

For an adjective, an adverb or a connector: `"word": { "base": "stolz", "with": "auf + Akkusativ", "comparative", "opposite", "used": "stolz" }`
and `translations.es.word`. `oppositeAlso` lists other opposites with the same first letter. Only `base` and `used` are required; `comparative` is given when it is irregular.

The sentence contains the noun. `gender` is `m`, `f` or `n`. A noun without a usual plural has `"plural": null`.
The optional `"also": ["Synonym"]` lists other words accepted when typing the missing word.

## Exercises

Used in every lesson file. `why` is always present: one or two sentences in Spanish that explain the answer.

| `type` | Fields |
|---|---|
| `choice` | `question`, `options` (3 or 4, or 2 for true/false), `correct` (index), `why` |
| `gap` | `text` with one `___`, `answers` (all valid ones), optional `hint` (Spanish, or the base form), `why` |
| `order` | `answer` (whole sentence; the app shuffles its words), optional `also` (other valid orders), `translation`, `why` |
| `transform` | `prompt` (instruction in Spanish), `source` (sentence), `answers` (all valid ones), `why` |
| `fix` | `text` (sentence with one mistake), `answers` (all valid corrections), `why` |

- An exercise has only one reasonable solution, or lists every reasonable one in `answers` / `also`.
- The app ignores capitals, final punctuation and ä/ae, ß/ss. Never make an exercise depend on them.
  In English, short and full forms (don't, do not) and American spelling are the same too.
  Missing accents are accepted with a note; add `"strict": true` if the accent is the point.
- The position of `correct` varies. The right option is not always the longest one.
- Questions can be answered only by understanding the text, not by common sense.

## `grammar.json`

`{ "topics": [ { "id": "de-g01", "level": "B1", "title", "can", "explanation": ["paragraph", ...],
"table": { "head": [...], "rows": [[...]] }, "examples": [{ "text", "translation" }], "tip", "exercises": [...] } ] }`

`table` and `tip` are optional. 2-4 short paragraphs, 3-4 examples and 8 exercises that use
at least four types: `gap`, `order`, `transform`, `fix`, `choice`.

## `reading.json`

`{ "texts": [ { "id": "de-r01", "level", "topic", "title", "can", "text": ["paragraph", ...],
"glossary": [{ "word", "translation" }], "questions": [exercise, ...] } ] }`

## `listening.json`

`{ "audios": [ { "id": "de-l01", "level", "topic", "title", "situation" (Spanish, sets the scene without
giving answers away), "can", "lines": [{ "speaker": "A", "text" }], "glossary", "questions": [exercise, ...],
"dictation": ["sentence", ...] } ] }`

Read by one device voice, so: at most two speakers, clear turns, no abbreviations, symbols or
numbers that a voice could read in several ways. `dictation` has 3 short sentences from the audio.

## `writing.json`

`{ "tasks": [ { "id": "de-w01", "level", "topic", "title", "can", "task" (Spanish), "points": [...],
"useful": [{ "text", "translation" }], "model" (sample answer), "checklist": ["Spanish question", ...] } ] }`

## `speaking.json`

The same fields as `writing.json`, with ids like `de-s01`: topics to talk about for one or two minutes.
`model` is a sample talk in a spoken style, and it is also read aloud, so the rules of the audios apply.

## `exams.json`

`{ "exams": [ { "id": "de-e01", "level", "title", "minutes", "sections": [ ... ] } ] }`, each section:
`{ "skill": "reading" | "listening" | "grammar" | "writing", "title", "instructions", ... }` plus
`text` (reading), `lines` (listening), `questions` (all but writing), or `task`, `points`, `model`, `checklist` (writing).

Original practice exams inspired by the CEFR levels. They are never presented as official.

## `plan.json`

`{ "units": [ { "id": "de-u01", "level", "title", "topics": ["food"], "lessons": ["de-g17", "de-l01"] } ],
"media": [ { "level", "title", "by", "url", "kind", "use", "start": { "title", "url" } } ],
"sources": [ { "title", "url", "use" } ], "note" }`

Every lesson (grammar, texts, audios and writing) and every topic with cards appears once in its level.
The first lesson of a unit is its grammar. `sources` are recognised programmes that were consulted, never copied,
and `note` says where the plan differs from them.

`media` are free podcasts and channels of other people, on their official pages, at least one per level. They are plain
links: nothing loads until they are pressed. `start` is a good first episode. `use` says when the explanations are in
another language, when something is paid and when it is harder than the level.

## `videos.json`

`{ "videos": [ { "id": "de-v01", "youtube": "video id", "level", "kind", "title", "channel", "channelUrl",
"about", "before": [...], "during": [...], "after": [...] } ] }`

Only channels of the rights holders. Tasks are open: they never state details that nobody has checked.
