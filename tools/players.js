/* Simulated players, used to measure the rules and to balance the levels.

   random   plays any legal move
   casual   notices about half of the possible moves, judges only what a swap clears
            straight away, and is a little inconsistent
   careful  sees every move and works out everything that can be foreseen, including
            cascades and the forecast row

   None of them can see sprites that the game has not shown to the player. */
'use strict';
const FW = require('../game/js/engine.js');
const { TYPE, SPEC, METER_MAX } = FW;

/* What an unused special is worth, in the same units as workLeft. Measured, not
   guessed: at three times these values the careful player hoards specials and needs
   up to three times as many moves. */
const WORTH = { [SPEC.GUST_H]: 0.7, [SPEC.GUST_V]: 0.7, [SPEC.COMET]: 0.7, [SPEC.THUNDER]: 1.05, [SPEC.PRISM]: 1.75 };

/* Work still to do, as one number. Lower is better. Unused specials count in the
   player's favour, but only up to a share of the work that is left: once a level is
   nearly finished there is no point in saving them. */
function workLeft(g) {
  let work = 0, nuisance = 0, saved = 0;
  const wants = {};
  for (const goal of g.goals) if (goal.left > 0) { wants[goal.type] = true; if (goal.type === 'collect') work += goal.left; if (goal.type === 'seed') work += goal.left * 7; }
  const { W, cells, bottom } = g.geo;
  for (const i of cells) {
    const t = g.type[i];
    if (wants.mist) work += g.mist[i] * 2.6;
    if (t === TYPE.GLOOM) { if (wants.gloom) work += g.hp[i] * 2.6; else nuisance += g.hp[i] * 0.7; }
    else if (t === TYPE.SMOG) { if (wants.smog) work += 3.2; else nuisance += 1.6; }
    else if (t === TYPE.SPECIAL) saved += WORTH[g.spec[i]];
    else if (t === TYPE.SEED) work += (((bottom[i % W] / W) | 0) - ((i / W) | 0)) * 1.1;
    if (g.frost[i]) { if (wants.frost) work += g.frost[i] * 2.6; else nuisance += g.frost[i] * 0.7; }
  }
  for (const e of g.greys) if (e.hp > 0) { if (wants.grey) work += e.hp * 2.2; else nuisance += e.hp * 0.4; }
  return work + nuisance - Math.min(saved, work * 0.4);
}

function choose(g, rng, player) {
  const moves = g.legalMoves();
  if (player === 'random') return rng.pick(moves);
  const casual = player === 'casual';
  const before = workLeft(g);
  let best = null, bs = -Infinity;
  for (const m of moves) {
    const special = g.type[m.a] === TYPE.SPECIAL || (m.b >= 0 && g.type[m.b] === TYPE.SPECIAL);
    if (casual && rng.next() > (special ? 0.8 : 0.5)) continue;
    const after = g.preview(m, casual);
    const s = before - workLeft(after) + 0.04 * after.stats.pops + rng.next() * (casual ? 2.4 : 0.15);
    if (s > bs) { bs = s; best = m; }
  }
  return best || rng.pick(moves);
}

/* Play until the goals are met. Returns how many moves that took, so one batch of
   games gives the win rate for every possible move limit. */
function play(level, seed, player, opts = {}) {
  const g = new FW.Game(level, seed, { record: false, ...opts.game });
  const rng = new FW.Rng(seed * 7919 + 17), cap = opts.cap || 120;
  g.moves = cap;
  const steps = [];
  while (g.status === 'play') {
    if (g.meter >= METER_MAX && opts.burst !== false) g.burst();
    const m = choose(g, rng, player);
    if (m.b < 0) g.tap(m.a); else g.swap(m.a, m.b);
    steps.push(g.step);
    if (opts.onMove) opts.onMove(g, m);
  }
  return { won: g.status === 'won', moves: g.moveCount, score: g.score, stats: g.stats, steps, left: g.goals.map((x) => x.left), game: g };
}

module.exports = { play, choose, workLeft };
