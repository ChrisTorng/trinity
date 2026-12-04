# Into which Trinitarian heresy hast thou fallen?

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

- `src/quiz.ts`: the whole book as data. Questions (`kind: 'q'`) point to other questions or to verdicts (`kind: 'r'`). Mark exactly one answer per question `orthodox: true`; that path is the trunk of the tree and the score.
- `src/margin.ts`: the scribe's marginal notes, one per page.
- `src/quill.ts`, `src/drollery.ts`: the marginal drawings. `quill.ts` is the pen: strokes that swell and thin with the angle of the nib, tempera washes, hatching, gold leaf. `drollery.ts` is the cast (the rabbit knight, Pangur, the bishop-snail…) and which page gets which. `scripts/sheet.html` is a contact sheet of them all, for the dev server.
- `src/graph.ts`: graph checks, shortest paths for deep links, scoring, Roman numerals.
- `src/folio.ts`: composes each page on Canvas2D into two layers. `ink` is what the scribe wrote. `mat` carries gold leaf (green channel) and how high it stands off the skin (red channel). Also the Scutum Fidei, the tree layout and the wax seals.
- `src/gl.ts`, `src/shaders.ts`: raw WebGL2, no libraries. Procedural vellum, iron-gall ink, burnished and cracked gold that catches the candle, the cylinder page curl with ink showing through the verso, and the seal drop.
- `src/main.ts`: routing (`#creed-word-son`, `#arbor-…` for the tree), the candle following the pointer, transparent buttons laid over the page for keyboard and screen readers (number keys pick answers, ← goes back).
- `src/audio.ts`: every sound synthesised with WebAudio: page turns, quill scratches, the stamp, an inharmonic church bell, a small choir.

Without WebGL2 the book falls back to flat 2D pages. `prefers-reduced-motion` turns pages without the curl and places seals without the drop.

On a wide screen the book lies open: the right-hand page is the question, and the facing page shows the road so far with a marginal drawing and note. On a narrow one it is a single leaf, with the marginalia at the foot where there is room. Each right answer carries a `settled` story, told on the next page: the facing page in an open book, the head of the next question on a single leaf. Knots and leaves on the Tree of Heresies open their questions and verdicts. The cover's footer leads to a colophon (`#colophon`): credits, thanks, and a link to the 2024 original. The Tree of Heresies carries a key to the wax colours. Pages can be dragged over by hand (back from anywhere; forward where there is only one way on). "Share thy verdict" makes a 1200×630 picture of the verdict; Link previews use `public/og.jpg`. Live at https://heresy.rachelshu.com and https://blesswrong.com (Vercel project `trinity-gor4`, which rebuilds on every push to `master`).

`public/original/` is the 2024 version, prebuilt and served at `/original/`: commit 804c098, made at a Christmas hackathon with Manifold's Manicode harness. To rebuild it, check out that commit and run `npx vite build --base=/original/`.

Fonts: EB Garamond and Uncial Antiqua (SIL OFL, via Fontsource). The scribe's marginal notes are in BC Unciala (petit), served by Adobe Fonts from Rachel's web project (kit `jio5brg`, which only serves the listed domains); everywhere else they fall back to Uncial Antiqua.
