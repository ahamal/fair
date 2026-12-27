/* Sets the move limit and star scores for every level, using simulated players.

   Each level is played many times with no move limit, noting how many moves the
   casual player needed. That one batch gives the win rate for every possible limit,
   so the limit can be chosen to hit the level's target. A second batch, played with
   the chosen limit, gives the scores for two and three stars.

   Run with: node tools/balance.js            all levels, and write game/js/balance.js
             node tools/balance.js 12 15-20   only these levels, print and do not write */
'use strict';
const fs = require('fs'), path = require('path');
const { isMainThread, parentPort } = require('worker_threads');
const FW = require('../game/js/engine.js');
require('../game/js/levels.js');
const { play, choose } = require('./players.js');
const GAMES = +(process.env.GAMES || 600), CAP = 100;
const at = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

function measure(id, games) {
  const level = FW.LEVELS[id - 1], need = [], stuck = [];
  let shuffles = 0, bursts = 0;
  for (let s = 1; s <= games; s++) {
    const r = play(level, s * 13 + id * 1009, 'casual', { cap: CAP });
    need.push(r.won ? r.moves : Infinity); shuffles += r.stats.shuffles; bursts += r.stats.bursts;
    if (!r.won) stuck.push(r.left);
  }
  need.sort((a, b) => a - b);
  const rate = (m) => need.filter((x) => x <= m).length / games;
  let moves = 5;
  for (let m = 5; m <= CAP; m++) if (Math.abs(rate(m) - level.target / 100) < Math.abs(rate(moves) - level.target / 100) - 1e-9) moves = m;
  // The same level with the real limit: win rates for each kind of player, and scores.
  const real = {}, scores = [];
  for (const who of ['random', 'casual', 'careful']) {
    let wins = 0; const left = [], n = who === 'careful' ? Math.round(games / 3) : games, near = [];
    for (let s = 1; s <= n; s++) {
      const g = new FW.Game(level, s * 17 + id * 2003 + 5, { record: false }), rng = new FW.Rng(s * 101 + id);
      g.moves = moves;
      while (g.status === 'play') { if (g.meter >= FW.METER_MAX) g.burst(); const m = choose(g, rng, who); if (m.b < 0) g.tap(m.a); else g.swap(m.a, m.b); }
      if (g.status === 'won') { wins++; left.push(g.moves); if (who === 'casual') { g.finale(); scores.push(g.score); } }
      else near.push(g.goals.reduce((a, x) => a + x.left, 0));
    }
    real[who] = { win: wins / n, left: left.length ? left.reduce((a, b) => a + b, 0) / left.length : 0, near: near.length ? near.filter((x) => x <= 2).length / near.length : 0 };
  }
  scores.sort((a, b) => a - b);
  const tidy = (x) => Math.round(x / 500) * 500;
  return { id, moves, need: { p10: at(need, 0.1), p50: at(need, 0.5), p90: at(need, 0.9), never: stuck.length }, real, shuffles: shuffles / games, bursts: bursts / games, stars: [0, tidy(at(scores, 0.45)), tidy(at(scores, 0.8))], slope: rate(moves + 1) - rate(moves - 1) };
}

if (!isMainThread) parentPort.on('message', (j) => parentPort.postMessage(measure(j.id, j.games)));
else (async () => {
  const pool = require('./pool.js'), args = process.argv.slice(2), ids = [];
  for (const a of args) { const [x, y] = a.split('-').map(Number); for (let i = x; i <= (y || x); i++) ids.push(i); }
  const all = !ids.length; if (all) for (let i = 1; i <= FW.LEVELS.length; i++) ids.push(i);
  const res = await pool(__filename, ids.map((id) => ({ id, games: GAMES })));
  const p = (x) => Math.round(x * 100);
  console.log('  #  name                     moves  need 10/50/90  never  target  casual  careful  random  left  near  shuf  burst');
  for (const r of res) {
    const L = FW.LEVELS[r.id - 1];
    console.log(`${String(r.id).padStart(3)}  ${L.name.padEnd(24)} ${String(r.moves).padStart(4)}   ${String(r.need.p10).padStart(3)}/${String(r.need.p50).padStart(3)}/${String(r.need.p90).padStart(3)}   ${String(r.need.never).padStart(4)}   ${String(L.target).padStart(4)}    ${String(p(r.real.casual.win)).padStart(4)}    ${String(p(r.real.careful.win)).padStart(4)}    ${String(p(r.real.random.win)).padStart(4)}   ${r.real.casual.left.toFixed(1).padStart(4)}  ${String(p(r.real.casual.near)).padStart(3)}  ${r.shuffles.toFixed(2)}  ${r.bursts.toFixed(1)}`);
  }
  if (all && process.env.WRITE !== '0') {
    const lines = res.map((r) => `    ${r.id}: { moves: ${r.moves}, stars: [${r.stars.join(', ')}] },`).join('\n');
    fs.writeFileSync(path.join(__dirname, '../game/js/balance.js'), `/* Written by tools/balance.js from ${GAMES} simulated games per level. Do not edit by hand. */\n(function (root) {\n  'use strict';\n  const FW = (root.FW = root.FW || {});\n  FW.BALANCE = {\n${lines}\n  };\n  if (typeof module !== 'undefined' && module.exports) module.exports = FW;\n})(typeof globalThis !== 'undefined' ? globalThis : this);\n`);
    fs.writeFileSync(path.join(__dirname, 'balance.json'), JSON.stringify(res, null, 1));
    console.log('Wrote game/js/balance.js and tools/balance.json');
  }
})();
