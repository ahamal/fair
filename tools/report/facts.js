/* Numbers quoted in the text, worked out from the measurements so they cannot drift. */
'use strict';
const M = require('../measurements.json'), B = require('../balance.json'), S = require('../starts.json');
const FW = require('../../game/js/engine.js');
require('../../game/js/balance.js'); require('../../game/js/levels.js');
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const lever = (k) => M.levers.find((r) => r.key === k).mean / M.levers.find((r) => r.key === 'base').mean - 1;
const pc = (x) => Math.round(x * 100);
const b8 = (c) => M.boards.find((b) => b.W === 8 && b.colors === c);
module.exports = {
  M, B, S, FW, LEVELS: FW.LEVELS, WORLDS: FW.WORLDS, mean, lever, pc, b8,
  games: 'half a million',
  starts: { worst: pc(mean(S.map((r) => r.worst))), best: pc(mean(S.map((r) => r.best))), keptWorst: pc(mean(S.map((r) => r.keptWorst))), keptBest: pc(mean(S.map((r) => r.keptBest))) },
  miss: mean(B.map((r) => Math.abs(r.real.casual.win * 100 - FW.LEVELS[r.id - 1].target))).toFixed(1),
  meter: Object.fromEntries(M.meter.map((r) => [r.who, r.movesToFill])),
};
