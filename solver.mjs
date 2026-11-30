// Solver pipeline for one cube. Every stage is budgeted in search nodes, never by the
// clock, so two runs of the program produce byte-identical output.
//
//   1. Screening: the two-phase search runs briefly on all 48 views of the cube (the 24
//      rotations, each as itself and as its inverse) and keeps the best solution.
//   2. Deepening: the three views that screened best are searched again with a much
//      larger node budget.
//   3. The best sequence is reduced (same-face merges) and polished by the window
//      optimizer, which replaces short windows by shorter equivalent sequences.
//   Every candidate is verified against the cube before it is kept, and the verified
//   shortest wins; the stage-1 fallback (the baseline's own setting) seeds the search
//   so a solution always exists.
import { solve } from './twophase.mjs';
import { ROTATIONS, rotatedCube, inverseCube, mapMovesBack, invertMoves, reduceMoves } from './views.mjs';
import { optimizeSolution } from './winopt.mjs';

const SCREEN_NODES = 200_000; // per view, 48 views
const DEEPEN_NODES = 17_000_000; // per view, 3 views
const DEEPEN_VIEWS = 3;
const WINOPT_NODES = 400_000; // per cube

export function solveCube(cube, facelets) {
  const views = [];
  for (const v of ROTATIONS) {
    const rc = rotatedCube(facelets, v);
    views.push({ cube: rc, inv: false, v });
    views.push({ cube: inverseCube(rc), inv: true, v });
  }
  const back = (vw, moves) => mapMovesBack(vw.inv ? invertMoves(moves) : moves, vw.v);
  const solves = (moves) => moves !== null && cube.clone().apply(moves).isSolved();

  let best = null;
  const consider = (moves) => {
    if (moves && (!best || moves.length < best.length) && solves(moves)) best = moves;
  };

  // Fallback first: the house baseline's own search, so `best` is never null.
  const fb = solve(cube, { maxLength: 22, first: true });
  if (fb.moves) best = fb.moves;

  // Stage 1: screening.
  const screened = views.map((vw, i) => {
    const r = solve(vw.cube, { maxLength: 22, nodes: SCREEN_NODES, first: false });
    if (r.moves) consider(back(vw, r.moves));
    return { i, len: r.moves ? r.moves.length : 99 };
  });

  // Stage 2: deepen the best-screened views (ties broken by view index: deterministic).
  screened.sort((a, b) => a.len - b.len || a.i - b.i);
  for (const { i } of screened.slice(0, DEEPEN_VIEWS)) {
    const vw = views[i];
    const r = solve(vw.cube, { maxLength: 22, nodes: DEEPEN_NODES, first: false });
    if (r.moves) consider(back(vw, r.moves));
  }

  // Stage 3: reduce, then window-polish; keep only a verified improvement.
  if (best) {
    const reduced = reduceMoves(best);
    if (solves(reduced) && reduced.length <= best.length) best = reduced;
    const polished = optimizeSolution(best, { nodeBudget: WINOPT_NODES });
    if (polished.length < best.length && solves(polished)) best = polished;
  }
  return best;
}
