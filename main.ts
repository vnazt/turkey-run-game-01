// GOBBLE DASH — main.ts (make.fun hand-in program)
//
// Copies the game/ and screenshots/ folders from beside this file into the
// grader output directory, then writes /output/dossier.json using the kit's
// buildDossier helper. Standard library only; no network, no randomness —
// running it twice produces a byte-identical dossier.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

const gameSrc = join(here, 'game');
const shotsSrc = join(here, 'screenshots');

if (!existsSync(gameSrc)) throw new Error('game/ folder missing next to main.ts');
if (!existsSync(shotsSrc)) throw new Error('screenshots/ folder missing next to main.ts');

cpSync(gameSrc, join(out, 'game'), { recursive: true });
cpSync(shotsSrc, join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

// buildDossier returns the dossier as raw JSON bytes (a Uint8Array).
// Write those bytes verbatim — stringifying them would corrupt the file.
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('dossier written to ' + join(out, 'dossier.json'));
const parsed = JSON.parse(Buffer.from(dossier).toString('utf8'));
console.log('dossier keys: ' + Object.keys(parsed).join(', '));
