/* Living details behind the board: birds, petals, kites, smoke, rain, fireflies.

   Nothing here remembers anything. Every position is worked out from the clock, so it
   costs little and never drifts out of step. Places are given in the 1200 by 700 grid of
   the painted scenery, together with the depth of the sheet they belong to. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const part = (x) => x - Math.floor(x);
  const rnd = (i, k = 0) => part(sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453);
  const arch = (k) => sin(Math.max(0, Math.min(1, k)) * Math.PI);

  class Life {
    constructor(gfx) { this.g = gfx; this.amount = 1; }

    /* Colours fade with the rest of the scenery when the weather is grey. */
    put(name, x, y, w, h, rot, c, a, add = false, glow = 0) { const k = 0.35 + 0.65 * this.g.clear, m = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; this.g.put(name, x, y, w, h, rot, m + (c[0] - m) * k, m + (c[1] - m) * k, m + (c[2] - m) * k, a, add, glow); }

    draw() {
      const g = this.g; if (!g.view || !g.land) return; const t = g.drift / 1000, id = g.land.id, run = this[id]; if (!run) return;
      const fresh = g.landFade; this.fade = fresh; this.u = g.view.s; this.n = (n) => Math.max(1, Math.round(n * this.amount)); this.sun(t, g.w, g.h); run.call(this, t, g.w, g.h);
    }

    /* The sun or moon glows and breathes a little. */
    sun(t, w, h) { const g = this.g, s = g.land.w.sun, asp = w / h, x = w / 2 + s[0] * (asp < 1 ? 0.75 : 1) * w, y = h * (1 - s[1]), r = s[2] * h, a = s[3] * (0.3 + 0.7 * g.clear) * this.fade, c = g.land.glow, b = 1 + 0.03 * sin(t * 0.7); if (r < 8) return; g.put('glow', x, y, r * 11 * b, r * 11 * b, 0, c[0], c[1], c[2], 0.42 * a, true); g.put('glow', x, y, r * 4.6, r * 4.6, 0, c[0], c[1], c[2], 0.7 * a, true, 0.55); g.put('disc', x, y, r * 1.96, r * 1.96, 0, 1, 1, 0.94, 0.6 * a, true, 0.35); }

    at(x, y, depth) { return this.g.landAt(x, y, depth); }

    /* ---- Things that several places share ---- */

    birds(t, n, y, depth, col, size = 9, speed = 13) { for (let i = 0; i < n; i++) { const lane = Math.floor(i / 5), k = part(t * speed / 1400 + lane * 0.43 + 0.1), X = -80 + k * 1360 + (i % 5) * 24 - Math.abs((i % 5) - 2) * 5, Y = y + lane * 46 + Math.abs((i % 5) - 2) * 13 + sin(t * 0.7 + i) * 5, [px, py] = this.at(X, Y, depth), f = sin(t * 7.5 + i * 1.9) * (sin(t * 0.6 + i) > -0.4 ? 1 : 0.15), s = size * this.u * (0.85 + rnd(i) * 0.3), a = 0.85 * this.fade; this.put('wing', px - s * 0.42, py - f * s * 0.2, s, s * 0.46, -0.1 + f * 0.62, col, a); this.put('wing', px + s * 0.42, py - f * s * 0.2, -s, s * 0.46, 0.1 - f * 0.62, col, a); } }
    smoke(t, x, y, depth, col = [0.95, 0.94, 1]) { for (let i = 0; i < 7; i++) { const k = part(t * 0.11 + i / 7), [px, py] = this.at(x + sin(k * 5 + i) * 5 + k * k * 34, y - k * 74, depth), s = (7 + k * 27) * this.u; this.put('puff', px, py, s, s * 0.85, i + k, col, 0.36 * arch(k ** 0.7) * this.fade); } }
    /* The lamp turns: the beam grows as it swings towards us and shrinks as it turns away. */
    beam(t, x, y, depth, power = 1) { const [px, py] = this.at(x, y, depth), a = t * 0.8; for (const q of [0, Math.PI]) { const c = cos(a + q), len = 560 * this.u * c, pts = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push([px + len * k, py + k * Math.abs(len) * 0.045, (9 + 105 * k * (0.6 + 0.4 * Math.abs(c))) * this.u, 1, 0.92, 0.66, 0.38 * power * (1 - k) ** 1.4 * Math.abs(c) ** 0.6 * this.fade]); } this.g.ribbon('soft', pts, true, 0.3); } const s = (54 + 40 * Math.abs(sin(a)) ** 8) * this.u; this.g.put('glow', px, py, s, s, 0, 1, 0.9, 0.6, 0.75 * this.fade, true, 0.5); }
    rain(t, w, h, n, lean, a) { if (this.g.still) return; const N = this.n(n); for (let i = 0; i < N; i++) { const z = 0.55 + rnd(i) * 0.75, k = part(t * (1.05 + z * 0.75) + rnd(i, 2)), L = h * 0.075 * z, x = rnd(i, 3) * (w + h * lean) - k * h * lean, y = k * (h + L * 2) - L; this.g.put('soft', x, y, L, 2.3 * z, Math.PI / 2 + Math.atan(lean), 0.82, 0.92, 1, a * z * this.fade, true); } }
    glints(t, n, x0, x1, y0, y1, depth, col) { for (let i = 0; i < this.n(n); i++) { const p = t * (0.22 + rnd(i) * 0.2) + rnd(i, 1), c = Math.floor(p), k = arch(part(p)) ** 2, [x, y] = this.at(x0 + rnd(i + c * 13, 4) * (x1 - x0), y0 + rnd(i + c * 7, 5) * (y1 - y0), depth), s = (7 + 11 * rnd(i, 6)) * this.u * k; this.put('spark', x, y, s, s, 0, col, 0.85 * k * this.fade, true, 0.2); } }
    drifting(t, w, h, n, name, cols, o) { for (let i = 0; i < this.n(n); i++) { const z = 0.6 + rnd(i) * 0.8, k = part(t * o.fall * z + rnd(i, 1)), x = part(rnd(i, 2) + t * o.wind * z + sin(t * 0.9 * z + i) * 0.012) * (w + 80) - 40, y = -30 + k * (h + 60), s = o.size * z, r = t * o.spin * (i % 2 ? 1 : -1) + i; this.put(name, x + sin(t * 1.3 + i * 2) * 16 * z, y, s * (0.45 + 0.55 * Math.abs(cos(t * 1.7 * z + i))), s, r, cols[i % cols.length], o.a * this.fade); } }

    /* ---- One for each place ---- */

    dawn(t, w, h) {
      this.birds(t, 5, 205, 0.6, [0.32, 0.34, 0.6], 11);
      const [mx, my] = this.at(1112, 418, 1.4), u = this.u, sail = (r, a, c) => { for (let i = 0; i < 4; i++) { const q = r + (i * TAU) / 4, L = 60 * u, dx = cos(q), dy = sin(q); this.put('flat', mx + dx * L * 0.5, my + dy * L * 0.5, L, 2.6 * u, q, [0.5, 0.33, 0.27], a); this.put('flat', mx + dx * L * 0.62 - dy * 6.5 * u, my + dy * L * 0.62 + dx * 6.5 * u, L * 0.66, 10 * u, q, c, a); for (let j = 1; j < 5; j++) { const d = L * (0.3 + j * 0.13); this.put('flat', mx + dx * d - dy * 6.5 * u, my + dy * d + dx * 6.5 * u, 1.3 * u, 10 * u, q, [0.62, 0.44, 0.38], a * 0.8); } } }; sail(t * 0.42, this.fade, [1, 0.96, 0.88]); this.put('disc', mx, my, 9 * u, 9 * u, 0, [0.45, 0.28, 0.25], this.fade);
      this.smoke(t, 1015, 392, 1.4);
      for (let i = 0; i < 6; i++) { const s = 9.5 * u * (0.8 + rnd(i) * 0.5), X = [90, 210, 1040, 1150, 560, 700][i] + sin(t * 0.37 + i * 2) * 62 + sin(t * 1.1 + i) * 14, Y = 596 + sin(t * 0.53 + i * 1.3) * 26 + sin(t * 2.3 + i) * 7, [x, y] = this.at(X, Y, 2.6), f = 0.25 + 0.75 * Math.abs(sin(t * 8 + i * 2)), c = [[1, 0.72, 0.25], [0.55, 0.75, 1], [1, 1, 1], [1, 0.55, 0.7]][i % 4], r = sin(t * 0.9 + i) * 0.4; this.put('petal', x - s * 0.45 * f, y, s * f, s * 1.15, -0.5 + r, c, 0.95 * this.fade); this.put('petal', x + s * 0.45 * f, y, s * f, s * 1.15, 0.5 + r, c, 0.95 * this.fade); this.put('dot', x, y + s * 0.1, s * 0.2, s, r, [0.2, 0.15, 0.25], this.fade); }
      this.drifting(t, w, h, 15, 'petal', [[1, 0.76, 0.86], [1, 0.88, 0.93], [1, 0.66, 0.78]], { fall: 0.045, wind: -0.016, spin: 0.7, size: 13, a: 0.9 });
      for (let i = 0; i < this.n(20); i++) { const k = part(t * 0.05 + rnd(i)), [x, y] = this.at(part(rnd(i, 1) + t * 0.006) * 1240 - 20, 660 - k * 230, 2), s = (5 + 7 * rnd(i, 2)) * u; this.g.put('glow', x + sin(t + i) * 12, y, s, s, 0, 1, 0.93, 0.62, 0.75 * arch(k) * this.fade * this.g.clear, true, 0.25); }
    }

    harbour(t, w, h) {
      this.birds(t, 10, 190, 0.8, [1, 1, 1], 15, 21); this.beam(t, 1010, 303, 0.8, 0.8); this.smoke(t, 92, 410, 0.8, [0.9, 0.92, 0.98]); this.smoke(t + 3, 1150, 420, 0.8, [0.9, 0.92, 0.98]);
      for (let i = 0; i < this.n(26); i++) { const p = t * 1.1 + rnd(i) * 9, c = Math.floor(p), k = part(p), Y = 560 + rnd(i + c * 11, 1) * 130, [x, y] = this.at(rnd(i + c * 5, 2) * 1200, Y, 1.4), s = (10 + 30 * k) * this.u * (0.4 + (Y - 540) / 170); this.g.put('ring', x, y, s, s * 0.32, 0, 0.9, 0.97, 1, 0.42 * (1 - k) * this.fade); }
      this.rain(t, w, h, 22, 0.2, 0.26);
    }

    frost(t, w, h) {
      this.smoke(t, 224, 420, 1.4); this.smoke(t + 4, 990, 428, 1.4); this.glints(t, 26, 0, 1200, 560, 696, 2.2, [0.92, 0.98, 1]);
      if (!this.g.still) for (let i = 0; i < this.n(70); i++) { const z = 0.35 + rnd(i) ** 2 * 1.35, k = part(t * 0.055 * (0.6 + z) + rnd(i, 1)), x = part(rnd(i, 2) + sin(t * 0.32 + i) * 0.02 + t * 0.008 * z) * (w + 60) - 30, s = 8.5 * z; this.g.put(z > 1.15 ? 'flake' : 'dot', x, -20 + k * (h + 40), z > 1.15 ? s * 1.5 : s, z > 1.15 ? s * 1.5 : s, t * 0.4 * (i % 2 ? 1 : -1) + i, 1, 1, 1, 0.88 * this.fade); }
    }

    cliffs(t, w, h) {
      this.birds(t, 5, 250, 0.7, [1, 1, 1], 14, 19); const u = this.u;
      { const [x, y] = this.at(300 + sin(t * 0.05) * 46, 262 + sin(t * 0.31) * 9, 0.6), s = 74 * u; this.put('balloon', x, y, s, s * 1.3, sin(t * 0.4) * 0.04, [1, 1, 1], this.fade); } { const [x, y] = this.at(660 + sin(t * 0.043 + 2) * 60, 150 + sin(t * 0.27 + 1) * 8, 0.5), s = 40 * u; this.put('balloon', x, y, s, s * 1.3, sin(t * 0.4 + 1) * 0.04, [0.8, 0.95, 1], this.fade); }
      [[92, 446, 128, 170, [1, 0.42, 0.38]], [30, 450, 44, 268, [0.62, 0.42, 1]], [1150, 400, 1080, 196, [1, 0.78, 0.2]], [1196, 402, 1176, 118, [0.2, 0.78, 0.72]]].forEach(([ax, ay, kx, ky, col], i) => {
        const X = kx + sin(t * 0.62 + i * 2) * 26 + sin(t * 1.7 + i) * 6, Y = ky + cos(t * 0.83 + i * 1.7) * 15, [x, y] = this.at(X, Y, 1.7), [bx, by] = this.at(ax, ay, 1.5), rot = 0.28 * sin(t * 0.62 + i * 2 + 1) + (i < 2 ? 0.25 : -0.25), s = 50 * u * (i === 1 || i === 2 ? 0.8 : 1), str = [], tail = [];
        for (let k = 0; k <= 10; k++) { const q = k / 10; str.push([x + (bx - x) * q, y + (by - y) * q + sin(q * Math.PI) * 26 * u, 1.1, 1, 1, 1, 0.5 * this.fade]); } this.g.ribbon('flat', str, false);
        for (let k = 0; k <= 12; k++) { const q = k / 12, wv = sin(t * 5 - q * 7 + i) * 9 * q * u; tail.push([x - sin(rot) * s * 0.55 + wv - q * (i < 2 ? 14 : -14) * u, y + cos(rot) * s * 0.55 + q * 66 * u, (5.5 - 3 * q) * u, col[0], col[1], col[2], (1 - q * 0.6) * this.fade]); } this.g.ribbon('flat', tail, false); for (const k of [3, 6, 9]) { const p = tail[k]; this.put('petal', p[0] - 5 * u, p[1], 7 * u, 10 * u, 1.4, [1, 1, 1], this.fade); this.put('petal', p[0] + 5 * u, p[1], 7 * u, 10 * u, -1.4, [1, 1, 1], this.fade); }
        this.put('sail', x, y, s * 0.8, s * 1.12, rot, col, this.fade); });
      for (const [fx, y0, y1, fw] of [[212, 462, 662, 20], [962, 434, 658, 15]]) { for (let i = 0; i < 14; i++) { const k = part(t * (0.62 + rnd(i) * 0.3) + rnd(i, 1)), [x, y] = this.at(fx + (rnd(i, 2) - 0.5) * fw, y0 + 16 + k * k * (y1 - y0 - 30), 1.3); this.put('soft', x, y, (24 + 26 * k) * u, 3.4 * u, Math.PI / 2, [1, 1, 1], 0.6 * arch(k) * this.fade); } for (let i = 0; i < 9; i++) { const k = part(t * 0.5 + i / 9), [x, y] = this.at(fx + (rnd(i, 3) - 0.5) * fw * 2.6, y1 - k * 26, 1.3), s = (12 + 30 * k) * u; this.put('puff', x, y, s, s * 0.8, i, [1, 1, 1], 0.42 * arch(k) * this.fade); } }
      this.glints(t, 26, 300, 900, 522, 640, 1, [1, 1, 0.92]);
      this.drifting(t, w, h, 10, 'leaf', [[0.6, 0.85, 0.4], [1, 0.8, 0.4], [1, 0.62, 0.78]], { fall: 0.05, wind: 0.07, spin: 1.8, size: 12, a: 0.85 });
    }

    storm(t, w, h) {
      this.beam(t, 1036, 256, 1.2, 1.35);
      for (let i = 0; i < 16; i++) { const p = t * 0.42 + rnd(i) * 7, c = Math.floor(p), k = part(p), X = [214, 868, 390, 300][i % 4] + (rnd(i + c, 3) - 0.5) * 60, [x, y] = this.at(X, 600 - arch(k * 0.8) * (30 + 50 * rnd(i + c, 4)), 1.4), s = (8 + 40 * k) * this.u; this.put('puff', x, y, s, s, i + k, [0.88, 0.9, 1], 0.34 * (1 - k) * this.fade); }
      this.rain(t, w, h, 28, 0.42, 0.26);
    }

    aurora(t, w, h) {
      const u = this.u, [fx, fy] = this.at(922, 0, 1.4), Y = this.at(922, FW.nightGround(922) + 2, 1.4)[1]; void fy;
      for (let i = 0; i < 7; i++) { const k = part(t * 1.15 + i / 7), s = 30 * u * (1 - k * 0.72); this.g.put('petal', fx + sin(t * 6 + i * 2) * 4.5 * u * (0.4 + k) + (rnd(i) - 0.5) * 14 * u, Y - k * 34 * u, s * 0.62, s * 1.25, sin(t * 4 + i) * 0.2, 1, 0.75 - 0.42 * k, 0.32 - 0.24 * k, 0.75 * (1 - k * 0.8) * this.fade, true, 0.45); } const f = 1 + 0.07 * sin(t * 5.1) + 0.05 * sin(t * 8.3); this.g.put('glow', fx, Y - 8 * u, 210 * u * f, 150 * u * f, 0, 1, 0.55, 0.22, 0.36 * this.fade, true, 0.3);
      for (let i = 0; i < this.n(12); i++) { const k = part(t * 0.22 + rnd(i)), s = 3.6 * u * (1 - k * 0.5); this.g.put('dot', fx + (sin(t * 1.4 + i * 3) * 18 * k + (rnd(i, 1) - 0.5) * 22) * u, Y - (12 + k * 120) * u, s, s, 0, 1, 0.62, 0.25, (1 - k) * this.fade, true, 0.6); }
      for (let i = 0; i < this.n(26); i++) { const X = rnd(i) * 1200 + sin(t * 0.31 + i * 2.1) * 44 + sin(t * 0.83 + i) * 13, Z = 560 + rnd(i, 1) * 120 + sin(t * 0.47 + i * 1.7) * 22, [x, y] = this.at(X, Z, 2.4), k = 0.25 + 0.75 * (0.5 + 0.5 * sin(t * (0.8 + rnd(i, 2) * 0.7) + i * 4)), s = 21 * u; this.g.put('glow', x, y, s, s, 0, 0.72, 1, 0.55, 0.85 * k * this.fade, true, 0.35); this.g.put('dot', x, y, 3.4 * u, 3.4 * u, 0, 1, 1, 0.8, k * this.fade, true); }
      const p = t / 7.5, k = part(p) * 7.5, c = Math.floor(p); if (k < 1 && c > 0) { const x0 = w * (0.12 + 0.6 * rnd(c)), y0 = h * (0.03 + 0.12 * rnd(c, 1)), L = w * 0.24, pts = []; for (let i = 0; i <= 8; i++) { const q = i / 8, d = Math.max(0, k * 1.15 - (1 - q) * 0.34); pts.push([x0 + L * d, y0 + L * d * 0.36, 3.6 * q + 0.4, 1, 1, 1, q * q * arch(k) * 0.95]); } this.g.ribbon('soft', pts, true, 0.5); }
    }
  }

  FW.Life = Life;
})(typeof globalThis !== 'undefined' ? globalThis : this);
