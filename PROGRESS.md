# Progress

## Status

The flashcards have become a complete app: guided daily session, vocabulary, grammar, listening,
reading, writing, speaking, videos, practice exams, a study plan by units, progress by skill, backups and offline use.

| Course | Cards | Grammar | Texts | Audios | Writing | Speaking topics | Exams | Videos |
|---|---|---|---|---|---|---|---|---|
| German A1-B2 | 1067 | 45 | 47 | 46 | 46 | 14 | 8 | 16 |
| French A1-A2 | 410 | 16 | 16 | 16 | 17 | 6 | 4 | 8 |
| English A1-B2 | 820 | 40 | 40 | 40 | 40 | 14 | 8 | 16 |
| Italian A1-A2 | 410 | 16 | 16 | 16 | 17 | 6 | 4 | 8 |
| Portuguese A1-A2 | 410 | 16 | 16 | 16 | 16 | 6 | 4 | 8 |
| Romanian A1-A2 | 410 | 16 | 16 | 16 | 16 | 6 | 4 | 7 |

## Next step

1. Check on a real iPhone: installation, offline use, voices, recording and videos.
2. Find native speakers to review the content of each language.

## Not checked yet

- No native speaker has reviewed any content. A second reviewer solved every exercise and corrected mistakes.
- The levels (A1, A2, B1, B2) are our own estimate.
- Real voices, the microphone and installation on an iPhone: automatic tests use fake voices.
- The institutions cited in the study plans have not reviewed or endorsed them.
- Podcasts and channels of the plans: every link was opened, but nobody listened to the episodes. The levels come from
  their pages or are our estimate. No Romanian audio course by an official institution was found.
- Videos: existence and channel were checked, but nobody watched them. Tasks are open for that reason.

## Decisions

| Decision | Reason |
|---|---|
| HTML, CSS and JavaScript without libraries | Nothing to install or pay for, and all the code can be read |
| Repository in English, interface in Spanish for now | Open to more people, while the first learners speak Spanish |
| A folder per language, with lessons by source language (`content/de/es/`) | Adding a language needs no code, and explanations depend on what one already speaks |
| Cards go from Spanish to the new language | Producing a language is harder than recognising it |
| Each card highlights a noun with its article, a verb with its preposition and its past, or another word (adjective, adverb, connector) with its opposite | Learn what cannot be guessed inside a real sentence |
| About one verb after every two or three nouns; level A1 shows only the present | Sentences need verbs, and beginners have not seen the past yet |
| An activity left halfway changes if the level changes | The session of the day follows the chosen level |
| An update waits while an exam is open | Reloading would lose the answers |
| Genders and plurals checked against Wiktionary with scripts in `tools/` | Avoid teaching a wrong gender |
| Ids are fixed, never changed or reused | Saved progress depends on them |
| General contexts; work is a small part | Learn the language for any situation |
| Standard German, with notes on Swiss differences | Useful in any German-speaking region |
| Intervals of 1, 3, 7, 14, 30, 60 and 120 days | Easy to understand and check |
| Right moves forward, unsure repeats the interval, wrong starts again | Three clear answers |
| Today: up to 12 reviews, 3 mistakes, 5 new cards and one activity | About 10 minutes; the rest of the reviews stay available |
| The pace can be raised to 10 or 15 new cards, with 24 or 36 reviews | With over a thousand cards, some people want to go faster; the calm pace stays the default |
| The activity is of the skill practised the longest ago | All skills get their turn without configuring anything |
| Mistakes come back from the next day on | Repeating at once only tests short-term memory |
| Opposites are written, with the first letter given, instead of chosen from a list | Several options of a list could be right |
| Known cards alternate the whole sentence and writing the word | Writing is a stronger test, and the change avoids boredom |
| Beginners (A levels) see and hear a new sentence before being asked | One cannot recall what one has never seen; from B1 on, trying first is a useful challenge |
| Dialogues of the listening section are reused for role play | Speaking practice without AI or new content |
| Only the cards change the reviews; free practice does not | Practising more never causes surprises |
| An activity counts as learned from 80 % | Simple and visible; it can be repeated |
| Answers accept ä/ae, ß/ss, capitals and punctuation; accents with a note | Typing on a phone should not count as a mistake |
| A near miss in a typed word counts as unsure, not as right | It repeats the interval without starting again |
| The English course teaches British English, and the American spelling also counts as right | One model to imitate without punishing the other; the official programme and the videos are British too |
| Short and full English forms (don't, do not) are the same answer | Both are correct, and phones make the apostrophe hard to type |
| The Portuguese course teaches the Portuguese of Portugal, and the common Brazilian forms also count as right | It is the nearest one for the first learners; one model to imitate without punishing the other |
| Portuguese ends A2 with the first steps of the future subjunctive (*se chover*, *quando chegares*) | The official programmes leave it for B1-B2, but it is heard every day and Spanish speakers grasp it quickly; the plan says so |
| English nouns are learned with *a*, *an* or *some* | They have no gender; what is hard for Spanish speakers is what cannot be counted |
| Cards can list other valid words (`also`) | A right synonym never counts as a mistake |
| Writing is assessed by the learner with a checklist | Correcting free text would need paid AI |
| Talks about a topic end with an example and a checklist, and are not saved | Nobody can correct them without paid AI, and speaking freely matters more than a mark |
| The four units of B1 about time, linking ideas, future and *lassen* close the level | Programmes of B1 include them and the course did not |
| Recordings stay in memory and disappear when leaving | Privacy |
| Progress has version 2; version 1 is converted and kept in `:v1` | Nobody loses anything |
| Importing a backup replaces progress, asks first and can be undone | Simple, predictable and reversible |
| Undoing an import swaps both copies of the progress | Nothing studied after the import is lost |
| Flags are our own SVG drawings | Windows does not show flag emojis |
| Progress stays on each device, with a manual backup | No accounts or servers |
| New versions wait until the learner accepts them | The page never changes in the middle of an exercise |
| `sw.js` is generated by `npm run build`, and a test checks it | Forgetting it would leave people with an old version |
| Videos load only after pressing a button, from youtube-nocookie.com | Nothing external without permission |
| Audio uses the voices of the device | Free, with nothing to download or host |
| No voice for the language means a message, not another accent | It would teach a wrong pronunciation |
| Literata for the new language, Atkinson Hyperlegible for Spanish; titles use the typeface of the theme | The typeface tells which language one is reading |
| Each language has the look of its country: Bauhaus, Paris street signs, British pub signs and tartan, Italian lemons and Roman mosaics, Portuguese azulejos and trams, Romanian embroidery | More personality, and one knows at a glance which course is open |
| Themes change colours, titles, shapes and pictures, never the position of anything | Nothing has to be learned again when changing language |
| Pictures show their name in the language | They teach too |
| Blue, red and green labels with different shapes for the genders | A habit of German schools; the shape helps those who do not tell colours apart |
| No points, lives or rankings | Interest comes from variety, topics and visible progress |
| "Hoy" shows the week with the days practised and the days in a row; it opens a month with the languages of each day | Requested to motivate, not to hook: any language counts, there are no notices or messages of loss, and the best streak stays |
| One missed day of the last week can be recovered with one activity after the session of the day, once a day | A bad day should not spoil a habit, and what recovers it is learning, not paying or waiting |
| The days are kept in the progress of each language without a new format version; older progress gets the days that can still be worked out | A tab with the previous version of the app can still read it |
| Automatic tests with Playwright and axe, only for development | They cover Chromium (the engine of Edge and Chrome), WebKit and accessibility |
| Language and level are changed with the flag, always in sight, and no longer in "Ajustes" | One tap from any screen, and a single place to do it |
| Beginners of German start at A1, but whoever had no level saved stays in B1 | Adding lower levels must not move anybody |
| The study plan is optional and nothing is locked | Some people want a guide and others prefer to choose |
| Units reuse the existing lessons, words and exercises | One course to maintain; the test of the content checks that nothing is left out or repeated |
| The plan states where it differs from its sources | Honest: for example, French and Romanian programmes introduce the past already in A1 |
| Podcasts and channels are plain links to their own pages, chosen by level | Real language from outside, without loading anything or copying it |
| Words of a unit do not hold back its lessons | They are learned a few each day |
| The tests never open the installed Edge | Each hidden Edge causes a failed Windows sign-in, and ten of them lock the account |
| New levels are written as short text files that `tools/course.mjs` checks and turns into JSON | It will be done many times: less to write and to review, and always the same checks |
| `npm run release` tests, publishes, waits for the public site and visits it | The same steps each time, and nothing goes out if a test fails |

## Ideas for later

- Add level B1 to French, Italian, Portuguese and Romanian (see [docs/NEW_COURSE.md](docs/NEW_COURSE.md)).
- Let learners choose the language they translate from, and translate the interface.
