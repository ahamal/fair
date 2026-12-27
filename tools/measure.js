/* Measurements for the design report: how board size, number of colours, special
   pieces and level settings change the way the game behaves.
   Run with: node tools/measure.js   (writes tools/measurements.json) */
'use strict';
const fs = require('fs'), path = require('path');
const { isMainThread, parentPort } = require('worker_threads');
const FW = require('../game/js/engine.js');
const { play } = require('./players.js');
const { Game, Rng, TYPE, METER_MAX } = FW;
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const round = (x, n = 2) => +x.toFixed(n);
const open = (W, H, colors) => ({ id: 'm', moves: 999, colors: [...Array(colors).keys()], goals: [{ type: 'collect', kind: 'sun', need: 1e9 }], board: Array(H).fill('.'.repeat(W)) });

/* Four small test levels, one for each kind of goal. */
const five = [0, 1, 2, 3, 4], clear = '........';
const TEST = {
  mist: { colors: five, goals: [{ type: 'mist' }], board: Array(8).fill(clear), mist: [clear, clear, clear, clear, '11111111', '11111111', '22222222', '22222222'] },
  gloom: { colors: five, goals: [{ type: 'gloom' }], board: [clear, clear, clear, '.22..22.', '.2....2.', clear, '..3333..', clear] },
  collect: { colors: five, goals: [{ type: 'collect', kind: 'sun', need: 40 }, { type: 'collect', kind: 'drop', need: 40 }], board: Array(8).fill(clear) },
  frost: { colors: five, goals: [{ type: 'frost' }], board: [clear, clear, clear, 'FFFFFFFF', clear, 'ffffffff', 'FFFFFFFF', clear] },
};
/* One level with a single setting changed at a time. */
const BASE = { colors: five, goals: [{ type: 'mist' }, { type: 'gloom' }], board: [clear, clear, clear, '..2222..', clear, clear, clear, clear], mist: [clear, clear, clear, clear, '11111111', '11111111', '11111111', '11111111'] };
const LEVERS = {
  base: BASE,
  'colors-1': { ...BASE, colors: [0, 1, 2, 3] },
  'colors+1': { ...BASE, colors: [0, 1, 2, 3, 4, 5] },
  'gloom+1': { ...BASE, board: BASE.board.map((r) => r.replace(/2/g, '3')) },
  'mist x2': { ...BASE, mist: BASE.mist.map((r) => r.replace(/1/g, '2')) },
  corners: { ...BASE, board: [clear, clear, clear, '..2222..', clear, clear, clear, '##....##'], mist: [clear, clear, clear, '11....11', '11....11', '11....11', '11111111', '..1111..'] },
  smaller: { ...BASE, board: ['.......', '.......', '.......', '..222..', '.......', '.......', '.......'], mist: ['.......', '.......', '.......', '1111111', '1111111', '1111111', '1111111'] },
};

const JOBS = {
  /* Plain swaps by a player with no plan, so the numbers describe the board itself. */
  board({ W, H, colors, squares, games = 260, moves = 60 }) {
    const legal = [], steps = [], cleared = [], made = [0, 0, 0, 0, 0, 0]; let dead = 0, total = 0;
    const lvl = open(W, H, colors);
    for (let n = 0; n < games; n++) {
      const g = new Game(lvl, n + 1, { record: false, squares }), rng = new Rng(n * 31 + 7);
      for (let k = 0; k < moves; k++) {
        for (const i of g.geo.cells) if (g.type[i] === TYPE.SPECIAL) { g.type[i] = TYPE.SPRITE; const ok = lvl.colors.filter((c) => !g._makesMatch(i, c)); g.kind[i] = ok.length ? rng.pick(ok) : 0; g.spec[i] = 0; }
        const list = g.legalMoves();
        if (!list.length) { dead++; g._shuffle([]); continue; }
        legal.push(list.length);
        const m = rng.pick(list), p0 = g.stats.pops, s0 = g.stats.shuffles; g.moves = 99;
        g.swap(m.a, m.b); steps.push(g.step); cleared.push(g.stats.pops - p0); total++;
        dead += g.stats.shuffles - s0;
      }
      g.stats.made.forEach((x, i) => { made[i] += x; });
    }
    const share = (n) => round(100 * steps.filter((s) => s >= n).length / steps.length, 1);
    return { W, H, colors, squares, moves: total, legal: round(mean(legal), 1), legalP10: pct(legal, 0.1), chain: share(2), chain3: share(3), chain5: share(5), steps: round(mean(steps)), cleared: round(mean(cleared), 1), deadPer1000: round(1000 * dead / total, 2), madePer10: { gust: round(10 * (made[1] + made[2]) / total), comet: round(10 * made[3] / total), thunder: round(10 * made[4] / total), prism: round(10 * made[5] / total, 3) } };
  },
  /* What one special, or a pair, clears at a random spot on a full 8 by 8 board. */
  strength({ name, x, y, games = 3000 }) {
    const n = [];
    for (let s = 0; s < games; s++) {
      const rng = new Rng(s + 99), r = rng.int(8), c = rng.int(7), rows = Array(8).fill(clear).map((q) => q.split(''));
      const ch = (k) => (k === '-' && rng.next() < 0.5 ? '|' : k);
      rows[r][c] = ch(x); if (y) rows[r][c + 1] = ch(y);
      const g = new Game({ ...open(8, 8, 5), board: rows.map((q) => q.join('')) }, s + 1), i = r * 8 + c, res = y ? g.swap(i, i + 1) : g.tap(i);
      n.push(res.phases.find((p) => p.type === 'clear').ev.filter((e) => e.e === 'pop' || e.e === 'convert').length);
    }
    return { name, pair: !!y, cleared: round(mean(n), 1) };
  },
  meter({ who }) {
    const per = [];
    for (let s = 1; s <= 150; s++) { let gained = 0, moves = 0; play(open(8, 8, 5), s, who, { cap: 40, burst: false, onMove: (g) => { gained += g.meter; g.meter = 0; moves++; } }); per.push(gained / moves); }
    return { who, perMove: round(mean(per), 1), movesToFill: round(METER_MAX / mean(per), 1) };
  },
  /* How many moves each kind of player needs. */
  moves({ level, key, who, hide, games = 500 }) {
    const G = FW.Game.prototype, real = G.clone, r = [];
    if (hide) G.clone = function () { const c = real.call(this); c.next = c.next.map((x) => (x === 'seed' ? x : -1)); return c; };
    for (let s = 1; s <= games; s++) r.push(play({ id: key, moves: 99, ...level }, s, who).moves);
    G.clone = real;
    return { key, who, hide: !!hide, games, mean: round(mean(r)), p10: pct(r, 0.1), p50: pct(r, 0.5), p90: pct(r, 0.9), all: r };
  },
};

if (!isMainThread) parentPort.on('message', (j) => parentPort.postMessage(JOBS[j.job](j)));
else (async () => {
  const pool = require('./pool.js'), jobs = [];
  for (const [W, H] of [[7, 7], [8, 8], [9, 9]]) for (const colors of [4, 5, 6, 7]) jobs.push({ job: 'board', W, H, colors, squares: true });
  for (const colors of [4, 5, 6, 7]) jobs.push({ job: 'board', W: 8, H: 8, colors, squares: false });
  for (const [name, x] of [['Gust', '-'], ['Comet', '*'], ['Thunderhead', '@'], ['Prism', '%']]) jobs.push({ job: 'strength', name, x });
  for (const [name, x, y] of [['Meteor Shower', '*', '*'], ['Tailwind', '-', '*'], ['Storm Chaser', '*', '@'], ['Crosswind', '-', '-'], ['Squall', '-', '@'], ['Supercell', '@', '@'], ['Starfall', '%', '*'], ['Jet Stream', '%', '-'], ['Monsoon', '%', '@'], ['Double Rainbow', '%', '%']]) jobs.push({ job: 'strength', name, x, y });
  for (const who of ['random', 'casual', 'careful']) jobs.push({ job: 'meter', who });
  for (const key of Object.keys(TEST)) { for (const who of ['random', 'casual', 'careful']) jobs.push({ job: 'moves', part: 'players', key, level: TEST[key], who, games: who === 'careful' ? 2500 : 1000 }); jobs.push({ job: 'moves', part: 'hidden', key, level: TEST[key], who: 'careful', hide: true, games: 2500 }); }
  for (const key of Object.keys(LEVERS)) jobs.push({ job: 'moves', part: 'levers', key, level: LEVERS[key], who: 'casual', games: 2000 });
  const res = await pool(__filename, jobs), pickOut = (job, part) => res.filter((r, i) => jobs[i].job === job && (!part || jobs[i].part === part));
  const slim = ({ all, ...r }) => r;
  const base = pickOut('moves', 'levers').find((r) => r.key === 'base');
  const curve = []; for (let m = 4; m <= 40; m++) curve.push({ moves: m, win: round(100 * base.all.filter((x) => x <= m).length / base.all.length, 1) });
  const out = {
    boards: pickOut('board').filter((b) => b.squares), noSquares: pickOut('board').filter((b) => !b.squares),
    specials: pickOut('strength'), meter: pickOut('meter'),
    players: pickOut('moves', 'players').map(slim), hidden: pickOut('moves', 'hidden').map(slim),
    levers: pickOut('moves', 'levers').map(slim), curve,
  };
  fs.writeFileSync(path.join(__dirname, 'measurements.json'), JSON.stringify(out, null, 1));
  console.log('Boards (plain swaps, no plan)');
  console.table([...out.boards, ...out.noSquares].map((b) => ({ size: `${b.W}x${b.H}`, colours: b.colors, squares: b.squares, legal: b.legal, p10: b.legalP10, 'chain %': b.chain, '3+ %': b.chain3, '5+ %': b.chain5, cleared: b.cleared, 'dead/1000': b.deadPer1000, gust: b.madePer10.gust, comet: b.madePer10.comet, thunder: b.madePer10.thunder, prism: b.madePer10.prism })));
  console.table(out.specials); console.table(out.meter);
  console.table([...out.players, ...out.hidden].map(slim)); console.table(out.levers);
  console.log(curve.map((c) => `${c.moves}:${c.win}`).join('  '));
})();
