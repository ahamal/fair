/* Measures flashing during the loudest moments of the game.

   The web safety standard (WCAG 2.3.1) is about large areas: no more than three flashes in
   any second over a quarter of any 341 by 256 pixel region. So every frame is cut into
   overlapping patches of exactly that quarter size, in four shapes, and the average
   brightness of each patch is followed through time. A flash is a rise of a tenth or more
   followed by an equal fall, or the reverse, with the darker side below 0.8. Sprites that
   merely move past do not change a patch's average much, so they are not counted.

   This is our own reading of the standard, not a certified photosensitivity test.
   Run with: node tools/check-flashes.js */
'use strict';
const open = require('./browser.js');

const LAB = `
window.flush = async () => { for (let i = 0; i < 8; i++) await null; };
window.B8 = Array(8).fill('........'); window.put = (b, r, c, ch) => b.map((row, i) => i === r ? row.slice(0, c) + ch + row.slice(c + 1) : row);
game.hold = true; game.store = () => {}; game.log = [];
const GW = 64, GH = 48, cv = document.createElement('canvas'); cv.width = GW; cv.height = GH; const cx = cv.getContext('2d', { willReadFrequently: true });
const lin = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/* Halve the picture step by step, so every pixel counts. Shrinking it in one go looks at
   scattered pixels only, and then a thin bolt can pass for a whole flashing patch. */
const half = [1024, 512, 256, 128].map((w) => { const c = document.createElement('canvas'); c.width = w; c.height = w * 0.75; return [c, c.getContext('2d')]; });
window.look = () => { let from = (game.view3 || game).canvas; for (const [c, g] of half) { g.drawImage(from, 0, 0, c.width, c.height); from = c; } cx.drawImage(from, 0, 0, GW, GH); const d = cx.getImageData(0, 0, GW, GH).data, L = new Float32Array(GW * GH); for (let i = 0; i < L.length; i++) L[i] = 0.2126 * lin[d[i * 4]] + 0.7152 * lin[d[i * 4 + 1]] + 0.0722 * lin[d[i * 4 + 2]]; return L; };
window.record = async (ms, stop) => { const f = []; for (let t = 0; t < ms && !(stop && stop()); t += 1000 / 60) { game.tick(1000 / 60); f.push(look()); await flush(); } return f; };
window.flashes = (frames) => {
  const T = frames.length, sx = GW / innerWidth, sy = GH / innerHeight; let worst = 0, at = 0, swing = 0;
  const sums = frames.map((L) => { const S = new Float32Array((GW + 1) * (GH + 1)); for (let y = 0; y < GH; y++) { let row = 0; for (let x = 0; x < GW; x++) { row += L[y * GW + x]; S[(y + 1) * (GW + 1) + x + 1] = S[y * (GW + 1) + x + 1] + row; } } return S; });
  for (const [w, h] of [[171, 128], [341, 64], [85, 256], [256, 85]]) {
    const bw = Math.max(1, Math.round(w * sx)), bh = Math.max(1, Math.round(h * sy));
    for (let y = 0; y + bh <= GH; y++) for (let x = 0; x + bw <= GW; x++) {
      const flips = []; let ext = 0, dir = 0, lo = 9, hi = 0;
      for (let t = 0; t < T; t++) { const S = sums[t], q = GW + 1, v = (S[(y + bh) * q + x + bw] - S[y * q + x + bw] - S[(y + bh) * q + x] + S[y * q + x]) / (bw * bh); if (v < lo) lo = v; if (v > hi) hi = v; if (t === 0) { ext = v; continue; } if (dir === 0) { if (Math.abs(v - ext) >= 0.1 && Math.min(v, ext) < 0.8) { dir = v > ext ? 1 : -1; ext = v; flips.push(t); } } else if (dir > 0) { if (v > ext) ext = v; else if (ext - v >= 0.1 && v < 0.8) { dir = -1; ext = v; flips.push(t); } } else if (v < ext) ext = v; else if (v - ext >= 0.1 && ext < 0.8) { dir = 1; ext = v; flips.push(t); } }
      if (hi - lo > swing) swing = hi - lo; for (let a = 0; a < flips.length; a++) { let k = 1; while (a + k < flips.length && flips[a + k] - flips[a] < 60) k++; const f = Math.floor(k / 2); if (f > worst) { worst = f; at = flips[a]; } }
    }
  }
  const mean = frames.map((L) => L.reduce((a, b) => a + b) / L.length); return { worst, at: (at / 60).toFixed(1), swing: swing.toFixed(2), low: Math.min(...mean).toFixed(2), high: Math.max(...mean).toFixed(2) };
};
window.lab = async (board, act, world, ms = game.view3 ? 5200 : 3200) => { const level = { id: 0, name: 'Test', world, colors: [0, 1, 2, 3, 4], goals: [{ type: 'collect', kind: 'sun', need: 400 }], board, moves: 30, stars: [0, 5000, 9000] }; game.level = level; game.free = false; game.stage.token = null; await game._enter(level, new FW.Game(level, 7)); game.gfx.clear = 0.6; game.clearTo = 0.6; for (let i = 0; i < 80; i++) { game.tick(16); await flush(); } const at = ([r, c]) => r * 8 + c; act.length > 1 ? game.turn('swap', at(act[0]), at(act[1])) : game.turn('tap', at(act[0])); await flush(); return flashes(await record(ms)); };
window.finale = async (id) => { const seen = {}; for (const l of FW.LEVELS) if (l.teach) seen[l.teach.key] = 1; game.save.seen = seen; await game.play(id, { seed: FW.STARTS[id][0] }); for (let i = 0; i < 80; i++) { game.tick(16); await flush(); } for (const g of game.game.goals) g.left = 0; const m = game.game.legalMoves().find((q) => q.b >= 0); game.turn('swap', m.a, m.b); await flush(); return flashes(await record(12000, () => game.ui.open)); };
`;

(async () => {
  const page = await open(); if (process.argv.includes('3d')) await page.run('await game.setView(true)'); await page.run(LAB); let bad = 0;
  const show = (name, r) => { const ok = r.worst <= 3; if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'OVER'}  ${name.padEnd(16)} ${r.worst} in the busiest second${r.worst ? ` (from ${r.at} s)` : ''}`.padEnd(62) + `biggest swing of a patch ${r.swing}   whole screen ${r.low} to ${r.high}`); };
  const pairs = [['Double Rainbow', '%', '%'], ['Monsoon', '%', '@'], ['Jet Stream', '%', '-'], ['Starfall', '%', '*'], ['Supercell', '@', '@'], ['Squall', '-', '@'], ['Crosswind', '-', '|'], ['Meteor Shower', '*', '*'], ['Storm Chaser', '*', '@'], ['Tailwind', '-', '*']];
  for (const world of [4, 0]) { console.log(world ? 'On the darkest place' : 'On the brightest place'); for (const [n, a, b] of pairs) show(n, await page.run(`return lab(put(put(B8,4,3,'${a}'),4,4,'${b}'),[[4,3],[4,4]],${world})`)); for (const [n, k] of [['Prism', '%'], ['Thunderhead', '@'], ['Gust', '-'], ['Comet', '*']]) show(n, await page.run(`return lab(put(B8,4,3,'${k}'),[[4,3]],${world})`)); }
  console.log('Whole finales'); for (const id of [2, 16, 46, 56]) show(`Level ${id}`, await page.run(`return finale(${id})`));
  await page.close(); console.log(bad ? `${bad} moments are over the limit` : 'Every moment is within the limit'); process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
