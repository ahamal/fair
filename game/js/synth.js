/* Makes every sound in the game from arithmetic. Each function returns raw samples,
   so nothing is downloaded and the same code can be measured outside the browser. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const SR = 44100, TAU = Math.PI * 2, sin = Math.sin, exp = Math.exp;

  const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const make = (sec) => new Float32Array(Math.ceil(sec * SR));
  /* Decay rate for a sound that should fade by 60 dB in `t60` seconds. */
  const fade = (t60) => 6.908 / t60;

  /* A resonant filter that can be swept while it runs. */
  class Filter {
    constructor(f = 1000, q = 1) { this.a = 0; this.b = 0; this.set(f, q); }
    set(f, q) { const g = Math.tan(Math.PI * Math.min(f, SR * 0.45) / SR), k = 1 / q; this.g = g; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
    run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.low = v2; this.band = v1 * this.k; this.high = x - this.k * v1 - v2; return this; }
  }

  function finish(y, peak = 0.9, tail = 0.012) {
    let m = 0; for (let i = 0; i < y.length; i++) { const a = Math.abs(y[i]); if (a > m) m = a; }
    const g = m ? peak / m : 0, n = Math.min(y.length, Math.floor(tail * SR));
    for (let i = 0; i < y.length; i++) y[i] *= g;
    for (let i = 0; i < n; i++) y[y.length - 1 - i] *= i / n;
    return y;
  }
  /* Several fading tones added together: [ratio, level, seconds to fade]. */
  function bars(f, list, sec, attack = 0.0015, wobble = 0) {
    const y = make(sec);
    for (const [ratio, level, t60] of list) {
      const w = (TAU * f * ratio) / SR, d = fade(t60) / SR; if (f * ratio > SR * 0.45) continue;
      for (let i = 0; i < y.length; i++) y[i] += level * sin(w * i) * exp(-d * i);
    }
    const a = attack * SR; for (let i = 0; i < a; i++) y[i] *= i / a;
    if (wobble) for (let i = 0; i < y.length; i++) y[i] *= 1 - wobble * 0.5 * (1 - Math.cos((TAU * 4.6 * i) / SR));
    return y;
  }
  function click(y, level, sec, cut, seed = 7) { const r = dice(seed), n = sec * SR, lp = new Filter(cut, 0.7); for (let i = 0; i < n; i++) y[i] += level * lp.run(r() * 2 - 1).low * (1 - i / n); return y; }

  /* ---------- The six sprites, and a few more for the band ---------- */
  const NOTES = {
    sun(f) { const s = Math.pow(440 / f, 0.3); return finish(click(bars(f, [[1, 1, 0.62 * s], [3.99, 0.24, 0.24 * s], [10.65, 0.07, 0.09]], 0.8 * s), 0.35, 0.007, 2600)); },
    drop(f) {
      const y = make(0.5), r = 3 / f, d = (0.13 / r + 0.0072 * Math.pow(r, -1.5)) * 0.55, up = 0.1 * Math.min(1, (f / 523) ** 3); let ph = 0;
      for (let i = 0; i < y.length; i++) { const t = i / SR; ph += (TAU * f * (1 + up * Math.min(1, d * t * 0.4))) / SR; y[i] = 0.8 * sin(ph) * exp(-d * t) + 0.6 * sin(TAU * f * t) * exp(-fade(0.46) * t); }
      const n = 0.052 * SR; let p2 = 0; for (let i = 0; i < y.length - n; i++) { const t = i / SR; p2 += (TAU * f * 2 * (1 + 0.1 * Math.min(1, d * t))) / SR; y[i + (n | 0)] += 0.2 * sin(p2) * exp(-d * 1.7 * t); }
      for (let i = 0; i < 50; i++) y[i] *= i / 50; return finish(y);
    },
    leaf(f) {
      const N = SR / f - 0.5, L = Math.floor(N), fr = N - L, buf = new Float32Array(L + 1), r = dice(11), y = make(1.0); let lp = 0;
      for (let i = 0; i < buf.length; i++) { lp += 0.42 * (r() * 2 - 1 - lp); buf[i] = lp; }
      const rho = Math.pow(10, -3 / (f * 1.05)); let p = 0, last = 0;
      for (let i = 0; i < y.length; i++) { const a = buf[p], b = buf[(p + 1) % buf.length], v = a + (b - a) * (1 - fr); y[i] = a; const nx = rho * 0.5 * (v + last); last = v; buf[p] = nx; p = (p + 1) % buf.length; }
      const body = new Filter(Math.min(f * 5, 6000), 0.7); for (let i = 0; i < y.length; i++) y[i] = body.run(y[i]).low; return finish(y);
    },
    moon(f) { const y = make(1.5), d = fade(1.5); for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] = sin(TAU * f * t + 1.5 * exp(-t / 0.16) * sin(TAU * f * 3.5 * t)) * exp(-d * t) + 0.18 * sin(TAU * f * 2 * t) * exp(-fade(0.7) * t); } for (let i = 0; i < 90; i++) y[i] *= i / 90; return finish(y); },
    kite(f) { return finish(click(bars(f, [[1, 1, 0.85], [2, 0.1, 0.4], [5.4, 0.22, 0.13], [8.9, 0.05, 0.06]], 1.0, 0.001), 0.3, 0.005, 4200, 3)); },
    cloud(f) { const a = bars(f * 0.9985, [[1, 0.6, 1.2], [2.32, 0.16, 0.7], [4.25, 0.07, 0.32]], 1.35, 0.014), b = bars(f * 1.0015, [[1, 0.6, 1.2]], 1.35, 0.014); for (let i = 0; i < a.length; i++) a[i] += b[i]; return finish(a); },
    vibes(f) { return finish(bars(f, [[1, 1, 2.2], [3.93, 0.16, 0.8], [9.4, 0.035, 0.2]], 1.9, 0.002, 0.32)); },
    flute(f) {
      const y = make(0.95), r = dice(5), bp = new Filter(f * 2, 2); let ph = 0;
      for (let i = 0; i < y.length; i++) { const t = i / SR, v = 1 + 0.004 * sin(TAU * 5 * t) * Math.min(1, t * 4); ph += (TAU * f * v) / SR; const e = Math.min(1, t / 0.05) * exp(-1.7 * t); y[i] = e * (sin(ph) + 0.2 * sin(ph * 2) + 0.06 * sin(ph * 3) + 0.1 * bp.run(r() * 2 - 1).band); } return finish(y, 0.9, 0.12);
    },
    bass(f) { return finish(bars(f, [[1, 1, 1.0], [2, 0.5, 0.7], [3, 0.26, 0.45], [4, 0.12, 0.3], [6, 0.05, 0.18]], 1.05, 0.006)); },
  };

  /* A steady tone that loops without a seam, for pads. */
  function padLoop(f) {
    const sec = 2, y = make(sec), r = dice(91);
    for (let n = 1; n <= 7; n++) for (const cents of [-5, 0, 5]) { const g = Math.round(f * n * Math.pow(2, cents / 1200) * sec) / sec; if (g > 5200) continue; const a = Math.pow(n, -1.75), ph = r() * TAU, w = (TAU * g) / SR; for (let i = 0; i < y.length; i++) y[i] += a * sin(w * i + ph); }
    return finish(y, 0.8, 0);
  }

  /* ---------- One-off sounds ---------- */
  const noiseHit = (sec, seed, f0, f1, q, shape, kind = 'band') => { const y = make(sec), r = dice(seed), flt = new Filter(f0, q); for (let i = 0; i < y.length; i++) { const k = i / y.length; if ((i & 31) === 0) flt.set(f0 * Math.pow(f1 / f0, k), q); y[i] = flt.run(r() * 2 - 1)[kind] * shape(k, i / SR); } return y; };
  const mix = (list) => { const n = Math.max(...list.map(([y, at]) => y.length + Math.floor((at || 0) * SR))), o = new Float32Array(n); for (const [y, at = 0, g = 1] of list) { const s = Math.floor(at * SR); for (let i = 0; i < y.length; i++) o[i + s] += y[i] * g; } return o; };

  /* A small wordless voice: a buzz shaped by two resonances, like humming "mm" or "ah". */
  function voice(p0, p1, va, vb, sec, breath = 0.04) {
    const y = make(sec), a = new Filter(va[0], 7), b = new Filter(va[1], 9), r = dice(21); let ph = 0;
    for (let i = 0; i < y.length; i++) {
      const k = i / y.length, t = i / SR, f = (p0 + (p1 - p0) * k * k * (3 - 2 * k)) * (1 + 0.012 * sin(TAU * 6 * t)); ph += f / SR; ph -= Math.floor(ph);
      const buzz = (ph < 0.42 ? sin((ph / 0.42) * Math.PI) : 0) - 0.28 + breath * (r() * 2 - 1);
      if ((i & 31) === 0) { a.set(va[0] + (vb[0] - va[0]) * k, 7); b.set(va[1] + (vb[1] - va[1]) * k, 9); }
      y[i] = (a.run(buzz).band + 0.55 * b.run(buzz).band + 0.12 * buzz) * Math.min(1, t / 0.018) * Math.pow(1 - k, 0.6);
    }
    return finish(y, 0.85, 0.03);
  }
  const MM = [280, 1100], AH = [760, 1250], EE = [330, 2350], OH = [470, 880];

  const HITS = {
    tick: () => finish(click(bars(1250, [[1, 1, 0.05], [2.78, 0.5, 0.03]], 0.07), 0.6, 0.004, 5000), 0.8),
    tock: () => finish(bars(420, [[1, 1, 0.07], [2.78, 0.35, 0.03]], 0.09), 0.8),
    nope: () => finish(mix([[bars(330, [[1, 1, 0.1], [2.3, 0.3, 0.05]], 0.12), 0], [bars(277, [[1, 1, 0.12], [2.3, 0.3, 0.05]], 0.14), 0.085]]), 0.7),
    land: () => finish(click(bars(196, [[1, 1, 0.07], [2.1, 0.5, 0.05], [3.4, 0.25, 0.03]], 0.09), 0.5, 0.008, 900), 0.8),
    pop: () => { const y = make(0.11); let ph = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; ph += (TAU * (420 + 900 * (t / 0.11))) / SR; y[i] = sin(ph) * exp(-46 * t) * Math.min(1, t / 0.002); } return finish(y, 0.8); },
    puff: () => finish(noiseHit(0.3, 13, 1900, 420, 0.8, (k) => Math.min(1, k * 14) * Math.pow(1 - k, 2.2), 'low'), 0.7),
    make: () => finish(mix([[noiseHit(0.24, 17, 700, 5200, 1.6, (k) => k * k * (1 - k) * 6), 0, 0.5], [bars(1568, [[1, 1, 0.5], [2.76, 0.3, 0.3], [5.4, 0.12, 0.15]], 0.6), 0.13, 0.6]]), 0.8),
    wind: () => finish(noiseHit(0.8, 23, 420, 2900, 1.1, (k) => Math.min(1, k * 7) * Math.pow(1 - k, 1.5)), 0.85),
    rise: () => finish(noiseHit(0.6, 29, 1500, 8200, 2.2, (k) => Math.pow(k, 1.4) * Math.min(1, (1 - k) * 9)), 0.7),
    crack: () => { const r = dice(37), list = []; for (let n = 0; n < 7; n++) list.push([noiseHit(0.06 + r() * 0.1, 40 + n, 900 + r() * 1500, 300 + r() * 500, 1.4, (k) => Math.pow(1 - k, 2.4)), n * 0.016 + r() * 0.02, 1 - n * 0.09]); list.push([noiseHit(0.05, 61, 5200, 2400, 0.8, (k) => Math.pow(1 - k, 3)), 0, 0.85]); return finish(mix(list), 0.92); },
    roll: () => { const y = make(1.9), r = dice(43), a = new Filter(260, 0.8), b = new Filter(560, 1.2); let e = 0, target = 1; for (let i = 0; i < y.length; i++) { const t = i / SR; if (i % 2600 === 0) target = 0.35 + r() * 0.65; e += (target - e) * 0.0006; const x = r() * 2 - 1; y[i] = (a.run(x).low * 1.4 + b.run(x).band * 0.5) * e * Math.min(1, t / 0.05) * exp(-2.1 * t); } return finish(y, 0.9, 0.2); },
    boom: () => { const y = make(0.7); let ph = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; ph += (TAU * (52 + 95 * exp(-t * 16))) / SR; const s = sin(ph); y[i] = (s + 0.4 * Math.tanh(s * 3)) * exp(-7 * t) * Math.min(1, t / 0.004); } return finish(y, 0.9); },
    ice: () => finish(mix([[bars(2093, [[1, 1, 0.22], [1.47, 0.7, 0.16], [2.09, 0.5, 0.12], [3.3, 0.3, 0.07]], 0.3, 0.0006), 0], [noiseHit(0.07, 71, 6200, 3400, 1.2, (k) => Math.pow(1 - k, 2.6)), 0, 0.8], [bars(2794, [[1, 1, 0.16], [1.83, 0.6, 0.1]], 0.2, 0.0006), 0.045, 0.5]]), 0.75),
    shatter: () => { const r = dice(83), list = [[noiseHit(0.16, 73, 6500, 2600, 0.9, (k) => Math.pow(1 - k, 2.2)), 0, 0.9]]; for (let n = 0; n < 8; n++) list.push([bars(1700 + r() * 3000, [[1, 1, 0.2], [2.4, 0.4, 0.1]], 0.26, 0.0006), 0.01 + n * 0.022, 0.42 - n * 0.03]); return finish(mix(list), 0.8); },
    sigh: () => voice(205, 172, MM, OH, 0.2),
    cheer: () => voice(240, 430, MM, EE, 0.3),
    hum: () => voice(118, 104, MM, MM, 0.26),
    huh: () => voice(128, 176, MM, OH, 0.28),
    laugh: () => finish(mix([[voice(190, 250, OH, AH, 0.17), 0], [voice(215, 290, OH, AH, 0.17), 0.17], [voice(250, 420, OH, EE, 0.42), 0.34]]), 0.85),
    smog: () => finish(noiseHit(0.42, 87, 1500, 190, 1.0, (k, t) => Math.min(1, k * 20) * Math.pow(1 - k, 1.6) * (0.75 + 0.25 * sin(TAU * 34 * t)), 'low'), 0.75),
    creep: () => finish(noiseHit(0.55, 89, 200, 520, 1.6, (k) => sin(k * Math.PI) ** 2, 'low'), 0.6),
    shuffle: () => finish(mix([[noiseHit(0.75, 97, 500, 2400, 1.0, (k) => sin(k * Math.PI) ** 1.4), 0], [noiseHit(0.5, 98, 2600, 700, 1.0, (k) => sin(k * Math.PI) ** 1.4), 0.4, 0.8]]), 0.75),
    shaker: () => finish(noiseHit(0.075, 101, 5600, 6800, 0.9, (k) => Math.pow(sin(Math.min(1, k * 1.6) * Math.PI * 0.62), 2) * (1 - k)), 0.6),
    thump: () => { const y = make(0.3); let ph = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; ph += (TAU * (68 + 90 * exp(-t * 34))) / SR; y[i] = sin(ph) * exp(-15 * t) * Math.min(1, t / 0.003); } return finish(y, 0.8); },
  };

  /* ---------- Weather that plays in the background: seamless loops ---------- */
  function loopOf(sec, run, overlap = 1.2) { const n = Math.floor(sec * SR), o = Math.floor(overlap * SR), y = new Float32Array(n + o); run(y); const out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = y[i]; for (let i = 0; i < o; i++) { const k = i / o; out[i] = y[i] * Math.sqrt(k) + y[n + i] * Math.sqrt(1 - k); } return finish(out, 0.7, 0); }
  function chirp(y, at, f0, f1, sec, level) { const s = Math.floor(at * SR), n = Math.floor(sec * SR); let ph = 0; for (let i = 0; i < n && s + i < y.length; i++) { const k = i / n; ph += (TAU * (f0 + (f1 - f0) * k + 160 * sin(k * Math.PI))) / SR; y[s + i] += level * sin(ph) * sin(k * Math.PI) ** 1.5; } }
  const wind = (y, seed, lo, hi, level) => { const r = dice(seed), a = new Filter(lo, 0.9); let sp = 0.5, to = 0.5; for (let i = 0; i < y.length; i++) { if (i % 9000 === 0) to = 0.2 + r() * 0.8; sp += (to - sp) * 0.00006; if ((i & 63) === 0) a.set(lo + (hi - lo) * sp, 0.9); y[i] += level * a.run(r() * 2 - 1).band * (0.3 + 0.7 * sp); } };
  const LOOPS = {
    dawn: () => loopOf(11, (y) => { wind(y, 3, 260, 520, 0.12); const r = dice(5); for (let t = 0.7; t < 11.6;) { const f = 2300 + r() * 1500, n = 2 + Math.floor(r() * 4), lv = 0.05 + r() * 0.09; for (let k = 0; k < n; k++) { chirp(y, t, f * (1 + 0.08 * (r() - 0.5)), f * (1.08 + r() * 0.2), 0.05 + r() * 0.05, lv); t += 0.09 + r() * 0.05; } t += 0.6 + r() * 2.1; } }),
    harbour: () => loopOf(8, (y) => { const r = dice(9), hp = new Filter(1300, 0.7); for (let i = 0; i < y.length; i++) y[i] = hp.run(r() * 2 - 1).high * 0.09; for (let n = 0; n < 620; n++) { const s = Math.floor(r() * (y.length - 2000)), f = 900 + r() * 2600, lv = 0.03 + r() * r() * 0.2; let ph = 0; for (let i = 0; i < 1400; i++) { const t = i / SR; ph += (TAU * f * (1 + t * 9)) / SR; y[s + i] += lv * sin(ph) * exp(-t * 170); } } }),
    frost: () => loopOf(9, (y) => { wind(y, 15, 420, 1100, 0.3); const r = dice(6); for (let n = 0; n < 9; n++) { const s = Math.floor(r() * (y.length - SR)), f = 2600 + r() * 2400; for (let i = 0; i < SR * 0.7; i++) y[s + i] += 0.022 * sin((TAU * f * i) / SR) * exp((-7 * i) / SR); } }),
    cliffs: () => loopOf(9, (y) => { wind(y, 25, 340, 900, 0.5); wind(y, 26, 900, 2200, 0.16); }),
    storm: () => loopOf(12, (y) => { const r = dice(31), a = new Filter(420, 0.7); for (let i = 0; i < y.length; i++) { const t = i / SR, swell = 0.45 + 0.55 * sin((TAU * t) / 6) ** 2; y[i] = a.run(r() * 2 - 1).low * 0.5 * swell; } wind(y, 33, 500, 1300, 0.22); const rl = HITS.roll(), s = Math.floor(4.2 * SR); for (let i = 0; i < rl.length; i++) y[s + i] += rl[i] * 0.3; }),
    aurora: () => loopOf(8, (y) => { wind(y, 41, 240, 480, 0.12); const r = dice(4); for (let c = 0; c < 3; c++) { const f = 3900 + c * 420, off = r(), lv = 0.022 + r() * 0.02; for (let i = 0; i < y.length; i++) { const t = i / SR, b = (t * (1.5 + c * 0.24) + off) % 1; if (b < 0.34) y[i] += lv * sin(TAU * f * t) * (0.5 + 0.5 * sin(TAU * 31 * t)) * sin((b / 0.34) * Math.PI); } } }),
  };

  /* The echo of a wide outdoor space, one side at a time. */
  function echo(side) { const y = make(1.7), r = dice(side ? 1201 : 1301), lp = new Filter(5200, 0.7), hp = new Filter(240, 0.7); for (let i = 0; i < y.length; i++) { const t = i / SR; if ((i & 255) === 0) lp.set(5200 * exp(-t * 1.5) + 700, 0.7); y[i] = hp.run(lp.run(r() * 2 - 1).low).high * exp(-fade(1.5) * t) * Math.min(1, t / 0.012); } return finish(y, 0.5, 0.1); }

  FW.synth = { SR, midi, NOTES, HITS, LOOPS, padLoop, echo, Filter };
  if (typeof module !== 'undefined' && module.exports) module.exports = FW;
})(typeof globalThis !== 'undefined' ? globalThis : this);
