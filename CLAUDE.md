# Notes for Claude: trinity

A quiz in the form of an illuminated manuscript. Answer questions about the Trinity and the person of Christ, turn the vellum pages, and receive a verdict sealed in wax: ANATHEMA SIT for most of the ancient heresies, NIHIL OBSTAT if you make it through all eighteen dilemmas. Afterwards the Tree of Heresies shows every road through the book with yours in gold.

This is a greenfield remake of the 2024 version (wearsshoes/trinity): same questions and jokes, with every ending now reachable and a few more heresies added.

## Running it

```sh
npm install
npm run dev        # local server with hot reload
npm run build      # dist/index.html, one self-contained file (fonts and all)
npm run check      # verifies the quiz graph: reachability, dangling links, one orthodox answer per question
npm run typecheck
```

## How it's made

- `src/quiz.ts`: the whole book as data. Questions (`kind: 'q'`) point to other questions or to verdicts (`kind: 'r'`). Mark exactly one answer per question `orthodox: true`; that path is the trunk of the tree and the score. Give that answer a `settled` story (how it came to be the right answer); the next page tells it under RIGHTLY ANSWERED. A verdict with `cont` lets the reader read on.
- `src/graph.ts`: graph checks, shortest paths for deep links, scoring, Roman numerals.
- `src/folio.ts`: composes each page on Canvas2D into two layers. `ink` is what the scribe wrote. `mat` carries gold leaf (green channel) and how high it stands off the skin (red channel). Also the Scutum Fidei, the tree layout and the wax seals.
- `src/gl.ts`, `src/shaders.ts`: raw WebGL2, no libraries. Procedural vellum, iron-gall ink, burnished and cracked gold that catches the candle, the cylinder page curl with ink showing through the verso, and the seal drop.
- `src/margin.ts`, `src/quill.ts`, `src/drollery.ts`: the scribe's marginal notes, the quill that draws (nib-angle strokes, tempera washes, hatching, gold), and the cast of marginal creatures with the pages they belong to. View them all at `/scripts/sheet.html` on the dev server.
- `src/main.ts`: routing (`#creed-word-son`, `#arbor-…` for the tree), the candle following the pointer, transparent buttons laid over the page for keyboard and screen readers (number keys pick answers, ← goes back).
- `src/audio.ts`: every sound synthesised with WebAudio: page turns, quill scratches, the stamp, an inharmonic church bell, a small choir.

Without WebGL2 the book falls back to flat 2D pages. `prefers-reduced-motion` turns pages without the curl and places seals without the drop.

## Conventions

- Run `npm run check` and `npx tsc` after editing `src/quiz.ts`. Blurbs should be historically accurate and keep the dry, slightly archaic voice.
- Visual testing: headless Chrome with `--use-angle=swiftshader` runs at ~4 fps, so freeze time with `window.__book.hold(t)` (and read it with `window.__book.now()`) to capture mid-turn or mid-seal frames.
