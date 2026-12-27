/* Measures every sound: length, loudness, tuning and clicks. Run with: node tools/check-sound.js */
'use strict';
const { SR, NOTES, HITS, LOOPS, padLoop, echo, midi } = require('../game/js/synth.js').synth;

/* The strongest pitch near f, in cents away from it. */
function cents(y, f, from = 0.02, sec = 0.22) {
  const a = Math.floor(from * SR), n = Math.min(y.length - a, Math.floor(sec * SR)); let best = 0, bc = 0;
  for (let c = -60; c <= 60; c += 2) { const w = (2 * Math.PI * f * Math.pow(2, c / 1200)) / SR; let re = 0, im = 0; for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); re += y[a + i] * h * Math.cos(w * i); im += y[a + i] * h * Math.sin(w * i); } const p = re * re + im * im; if (p > best) { best = p; bc = c; } }
  return bc;
}
const stats = (y) => { let pk = 0, e = 0, bad = 0; const n = Math.min(y.length, Math.floor(0.2 * SR)); for (let i = 0; i < y.length; i++) { if (!Number.isFinite(y[i])) bad++; pk = Math.max(pk, Math.abs(y[i])); if (i < n) e += y[i] * y[i]; } let t = 0; const end = pk * 0.001; for (let i = y.length - 1; i > 0; i--) if (Math.abs(y[i]) > end) { t = i / SR; break; } return { sec: (y.length / SR).toFixed(2), peak: pk.toFixed(2), rms: (20 * Math.log10(Math.sqrt(e / n) + 1e-9)).toFixed(1), start: Math.abs(y[0]).toFixed(3), end: Math.abs(y[y.length - 1]).toFixed(3), rings: t.toFixed(2), bad }; };
const t0 = Date.now(), rows = {}; let fails = 0;
for (const [k, fn] of Object.entries(NOTES)) { const list = k === 'bass' ? [31, 38, 45] : [60, 69, 76, 84, 93]; const off = list.map((m) => cents(fn(midi(m)), midi(m))); const s = stats(fn(midi(list[1]))); rows['note ' + k] = { ...s, 'off (cents)': off.join(' ') }; if (off.some((c) => Math.abs(c) > 12) || s.bad) fails++; }
for (const [k, fn] of Object.entries(HITS)) { const s = stats(fn()); rows[k] = s; if (s.bad || +s.end > 0.02) fails++; }
for (const [k, fn] of Object.entries(LOOPS)) { const y = fn(), s = stats(y), seam = Math.abs(y[0] - y[y.length - 1]); rows['loop ' + k] = { ...s, seam: seam.toFixed(3) }; if (s.bad) fails++; }
rows.pad = stats(padLoop(220)); rows.echo = stats(echo(0));
console.table(rows); console.log(`made in ${Date.now() - t0} ms, ${fails} problems`); process.exitCode = fails ? 1 : 0;
