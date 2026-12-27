/* Finds fair starting boards. The first board and the order of refills both come from
   one number, the seed. Some seeds are far luckier than others, so each level ships
   with a list of tested ones: the casual player wins from each of them about as often
   as from an average start. Run after balance.js: node tools/starts.js */
'use strict';
const fs = require('fs'), path = require('path');
const { isMainThread, parentPort } = require('worker_threads');
const FW = require('../game/js/engine.js');
require('../game/js/balance.js'); require('../game/js/levels.js');
const { choose } = require('./players.js');
const SEEDS = +(process.env.SEEDS || 70), PLAYS = +(process.env.PLAYS || 60), KEEP = 24;

function screen(id) {
  const level = FW.LEVELS[id - 1], rate = [];
  for (let s = 0; s < SEEDS; s++) {
    const seed = id * 10007 + s * 37 + 11; let wins = 0;
    for (let k = 0; k < PLAYS; k++) {
      const g = new FW.Game(level, seed, { record: false }), rng = new FW.Rng(seed * 31 + k * 977);
      while (g.status === 'play') { if (g.meter >= FW.METER_MAX) g.burst(); const m = choose(g, rng, 'casual'); if (m.b < 0) g.tap(m.a); else g.swap(m.a, m.b); }
      if (g.status === 'won') wins++;
    }
    rate.push([seed, wins / PLAYS]);
  }
  const mean = rate.reduce((a, x) => a + x[1], 0) / rate.length;
  rate.sort((a, b) => a[1] - b[1]);
  const kept = [...rate].sort((a, b) => Math.abs(a[1] - mean) - Math.abs(b[1] - mean)).slice(0, KEEP);
  return { id, mean, worst: rate[0][1], best: rate[rate.length - 1][1], keptWorst: Math.min(...kept.map((x) => x[1])), keptBest: Math.max(...kept.map((x) => x[1])), seeds: kept.map((x) => x[0]) };
}
if (!isMainThread) parentPort.on('message', (id) => parentPort.postMessage(screen(id)));
else (async () => {
  const res = await require('./pool.js')(__filename, FW.LEVELS.map((l) => l.id)), p = (x) => Math.round(x * 100);
  const avg = (f) => p(res.reduce((a, r) => a + f(r), 0) / res.length);
  console.log(`All starts: worst to best is ${avg((r) => r.worst)}% to ${avg((r) => r.best)}% on average. Kept starts: ${avg((r) => r.keptWorst)}% to ${avg((r) => r.keptBest)}%.`);
  const wide = [...res].sort((a, b) => (b.best - b.worst) - (a.best - a.worst)).slice(0, 5);
  for (const r of wide) console.log(`  level ${r.id} ${FW.LEVELS[r.id - 1].name}: ${p(r.worst)}% to ${p(r.best)}% before, ${p(r.keptWorst)}% to ${p(r.keptBest)}% after`);
  fs.writeFileSync(path.join(__dirname, 'starts.json'), JSON.stringify(res));
  const lines = res.map((r) => `    ${r.id}: [${r.seeds.join(', ')}],`).join('\n');
  fs.writeFileSync(path.join(__dirname, '../game/js/starts.js'), `/* Fair starting boards, written by tools/starts.js. Do not edit by hand. */\n(function (root) {\n  'use strict';\n  const FW = (root.FW = root.FW || {});\n  FW.STARTS = {\n${lines}\n  };\n  if (typeof module !== 'undefined' && module.exports) module.exports = FW;\n})(typeof globalThis !== 'undefined' ? globalThis : this);\n`);
})();
