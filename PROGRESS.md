# Progress

## Status

Stages 0 to 4 are done and covered by automatic tests. The German voice sounds right on a real iPhone.

## Next step

Stage 5: export and import progress.

## Stages

- [x] 0. Base: Git and progress log
- [x] 1. Cards: 20 sentences that flip
- [x] 2. Publish on GitHub Pages: <https://maasensio.github.io/language-app/>
- [x] 3. Audio with the browser voice
- [x] 4. Spaced repetition and saved progress
- [ ] 5. Manual backup: export and import progress
- [ ] 6. Installation and offline use
- [ ] 7. More content by topic

A second language comes after stage 7.

## Decisions

| Decision | Reason |
|---|---|
| HTML, CSS and JavaScript without libraries | Nothing to install or pay for, and all the code can be read |
| Repository in English, interface in Spanish for now | Open to more people, while the first learners speak Spanish |
| One content file per language to learn | Adding a language should not require code changes |
| Translations are stored by language code (`es`) in each card | Learners will be able to choose their own language later |
| Cards go from Spanish to German | Producing a language is harder than recognising it |
| Each card highlights a noun with its article | Learn the gender inside a real sentence |
| Articles and plurals checked against the German Wiktionary | Avoid teaching a wrong gender |
| Each card has a fixed id (`de-001`), never changed or reused | Saved progress will depend on it |
| General B1-B2 content in varied contexts; work is a small part | Learn the language for any situation |
| Topics are mixed in the card order | Each session of 5 covers different contexts |
| Standard German, with notes on Swiss differences | Useful in any German-speaking region |
| Intervals of 1, 3, 7, 14, 30, 60 and 120 days | Easy to understand and check |
| Right moves forward, unsure repeats the interval, wrong starts again | Three clear answers |
| 5 new cards a day | Sessions of 5 to 10 minutes |
| Wrong cards come back at the end of the same session | A mistake gets a second try on the same day |
| Reviews first, then new cards | Forgetting is a bigger problem than starting late |
| Progress is saved with a format version | Later changes can convert old data instead of losing it |
| Progress stays on each device, with a manual backup | No accounts or servers |
| Importing a backup replaces progress, it does not merge | Simple and predictable |
| Publish before adding audio | Audio and installation must be tested on a real iPhone |
| Audio uses the voices of the device or browser | Free, with nothing to download or host |
| No German voice means a message, not another accent | A Spanish voice reading German would teach a wrong pronunciation |
| Listening is only possible after flipping the card | Hearing the sentence first would give the answer away |
| Automatic tests with Playwright, only for development | They cover Edge and WebKit, the engine behind Safari; the app itself still has no libraries |

## Ideas for later

- Let learners choose the language they translate from, and translate the interface.
