# web

Chess puzzle trainer: pick a topic, solve puzzles one by one along the roadmap.

## Run

    npm install
    npm run dev      # http://localhost:5173
    npm test         # checks that all puzzles are solvable
    npm run build    # static site in dist/

On Windows, run `npm test` from a path with an upper-case drive letter (`D:\...`),
otherwise Vitest fails with "Cannot read properties of undefined (reading 'config')".

## Data

Puzzles are read from `../extractor/puzzles.json`; rebuild after changing it.
Progress is stored in the browser (localStorage), so it does not follow you to another device.

## Files

| File | Purpose |
|---|---|
| `src/puzzle.ts` | Decides whether a move is right (no UI) |
| `src/Trainer.tsx` | Board, hints, solution, promotion |
| `src/Roadmap.tsx` | Zigzag path on the right |
| `src/App.tsx` | Layout, topic choice, progress |

The puzzle content comes from a copyrighted book, so keep the site for personal use.
