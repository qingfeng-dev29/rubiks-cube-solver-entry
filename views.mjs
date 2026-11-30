// Views of a cube for the two-phase search: the 24 whole-cube rotations (conjugation)
// and the inverse. A solution found in a rotated frame maps back by renaming each move's
// face; a solution of the inverse cube maps back by reversing and inverting the moves.
// Both preserve length, so the search simply keeps the shortest mapped-back solution.
import { Cube, FACES } from './cube.mjs';

const NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
// 3D position of a facelet, from the net in cube.mjs's header (x right, y up, z front).
function faceletPos(face, r, c) {
  switch (face) {
    case 'U': return [c - 1, 1, r - 1];
    case 'D': return [c - 1, -1, 1 - r];
    case 'F': return [c - 1, 1 - r, 1];
    case 'B': return [1 - c, 1 - r, -1];
    case 'R': return [1, 1 - r, 1 - c];
    case 'L': return [-1, 1 - r, c - 1];
  }
}
const FACELETS = [];
for (const f of FACES) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
  FACELETS.push({ pos: faceletPos(f, r, c), normal: NORMALS[f] });
const keyOf = (p, n) => [...p, ...n].join(',');
const INDEX = new Map(FACELETS.map((fl, i) => [keyOf(fl.pos, fl.normal), i]));

function rotationMatrices() {
  const mats = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const det3 = (m) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  for (const p of perms) for (let s = 0; s < 8; s++) {
    const signs = [(s & 1) ? -1 : 1, (s & 2) ? -1 : 1, (s & 4) ? -1 : 1];
    const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let row = 0; row < 3; row++) m[row][p[row]] = signs[row];
    if (det3(m) === 1) mats.push(m);
  }
  return mats;
}
const applyM = (m, v) => [0, 1, 2].map((r) => m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2]);

// A view: perm moves each sticker; rename maps each colour letter to the face its centre
// moved to (renaming the rotated string restores the fixed centres fromFacelets needs);
// faceMap maps a move's face in the rotated frame back to the original frame.
function rotationView(M) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) perm[i] = INDEX.get(keyOf(applyM(M, FACELETS[i].pos), applyM(M, FACELETS[i].normal)));
  const centerTarget = {};
  for (let f = 0; f < 6; f++) centerTarget[FACES[f]] = FACES[(perm[9 * f + 4] / 9) | 0];
  const faceMap = {};
  for (const f of FACES) faceMap[centerTarget[f]] = f;
  return { perm, rename: centerTarget, faceMap };
}
export const ROTATIONS = rotationMatrices().map(rotationView);

export function rotatedCube(facelets, view) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[view.perm[i]] = view.rename[facelets[i]];
  return Cube.fromFacelets(out.join(''));
}
export function mapMovesBack(moves, view) {
  return moves.map((m) => FACES.indexOf(view.faceMap[FACES[(m / 3) | 0]]) * 3 + (m % 3));
}

export function inverseCube(cube) {
  const c = new Cube();
  for (let i = 0; i < 8; i++) { c.cp[cube.cp[i]] = i; c.co[cube.cp[i]] = (3 - cube.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { c.ep[cube.ep[i]] = i; c.eo[cube.ep[i]] = cube.eo[i]; }
  return c;
}
const INV_P = [2, 1, 0];
export const invertMoves = (moves) => moves.slice().reverse().map((m) => ((m / 3) | 0) * 3 + INV_P[m % 3]);

// Sequence reduction: merge same-face moves, including two same-face moves separated by
// a single opposite-face move (opposite faces commute). Equivalence-preserving.
const Q = [1, 2, 3]; // move power -> quarter turns
const P_OF_Q = [0, 0, 1, 2]; // quarter turns -> move power
const OPPF = [3, 4, 5, 0, 1, 2];
export function reduceMoves(moves) {
  const ms = moves.map((m) => [(m / 3) | 0, Q[m % 3]]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i + 1 < ms.length; i++) {
      if (ms[i][0] === ms[i + 1][0]) {
        const q = (ms[i][1] + ms[i + 1][1]) % 4;
        ms.splice(i, 2, ...(q ? [[ms[i][0], q]] : []));
        changed = true; break;
      }
      if (i + 2 < ms.length && ms[i][0] === ms[i + 2][0] && ms[i + 1][0] === OPPF[ms[i][0]]) {
        const q = (ms[i][1] + ms[i + 2][1]) % 4;
        const mid = ms[i + 1];
        ms.splice(i, 3, ...(q ? [[ms[i][0], q], mid] : [mid]));
        changed = true; break;
      }
    }
  }
  return ms.map(([f, q]) => f * 3 + P_OF_Q[q]);
}
