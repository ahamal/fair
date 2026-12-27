/* Effects: sparks, wind, comets, lightning, rainbows, beams and confetti.

   Everything here is decoration. It reads positions in page pixels and never changes
   the game. `amount` is 1 for full effects and 0.25 for reduced ones. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const R = Math.random, TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const mix = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - (1 - t) ** 3;

  /* Spark colour and shape for each sprite. */
  const TINT = { sun: [1, 0.78, 0.2], drop: [0.32, 0.72, 1], leaf: [0.45, 0.9, 0.36], moon: [0.72, 0.52, 1], kite: [1, 0.42, 0.36], cloud: [0.93, 0.96, 1] };
  const SHAPE = { sun: 'starlet', drop: 'drip', leaf: 'leaf', moon: 'starlet', kite: 'shard', cloud: 'puff' };
  const RAINBOW = [[1, 0.36, 0.4], [1, 0.62, 0.2], [1, 0.9, 0.28], [0.35, 0.88, 0.45], [0.28, 0.68, 1], [0.66, 0.44, 1]];
  const hue = (t) => { const x = (((t % 1) + 1) % 1) * 6, i = Math.floor(x), k = x - i, a = RAINBOW[i % 6], b = RAINBOW[(i + 1) % 6]; return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

  class Fx {
    constructor(gfx) { this.g = gfx; this.p = []; this.live = []; this.late = []; this.amount = 1; this.cell = 60; this.max = 1500; this.t = 0; this.heat = 0; this.soft = 0; }

    clear() { this.p.length = 0; this.live.length = 0; }

    spark(o) { if (this.p.length < this.max * Math.max(this.amount, 0.3)) this.p.push({ n: 'dot', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, s0: 8, s1: 0, life: 500, age: 0, c: [1, 1, 1], a: 1, add: true, glow: 0.6, wait: 0, ...o }); }
    /* An effect that draws itself until its time is up. */
    show(life, draw, top = false) { this.live.push({ life, draw, age: 0, top }); }

    /* A dimmer for repeated light. The first burst is bright; when many go off together,
       each one adds less, so the board glows steadily instead of strobing. */
    dim(weight = 1) { const k = 1 / (1 + (this.heat + this.soft) * 0.85); this.heat += weight; return k; }
    count(n) { const x = n * this.amount; return Math.floor(x) + (R() < x % 1 ? 1 : 0); }

    /* ---- Small things ---- */

    pop(kind, x, y, power = 1, dir) {
      const c = TINT[kind] || TINT.cloud, u = this.cell / 60, n = this.count(6 * power), dim = 0.3 + 0.7 * this.dim(0);
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, v = (110 + R() * 190) * u * (0.8 + power * 0.2);
        this.spark({ n: SHAPE[kind] || 'dot', x: x + Math.cos(a) * 8 * u, y: y + Math.sin(a) * 8 * u, vx: Math.cos(a) * v + (dir ? dir[0] * 420 * u : 0), vy: Math.sin(a) * v - 70 * u + (dir ? dir[1] * 420 * u : 0), g: 520 * u, drag: 1.6, rot: R() * TAU, vr: (R() - 0.5) * 14, s0: (11 + R() * 8) * u, s1: 2 * u, life: 420 + R() * 330, c, add: false, glow: 0.25 });
        if (i % 2) this.spark({ x, y, vx: Math.cos(a + 1) * v * 1.3, vy: Math.sin(a + 1) * v * 1.3, drag: 3.4, s0: (7 + R() * 5) * u, life: 300 + R() * 250, c: [mix(c[0], 1, 0.4), mix(c[1], 1, 0.4), mix(c[2], 1, 0.4)], a: dim, glow: 0.9 * dim });
      }
      this.flash(x, y, this.cell * 1.15, c, 190, 0.42);
    }
    flash(x, y, size, c = [1, 1, 1], life = 200, a = 0.8) { a *= this.dim(Math.min(1.2, (size / this.cell) ** 2 / 9)); this.show(life, (g, k) => { const s = size * (0.8 + 0.5 * easeOut(k)); g.put('glow', x, y, s * 1.7, s * 1.7, 0, c[0], c[1], c[2], a * (1 - k) ** 1.4, true, 0.4); }); }
    ring(x, y, size, c = [1, 1, 1], life = 420, a = 0.8, from = 0.2) { a *= this.dim(Math.min(0.5, size / this.cell / 12)); this.show(life, (g, k) => { const s = size * mix(from, 1, easeOut(k)); g.put('ring', x, y, s, s, 0, c[0], c[1], c[2], a * (1 - k) ** 1.3, true, 0.7); }); }
    twinkle(x, y, n, spread, c = [1, 0.95, 0.75], life = 520) { const u = this.cell / 60; for (let i = this.count(n); i > 0; i--) { const a = R() * TAU, d = R() * spread; this.spark({ n: 'spark', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vy: -20 * u, s0: (13 + R() * 15) * u, s1: 0, rot: R() * 0.6 - 0.3, life: life * (0.6 + R() * 0.7), c, wait: R() * 140, glow: 0.8 }); } }
    puff(x, y, n, c = [1, 1, 1], a = 0.55, up = 1) { const u = this.cell / 60; for (let i = Math.max(1, this.count(n)); i > 0; i--) { const q = R() * TAU, v = (30 + R() * 80) * u; this.spark({ n: 'puff', x: x + Math.cos(q) * 10 * u, y: y + Math.sin(q) * 8 * u, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.7 - 34 * u * up, drag: 2.4, s0: (16 + R() * 14) * u, s1: (34 + R() * 20) * u, life: 420 + R() * 380, c, a, add: false, glow: 0, rot: R() - 0.5, vr: R() - 0.5, fade: 1 }); } }
    shards(x, y, n, c = [0.75, 0.93, 1]) { const u = this.cell / 60; for (let i = this.count(n); i > 0; i--) { const a = R() * TAU, v = (90 + R() * 210) * u; this.spark({ n: 'shard', x: x + Math.cos(a) * 14 * u, y: y + Math.sin(a) * 14 * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * u, g: 900 * u, drag: 0.8, rot: R() * TAU, vr: (R() - 0.5) * 18, s0: (8 + R() * 11) * u, s1: 4 * u, life: 420 + R() * 260, c, a: 0.9, add: false, glow: 0.35 }); } }
    petals(x, y, n) { const u = this.cell / 60, cs = [[1, 0.56, 0.7], [1, 0.84, 0.35], [1, 1, 1], [0.78, 0.62, 1]]; for (let i = this.count(n); i > 0; i--) { const a = -Math.PI / 2 + (R() - 0.5) * 2.3, v = (150 + R() * 230) * u; this.spark({ n: 'petal', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 330 * u, drag: 1.7, rot: R() * TAU, vr: (R() - 0.5) * 9, s0: (11 + R() * 8) * u, s1: 7 * u, life: 800 + R() * 500, c: cs[i % 4], add: false, glow: 0.1, fade: 1, sway: 1 }); } }
    confetti(w, y, n) { const u = Math.max(0.8, this.cell / 60); for (let i = this.count(n); i > 0; i--) this.spark({ n: 'strip', x: R() * w, y: y - R() * 130, vx: (R() - 0.5) * 90, vy: 60 + R() * 170, g: 90, drag: 0.35, rot: R() * TAU, vr: (R() - 0.5) * 11, s0: (9 + R() * 8) * u, s1: 8 * u, life: 2300 + R() * 1700, c: hue(R()), add: false, glow: 0.12, fade: 1, sway: 1, flip: 4 + R() * 7, wait: R() * 700 }); }
    number(text, x, y, size, c = [1, 1, 1]) { this.show(760, (g, k) => { const s = size * (k < 0.16 ? 0.5 + 3.6 * k : 1.076 - 0.09 * k), a = k > 0.62 ? 1 - (k - 0.62) / 0.38 : 1; g.number(text, x, y - size * 1.25 * easeOut(k), s, c[0], c[1], c[2], a); }, true); }

    /* ---- Gust ---- */

    /* Ribbons of wind race out from the middle in both directions. `step` is the time
       the wind takes to cross one tile. */
    gust(x, y, flat, back, ahead, step, strong = 1) {
      const u = this.cell, sp = u / step, lanes = this.amount < 1 ? 2 : 4, seed = R() * 9, dimmed = this.dim(0);
      for (const dir of [-1, 1]) {
        const reach = (dir < 0 ? back : ahead) + u * 1.1; if (reach < u * 0.6) continue;
        for (let k = 0; k < lanes; k++) {
          const off = (k - (lanes - 1) / 2) * u * 0.2, lag = R() * 70, len = u * (2.6 + R() * 1.6), wob = 0.06 + R() * 0.07, ph = seed + k * 2.1, thick = u * (k % 2 ? 0.3 : 0.52) * strong;
          this.show(reach / sp + 330 + lag, (g, kk, age) => {
            const head = (age - lag) * sp; if (head <= 0) return; const pts = [], n = 14, fadeAll = clamp(1 - (head - reach) / (u * 2.6));
            for (let i = 0; i <= n; i++) { const d = head - len * (1 - i / n); if (d < 0) continue; const dd = Math.min(d, reach + u * 0.3), e = i / n, curl = Math.sin(d / u * 1.5 + ph) * u * wob * 2 * clamp(d / u), a = Math.sin(e * Math.PI) ** 0.8 * fadeAll * clamp(1.4 - Math.max(0, d - reach) / u); const px = flat ? x + dir * dd : x + off + curl, py = flat ? y + off + curl : y + dir * dd; pts.push([px, py, thick * (0.35 + 0.9 * e), 0.72, 1, 0.97, a * (k % 2 ? 0.95 : 0.55) * (0.15 + 0.85 * dimmed)]); }
            g.ribbon(k % 2 ? 'beam' : 'soft', pts, true, 0.7 * dimmed);
          });
        }
        const n = this.count(7 * strong); for (let i = 0; i < n; i++) { const d = R() * reach, v = sp * 1000 * (0.35 + R() * 0.4), across = (R() - 0.5) * u * 0.8; this.spark({ n: ['leaf', 'drip', 'petal'][i % 3], x: flat ? x + dir * d : x + across, y: flat ? y + across : y + dir * d, vx: flat ? dir * v : (R() - 0.5) * 80, vy: flat ? (R() - 0.5) * 80 : dir * v, drag: 2.2, rot: R() * TAU, vr: (R() - 0.5) * 20, s0: u * (0.13 + R() * 0.12), s1: u * 0.05, life: 380 + R() * 260, c: [[0.55, 0.95, 0.5], [0.6, 0.88, 1], [1, 0.9, 0.5]][i % 3], add: false, glow: 0.3, wait: d / sp }); }
      }
      const soft = this.dim(0.7); this.show(320, (g, k) => { const a = 0.24 * strong * soft * Math.sin(k * Math.PI), w = back + ahead + u, cx = flat ? x + (ahead - back) / 2 : x, cy = flat ? y : y + (ahead - back) / 2; g.put('soft', cx, cy, w, u * 1.5, flat ? 0 : Math.PI / 2, 0.6, 1, 0.96, a, true, 0.3); });
      this.ring(x, y, u * 2.4, [0.75, 1, 0.97], 360, 0.45);
    }

    /* ---- Comet ---- */

    comet(from, to, ms, carry, done) {
      const u = this.cell, dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy) || 1, side = R() < 0.5 ? -1 : 1, lift = Math.max(u * 1.6, d * 0.42);
      const c1 = [from[0] - dx * 0.12 + side * u * 0.8, from[1] - lift], c2 = [to[0] - dx * 0.2 + side * u * 1.1, to[1] - lift * 1.05];
      const at = (t) => { const s = 1 - t; return [s * s * s * from[0] + 3 * s * s * t * c1[0] + 3 * s * t * t * c2[0] + t * t * t * to[0], s * s * s * from[1] + 3 * s * s * t * c1[1] + 3 * s * t * t * c2[1] + t * t * t * to[1]]; };
      const dim = 0.05 + 0.95 * this.dim(0.4), pace = (k) => k * (0.55 + 0.45 * k); let mark = 0, landed = false;
      this.show(ms + 170, (g, kk, age) => {
        const k = clamp(age / ms), t = pace(k), over = clamp((age - ms) / 170), pts = [];
        for (let i = 0; i <= 18; i++) { const q = t - 0.52 * (1 - i / 18) * (1 - over * 0.2); if (q < 0) continue; const p = at(Math.min(q, 1)), e = i / 18, c = [mix(0.54, 1, e), mix(0.36, 0.86, e * e), mix(1, 0.42, e)]; pts.push([p[0], p[1], u * (0.1 + 0.62 * e), c[0], c[1], c[2], e ** 1.25 * (1 - over) * dim]); }
        g.ribbon('soft', pts, true, 0.9); g.ribbon('beam', pts.map((p) => [p[0], p[1], p[2] * 0.34, 1, 1, 0.92, p[6]]), true, 0.7);
        if (age > ms) return;
        const p = at(t), q = at(Math.max(0, t - 0.03)), rot = Math.atan2(p[1] - q[1], p[0] - q[0]) + Math.PI / 4, s = u * (1 + 0.35 * Math.sin(k * Math.PI));
        g.put('glow', p[0], p[1], u * 2, u * 2, 0, 1, 0.82, 0.4, 0.6 * dim, true, 0.6); g.put('comet', p[0], p[1], s, s, rot);
        if (carry) g.put(carry === 4 ? 'thunder' : 'gust', p[0], p[1] - u * 0.5, u * 0.62, u * 0.62);
        if (age - mark > (this.amount < 1 ? 60 : 16)) { mark = age; this.spark({ n: 'spark', x: q[0] + (R() - 0.5) * u * 0.3, y: q[1] + (R() - 0.5) * u * 0.3, vx: (R() - 0.5) * 50, vy: 30 + R() * 50, s0: u * (0.16 + R() * 0.24), s1: 0, life: 320 + R() * 330, c: [[1, 1, 1], [1, 0.88, 0.5], [1, 0.62, 0.8]][Math.floor(R() * 3)], glow: 0.8 }); }
        if (k >= 1 && !landed) { landed = true; if (done) done(); }
      }, true);
    }
    impact(x, y, big = 1) { const u = this.cell, few = 0.15 + 0.85 * this.dim(0); this.flash(x, y, u * 1.7 * big, [1, 0.86, 0.5], 260, 0.55); this.ring(x, y, u * 3 * big, [1, 0.86, 0.6], 430, 0.65); this.twinkle(x, y, 7 * big * few, u * 0.9); const n = this.count(12 * big * few); for (let i = 0; i < n; i++) { const a = R() * TAU, v = (160 + R() * 330) * u / 60; this.spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.6, s0: u * (0.1 + R() * 0.12), life: 300 + R() * 280, c: [1, 0.86, 0.5], glow: 1 }); } }

    /* ---- Thunder ---- */

    charge(x, y, ms, big = 1) {
      const u = this.cell, dim = this.dim(0.3); this.show(ms, (g, k) => { const s = u * (1 + 0.55 * easeOut(k)) * big, j = (1 - k) * 0 + k * 2.4; g.put('glow', x, y, u * 3.4 * big, u * 3.4 * big, 0, 0.36, 0.28, 0.75, 0.65 * k * dim, true, 0.4 * dim); g.put('thunder', x + (R() - 0.5) * j, y + (R() - 0.5) * j, s, s); }, true);
      for (let i = this.count(10 * big); i > 0; i--) { const a = R() * TAU, d = u * (1.2 + R() * 1.3) * big; this.spark({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d / (ms / 1000), vy: -Math.sin(a) * d / (ms / 1000), s0: u * 0.1, s1: u * 0.02, life: ms * 0.95, c: [0.72, 0.62, 1], glow: 0.8 }); }
    }
    /* Lightning bends smoothly from one shape to another. Redrawing it at random would
       flicker, which can be harmful as well as ugly. */
    bolt(x0, y0, x1, y1, life = 230, wide = 1) {
      const u = this.cell, n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / (u * 0.34))), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1, A = [], B = [], dim = this.dim(0);
      for (let i = 0; i <= n; i++) { const end = i === 0 || i === n ? 0 : 1; A.push((R() - 0.5) * u * 0.46 * end); B.push((R() - 0.5) * u * 0.46 * end); }
      const fork = Math.floor(n * (0.35 + R() * 0.4)), fx = (R() - 0.5) * u * 1.1, fy = (R() - 0.5) * u * 1.1;
      this.show(life, (g, k) => {
        const e = k * k * (3 - 2 * k), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, w = mix(A[i], B[i], e); pts.push([mix(x0, x1, t) + (nx / l) * w, mix(y0, y1, t) + (ny / l) * w]); }
        const a = (1 - k) ** 0.8, near = (i) => clamp(0.12 + (i / n) * 2.2), m = pts[fork]; g.ribbon('soft', pts.map((p, i) => [p[0], p[1], u * 0.5 * wide, 0.62, 0.52, 1, a * 0.62 * near(i) * dim]), true, 0.7); g.ribbon('beam', pts.map((p, i) => [p[0], p[1], u * 0.16 * wide * (1 - 0.4 * i / n), 1, 0.97, 0.78, a * near(i) * (0.3 + 0.7 * dim)]), true, 0.6 * dim); g.ribbon('beam', [[m[0], m[1], u * 0.09, 0.85, 0.8, 1, a * 0.7], [m[0] + fx, m[1] + fy, u * 0.03, 0.85, 0.8, 1, a * 0.7]], true, 0.4 * dim);
      }, true);
    }
    strike(x, y, cells, big = 1) {
      const u = this.cell; this.flash(x, y, u * 1.5 * big, [1, 0.96, 0.72], 240, 0.6); this.flash(x, y, u * 4.6 * big, [0.5, 0.4, 1], 460, 0.34); this.ring(x, y, u * 5.4 * big, [0.8, 0.74, 1], 520, 0.75, 0.1);
      const every = this.amount < 1 ? 3 : Math.min(big > 1 ? 2 : 4, Math.ceil(0.55 / this.dim(0))), list = cells.filter((c, i) => i % every === 0); for (const c of list) this.bolt(x, y, c[0], c[1], 200 + R() * 130, 0.8 + 0.25 * big);
      for (let i = this.count(18 * big); i > 0; i--) { const a = R() * TAU, v = (200 + R() * 460) * u / 60; this.spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 240, drag: 3, s0: u * (0.09 + R() * 0.12), life: 320 + R() * 320, c: R() < 0.5 ? [1, 0.95, 0.6] : [0.75, 0.66, 1], glow: 1 }); }
    }

    /* ---- Prism ---- */

    link(x0, y0, x1, y1, i, grow, hold) {
      const u = this.cell, c = hue(i / 9), dim = 0.35 + 0.65 * this.dim(0.08), dx = x1 - x0, dy = y1 - y0, bow = (i % 2 ? 1 : -1) * 0.26, mx = (x0 + x1) / 2 - dy * bow, my = (y0 + y1) / 2 + dx * bow - Math.abs(dx) * 0.1;
      const at = (t) => { const s = 1 - t; return [s * s * x0 + 2 * s * t * mx + t * t * x1, s * s * y0 + 2 * s * t * my + t * t * y1]; };
      this.show(grow + hold + 240, (g, kk, age) => {
        const h = clamp(age / grow), a = age > grow + hold ? 1 - (age - grow - hold) / 240 : 1, from = clamp((age - grow - hold) / 240) * 0.8, pts = []; for (let k = 0; k <= 16; k++) { const t = mix(from, easeOut(h), k / 16), p = at(t); pts.push([p[0], p[1], u * (0.4 + 0.1 * Math.sin(k + age / 40)), c[0], c[1], c[2], a * dim * clamp(0.06 + k / 9)]); }
        g.ribbon('soft', pts, true, 0.9); g.ribbon('beam', pts.map((p) => [p[0], p[1], p[2] * 0.32, 1, 1, 1, p[6]]), true, 0.6);
        if (h < 1) { const e = pts[pts.length - 1]; g.put('spark', e[0], e[1], u * 0.7, u * 0.7, age / 90, 1, 1, 1, 1, true, 0.9); }
      }, true);
    }
    crystal(x, y, life) { const u = this.cell; this.show(life, (g, k, age) => { const s = u * (1.05 + 0.4 * Math.min(1, age / 200) + 0.04 * Math.sin(age / 60)) * (k > 0.93 ? 1 - (k - 0.93) / 0.07 : 1), c = hue(age / 900); g.put('glow', x, y, u * 3.6, u * 3.6, 0, c[0], c[1], c[2], 0.7, true, 0.7); g.put('prism', x, y, s, s, age / 700); g.put('spark', x, y, u * 1.9, u * 1.9, -age / 500, 1, 1, 1, 0.5, true, 0.6); }, true); }

    /* ---- Big moments ---- */

    beam(x0, y0, x1, y1, life) { const u = this.cell, a0 = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a0), ny = Math.cos(a0); this.show(life, (g, k) => { const a = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1), reach = easeOut(clamp(k * 3)), pts = []; for (let i = 0; i <= 8; i++) { const t = (i / 8) * reach; pts.push([mix(x0, x1, t), mix(y0, y1, t), u * (0.5 + 1.15 * t), 1, 0.9, 0.56, a * (0.75 - 0.3 * t)]); } g.ribbon('soft', pts, true, 0.7); g.ribbon('soft', pts.map((p, i) => [p[0] + nx * Math.sin(i + k * 5) * 3, p[1] + ny * Math.sin(i + k * 5) * 3, p[2] * 0.4, 1, 1, 0.9, p[6]]), true, 0.5); if (reach > 0.95) g.put('glow', x1, y1, u * 2.8, u * 2.8, 0, 1, 0.92, 0.6, a * 0.8, true, 0.7); }, true); }
    /* Two rainbows rise from one side of the board to the other. */
    rainbow(cx, base, radius, life) {
      const u = this.cell; for (const [scale, lag, flip] of [[1, 0, 1], [0.7, 150, -1]]) this.show(life + lag, (g, kk, age) => {
        const k = clamp((age - lag) / life); if (k <= 0) return; const grow = easeOut(clamp(k * 2.2)), a = (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) * 0.85; for (let b = 0; b < 6; b++) { const c = RAINBOW[flip > 0 ? b : 5 - b], r = radius * scale - b * u * 0.3, pts = []; for (let i = 0; i <= 26; i++) { const t = Math.PI * (1 - (i / 26) * grow), q = flip > 0 ? t : Math.PI - t; pts.push([cx + Math.cos(q) * r, base - Math.sin(q) * r * 0.92, u * 0.4, c[0], c[1], c[2], a * Math.min(1, i * 0.4 + 0.2)]); } g.ribbon('soft', pts, true, 0.55); }
        if (this.amount === 1 && k < 0.5) { const q = Math.PI * (1 - grow), t = flip > 0 ? q : Math.PI - q; this.twinkle(cx + Math.cos(t) * radius * scale, base - Math.sin(t) * radius * scale * 0.92, 0.6, u * 0.6, [1, 1, 1]); }
      }, true);
    }
    sweep(x, y, reach, ms) { const u = this.cell; this.show(ms + 220, (g, kk, age) => { const d = (age / ms) * reach, a = clamp(1.15 - age / (ms + 220)) * 0.7; for (let b = 0; b < 4; b++) { const r = (d - b * u * 0.42) * 2; if (r <= 0) continue; const c = hue(b / 6 + age / 1400); g.put('ring', x, y, r * 1.12, r * 1.12, 0, c[0], c[1], c[2], a * (1 - b * 0.18), true, 0.5); } }, true); }

    /* ---- Running ---- */

    update(dt) {
      this.t += dt; this.heat *= Math.exp(-dt / 800); const s = dt / 1000, list = this.p;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; if (p.wait > 0) { p.wait -= dt; continue; } p.age += dt; if (p.age >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
        if (p.drag) { const k = Math.exp(-p.drag * s); p.vx *= k; p.vy *= k; } p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; p.rot += p.vr * s; if (p.sway) p.x += Math.sin(p.age / 210 + p.vr) * 26 * s;
      }
      for (let i = this.live.length - 1; i >= 0; i--) { const e = this.live[i]; e.age += dt; if (e.age >= e.life) this.live.splice(i, 1); }
    }
    draw(top) {
      const g = this.g; for (const e of this.live) if (e.top === top) e.draw(g, e.age / e.life, e.age);
      if (!top) return; for (const p of this.p) { if (p.wait > 0) continue; const k = p.age / p.life, s = mix(p.s0, p.s1, k), a = p.a * (p.fade ? (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) : 1 - k * k), h = p.flip ? s * (0.25 + 0.75 * Math.abs(Math.cos(p.age / 1000 * p.flip))) : s; g.put(p.n, p.x, p.y, s, h, p.rot, p.c[0], p.c[1], p.c[2], a, p.add, p.glow); }
    }
  }

  FW.Fx = Fx; FW.TINT = TINT; FW.hue = hue;
})(typeof globalThis !== 'undefined' ? globalThis : this);
