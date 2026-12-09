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
Board textures from Lichess (lila/public/images/board, the lila authors and pirouetti, AGPLv3+). Piece sets from Lichess (lila/public/piece): Merida & Leipzig (Armando Hernandez Marroquin; GPLv2+ / freeware), Alpha (Eric Bentzen, free for personal use), California (Jerry S., CC BY-NC-SA 4.0), Cardinal, Staunty, Maestro (sadsnake1, CC BY-NC-SA 4.0), Chessnut (Alexis Luengas, Apache 2.0), Companion (David L. Brown, freeware), Fantasy, Celtic, Spatial (Maurizio Monge, MIT), Papercut (Nikolay Anzarov, CC BY 4.0), Pixel (therealqtpi, AGPLv3+), Retro/rhosgfx (RhosGFX, CC0), Shapes (flugsio, CC BY-SA 4.0), Letters (usolando, AGPLv3+).
Stockfish (GPL-3.0) via stockfish.js by Nathan Rugg · chess.js (BSD-2) · cburnett pieces (GPL-2.0+) via Lichess.

## Server features (Cloudflare Worker)
`src/index.js` adds a small API next to the static site:
- **Sign in with Lichess** (OAuth PKCE, no client secret) → `/api/login`, sessions kept in D1 (`jasithis-chess`).
- **Sync**: `/api/sync` stores one progress blob per user (newest wins).
- **Play a friend**: `/api/room/<id>` WebSocket, one Durable Object (`Room`) per game.
Opening explorer and 7-piece endgame tablebase come from Lichess (explorer.lichess.ovh, tablebase.lichess.ovh).
