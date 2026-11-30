# Rubik's Cube solver — entry for rubiks-cube-solver-01

`main.ts` reads each instance's `cube.txt` (54 facelets, Kociemba's order) from
`$MAKEFUN_INPUT_DIR/<id>/` and writes a half-turn-metric move string to
`$MAKEFUN_OUTPUT_DIR/<id>/solution.txt`. One run answers the whole set; every budget
below is a count of search nodes, never the clock, so repeated runs are byte-identical.

## Method

1. **Two-phase search, many views.** The core is Herbert Kociemba's two-phase
   algorithm as implemented by cubejs (`cube.mjs`, `twophase.mjs`, from the kit's
   house baseline — see Attribution). Instead of the baseline's single first-solution
   search, the solver runs the search — with `first: false`, so it keeps looking for
   shorter solutions until its node budget is spent — on **48 views** of the cube:
   the 24 whole-cube rotations (conjugation, which changes which axis phase 1 treats
   as the UD axis) and the inverse of each. Solutions map back to the original frame
   (face renaming for rotations, reversal plus inversion for inverses) at the same
   length; the shortest wins.
2. **Screen, then deepen.** All 48 views get a small node budget; the three that
   screened best are searched again with a much larger one.
3. **Reduction.** Adjacent same-face moves are merged, including pairs separated by
   a single opposite-face move (opposite faces commute).
4. **Window polish.** An IDA* search with three small pattern databases built at
   run time (corner orientation 3^7, edge orientation 2^11, corner permutation 8!)
   looks for a shorter sequence with the same group element as each short window of
   the solution and splices it in. Every candidate is verified against the cube
   before it is kept.

## Attribution

`cube.mjs` and `twophase.mjs` are the kit baseline's port of cubejs 1.3.2
(https://github.com/ldez/cubejs): `src/cube.coffee`'s cubie model and face turns, and
`src/solve.coffee`'s two-phase coordinates, move and pruning tables and search,
ported to ES modules by make.fun. cubejs is MIT-licensed, Copyright (c) 2013–2017
Petri Lehtinen <petri@digip.org> and Copyright (c) 2018 Ludovic Fernandez; its full
licence text is in `LICENSE` beside this file. The multi-view driver, the reduction
and the window optimizer (`views.mjs`, `solver.mjs`, `winopt.mjs`, `main.ts`) are
this entry's own work, also under the MIT licence in `LICENSE`.
