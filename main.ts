// Entry for make.fun's rubiks-cube-solver-01: reads each instance's cube.txt from
// $MAKEFUN_INPUT_DIR/<id>/, solves it, and writes $MAKEFUN_OUTPUT_DIR/<id>/solution.txt.
// Method (see README.md): Kociemba two-phase search (the kit baseline's tables and search,
// from cubejs, MIT) run over the cube's 24 rotations and their inverses with node-count
// budgets, then sequence reduction and an IDA* window polish. Deterministic: all budgets
// are node counts, never the clock.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables } from './twophase.mjs';
import { initWinOpt } from './winopt.mjs';
import { solveCube } from './solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
initWinOpt();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube, facelets) ?? [];
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
