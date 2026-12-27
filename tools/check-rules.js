/* Tests for the rules engine. Run with: node tools/check-rules.js
   Part 1 checks each rule on a small hand-made board.
   Part 2 plays thousands of random games and, after every move, rebuilds the board
   from the timeline alone and compares it with the engine's own board. */
'use strict';
const assert = require('assert');
const FW = require('../game/js/engine.js');
const { Game, TYPE, SPEC, METER_MAX } = FW;

let passed = 0;
const test = (name, run) => { run(); passed++; console.log('  ok  ' + name); };
const level = (board, extra = {}) => ({ id: 't', moves: 20, colors: [0, 1, 2, 3, 4, 5], goals: [{ type: 'collect', kind: 'sun', need: 999 }], board, ...extra });
const at = (g, r, c) => r * g.geo.W + c;
const events = (res, e) => res.phases.flatMap((p) => p.ev || []).filter((x) => x.e === e);
const first = (res) => res.phases.find((p) => p.type === 'clear');

console.log('Rules');
test('a line of three clears and makes nothing', () => {
  const g = new Game(level(['RLRLR', 'LRLRL', 'SSMKC', 'KCSKM', 'LRCRL']), 1);
  const res = g.swap(at(g, 3, 2), at(g, 2, 2));
  assert(res); assert.equal(first(res).ev.filter((x) => x.e === 'pop').length, 3);
  assert.equal(first(res).ev.filter((x) => x.e === 'make').length, 0);
  assert.equal(g.moves, 19);
});
test('a swap that matches nothing is refused and costs nothing', () => {
  const g = new Game(level(['RLRLR', 'LRLRL', 'SSMKC', 'KCSKM', 'LRCRL']), 1);
  assert.equal(g.swap(at(g, 0, 0), at(g, 0, 1)), null); assert.equal(g.moves, 20);
});
test('diagonal and distant swaps are refused', () => {
  const g = new Game(level(['RLRLR', 'LRLRL', 'SSMKC', 'KCSKM', 'LRCRL']), 1);
  assert.equal(g.isLegal(at(g, 3, 2), at(g, 2, 1)), false);
  assert.equal(g.isLegal(4, 5), false, 'must not wrap from one row to the next');
});
const makes = (board, a, b, want) => {
  const g = new Game(level(board), 1), res = g.swap(at(g, ...a), at(g, ...b));
  assert(res, 'swap should be legal');
  const made = first(res).ev.filter((x) => x.e === 'make');
  assert.equal(made.length, 1); assert.equal(made[0].spec, want);
  assert.equal(made[0].cell, at(g, ...b), 'the special appears where the sprite was moved to');
};
test('four across makes a sideways gust', () => makes(['RLRLR', 'LRLRL', 'SSMSC', 'KCSKM', 'LRCRL'], [3, 2], [2, 2], SPEC.GUST_H));
test('four down makes an upright gust', () => makes(['RLSLR', 'LRSRL', 'KSMKC', 'KCSKM', 'LRCRL'], [2, 1], [2, 2], SPEC.GUST_V));
test('five across makes a prism', () => makes(['RLRLR', 'LRLRL', 'SSMSS', 'KCSKM', 'LRCRL'], [3, 2], [2, 2], SPEC.PRISM));
test('an L makes a thunderhead', () => makes(['RLSLR', 'LRSRL', 'SSMKC', 'KCSKM', 'LRCRL'], [3, 2], [2, 2], SPEC.THUNDER));
test('a T makes a thunderhead', () => makes(['RLRLR', 'LRSRL', 'KSMSC', 'MCSCK', 'LRSRL'], [1, 2], [2, 2], SPEC.THUNDER));
test('a square makes a comet', () => makes(['RLRLR', 'LSSRL', 'RSMSC', 'KMRMK', 'LRCRL'], [2, 3], [2, 2], SPEC.COMET));

const placed = (rows, extra) => new Game(level(rows, extra), 1);
const popsOf = (res) => first(res).ev.filter((x) => x.e === 'pop').length;
const plain = ['RLRLRLR', 'LRLRLRL', 'KMKMKMK', 'MKMKMKM', 'CSCSCSC', 'SCSCSCS', 'RLRLRLR'];
const put = (rows, r, c, ch) => rows.map((row, i) => (i === r ? row.slice(0, c) + ch + row.slice(c + 1) : row));
test('a gust clears its whole line', () => {
  let g = placed(put(plain, 3, 3, '-')); assert.equal(popsOf(g.tap(at(g, 3, 3))), 6);
  g = placed(put(plain, 3, 3, '|')); assert.equal(popsOf(g.tap(at(g, 3, 3))), 6);
});
test('a thunderhead clears everything within two steps', () => { const g = placed(put(plain, 3, 3, '@')); assert.equal(popsOf(g.tap(at(g, 3, 3))), 12); });
test('a comet clears its neighbours and one far cell', () => { const g = placed(put(plain, 3, 3, '*')); assert.equal(popsOf(g.tap(at(g, 3, 3))), 5); });
test('a prism clears the colour it is swapped with', () => {
  const g = placed(put(plain, 3, 3, '%')), n = plain.join('').split('M').length - 1;
  const m = put(plain, 3, 3, '%')[3][4]; assert.equal(m, 'M');
  assert.equal(popsOf(g.swap(at(g, 3, 3), at(g, 3, 4))), n);
});
const combo = (x, y) => { const g = placed(put(put(plain, 3, 3, x), 3, 4, y)), res = g.swap(at(g, 3, 3), at(g, 3, 4)); return { g, res, name: events(res, 'combo')[0].name, pops: popsOf(res) }; };
test('all ten combinations fire and are named', () => {
  const want = { '-|': 'crosswind', '-@': 'squall', '@@': 'supercell', '**': 'meteorShower', '*-': 'tailwind', '*@': 'stormChaser', '%-': 'jetStream', '%@': 'monsoon', '%*': 'starfall', '%%': 'doubleRainbow' };
  const size = {};
  for (const [pair, name] of Object.entries(want)) { const r = combo(pair[0], pair[1]); assert.equal(r.name, name); size[name] = r.pops; }
  assert.equal(size.crosswind, 11); assert.equal(size.squall, 31); assert.equal(size.doubleRainbow, 47);
  assert(size.supercell > size.squall, 'the bigger pair must do more');
});
test('a special that is hit goes off too', () => {
  const g = placed(put(put(plain, 3, 3, '-'), 3, 0, '|')), res = g.tap(at(g, 3, 3));
  assert.equal(events(res, 'gust').length >= 2, true); assert.equal(popsOf(res), 5 + 6);
});
test('gloom loses one layer per neighbouring match', () => {
  const g = new Game(level(['RLRLR', 'LRLRL', 'SSMKC', '2CSKM', 'LRCRL']), 1), res = g.swap(at(g, 3, 2), at(g, 2, 2));
  assert.equal(events(res, 'gloom').filter((x) => x.t === first(res).ev.find((y) => y.e === 'gloom').t).length, 1);
  assert(g.type[at(g, 3, 0)] !== TYPE.GLOOM || g.hp[at(g, 3, 0)] >= 1);
});
test('frost holds a sprite still, and a match frees it', () => {
  const l = level(['RLRLR', 'LRLRL', 'fSMKC', 'KCSKM', 'LRCRL'], { goals: [{ type: 'frost' }] });
  let g; for (let s = 1; s < 4000; s++) { g = new Game(l, s); if (g.kind[at(g, 2, 0)] === 0) break; }
  assert.equal(g.kind[at(g, 2, 0)], 0); assert.equal(g.isLegal(at(g, 2, 0), at(g, 1, 0)), false);
  const res = g.swap(at(g, 3, 2), at(g, 2, 2)); assert.equal(events(res, 'frost').length, 1); assert.equal(res.status, 'won');
});
test('mist clears under a match', () => {
  const g = new Game(level(['RLRLR', 'LRLRL', 'SSMKC', 'KCSKM', 'LRCRL'], { goals: [{ type: 'mist' }], mist: ['.....', '.....', '111..', '.....', '.....'] }), 1);
  assert.equal(g.swap(at(g, 3, 2), at(g, 2, 2)).status, 'won');
});
test('a seed that reaches the ground is collected', () => {
  const g = new Game(level(['RLRLR', 'LRLRL', 'CMsKC', 'SSMSK', 'LRSRL'], { goals: [{ type: 'seed', need: 1 }], seeds: { total: 1 } }), 1);
  g.type[at(g, 4, 2)] = TYPE.SPECIAL; g.spec[at(g, 4, 2)] = SPEC.GUST_V; g.kind[at(g, 4, 2)] = -1;
  const res = g.tap(at(g, 4, 2)); assert.equal(res.status, 'won'); assert.equal(events(res, 'seed').length, 1);
});
test('smog grows only when it was left alone', () => {
  const b = ['RLRLR', 'LRLRL', 'SSMKC', 'KCSKM', 'LRCRx'];
  let g = new Game(level(b, { goals: [{ type: 'smog' }] }), 1), res = g.swap(at(g, 3, 2), at(g, 2, 2));
  assert.equal(res.phases.filter((p) => p.type === 'spread').length, events(res, 'smog').length ? 0 : 1);
});
test('the Grey One takes one hit per match and lets go at zero', () => {
  const g = new Game(level(['RLRLRL', 'LRLRLR', 'SSMGgC', 'KCSggK', 'LRCRLR'], { goals: [{ type: 'grey' }], greyHp: 1 }), 1);
  const res = g.swap(at(g, 3, 2), at(g, 2, 2)); assert.equal(events(res, 'grey').length, 1); assert.equal(res.status, 'won');
});
test('sprites slide in under a blocker', () => {
  const g = new Game(level(['RLRLR', '#####', '.....'].map((x) => x), {}), 3); assert(g);
  const h = new Game(level(['RLKLR', 'LR3RL', 'KMSMK', 'SSRKC', 'LRCRL']), 1), res = h.swap(at(h, 2, 2), at(h, 3, 2));
  assert(res); assert.notEqual(h.type[at(h, 2, 2)], TYPE.EMPTY);
});
test('a full sun meter makes three different specials and costs no move', () => {
  const g = placed(plain); g.meter = METER_MAX; const res = g.burst();
  assert.equal(res.phases[0].ev.length, 3); assert.equal(g.moves, 20); assert.equal(g.meter, 0); assert.equal(g.burst(), null);
});
test('the same seed always gives the same game', () => {
  const l = level(Array(8).fill('........')), run = () => { const g = new Game(l, 77), rng = new FW.Rng(5); let out = ''; for (let i = 0; i < 12; i++) { const m = rng.pick(g.legalMoves()); const r = m.b < 0 ? g.tap(m.a) : g.swap(m.a, m.b); out += r.score + ','; } return out; };
  assert.equal(run(), run());
});
test('the forecast is always what falls', () => {
  const g = new Game(level(Array(8).fill('........')), 9), rng = new FW.Rng(2);
  for (let i = 0; i < 40; i++) {
    g.moves = 20; const said = g.next.slice(), m = rng.pick(g.legalMoves()), r = m.b < 0 ? g.tap(m.a) : g.swap(m.a, m.b), seen = {};
    for (const p of r.phases) if (p.type === 'fall') for (const t of p.trips) if (t.born) { const c = -1 - t.path[0]; if (!(c in seen)) { seen[c] = 1; assert.equal(t.kind, said[c]); } }
  }
});

test('a board that smog has swallowed still offers a move', () => {
  const g = new Game(level(['xxx', 'xxx', 'xxx'], { goals: [{ type: 'smog' }] }), 1);
  assert(g.legalMoves(1).length > 0); assert.equal(g.goals[0].left, g._count('smog'));
});

/* ---------- Part 2: rebuild every board from the timeline ---------- */

function snapshot(g) {
  const m = new Map(), grey = new Set();
  for (const i of g.geo.cells) {
    const t = g.type[i]; if (t === TYPE.EMPTY) continue;
    if (t === TYPE.GREY) { const e = g.greys[g.hp[i]]; if (!grey.has(e.id)) { grey.add(e.id); m.set('grey' + e.id, { hp: e.hp }); } continue; }
    m.set(g.id[i], { cell: i, type: t, kind: g.kind[i], spec: t === TYPE.SPECIAL ? g.spec[i] : 0, frost: g.frost[i], hp: t === TYPE.GLOOM ? g.hp[i] : 0 });
  }
  return { m, mist: Array.from(g.mist) };
}
function replay(s, phases) {
  const { m, mist } = s, where = (c) => { for (const [id, p] of m) if (p.cell === c) return id; return -1; };
  const gone = (id, why) => { assert(m.has(id), `${why}: sprite ${id} is not on the board`); m.delete(id); };
  for (const p of phases) {
    if (p.type === 'swap') { const x = where(p.a), y = where(p.b); m.get(x).cell = p.b; m.get(y).cell = p.a; }
    for (const e of (p.ev || []).map((x, i) => [x, i]).sort((x, y) => x[0].t - y[0].t || x[1] - y[1]).map((x) => x[0])) {
      if (e.e === 'pop') gone(e.id, 'pop');
      else if (e.e === 'fire') gone(e.id, 'fire');
      else if (e.e === 'combo') e.ids.forEach((id) => gone(id, 'combo'));
      else if (e.e === 'make') m.set(e.id, { cell: e.cell, type: TYPE.SPECIAL, kind: -1, spec: e.spec, frost: 0, hp: 0 });
      else if (e.e === 'convert') { gone(e.old, 'convert'); m.set(e.id, { cell: e.cell, type: TYPE.SPECIAL, kind: -1, spec: e.spec, frost: 0, hp: 0 }); }
      else if (e.e === 'frost') m.get(e.id).frost = e.left;
      else if (e.e === 'gloom') { if (e.left) m.get(e.id).hp = e.left; else gone(e.id, 'gloom'); }
      else if (e.e === 'smog') gone(e.id, 'smog');
      else if (e.e === 'grey') { if (e.left) m.get('grey' + e.id).hp = e.left; else m.delete('grey' + e.id); }
      else if (e.e === 'seed') gone(e.id, 'seed');
      else if (e.e === 'mist') mist[e.cell] = e.left;
    }
    if (p.type === 'fall') for (const t of p.trips) {
      const to = t.path[t.path.length - 1];
      if (t.born) m.set(t.id, { cell: to, type: t.type, kind: t.kind, spec: 0, frost: 0, hp: 0 });
      else { assert(m.has(t.id), 'fall: unknown sprite'); assert.equal(m.get(t.id).cell, t.path[0]); m.get(t.id).cell = to; }
    }
    if (p.type === 'lanes') for (const l of p.shifts) l.ids.forEach((id, n) => { m.get(id).cell = l.cells[n]; });
    if (p.type === 'spread') { gone(p.old, 'spread'); m.set(p.id, { cell: p.to, type: TYPE.SMOG, kind: -1, spec: 0, frost: 0, hp: 0 }); }
    if (p.type === 'shuffle') for (const t of p.trips) { const x = m.get(t.id); x.cell = t.to; x.kind = t.kind; if (t.special) { x.type = TYPE.SPECIAL; x.spec = t.special; x.kind = -1; } }
  }
}
function same(a, b) {
  assert.equal(a.m.size, b.m.size, 'different number of pieces');
  for (const [id, p] of b.m) assert.deepEqual(a.m.get(id), p, `piece ${id} differs`);
  assert.deepEqual(a.mist, b.mist);
}
function invariants(g) {
  const ids = new Set();
  for (const i of g.geo.cells) {
    const t = g.type[i];
    if (t === TYPE.EMPTY) { assert(g._cutOff(i), 'an empty cell that something could have filled'); continue; }
    if (t !== TYPE.GREY) { assert(!ids.has(g.id[i]), 'two pieces share an id'); ids.add(g.id[i]); }
    if (t === TYPE.SPRITE) assert(g.kind[i] >= 0);
  }
  for (const goal of g.goals) if (['mist', 'gloom', 'frost', 'smog', 'grey'].includes(goal.type)) assert.equal(goal.left, g._count(goal.type), goal.type + ' count is wrong');
  if (g.status === 'play') { assert.equal(g.findMatches().length, 0, 'a match was left on the board'); assert(g.legalMoves(1).length, 'no moves left without a shuffle'); }
}
const rand = new FW.Rng(20261226);
function randomLevel(n) {
  const W = 6 + rand.int(4), H = 6 + rand.int(4), board = [], mist = [];
  const mix = rand.pick(['plain', 'gloom', 'frost', 'seed', 'smog', 'grey', 'all', 'holes', 'lanes']);
  for (let r = 0; r < H; r++) {
    let row = '', m = '';
    for (let c = 0; c < W; c++) {
      const x = rand.next(), all = mix === 'all';
      let ch = '.';
      if ((mix === 'holes' || all) && x < 0.1) ch = '#';
      else if ((mix === 'gloom' || all) && x < 0.22 && r > 0) ch = rand.pick(['1', '2', '3']);
      else if ((mix === 'frost' || all) && x < 0.34 && r > 0) ch = rand.pick(['f', 'F']);
      else if ((mix === 'smog' || all) && x < 0.4 && r > 1) ch = 'x';
      else if ((mix === 'seed' || all) && x < 0.44 && r < 2) ch = 's';
      else if (x > 0.985) ch = rand.pick(['-', '|', '*', '@', '%']);
      row += ch; m += rand.next() < 0.25 && ch !== '#' ? rand.pick(['1', '2']) : '.';
    }
    board.push(row); mist.push(m);
  }
  if (mix === 'grey' || mix === 'all') { const r = 2 + rand.int(H - 4), c = 1 + rand.int(W - 3); board[r] = board[r].slice(0, c) + 'Gg' + board[r].slice(c + 2); board[r + 1] = board[r + 1].slice(0, c) + 'gg' + board[r + 1].slice(c + 2); mist[r] = mist[r].slice(0, c) + '..' + mist[r].slice(c + 2); mist[r + 1] = mist[r + 1].slice(0, c) + '..' + mist[r + 1].slice(c + 2); }
  const text = board.join(''), goals = [];
  if (/[1-9]/.test(mist.join(''))) goals.push({ type: 'mist' });
  if (/[123]/.test(text)) goals.push({ type: 'gloom' });
  if (/[fF]/.test(text)) goals.push({ type: 'frost' });
  if (/x/.test(text)) goals.push({ type: 'smog' });
  if (/G/.test(text)) goals.push({ type: 'grey' });
  const s = (text.match(/s/g) || []).length; if (s) goals.push({ type: 'seed', need: s + 1 });
  goals.push({ type: 'collect', kind: 'sun', need: 30 });
  const lanes = mix === 'lanes' ? [{ row: H - 2, dir: 1 }, { row: 2, dir: -1 }] : [];
  return { id: 'r' + n, moves: 25, colors: rand.pick([[0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]), goals, board, mist, greyHp: 6, lanes, seeds: s ? { total: s + 1, cap: 2 } : undefined };
}
console.log('Random games, each board rebuilt from its timeline');
const seen = {}; let moves = 0, wins = 0, games = 0;
const N = +process.argv[2] || 1500;
for (let n = 0; n < N; n++) {
  const g = new Game(randomLevel(n), n + 1); games++;
  invariants(g);
  let shadow = snapshot(g);
  while (g.status === 'play') {
    if (g.meter >= METER_MAX) { const r = g.burst(); replay(shadow, r.phases); same(shadow, snapshot(g)); }
    const list = g.legalMoves(), m = rand.pick(list), r = m.b < 0 ? g.tap(m.a) : g.swap(m.a, m.b);
    assert(r); moves++;
    for (const p of r.phases) { seen[p.type] = (seen[p.type] || 0) + 1; for (const e of p.ev || []) { const k = e.e === 'combo' ? e.name : e.e; seen[k] = (seen[k] || 0) + 1; assert(e.t <= p.dur + 600, 'event after the phase ended'); } }
    try { replay(shadow, r.phases); same(shadow, snapshot(g)); invariants(g); } catch (err) { console.error('game', n, 'move', g.moveCount, m, JSON.stringify(g.level.board)); throw err; }
    shadow = snapshot(g);
  }
  if (g.status === 'won') { wins++; const r = g.finale(); replay(shadow, r.phases); same(shadow, snapshot(g)); assert.equal(g.moves, 0); }
}
console.log(`  ok  ${games} games, ${moves} moves, ${wins} won`);
console.log('  covered: ' + Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
console.log(`${passed} rule tests passed`);
