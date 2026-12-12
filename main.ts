// main.ts — hand-in program for When the Mountain Calls (Node 22,
// standard library only). The game itself is game/: plain static files
// a desktop browser opens offline. This program copies game/ and
// screenshots/ to /output and writes /output/dossier.json with
// make.fun's vendored game library, unchanged, so the gate's rebuild
// matches byte for byte.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)
// The game: nine seeded regions, one @, one quest per seed (relic,
// curse or beast), a true clue, gear that gates the chasm, the dark,
// the mist and the glacier, intents declared a turn early so ordinary
// encounters are choices, a pass that changes for the road home, and
// permadeath with the run's outcome reported.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate scorer's caps: dossier source text, screenshot count/size,
// and the game/ file-count, byte and path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written: game/ + screenshots/ handed in.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
