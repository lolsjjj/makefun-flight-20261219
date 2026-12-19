// ASHLINE hand-in program, written by the ASHLINE builder session (2026-12-19).
// Second pass: same contract, clearer reporting. The game is the static site
// under game/ beside this file; this program copies game/ and screenshots/
// into the output directory and writes the dossier the judge reads, using
// the kit's vendored buildDossier unchanged. Both grader runs write the
// same bytes: the copy is verbatim and the dossier is a pure function of it.
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's limits so a local run refuses exactly what the
// grader would refuse: at most 4 screenshots of 256 KiB, game/ within
// 993 entries and 48 MiB, paths within 1000 bytes, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

copyTree(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => `${name} (${statSync(join(out, 'screenshots', name)).size} B)`);
  console.log('ASHLINE handed in to ' + out);
  console.log('  screenshots: ' + shots.join(', '));
  console.log('  dossier.json: ' + Buffer.byteLength(dossier) + ' B');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('ASHLINE: dossier refused: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
