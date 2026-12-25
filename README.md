# Language App

A free web app to learn languages with short daily sessions, on desktop and mobile.
No accounts, no paid services, no points or rankings. Progress never leaves the device.

Try it: <https://maasensio.github.io/language-app/>

Courses for Spanish speakers: see `content/index.json`. The interface is in Spanish for now.
**The content has not been reviewed by native speakers yet.** Corrections are welcome.

## What it does

- **Hoy** (today): a guided session of about 10 minutes (or 20 or 30, as you prefer) with reviews, earlier mistakes, new sentences and one activity.
- **Plan** (study plan): units in order with goals, lessons and a final check, for those who prefer to be guided. Based on recognised programmes, with links to free podcasts and channels.
- **Practicar** (practice): vocabulary, grammar, listening, reading, writing, speaking (repeating, one-minute talks and role play), videos and practice exams.
- **Progreso** (progress): what is learned by skill, and what the learner can already do.
- The flag at the top changes language and level. Each language has the look of its country.
- Works offline once opened (except videos), and can be installed on phones and computers.

How it teaches and why: [docs/LEARNING.md](docs/LEARNING.md).

## Run it locally

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000>. Opening `index.html` with a double click does not work.

## Structure

- `content/`: the courses. No code. The format is in [docs/CONTENT.md](docs/CONTENT.md).
- `js/`: the app, in plain JavaScript modules. No sentences of any language to learn.
  - Only calculate: `schedule.js` (reviews), `session.js` (daily session), `plan.js` (study plan), `check.js` (correction).
  - Data: `content.js` (reads courses), `progress.js` (saves progress, settings and backups).
  - Device: `speech.js` (voices), `recorder.js` (microphone), `updates.js` (offline and new versions).
  - Screens: `app.js` (addresses and menu), `exercises.js`, `ui.js` and `views/`.
- `css/`, `fonts/`, `icons/`: the look. The fonts are open (SIL Open Font License, next to each file).
- `tools/`: scripts for development. `sw.js` is generated: run `npm run build` after any change.
- `PROGRESS.md`: decisions, status and next step.

## Add a language

1. Create its folder in `content/` following [docs/CONTENT.md](docs/CONTENT.md).
2. Add it to `content/index.json`.
3. Run `npm run build` and `npm test`.

## Tests

Tests need Node.js. The first time:

```
npm install
npx playwright install --only-shell chromium webkit
```

`npm test` checks the content and uses the app in Chromium, the engine of Edge and Chrome, and in WebKit, the engine behind Safari.
`npm run test:fast` does the same in several parts at once. The real voices, the microphone and
the installation on an iPhone still have to be checked by a person.
