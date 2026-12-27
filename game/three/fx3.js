/* Effects with real depth. Same calls and same timing as fx.js; places arrive in page
   pixels and are turned into the board's space at once: x right, y up, z towards the player.

   Every effect has a wind-up, an early peak and a long fade. The dimmer from fx.js still
   decides how bright repeated light may be. */
(function (root) {
  'use strict';
  const FW = root.FW, T3 = FW.T3, { clamp, mix } = T3, S = T3.SHAPE, R = Math.random, TAU = Math.PI * 2, out = (t) => 1 - (1 - t) ** 3, hue = FW.hue, TINT = FW.TINT;
  const BODY = { sun: 'starlet', drop: 'ball', leaf: 'chip', moon: 'ball', kite: 'shard', cloud: 'ball' }, WIND = [[0.72, 1, 0.97], [0.5, 0.95, 0.95], [0.95, 1, 1]];
  const sq = (c) => c.map((v) => v * v);

  class Fx3 extends FW.Fx {
    constructor(world) { super(world); this.bits = []; }
    clear() { super.clear(); this.bits.length = 0; }
    at(x, y) { return this.g.at(x, y); }
    /* The camera leans in a little for big moments, unless effects are reduced. */
    lean(k) { if (this.amount === 1) this.g.push = Math.max(this.g.push, Math.min(1, k)); }
    /* One flying thing: a solid chunk (`mesh`) or a light (`shape`). */
    bit(o) { if (this.bits.length < this.max * 0.7 * Math.max(this.amount, 0.3)) this.bits.push({ x: 0, y: 0, z: 0.3, vx: 0, vy: 0, vz: 0, g: 9, drag: 1, s0: 0.15, s1: 0, life: 600, age: 0, wait: 0, c: [1, 1, 1], a: 1, r: [R() * TAU, R() * TAU, R() * TAU], w: [(R() - 0.5) * 16, (R() - 0.5) * 16, (R() - 0.5) * 12], stretch: [1, 1, 1], ...o }); }
    light(x, y, z, c, power, reach, life, rise = 0.12) { this.show(life, (g, k) => { const a = k < rise ? k / rise : (1 - (k - rise) / (1 - rise)) ** 1.6; g.lamp(x, y, z, c, power * a, reach); }); }

    /* ---- Small things ---- */
    pop(kind, px, py, power = 1, dir) {
      const [x, y] = this.at(px, py), c = TINT[kind] || TINT.cloud, body = sq(c), n = this.count((this.soft ? 3 : 5) * power), dim = (0.3 + 0.7 * this.dim(0)) * (this.soft ? 0.5 : 1);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(), v = 2.2 + R() * 2.4; this.bit({ mesh: BODY[kind] || 'ball', x: x + Math.cos(a) * 0.16, y: y + Math.sin(a) * 0.16, z: 0.2 + R() * 0.2, vx: Math.cos(a) * v + (dir ? dir[0] * 8 : 0), vy: Math.sin(a) * v + 1.6 - (dir ? dir[1] * 8 : 0), vz: 2 + R() * 4.2, g: 13, s0: 0.17 + R() * 0.12, s1: 0.03, life: 460 + R() * 380, c: body, floor: 1 }); }
      for (let i = this.count(4 * power); i > 0; i--) { const a = R() * TAU, v = 2 + R() * 4; this.bit({ shape: S.dot, x, y, z: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: R() * 3, g: 2, drag: 3.4, s0: 0.12 + R() * 0.09, life: 280 + R() * 240, c: c.map((q) => mix(q, 1, 0.45)), a: dim }); }
      this.show(300, (g, k) => { const s = 0.5 + 1.15 * out(k); g.glow(x, y, 0.35, s, c, 0.5 * dim * (1 - k) ** 1.6, S.ring); g.glow(x, y, 0.3, 1.5, c, 0.42 * dim * (1 - k) ** 2); }); this.light(x, y, 0.9, c, 0.55 * dim, 1.5, 260);
    }
    flash(px, py, size, c = [1, 1, 1], life = 200, a = 0.8) { const [x, y] = this.at(px, py), u = this.g.map.u, s = size / u; a *= this.dim(Math.min(1.2, s * s / 9)); life *= 1.5; this.show(life, (g, k) => g.glow(x, y, 0.55, s * 1.6 * (0.8 + 0.5 * out(k)), c, a * 0.42 * clamp(k * 4) * (1 - k) ** 1.3)); this.light(x, y, 1.2, c, a * 0.55, Math.max(1.4, s * 0.8), life * 1.3, 0.3); }
    ring(px, py, size, c = [1, 1, 1], life = 420, a = 0.8, from = 0.2) { const [x, y] = this.at(px, py), s = size / this.g.map.u; a *= this.dim(Math.min(0.5, s / 12)); this.show(life, (g, k) => { const q = s * mix(from, 1, out(k)); g.glow(x, y, 0.42 + k * 0.3, q, c, a * (1 - k) ** 1.3, S.ring); }); }
    twinkle(px, py, n, spread, c = [1, 0.95, 0.75], life = 520) { const [x, y] = this.at(px, py), s = spread / this.g.map.u; for (let i = this.count(n); i > 0; i--) { const a = R() * TAU, d = R() * s; this.bit({ shape: S.spark, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, z: 0.5 + R() * 0.5, vy: 0.3, vz: 0.6, g: 0, s0: 0.3 + R() * 0.32, s1: 0, life: life * (0.6 + R() * 0.7), c, wait: R() * 140, w: [0, 0, 0.6] }); } }
    puff(px, py, n, c = [1, 1, 1], a = 0.55) { const [x, y] = this.at(px, py); for (let i = Math.max(1, this.count(n)); i > 0; i--) { const q = R() * TAU, v = 0.6 + R() * 1.3; this.bit({ shape: S.puff, solid: 1, x: x + Math.cos(q) * 0.16, y: y + Math.sin(q) * 0.13, z: 0.4 + R() * 0.3, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.7 + 0.5, vz: 0.5, g: -0.3, drag: 2.4, s0: 0.4 + R() * 0.25, s1: 0.95 + R() * 0.3, life: 460 + R() * 380, c: sq(c), a, fade: 1, w: [0, 0, R() - 0.5] }); } }
    shards(px, py, n, c = [0.75, 0.93, 1]) { const [x, y] = this.at(px, py); for (let i = this.count(n); i > 0; i--) { const a = R() * TAU, v = 1.6 + R() * 3; this.bit({ mesh: 'shard', x: x + Math.cos(a) * 0.26, y: y + Math.sin(a) * 0.26, z: 0.35, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.4, vz: 1.5 + R() * 4, g: 15, s0: 0.17 + R() * 0.2, s1: 0.05, life: 560 + R() * 320, c: sq(c), glow: 0.3, floor: 1 }); } for (let i = this.count(n); i > 0; i--) { const a = R() * TAU; this.bit({ shape: S.spark, x: x + Math.cos(a) * 0.4, y: y + Math.sin(a) * 0.4, z: 0.6, vy: -0.4, g: 0, s0: 0.24, life: 400 + R() * 300, wait: R() * 200, c: [0.85, 0.96, 1] }); } }
    petals(px, py, n) { const [x, y] = this.at(px, py), cs = [[1, 0.42, 0.6], [1, 0.76, 0.22], [1, 0.96, 0.96], [0.66, 0.46, 1]].map(sq); for (let i = this.count(n); i > 0; i--) { const a = Math.PI / 2 + (R() - 0.5) * 2.3, v = 2.4 + R() * 3.4; this.bit({ mesh: 'chip', x, y, z: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + R() * 3, g: 5, drag: 1.7, s0: 0.2 + R() * 0.12, s1: 0.12, life: 900 + R() * 600, c: cs[i % 4], sway: 1 }); } }
    confetti(w, y, n) { const W = this.g.w / this.g.map.u, top = this.at(0, 0)[1]; for (let i = this.count(n); i > 0; i--) this.bit({ mesh: 'strip', x: (R() - 0.5) * W, y: top + 0.5 + R() * 2, z: 1 + R() * 3.5, vx: (R() - 0.5) * 1.5, vy: -1 - R() * 2.4, g: 1.5, drag: 0.4, s0: 0.2 + R() * 0.14, s1: 0.16, life: 2600 + R() * 1700, c: sq(hue(R())), sway: 1, wait: R() * 700, w: [(R() - 0.5) * 14, (R() - 0.5) * 14, (R() - 0.5) * 6] }); }

    /* ---- Gust: a screw of wind that winds itself around the row ---- */
    gust(px, py, flat, back, ahead, step, strong = 1) {
      const [x, y] = this.at(px, py), u = this.g.map.u, sp = 1 / step, B = back / u, A = ahead / u, n = this.amount < 1 ? 2 : this.soft ? 3 : 4, dim = (0.15 + 0.85 * this.dim(this.soft ? 0.5 : 0.25)) * (this.soft ? 0.38 : 0.85), many = this.soft ? 0.3 : 1, W = this.g; W.gale = Math.max(W.gale, 0.55 * strong); if (W.U.uWind.value && flat) W.U.uWind.value.x = Math.sign(A - B) || 1;
      for (const dir of [-1, 1]) {
        const reach = (dir < 0 ? B : A) + 1.3; if (reach < 0.8) continue; const place = (d, a, r) => (flat ? [x + dir * d, y + Math.cos(a) * r, 0.34 + Math.sin(a) * r * 1.15] : [x + Math.cos(a) * r, y - dir * d, 0.34 + Math.sin(a) * r * 1.15]);
        for (let k = 0; k < n; k++) { const ph = (k / n) * TAU + R(), lag = R() * 50, len = 3 + R() * 1.8, turn = 2.2 + R() * 0.7, wide = (k % 2 ? 0.16 : 0.34) * strong, c = WIND[k % 3];
          this.show(reach / sp + 420 + lag, (g, _k, age) => { const head = (age - lag) * sp; if (head <= 0) return; const pts = [], N = 22, end = clamp(1 - (head - reach) / 3.2); for (let i = 0; i <= N; i++) { const d = head - len * (1 - i / N); if (d < 0) continue; const dd = Math.min(d, reach + 0.4 + (d - reach) * 0.25), e = i / N, r = (0.3 + 0.24 * Math.min(1, d / 1.4)) * (1 + 0.35 * clamp(d - reach + 0.6)), P = place(dd, d * turn + ph, r); pts.push([...P, wide * (0.3 + e), ...c, Math.sin(e * Math.PI) ** 0.7 * end * dim]); } g.band(pts); }); }
        this.show(reach / sp + 160, (g, _k, age) => { const d = Math.min(age * sp, reach), a = clamp((reach / sp + 160 - age) / 160) * dim, P = place(d, 0, 0); g.lamp(P[0], P[1], 0.9, [0.55, 1, 0.95], 1.1 * a * many, 1.6); g.glow(P[0], P[1], 0.4, 1.3, [0.6, 1, 0.97], 0.4 * a * many); });
        for (let i = this.count((this.soft ? 5 : 9) * strong); i > 0; i--) { const d = R() * reach, v = sp * 1000 * (0.4 + R() * 0.45), a = R() * TAU, P = place(d, a, 0.35); this.bit({ mesh: i % 3 ? 'chip' : 'ball', x: P[0], y: P[1], z: P[2], vx: flat ? dir * v : (R() - 0.5) * 2, vy: flat ? (R() - 0.5) * 2 + 1 : -dir * v, vz: 1 + R() * 3.5, g: 4, drag: 1.7, s0: i % 3 ? 0.2 + R() * 0.12 : 0.1, s1: 0.06, life: 520 + R() * 380, c: [[0.2, 0.75, 0.22], [0.35, 0.8, 1], [1, 0.72, 0.18]][i % 3], wait: d / sp }); }
      }
      this.ring(px, py, u * 2, [0.55, 0.9, 0.9], 420, 0.3);
    }

    /* ---- Comet: out of the board, towards you, and down ---- */
    comet(from, to, ms, carry, done) {
      const [x0, y0] = this.at(...from), [x1, y1] = this.at(...to), d = Math.hypot(x1 - x0, y1 - y0) || 1, side = R() < 0.5 ? -1 : 1, up = Math.min(7.5, 2.6 + d * 0.62), A = [x0, y0, 0.2], B = [x0 - (x1 - x0) * 0.15 + side * 1.2, y0 + 1.6, up], C = [x1 + side * 1.5, y1 + 2.2 + d * 0.15, up * 1.05], D = [x1, y1, 0.15];
      const at = (t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, e = t * t * t; return [0, 1, 2].map((i) => a * A[i] + b * B[i] + c * C[i] + e * D[i]); }, dim = 0.12 + 0.88 * this.dim(0.4), pace = (k) => k * (0.5 + 0.5 * k); let mark = 0, landed = false;
      this.show(ms + 240, (g, _k, age) => {
        const k = clamp(age / ms), t = pace(k), over = clamp((age - ms) / 240), pts = []; for (let i = 0; i <= 26; i++) { const q = t - 0.55 * (1 - i / 26) * (1 - over * 0.3); if (q < 0) continue; const p = at(Math.min(1, q)), e = i / 26; pts.push([...p, 0.1 + 0.85 * e, mix(0.5, 1, e), mix(0.25, 0.8, e * e), mix(1, 0.35, e), e ** 1.3 * (1 - over) * dim * 1.1 * clamp(0.25 + age / 300)]); } g.band(pts);
        if (age <= ms) { const p = at(t), q = at(Math.max(0, t - 0.03)), rot = Math.atan2(p[1] - q[1], p[0] - q[0]) - Math.PI / 4, s = (this.soft ? 0.9 : 1.05) + 0.25 * Math.sin(k * Math.PI); g.piece('comet', p[0], p[1], p[2], s, s, s, 0, Math.sin(age / 90) * 0.5, rot, 0, 1, 0.25 + 0.75 * dim); if (carry) g.piece(carry === 4 ? 'thunder' : 'gust', p[0], p[1] + 0.6, p[2] + 0.1, 0.65, 0.65, 0.65, 0, age / 200, 0, 0, 1, 0.6); const near = clamp(age / 320); g.glow(p[0], p[1], p[2] - 0.1, 2.3, [1, 0.72, 0.32], 0.5 * dim * near); g.lamp(p[0], p[1], Math.max(0.6, p[2]), [1, 0.62, 0.25], (0.5 + 1.2 * clamp(1 - p[2] / up)) * dim * near ** 2, 1.2 + p[2] * 0.7);
          // A warning on the tile it is heading for, tighter as it nears.
          g.glow(x1, y1, 0.42, mix(2.6, 1, k), [1, 0.75, 0.4], 0.35 * k * dim, S.ring); g.quad3(g.under, S.dot, x1, y1, -0.14, mix(2.4, 1.1, k), mix(2.4, 1.1, k), 0, 0.02, 0.01, 0.08, 0.5 * k);
          if (age - mark > (this.amount < 1 ? 70 : 22)) { mark = age; this.bit({ shape: S.spark, x: q[0] + (R() - 0.5) * 0.3, y: q[1] + (R() - 0.5) * 0.3, z: q[2], vx: (R() - 0.5), vy: -0.4, g: 1, s0: 0.2 + R() * 0.32, life: 380 + R() * 380, c: [[1, 1, 1], [1, 0.82, 0.4], [1, 0.5, 0.72]][Math.floor(R() * 3)], a: 0.4 + 0.6 * dim }); } }
        if (k >= 1 && !landed) { landed = true; if (done) done(); }
      }, true);
    }
    impact(px, py, big = 1) { const [x, y] = this.at(px, py), dim = (0.2 + 0.8 * this.dim(0.3)) * (this.soft ? 0.6 : 1); this.show(620, (g, k) => { const c = [1, 0.72, 0.3]; g.glow(x, y, 0.5, 1.5 * big * (1 - k) ** 2, [1, 0.97, 0.85], 0.95 * dim * (1 - k) ** 2); g.glow(x, y, 0.25, 3.2 * big * out(k), c, 0.8 * dim * (1 - k) ** 1.6, S.ring); g.glow(x, y, 0.2, 2.6 * big, c, 0.45 * dim * (1 - k) ** 2); g.lamp(x, y, 0.8, c, 2.2 * dim * (1 - k) ** 2, 2.2 * big); });
      for (let i = this.count(9 * big * dim); i > 0; i--) { const a = R() * TAU, v = 2 + R() * 3.5; this.bit({ mesh: i % 2 ? 'starlet' : 'shard', x, y, z: 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, vz: 3 + R() * 5, g: 15, s0: 0.14 + R() * 0.14, s1: 0.04, life: 620 + R() * 380, c: i % 2 ? [1, 0.66, 0.1] : [1, 0.3, 0.35], glow: 0.5, floor: 1 }); } this.twinkle(px, py, 6 * big * dim, this.g.map.u * 0.9); }

    /* ---- Thunder: a storm gathers over the tile, then strikes once ---- */
    charge(px, py, ms, big = 1) {
      const [x, y] = this.at(px, py), dim = this.dim(0.3); this.show(ms + 420, (g, _k, age) => { const k = clamp(age / ms), late = clamp((age - ms) / 420), e = out(k), s = (1 + 1.15 * e) * big * (1 - 0.25 * late), sh = (k < 1 ? k : 0) * 0.035, a = 1 - late ** 1.5; g.dim(0.62 * e * (1 - late)); this.lean(0.35 * big * e * (1 - late)); g.piece('thunder', x + (R() - 0.5) * sh, y + (R() - 0.5) * sh, 0.2 + 1.35 * e, s, s * (1 - 0.07 * k), s, 0, 0.25 * Math.sin(age / 90) * k, 0, 0, a, 0.5 + 1.6 * k * dim + (late ? 1.4 * (1 - late) ** 2 * dim : 0)); g.glow(x, y, 0.1 + e, 3.6 * big, [0.4, 0.28, 0.95], 0.4 * k * dim * a); g.lamp(x, y, 1.4, [0.5, 0.4, 1], 0.9 * k * dim * a, 2.2 * big); }, true);
      for (let i = this.count(12 * big); i > 0; i--) { const a = R() * TAU, d = (1.3 + R() * 1.5) * big, t = ms / 1000; this.bit({ shape: S.dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, z: 0.2 + R() * 2, vx: -Math.cos(a) * d / t, vy: -Math.sin(a) * d / t, vz: 0.6, g: 0, drag: 0, s0: 0.13, s1: 0.04, life: ms * 0.95, c: [0.7, 0.6, 1] }); }
    }
    /* A bolt grows for 80 ms, holds, and fades once. Its shape never jumps. */
    bolt3(a, b, life, wide, dim) {
      const n = 11, J = [], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let i = 0; i <= n; i++) { const e = i && i < n ? 1 : 0; J.push([(R() - 0.5) * 0.5 * e, (R() - 0.5) * 0.5 * e, (R() - 0.5) * 0.3 * e]); } const P = J.map((j, i) => [0, 1, 2].map((q) => mix(a[q], b[q], i / n) + j[q] * Math.min(1, len / 3))), forks = [3, 6].slice(0, this.amount < 1 ? 0 : 2).map((i) => ({ i, d: [(R() - 0.5) * 1.5, (R() - 0.5) * 1.5, (R() - 0.3) * 0.8] }));
      this.show(life, (g, k, age) => { const grow = clamp(age / 80), f = age < 80 ? 0.55 : age < 150 ? 1 : (1 - (age - 150) / (life - 150)) ** 1.4, m = Math.max(1, Math.ceil(grow * n)), line = P.slice(0, m + 1), w = wide * (1 - 0.5 * k); g.band(line.map((p, i) => [...p, 0.5 * w, 0.5, 0.36, 1, f * dim * 0.75])); g.band(line.map((p, i) => [...p, 0.13 * w * (1 - 0.35 * i / n), 1, 0.95, 0.8, f * (0.35 + 0.65 * dim)])); for (const q of forks) if (q.i < m) { const p = P[q.i]; g.band([[...p, 0.11 * w, 0.8, 0.72, 1, f * 0.8 * dim], [p[0] + q.d[0] * 0.5 + 0.08, p[1] + q.d[1] * 0.5, p[2] + q.d[2] * 0.5, 0.08 * w, 0.8, 0.72, 1, f * 0.6 * dim], [p[0] + q.d[0], p[1] + q.d[1], p[2] + q.d[2], 0.02, 0.8, 0.72, 1, f * 0.4 * dim]]); } }, true);
    }
    bolt(x0, y0, x1, y1, life = 230, wide = 1) { const a = this.at(x0, y0), b = this.at(x1, y1); this.bolt3([...a, 1.4], [...b, 0.15], life + 120, wide, 0.4 + 0.6 * this.dim(0)); }
    strike(px, py, cells, big = 1) {
      const [x, y] = this.at(px, py), dim = (0.35 + 0.65 * this.dim(1.1 * big)) * (this.soft ? 0.6 : 1), every = this.amount < 1 || this.soft ? 3 : big > 1 ? 2 : 1, list = cells.filter((_, i) => i % every === 0);
      for (const c of list) { const b = this.at(...c); this.bolt3([x + (R() - 0.5) * 0.5, y + (R() - 0.5) * 0.4, 1.45], [...b, 0.15], 420 + R() * 140, 0.85 + 0.25 * big, dim); this.show(520, (g, k, age) => { const q = age < 80 ? 0 : (1 - (age - 80) / 440) ** 1.6; g.glow(b[0], b[1], 0.25, 1.25, [0.72, 0.62, 1], 0.5 * q * dim); }); }
      this.bolt3([x + (R() - 0.5) * 3, y + 9, -3], [x, y, 1.5], 520, 1.7 * big, dim); // from the sky into the cloud
      this.show(760, (g, k, age) => { const q = age < 80 ? age / 80 * 0.4 : (1 - (age - 80) / 680) ** 2; g.dim(0.45 * (1 - k)); g.lamp(x, y, 2, [0.78, 0.72, 1], 3.2 * q * dim, 3.4 * big); g.glow(x, y, 0.3, 5.2 * big * out(k), [0.7, 0.62, 1], 0.6 * (1 - k) ** 1.5 * dim, S.ring); g.glow(x, y, 0.2, 4.6 * big, [0.45, 0.32, 1], 0.4 * q * dim); });
      for (let i = this.count(16 * big); i > 0; i--) { const a = R() * TAU, v = 2.5 + R() * 5; this.bit({ shape: S.dot, x, y, z: 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + R() * 5, g: 8, drag: 1.4, s0: 0.08 + R() * 0.12, life: 420 + R() * 420, wait: 70, c: R() < 0.5 ? [1, 0.9, 0.5] : [0.72, 0.62, 1], floor: 1 }); }
    }

    /* ---- Prism ---- */
    link(px0, py0, px1, py1, i, grow, hold) {
      const [x0, y0] = this.at(px0, py0), [x1, y1] = this.at(px1, py1), c = hue(i / 9), dim = 0.35 + 0.65 * this.dim(0.08), d = Math.hypot(x1 - x0, y1 - y0), up = 1 + d * 0.33, bow = (i % 2 ? 1 : -1) * 0.12, at = (t) => { const s = 1 - t; return [s * x0 + t * x1 - (y1 - y0) * bow * 4 * s * t, s * y0 + t * y1 + (x1 - x0) * bow * 4 * s * t, mix(1.25, 0.2, t) + up * 4 * s * t * 0.6]; };
      this.show(grow + hold + 300, (g, _k, age) => { const h = clamp(age / grow), end = clamp((age - grow - hold) / 300), pts = []; for (let k = 0; k <= 18; k++) { const p = at(mix(end * 0.8, out(h), k / 18)); pts.push([...p, 0.34 + 0.06 * Math.sin(k + age / 40), ...c, (1 - end) * dim * clamp(0.1 + k / 8)]); } g.band(pts); if (h < 1) { const e = pts[pts.length - 1]; g.glow(e[0], e[1], e[2], 0.9, [1, 1, 1], 0.9, S.spark, age / 90); } else { g.glow(x1, y1, 0.4, 1.25, c, 0.45 * (1 - end) * dim); if (i < 3) g.lamp(x1, y1, 0.9, c, 0.7 * (1 - end), 1.4); } }, true);
    }
    crystal(px, py, life) { const [x, y] = this.at(px, py); this.show(life + 180, (g, _k, age) => { const up = out(clamp(age / 220)), end = clamp((age - life) / 180), s = (1 + 0.6 * up) * (1 - end), c = hue(age / 900); g.dim(0.4 * up * (1 - end)); this.lean(0.5 * up * (1 - end)); g.piece('prism', x, y, 0.1 + 1.15 * up, s, s, s, 0.35 * Math.sin(age / 260), age / 260, age / 700, 0, 1, 0.8); g.glow(x, y, 0.9, 3.8 * s, c, 0.5); g.glow(x, y, 1.5, 2.3 * s, [1, 1, 1], 0.55, S.spark, -age / 500); g.lamp(x, y, 1.7, c, 1.4 * (1 - end), 2.6); for (let k = 0; k < 6; k++) { const a = age / 620 + (k / 6) * TAU, h = hue(k / 6), L = 2.1 * up * (1 - end); g.band([[x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 1.2, 0.05, ...h, 0.55], [x + Math.cos(a) * L, y + Math.sin(a) * L, 0.9, 0.55, ...h, 0]]); } }, true); }

    /* ---- Big moments ---- */
    beam(px0, py0, px1, py1, life) { const [x1, y1] = this.at(px1, py1), x0 = x1 + (this.at(px0, py0)[0] - x1) * 0.5, y0 = y1 + 9; this.show(life, (g, k, age) => { const a = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1), r = out(clamp(k * 3)), P = (t, w, z) => [mix(x0, x1, t), mix(y0, y1, t), mix(5.5, 0.3, t), w, 1, 0.86, 0.5, a * 0.6 * z]; g.band([0, 0.25, 0.5, 0.75, 1].map((t) => P(t * r, 1 + 0.9 * t, 0.35 + 0.65 * t))); g.band([0, 0.5, 1].map((t) => P(t * r, 0.3, 0.9))); if (r > 0.95) { g.glow(x1, y1, 0.3, 2.6, [1, 0.9, 0.55], a * 0.75); g.lamp(x1, y1, 1.4, [1, 0.85, 0.5], 1.6 * a, 1.8); } if (this.amount === 1 && age % 3 < 1) { const t = R(); this.bit({ shape: S.dot, x: mix(x0, x1, t) + (R() - 0.5) * 1.2, y: mix(y0, y1, t), z: mix(5.5, 0.3, t), vy: 0.3, g: 0, s0: 0.07, life: 500, c: [1, 0.95, 0.7], a: a * 0.8 }); } }, true); }
    rainbow(cx, base, radius, life) {
      const u = this.g.map.u, [x, y] = this.at(cx, base), Q = radius / u, B = [[1, 0.22, 0.25], [1, 0.5, 0.1], [1, 0.86, 0.15], [0.2, 0.85, 0.35], [0.18, 0.55, 1], [0.55, 0.28, 1]]; this.show(life + 260, (g, k) => { const a = Math.sin(Math.min(1, k * 1.4) * Math.PI); g.dim(0.34 * a); this.lean(0.85 * a); });
      for (const [scale, lag, flip, dimmer] of [[1, 0, 1, 1], [1.24, 170, -1, 0.5]]) this.show(life + lag + 200, (g, _k, age) => { const k = clamp((age - lag) / (life + 200)); if (k <= 0) return; const grow = out(clamp(k * 2)), a = (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) * dimmer * 0.95; for (let b = 0; b < 6; b++) { const c = B[flip > 0 ? b : 5 - b], r = Q * scale - b * 0.22, pts = []; for (let i = 0; i <= 34; i++) { const t = Math.PI * (1 - (i / 34) * grow), q = flip > 0 ? t : Math.PI - t; pts.push([x + Math.cos(q) * r, y + Math.sin(q) * r * 0.95, 1.1 + Math.sin(t) * 2.4, 0.34, ...c, a * Math.min(1, i * 0.3 + 0.15)]); } g.band(pts); } const tip = Math.PI * (1 - grow), q = flip > 0 ? tip : Math.PI - tip; if (k < 0.55) g.lamp(x + Math.cos(q) * Q, y + Math.sin(q) * Q, 2.4, [1, 0.95, 0.85], 1.6 * dimmer, 2.6); if (this.amount === 1 && k < 0.5) this.bit({ shape: S.spark, x: x + Math.cos(q) * Q * scale + (R() - 0.5) * 0.7, y: y + Math.sin(q) * Q * scale * 0.95 + (R() - 0.5) * 0.7, z: 2.6, vy: -0.8, g: 1, s0: 0.45, life: 600, c: [1, 1, 1] }); }, true);
    }
    sweep(px, py, reach, ms) { const [x, y] = this.at(px, py), Q = reach / this.g.map.u; this.show(ms + 260, (g, _k, age) => { const d = (age / ms) * Q, a = clamp(1.15 - age / (ms + 260)) * 0.75; for (let b = 0; b < 5; b++) { const r = (d - b * 0.4) * 2; if (r <= 0) continue; const c = hue(b / 6 + age / 1400); g.glow(x, y, 0.5 + b * 0.05, r * 1.15, c, a * (1 - b * 0.15), S.ring); } }, true); }

    /* ---- Running ---- */
    update(dt) {
      super.update(dt); /* the biggest combinations set off dozens of pieces, so each glows less */ this.g.calm += ((this.soft ? 0.55 : 1) - this.g.calm) * (1 - Math.exp(-dt / 220)); const s = Math.min(dt, 60) / 1000, L = this.bits; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; if (p.wait > 0) { p.wait -= dt; continue; } p.age += dt; if (p.age >= p.life) { L[i] = L[L.length - 1]; L.pop(); continue; } if (p.drag) { const k = Math.exp(-p.drag * s); p.vx *= k; p.vy *= k; p.vz *= k; } p.vy -= p.g * s * 0.75; p.vz -= p.g * s * 0.5; p.x += p.vx * s; p.y += p.vy * s; p.z += p.vz * s; if (p.floor && p.z < 0.1 && p.vz < 0) { const T = this.g.T, on = T && Math.abs(p.x) < T.W / 2 + 0.2 && Math.abs(p.y) < T.H / 2 + 0.2, h = on ? this.g.ground(p.x, p.y)[0] : -99; if (on && p.z < h + 0.06) { p.z = h + 0.06; p.vz *= -0.46; p.vx *= 0.82; p.vy *= 0.9; for (const a of [0, 1, 2]) p.w[a] *= 0.6; } } if (p.sway) p.x += Math.sin(p.age / 210 + p.w[0]) * 0.5 * s; for (const a of [0, 1, 2]) p.r[a] += p.w[a] * s; }
    }
    draw(top) {
      super.draw(top); if (!top) return; const g = this.g; for (const p of this.bits) { if (p.wait > 0) continue; const k = p.age / p.life, s = mix(p.s0, p.s1, p.mesh ? k ** 2.2 : k) * (p.mesh && k > 0.82 ? 1 - ((k - 0.82) / 0.18) ** 2 : 1); if (p.mesh) g.piece(p.mesh, p.x, p.y, p.z, s * p.stretch[0], s * p.stretch[1], s * p.stretch[2], p.r[0], p.r[1], p.r[2], 0, 1, p.glow || 0.1, p.own ? undefined : p.c); else { const a = p.a * (p.fade ? (k > 0.35 ? 1 - (k - 0.35) / 0.65 : k / 0.35) : 1 - k * k); if (p.solid) g.quad3(g.over, p.shape, p.x, p.y, p.z, s, s, p.r[2], p.c[0], p.c[1], p.c[2], a); else g.glow(p.x, p.y, p.z, s * (p.shape === S.dot ? 1.5 : 1), p.c, a, p.shape, p.r[2]); } }
    }
  }

  /* Birds, petals and fireflies come with the places. */
  class Life3 { constructor() { this.amount = 1; } draw() {} }

  T3.Fx3 = Fx3; T3.Life3 = Life3;
})(typeof globalThis !== 'undefined' ? globalThis : this);
