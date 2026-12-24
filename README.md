# Language App

A free web app to learn languages on desktop and mobile. Flashcards are the first feature.
No accounts, no paid services, no gamification.

The first course is German for Spanish speakers (level B1-B2). More languages will follow.

## Run it locally

From the project folder:

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000>. Opening `index.html` with a double click does not work,
because the browser blocks reading the content file that way.

## Structure

- `content/`: one JSON file per language to learn. No code.
- `index.html`, `css/`, `js/`: the app. No language content.
- `PROGRESS.md`: decisions, status and next step.

## Tests

Tests need Node.js, Python and Microsoft Edge. The first time:

```
npm install
npx playwright install webkit
```

Then run `npm test`. It checks the content files and uses the app in Edge and in WebKit,
the engine behind Safari. The real voices of each device still have to be heard by a person.
