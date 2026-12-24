# Progress

## Status

Stage 1 (cards) is done. Stage 2 (publishing) is in progress.

## Next step

Publish on GitHub Pages and test on a real iPhone.

## Stages

- [x] 0. Base: Git and progress log
- [x] 1. Cards: 20 sentences that flip
- [ ] 2. Publish on GitHub Pages
- [ ] 3. Audio with the browser voice
- [ ] 4. Spaced repetition and saved progress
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
| Progress stays on each device, with a manual backup | No accounts or servers |
| Importing a backup replaces progress, it does not merge | Simple and predictable |
| Publish before adding audio | Audio and installation must be tested on a real iPhone |

## Ideas for later

- Let learners choose the language they translate from, and translate the interface.
