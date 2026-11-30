// Window optimizer: replace a contiguous window of a solution by a shorter equivalent
// sequence (same group element), found by IDA* with small pattern tables (twist/flip/cp).
// Deterministic: node budgets only, no clock, no randomness.
import { Cube } from './cube.mjs';

const MOVES = [];
for (let f = 0; f < 6; f++) for (let p = 0; p < 3; p++) {
  const c = new Cube().turn(f * 3 + p);
  MOVES.push({ cp: c.cp, co: c.co, ep: c.ep, eo: c.eo });
}
const INV = (m) => ((m / 3) | 0) * 3 + [2, 1, 0][m % 3];

function twistCoord(co) { let x = 0; for (let i = 0; i < 7; i++) x = x * 3 + co[i]; return x; }
function flipCoord(eo) { let x = 0; for (let i = 0; i < 11; i++) x = x * 2 + eo[i]; return x; }
function cpCoord(cp) {
  let x = 0;
  for (let i = 0; i < 8; i++) { let n = 0; for (let j = i + 1; j < 8; j++) if (cp[j] < cp[i]) n++; x = x * (8 - i) + n; }
  return x;
}
function buildCoord(size, coordOf, repOf) {
  const trans = new Int32Array(size * 18);
  const tcp = new Array(8), tco = new Array(8), tep = new Array(12), teo = new Array(12);
  for (let x = 0; x < size; x++) {
    const r = repOf(x);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let i = 0; i < 8; i++) { const s = mv.cp[i]; tcp[i] = r[0][s]; tco[i] = (r[1][s] + mv.co[i]) % 3; }
      for (let i = 0; i < 12; i++) { const s = mv.ep[i]; tep[i] = r[2][s]; teo[i] = (r[3][s] + mv.eo[i]) % 2; }
      trans[x * 18 + m] = coordOf(tcp, tco, tep, teo);
    }
  }
  const dist = new Uint8Array(size).fill(255);
  dist[0] = 0;
  let frontier = [0], d = 0;
  while (frontier.length) {
    const next = [];
    for (const x of frontier) for (let m = 0; m < 18; m++) {
      const y = trans[x * 18 + m];
      if (dist[y] === 255) { dist[y] = d + 1; next.push(y); }
    }
    frontier = next; d++;
  }
  return { trans, dist };
}
function repTwist(x) {
  const co = new Array(8).fill(0); let s = 0;
  for (let i = 6; i >= 0; i--) { co[i] = x % 3; s += co[i]; x = (x / 3) | 0; }
  co[7] = (3 - (s % 3)) % 3;
  return [[0, 1, 2, 3, 4, 5, 6, 7], co, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], new Array(12).fill(0)];
}
function repFlip(x) {
  const eo = new Array(12).fill(0); let s = 0;
  for (let i = 10; i >= 0; i--) { eo[i] = x % 2; s += eo[i]; x = (x / 2) | 0; }
  eo[11] = s % 2;
  return [[0, 1, 2, 3, 4, 5, 6, 7], new Array(8).fill(0), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo];
}
function repCp(x) {
  const cp = new Array(8); const avail = [0, 1, 2, 3, 4, 5, 6, 7];
  const F = [5040, 720, 120, 24, 6, 2, 1, 1];
  for (let i = 0; i < 8; i++) { const k = (x / F[i]) | 0; x -= k * F[i]; cp[i] = avail.splice(k, 1)[0]; }
  return [cp, new Array(8).fill(0), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], new Array(12).fill(0)];
}

let T = null;
export function initWinOpt() {
  if (T) return;
  T = {
    twist: buildCoord(2187, (cp, co) => twistCoord(co), repTwist),
    flip: buildCoord(2048, (cp, co, ep, eo) => flipCoord(eo), repFlip),
    cp: buildCoord(40320, (cp) => cpCoord(cp), repCp),
  };
}

const OPPF = [3, 4, 5, 0, 1, 2];
const tcp = new Int8Array(8), tco = new Int8Array(8), tep = new Int8Array(12), teo = new Int8Array(12);

// Shortest sequence whose group element equals `window`'s, of length < window.length.
// budget: {left} shared node budget (mutated). Returns the sequence or null.
export function shortenWindow(window, budget) {
  initWinOpt();
  const el = new Cube().apply(window);
  const cp = Int8Array.from(el.cp), co = Int8Array.from(el.co), ep = Int8Array.from(el.ep), eo = Int8Array.from(el.eo);
  let tc = twistCoord(co), fc = flipCoord(eo), cc = cpCoord(cp);
  const h0 = Math.max(T.twist.dist[tc], T.flip.dist[fc], T.cp.dist[cc]);
  if (h0 >= window.length) return null;
  const path = [];
  let aborted = false;
  function applyInPlace(m) {
    const mv = MOVES[m];
    for (let i = 0; i < 8; i++) { const s = mv.cp[i]; tcp[i] = cp[s]; tco[i] = (co[s] + mv.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { const s = mv.ep[i]; tep[i] = ep[s]; teo[i] = (eo[s] + mv.eo[i]) % 2; }
    cp.set(tcp); co.set(tco); ep.set(tep); eo.set(teo);
    tc = T.twist.trans[tc * 18 + m]; fc = T.flip.trans[fc * 18 + m]; cc = T.cp.trans[cc * 18 + m];
  }
  function solved() {
    if (tc !== 0 || fc !== 0 || cc !== 0) return false;
    for (let i = 0; i < 12; i++) if (ep[i] !== i) return false;
    return true;
  }
  function dfs(depth, bound, lastFace) {
    if (--budget.left < 0) { aborted = true; return false; }
    const h = Math.max(T.twist.dist[tc], T.flip.dist[fc], T.cp.dist[cc]);
    if (h === 0) return solved();
    if (depth + h > bound) return false;
    for (let f = 0; f < 6; f++) {
      if (f === lastFace) continue;
      if (lastFace >= 0 && f === OPPF[lastFace] && f < lastFace) continue;
      for (let p = 0; p < 3; p++) {
        const m = f * 3 + p;
        applyInPlace(m);
        path.push(m);
        if (dfs(depth + 1, bound, f)) return true;
        path.pop();
        applyInPlace(INV(m));
        if (aborted) return false;
      }
    }
    return false;
  }
  for (let bound = h0; bound < window.length; bound++) {
    aborted = false;
    path.length = 0;
    cp.set(el.cp); co.set(el.co); ep.set(el.ep); eo.set(el.eo);
    tc = twistCoord(co); fc = flipCoord(eo); cc = cpCoord(cp);
    // dfs finds S with S . el = solved (S = el^-1 as a group element); the window's
    // equivalent is S^-1, of the same length, which applied to the solved cube gives el.
    if (dfs(0, bound, -1)) return path.slice().reverse().map((m) => INV(m));
    if (aborted) return null;
  }
  return null;
}

// Optimize a full solution with a shared deterministic node budget.
export function optimizeSolution(moves, { maxWindow = 9, nodeBudget = 2_000_000, rounds = 2 } = {}) {
  initWinOpt();
  const budget = { left: nodeBudget };
  let ms = moves.slice();
  for (let round = 0; round < rounds && budget.left > 0; round++) {
    let improved = false;
    for (let k = Math.min(maxWindow, ms.length); k >= 5 && budget.left > 0; k--) {
      for (let i = 0; i + k <= ms.length && budget.left > 0; i++) {
        const shorter = shortenWindow(ms.slice(i, i + k), budget);
        if (shorter && shorter.length < k) {
          ms = [...ms.slice(0, i), ...shorter, ...ms.slice(i + k)];
          improved = true;
          i--; // rescan around the splice (the loop's i++ cancels)
        }
      }
    }
    if (!improved) break;
  }
  return ms;
}
