# Jasithis Chess

A personal chess trainer that runs entirely in the browser: game import and review from chess.com and Lichess, "fix my mistakes", a weakness report, puzzles (Lichess, your own mistakes, Puzzle Storm), openings, endgames, notation drills and play against Stockfish 19.

## Layout
- `public/` — the whole website (this is what gets deployed)
- `public/engine/` — Stockfish 19 lite WASM builds (GPL-3.0, see `Copying.txt`)
- `wrangler.jsonc` — tells Cloudflare to serve `public/` as a static site

## Deploying
Connected to Cloudflare Workers Builds: every push to `main` redeploys automatically.
When you change files in `public/`, also bump `VERSION` in `public/sw.js` so installed copies pick up the update.

## Credits
Stockfish (GPL-3.0) via stockfish.js by Nathan Rugg · chess.js (BSD-2) · cburnett pieces (GPL-2.0+) via Lichess.
