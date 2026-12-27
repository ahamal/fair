/* The show: what happens to sprites, tiles and the camera when something goes off.

   Everything here is for the eye. The rules have already decided what clears; this file takes
   over each sprite the moment it leaves the game and gives it an ending of its own. */
(function (root) {
  'use strict';
  const FW = root.FW, T3 = FW.T3, { clamp, mix } = T3, S = T3.SHAPE, R = Math.random, TAU = Math.PI * 2, out = (t) => 1 - (1 - t) ** 3, hue = FW.hue, sq = (c) => c.map((v) => v * v), P = T3.Fx3.prototype;
  const FIRE = [[1, 0.8, 0.36], [1, 0.48, 0.07], [0.95, 0.17, 0.05], [0.4, 0.07, 0.36]], STORM = [[0.2, 0.17, 0.5], [0.1, 0.08, 0.3], [0.035, 0.03, 0.15]];
  const ramp = (list, k) => { const x = clamp(k, 0, 0.999) * (list.length - 1), i = x | 0, f = x - i; return [0, 1, 2].map((q) => mix(list[i][q], list[i + 1][q], f)); };
  const INK = { sun: [1, 0.5, 0.04], drop: [0.05, 0.32, 0.95], leaf: [0.12, 0.6, 0.1], moon: [0.38, 0.16, 0.95], kite: [0.95, 0.09, 0.08], cloud: [0.85, 0.9, 1] };

  /* ---- Breaking ---- */
  /* A sprite falls to pieces of itself, thrown outwards and towards the player. */
  P.shatter3 = function (kind, x, y, z, o = {}) {
    const F = this.g.frags[kind]; if (!F) return; const { power = 1, push = [0, 0, 0], size = 1, glow = 0.15, slow = 1 } = o, crowd = this.bits.length / this.max, keep = this.amount < 1 ? 0.34 : crowd > 0.5 ? 0.45 : crowd > 0.32 ? 0.7 : 1, turn = o.turn || 0, c = Math.cos(turn), s = Math.sin(turn);
    F.forEach((f, i) => { if (i && R() > keep) return; const ax = (f.at[0] * c - f.at[1] * s) * size, ay = (f.at[0] * s + f.at[1] * c) * size, a = Math.atan2(ay, ax) + (R() - 0.5) * 0.5, v = (1.6 + R() * 2.6) * power; this.bit({ mesh: f.n, own: 1, x: x + ax, y: y + ay, z: z + f.at[2] * size, vx: Math.cos(a) * v + push[0], vy: Math.sin(a) * v + 1.5 * power + push[1], vz: (R() < 0.2 && !this.soft ? 13 + R() * 7 : 2.5 + R() * 7) * power + push[2], g: 12, drag: 0.35, s0: size, s1: size * 0.5, life: (900 + R() * 700) * slow, r: [0, 0, turn], w: [(R() - 0.5) * 15, (R() - 0.5) * 15, (R() - 0.5) * 10], glow, floor: 1 }); });
  };

  /* Each kind has its own way to go. */
  P.bloom3 = function (kind, x, y, z, power = 1) {
    if (this.amount < 1) return; const dim = (0.35 + 0.65 * this.dim(0.12)) * (this.soft ? 0.6 : 1), few = this.soft || this.bits.length > this.max * 0.4, u = this.g;
    if (kind === 'sun') { // flares leap out of the surface and curl back in
      for (let i = 0; i < (few ? 2 : 5); i++) { const a = (i / 5) * TAU + R(), wide = 0.5 + R() * 0.5, tall = (1 + R() * 0.9) * power, life = 520 + R() * 260; this.show(life, (g, k) => { const pts = [], head = out(clamp(k * 1.7)), tail = clamp(k * 1.7 - 0.7); for (let q = 0; q <= 16; q++) { const t = mix(tail, head, q / 16), b = a + (t - 0.5) * wide * 1.7, r = 0.25 + Math.sin(t * Math.PI) * tall; pts.push([x + Math.cos(b) * r, y + Math.sin(b) * r, z + Math.sin(t * Math.PI) * 0.9, 0.62 * (1 - k * 0.6), 1, 0.5, 0.08, (1 - k) * dim]); } g.band(pts); }); }
    } else if (kind === 'drop') { // a splash crown, and rings running through the board
      u.kick(x, y, -5 * power, 0.8); const n = few ? 5 : 13; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.3, v = 2.4 + R() * 1.5; this.bit({ mesh: 'ball', x: x + Math.cos(a) * 0.2, y: y + Math.sin(a) * 0.2, z: z * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 5.5 + R() * 3.5, g: 17, drag: 0.5, s0: 0.17 + R() * 0.13, s1: 0.06, life: 700 + R() * 350, c: [0.06, 0.42, 1], stretch: [0.8, 0.8, 1.7], glow: 0.25, w: [0, 0, 0], r: [Math.sin(a) * -0.5, Math.cos(a) * 0.5, 0], floor: 1 }); }
      this.show(560, (g, k) => { for (const q of [0, 0.25]) { const e = clamp((k - q) / (1 - q)); if (e > 0) g.glow(x, y, 0.1, 0.5 + 2.1 * out(e), [0.35, 0.75, 1], 0.45 * (1 - e) * dim, S.ring); } });
    } else if (kind === 'leaf') { // a whirl of leaves climbs towards you
      const n = few ? 4 : 11, t0 = R() * TAU; for (let i = 0; i < n; i++) { const a0 = t0 + (i / n) * TAU, sp = 7 + R() * 4, up = 3 + R() * 2.6, s = 0.2 + R() * 0.14, c = [[0.1, 0.62, 0.08], [0.4, 0.85, 0.1], [0.85, 0.75, 0.08]][i % 3]; this.show(850 + R() * 300, (g, k, age) => { const t = age / 1000, a = a0 + sp * t, r = 0.2 + t * 1.5; g.piece('chip', x + Math.cos(a) * r, y + Math.sin(a) * r + t * 0.8, z + up * t, s, s * 1.5, s, age / 130 + i, age / 170, a, 0, clamp((1 - k) * 4), 0.15, c); }); }
    } else if (kind === 'moon') { // stardust in a turning spiral
      const n = few ? 8 : 30, t0 = R() * TAU; this.show(900, (g, k, age) => { const t = age / 1000; for (let i = 0; i < n; i++) { const arm = i % 2 ? Math.PI : 0, q = i / n, a = t0 + arm + q * 4.4 - t * (5.4 - q * 2.4), r = (0.15 + q * 1.5) * out(clamp(k * 1.8)) * power; g.glow(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.3 + (1 - q) * 0.7 * k, (0.34 - q * 0.14) * (1 - k * 0.5), q < 0.4 ? [1, 0.95, 0.75] : [0.72, 0.5, 1], (1 - k) ** 1.2 * dim, i % 3 ? S.dot : S.spark, i + age / 300); } });
    } else if (kind === 'kite') { // its ribbons fly on without it
      for (let i = 0; i < (few ? 1 : 3); i++) { const a = R() * TAU, sp = 3.4 + R() * 2, c = [[1, 0.16, 0.12], [1, 0.75, 0.1], [1, 0.95, 0.9]][i], ph = R() * 6; this.show(820 + R() * 200, (g, k, age) => { const pts = [], t = age / 1000; for (let q = 0; q <= 14; q++) { const e = Math.max(0, t - q * 0.028), w = Math.sin(e * 15 + ph) * 0.34 * Math.min(1, e * 4); pts.push([x + Math.cos(a) * sp * e - Math.sin(a) * w, y + Math.sin(a) * sp * e + Math.cos(a) * w + e * 0.6, z + 3.2 * e - 2 * e * e, 0.24 * (1 - q / 17), ...c, (1 - k) * 0.85 * dim]); } g.band(pts); }); }
    } else { // a cloud bursts into fluff and lets go of its rain
      for (let i = 0; i < (few ? 4 : 9); i++) { const a = R() * TAU, v = 1.4 + R() * 1.8, s = 0.3 + R() * 0.25, z1 = 1 + R() * 2.2; this.show(620 + R() * 320, (g, k) => { const e = out(k), q = s * (1 + e * 0.5) * (k > 0.5 ? 1 - ((k - 0.5) / 0.5) ** 2 : 1); g.piece('fluff', x + Math.cos(a) * v * e * 0.7, y + Math.sin(a) * v * e * 0.7, z + z1 * e * 0.6, q * 1.35, q * 1.35, q * 1.3, a, a * 2, a, 0, 1, 0.1, [0.92, 0.95, 1]); }); }
      for (let i = 0; i < (few ? 2 : 6); i++) this.bit({ mesh: 'ball', x: x + (R() - 0.5) * 0.6, y, z, vx: (R() - 0.5), vy: -2 - R() * 2, vz: 1, g: 14, s0: 0.1, s1: 0.05, life: 700, stretch: [0.7, 1.8, 0.7], w: [0, 0, 0], r: [0, 0, 0], c: [0.2, 0.55, 1], floor: 1 });
    }
  };

  /* ---- Leaving the board ---- */
  const KIND = (n) => n.split('-')[0];
  /* Matched sprites crouch, leap towards you, turn once in the air and burst at the top. */
  P.leap = function (p, x, y, wait, i, power = 1) {
    const kind = p.kind3, up = 2.7 + R() * 0.7 + i * 0.15, ms = 265, tip = (R() - 0.5) * 0.8, side = R() < 0.5 ? -1 : 1, big = this.amount === 1; let gone = false;
    this.later3(wait, () => this.g.kick(x, y, -4.5, 0.75));
    this.show(wait + ms + 30, (g, _k, age) => { const t = clamp((age - wait) / ms), e = 1 - (1 - t) ** 2, sq2 = age < wait ? 1 - 0.22 * (age / wait) : 1 + 0.22 * Math.sin(t * Math.PI), z = (big ? up : 0.5) * e, s = 1 + 0.12 * t; if (gone) return; const ry = big ? side * e * TAU : 0; g.piece(kind, x, y, 0.05 + z, s / Math.sqrt(sq2), s * sq2, s, tip * e, ry, 0, 0, 1, 0.1 + 0.4 * t); if (Math.cos(ry) > 0.3) g.face(kind, 'joy', x + Math.sin(ry) * 0.24, y + p.fy, 0.05 + z + 0.26 * Math.cos(ry), 1, 1, tip * e, ry, 0, 1, 0); if (age >= wait + ms) { gone = true; this.g.kick(x, y, 6 * power, 0.9); this.shatter3(kind, x, y, z, { power: 0.9 * power }); this.bloom3(kind, x, y, z, power); } }, true);
  };
  P.later3 = function (ms, run) { let done = false; this.show(ms + 60, (g, k, age) => { if (!done && age >= ms) { done = true; run(); } }); };
  /* Struck sprites are blown apart, away from what hit them. */
  P.blast = function (p, x, y, from, wait, power = 1) { const kind = p.kind3, dx = x - from[0], dy = y - from[1], d = Math.hypot(dx, dy) || 1, f = 5.5 * power / (0.6 + d * 0.35); let gone = false; this.show(wait + 90, (g, _k, age) => { if (gone) return; const t = clamp(age / Math.max(1, wait)), j = 0.05 * t; g.piece(kind, x + (R() - 0.5) * j, y + (R() - 0.5) * j, 0.05 + 0.35 * t, 1, 1, 1, 0, 0, 0, 0, 1, 0.9 * t); if (age >= wait) { gone = true; this.g.kick(x, y, 7 * power, 0.8); this.shatter3(kind, x, y, 0.4, { power: 1.05 * power, push: [(dx / d) * f, (dy / d) * f, 2.4 * power] }); if (R() < 0.6) this.bloom3(kind, x, y, 0.5, 0.8); } }, true); };
  /* Prismed sprites float up, turn to light and break into the colours of the rainbow. */
  P.refract = function (p, x, y, i) { const kind = p.kind3, c = hue(i / 7), ms = 330 + R() * 90, up = 1.3 + R() * 0.8; let gone = false; this.g.glowTile(x, y, sq(c), 1); this.show(ms + 40, (g, _k, age) => { if (gone) return; const t = clamp(age / ms), e = out(t); g.piece(kind, x, y, 0.1 + up * e, 1 + 0.1 * t, 1 + 0.1 * t, 1, 0.5 * e, e * 5, 0, 0.35 * t * (this.soft ? 0.3 : 1), 1, 0.8 * t); if (age >= ms) { gone = true; this.g.kick(x, y, -5, 0.9); this.shatter3(kind, x, y, up, { power: 0.8, glow: 0.6 }); for (let q = this.count(this.soft ? 3 : 9); q > 0; q--) { const a = R() * TAU, v = 2 + R() * 4; this.bit({ mesh: 'shard', x, y, z: up, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, vz: 2 + R() * 5, g: 10, s0: 0.16 + R() * 0.2, s1: 0.04, life: 900 + R() * 400, c: sq(hue(q / 9)), glow: 0.7, floor: 1 }); } } }, true); };

  /* ---- The tornado ---- */
  const windAxis = [0, 0.8, 0.6];
  P.gust = function (px, py, flat, back, ahead, step, strong = 1) {
    const [x, y] = this.at(px, py), u = this.g.map.u, sp = 1 / step, many = this.soft || strong < 1, W = this.g; W.gale = Math.max(W.gale, 0.8 * strong); W.punch(flat ? 0 : x, flat ? y : 0, 0.35 * strong); this.twisters = (this.twisters || []).filter((t) => t.end > this.t);
    for (const dir of [-1, 1]) {
      const reach = (dir < 0 ? back : ahead) / u + 2.6; if (reach < 2.7 && !many) { /* nothing on this side: a short puff */ } const t0 = this.t, at = (t) => { const d = Math.min((t - t0) * sp, reach); return flat ? [x + dir * d, y] : [x, y - dir * d]; }, T = { flat, dir, row: flat ? y : x, at, end: t0 + reach / sp + 200, sp, t0 }; this.twisters.push(T);
      const life = reach / sp + 340, big = (many ? 0.62 : 1) * (this.amount < 1 ? 0.6 : 1), ph = R() * 9;
      this.show(life, (g, k, age) => {
        const p = at(this.t), grow = clamp(age / 130), end = clamp((life - age) / 300), h = 4.6 * big * grow * (0.4 + 0.6 * end), sway = Math.sin(age / 110 + ph) * 0.22; if (!many) { g.funnel(p[0], p[1], h, 1.6 * big * grow, 0.95 * end, age / 1000, sway); g.swing(flat ? 0.12 * Math.sin(age / 260) : 0.16 * Math.sin(age / 260), -0.2 * end, 0.02, 0.55 * end); }
        // Ribbons of wind wound around it.
        const turns = many ? 1 : 3; for (let s = 0; s < turns; s++) { const pts = []; for (let i = 0; i <= 20; i++) { const q = i / 20, a = age / 62 + s * (TAU / turns) + q * 6.4, r = (0.2 + q * q * 1.7) * big, l = q * h; pts.push([p[0] + Math.cos(a) * r + sway * q * 2, p[1] + windAxis[1] * l + Math.sin(a) * r * 0.55, 0.15 + windAxis[2] * l + Math.sin(a) * r * 0.75, (0.1 + 0.16 * q) * big, 0.7, 1, 0.98, Math.sin(q * Math.PI) ** 0.6 * end * (many ? 0.4 : 0.62)]); } g.band(pts); }
        g.lamp(p[0], p[1] + 0.4, 1.4, [0.55, 1, 0.95], 0.9 * end * big, 2);
        if (this.amount === 1 && !many && age % 34 < 17) { const a = R() * TAU; this.show(520, (gg, kk) => { const e = out(kk), s = (0.2 + 0.5 * e) * (1 - kk ** 2); gg.piece('fluff', p[0] + Math.cos(a) * (0.3 + e * 1.1), p[1] + Math.sin(a) * (0.2 + e * 0.6), 0.15 + e * 0.5, s * 1.3, s * 1.3, s, a, a * 2, a, 0, 1, 0.1, [0.6, 0.82, 0.9]); }); }
      }, true);
      // Tiles are torn up and turn over as it passes.
      for (let d = dir < 0 ? 1 : 0; d < reach - 1.6; d++) { const X = flat ? x + dir * d : x, Y = flat ? y : y - dir * d; this.later3(d / sp, () => { W.flip(X, Y, 1, many ? [0.12, 0.3, 0.5] : [0.16, 0.62, 0.66]); W.kick(X, Y, many ? 3 : 6.5, 0.8); }); }
    }
  };
  /* A sprite caught by the tornado circles up its funnel and is thrown out at the top. */
  P.swallow = function (kind, x, y) { const V = this.vortex, a0 = Math.atan2(y - V.y, x - V.x), d0 = Math.hypot(x - V.x, y - V.y) || 0.5, ms = 620 + d0 * 70 + R() * 260; let gone = false; this.show(ms + 60, (g, _k, age) => { if (gone) return; const k = clamp(age / ms), q = clamp(k / 0.42), a = a0 + k * k * 13, l = clamp((k - 0.3) / 0.7) ** 1.3 * 7, r = k < 0.42 ? mix(d0, 0.75, q * q) : 0.75 + ((k - 0.42) / 0.58) ** 2 * 2.4, X = V.x + Math.cos(a) * r, Y = V.y + 0.8 * l + Math.sin(a) * r * mix(1, 0.55, q), Z = 0.4 + 0.6 * l + Math.sin(a) * r * 0.75 * q; g.piece(kind, X, Y, Z, 0.95, 0.95, 0.95, age / 100, age / 130, a, 0, 1, 0.2); if (age >= ms) { gone = true; this.shatter3(kind, X, Y, Z, { power: 1.2, push: [Math.cos(a) * 7, Math.sin(a) * 5 + 1, 7] }); } }, true); };
  P.sweepUp = function (p, x, y, dir) {
    if (this.vortex && this.vortex.end > this.t) { this.swallow(p.kind3, x, y); return; }
    const kind = p.kind3, T = (this.twisters || []).filter((t) => t.flat === (dir[0] !== 0 || dir[1] === 0) && Math.abs(t.row - (t.flat ? y : x)) < 0.6 && (t.flat ? t.dir === (dir[0] || t.dir) : t.dir === (dir[1] || t.dir))).pop(); if (!T || this.soft) { this.shatter3(kind, x, y, 0.3, { power: 1, push: [dir[0] * 9, -dir[1] * 9, 3] }); return; }
    const t0 = this.t, a0 = R() * TAU, ms = 420 + R() * 260, s0 = 0.95; let gone = false; this.show(ms + 60, (g, _k, age) => { if (gone) return; const k = clamp(age / ms), c = T.at(Math.min(this.t, T.end)), a = a0 + age / 58, l = k * 4, r = 0.25 + k * k * 1.7, X = mix(x, c[0], clamp(k * 5)) + Math.cos(a) * r, Y = mix(y, c[1], clamp(k * 5)) + windAxis[1] * l + Math.sin(a) * r * 0.55, Z = 0.2 + windAxis[2] * l + Math.sin(a) * r * 0.75, s = s0 * (1 - 0.2 * k); g.piece(kind, X, Y, Z, s, s, s, age / 90, age / 120, a, 0, 1, 0.2); if (age >= ms) { gone = true; this.shatter3(kind, X, Y, Z, { power: 1.1, size: s, push: [Math.cos(a) * 5 + (T.flat ? T.dir * 2 : 0), Math.sin(a) * 3.5 + 1.5, 5] }); if (R() < 0.5) this.bloom3(kind, X, Y, Z, 0.7); } }, true); void t0;
  };

  /* ---- The storm ---- */
  /* Clouds wind themselves into a disc over the tile, pull the sprites upwards, then let go. */
  P.charge = function (px, py, ms, big = 1) {
    const [x, y] = this.at(px, py), n = this.amount < 1 ? 10 : this.soft ? 12 : big > 1 ? 84 : 46, rad = (big > 1 ? 5 : 2.35), dim = this.dim(0.3), W = this.g, L = Array.from({ length: n }, (_, i) => { const q = Math.sqrt((i + 0.5) / n); return { a: i * 2.4, q, s: (1.05 - q * 0.4) * (0.8 + R() * 0.45) * (big > 1 ? 1.7 : 1), z: (R() - 0.5) * 0.5 + (1 - q) * 0.4, v: 1.4 + R() } });
    this.show(ms + 900, (g, _k, age) => { const k = clamp(age / ms), e = out(k), late = clamp((age - ms) / 900), turn = age / 1000 * 3 + e * e * 5.5, H = 2.1 * (big > 1 ? 1.35 : 1), open = late ? 1 + out(late) * 0.75 : 0.35 + 0.65 * e, fade = late ? clamp(1 - late * 1.9) ** 0.7 : clamp(k * 3), lit = (k < 1 ? k * 0.35 : 0.9 * (1 - late) ** 3) * dim; if (k < 1 && !this.soft) this.pull = { x, y, k: e, r: (big > 1 ? 5.5 : 2.6), t: this.t }; g.dim(0.7 * e * (1 - late)); g.swing((big > 1 ? 0.5 : 0.3) * Math.sin(age / 620) * (1 - late), (big > 1 ? -0.34 : -0.26) * e * (1 - late), big > 1 ? -0.06 : 0.03, (big > 1 ? 0.95 : 0.6) * e * (1 - late));
      for (const c of L) { const a = c.a + turn * (1.5 - c.q * 0.7), r = c.q * rad * open, s = c.s * fade; g.piece('fluff', x + Math.cos(a) * r, y + 0.35 + Math.sin(a) * r * 0.86, H + c.z + late * c.v * 1.2 + (1 - c.q) * 0.35, s * 1.25, s * 1.25, s * 1.05, c.v, c.v * 3, a, 0, 1, lit * (1.2 - c.q) * 1.6, ramp(STORM, 0.25 + c.q * 0.7)); }
      g.quad3(g.under, S.dot, x, y, -0.12, rad * 2.3 * e, rad * 2.2 * e, 0, 0.01, 0, 0.06, 0.6 * e * (1 - late)); g.lamp(x, y + 0.3, H - 0.5, [0.55, 0.42, 1], 1.1 * k * dim * (1 - late), 2.6 * big); g.glow(x, y + 0.3, H - 0.5, rad * 0.9, [0.5, 0.35, 1], 0.38 * k * dim * (1 - late)); }, true);
    // Before the strike the air pulls everything up.
    for (let i = 0; i < 6; i++) this.later3(ms * (0.3 + i * 0.1), () => W.kick(x, y, 2.1 * big, 1.5 * big));
    for (let i = this.count(this.soft ? 5 : 20 * big); i > 0; i--) { const a = R() * TAU, d = (0.6 + R() * 1.6) * big; this.bit({ shape: S.dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, z: 0.1, vz: 1700 / ms, g: 0, drag: 0, s0: 0.12, s1: 0.03, wait: R() * ms * 0.4, life: ms * 0.6, c: [0.75, 0.65, 1] }); }
  };
  P.strike = function (px, py, cells, big = 1) {
    const [x, y] = this.at(px, py), W = this.g, dim = (0.35 + 0.65 * this.dim(1.1 * big)) * (this.soft ? 0.6 : 1), every = this.amount < 1 || this.soft ? 3 : big > 1 ? 2 : 1, list = cells.filter((_, i) => i % every === 0), H = big > 1 ? 2.7 : 2; W.kick(x, y, -17 * Math.min(1.5, big), 1.1 * big); W.punch(x || 0.4, y || 0.4, big > 1 ? 1.7 : 1);
    for (const c of list) { const b = this.at(...c); this.bolt3([mix(x, b[0], 0.45) + (R() - 0.5) * 0.4, mix(y, b[1], 0.45) + 0.3, H - 0.25], [...b, 0.1], 440 + R() * 160, 0.9 + 0.25 * big, dim); }
    this.bolt3([x + (R() - 0.5) * 3, y + 9, -3], [x, y + 0.3, H], 560, 1.9 * big, dim); this.bolt3([x, y + 0.3, H], [x, y, 0], 520, 2.2 * big, dim);
    // Electricity runs outwards from tile to tile.
    const T = W.T; if (T) for (let i = 0; i < T.z.length; i++) if (T.real[i]) { const X = (i % T.W) + 0.5 - T.W / 2, Y = T.H / 2 - ((i / T.W) | 0) - 0.5, d = Math.hypot(X - x, Y - y); if (d < 3.4 * big) this.later3(60 + d * 62, () => { W.light1(i, [0.5, 0.4, 1], (1 - d / (3.6 * big)) * (this.soft ? 0.35 : 0.8)); if (!this.soft) W.kick(X, Y, 1.7, 0.6); }); }
    this.show(820, (g, k, age) => { const q = age < 80 ? (age / 80) * 0.5 : (1 - (age - 80) / 740) ** 2; g.dim(0.5 * (1 - k)); g.lamp(x, y, 1.6, [0.78, 0.7, 1], 3 * q * dim, 3.6 * big); for (const s of [0, 0.16]) { const e = clamp((k - s) / (1 - s)); g.glow(x, y, 0.15 + e * 0.5, 6 * big * out(e), [0.66, 0.56, 1], 0.55 * (1 - e) ** 1.5 * dim, S.ring); } }, true);
    for (let i = this.count((this.soft ? 6 : 26) * big); i > 0; i--) { const a = R() * TAU, v = 3 + R() * 6; this.bit({ shape: S.dot, x, y, z: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + R() * 8, g: 13, drag: 0.8, s0: 0.09 + R() * 0.12, life: 600 + R() * 500, wait: 60, c: R() < 0.5 ? [1, 0.9, 0.5] : [0.72, 0.62, 1], floor: 1 }); }
  };

  /* ---- The comet ---- */
  /* It tears itself loose, swings out past the camera on a tail of fire, and comes back down hard. */
  P.comet = function (from, to, ms, carry, done) {
    const [x0, y0] = this.at(...from), [x1, y1] = this.at(...to), d = Math.hypot(x1 - x0, y1 - y0) || 1, W = this.g, side = (x1 - x0) >= 0 ? -1 : 1, up = this.soft ? 4.5 + d * 0.3 : 8.6 + Math.min(2.4, d * 0.4), A = [x0, y0, 0.2], B = [x0 + side * (2.6 + R()), y0 + 1 + R() * 2, up], C = [x1 + side * (1.6 + R()), y1 + 3.4 + R(), up * 1.12], D = [x1, y1, 0.05];
    const at = (t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, e = t * t * t; return [0, 1, 2].map((i) => a * A[i] + b * B[i] + c * C[i] + e * D[i]); }, dim = 0.15 + 0.85 * this.dim(0.4), pace = (k) => (k < 0.5 ? 0.5 * (1 - (1 - 2 * k) ** 1.6) : 0.5 + 0.5 * (2 * k - 1) ** 2.1), n = this.amount < 1 ? 6 : this.soft ? 7 : 46; let landed = false; W.kick(x0, y0, 9, 0.8);
    const puffs = Array.from({ length: n }, () => [(R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 0.7 + R() * 0.6]);
    this.show(ms + 420, (g, _k, age) => {
      const k = clamp(age / ms), t = pace(k), over = clamp((age - ms) / 420), pts = []; for (let i = 0; i <= 26; i++) { const q = t - 0.42 * (1 - i / 26) * (1 - over); if (q < 0) continue; const p = at(Math.min(1, q)), e = i / 26; pts.push([...p, 0.15 + 0.95 * e, 1, mix(0.2, 0.75, e), mix(0.35, 0.3, e), e ** 1.4 * (1 - over) * dim * 0.85 * clamp(0.25 + age / 300)]); } g.band(pts);
      // The tail is made of burning cloud: white at the head, purple smoke at the end.
      for (let i = 0; i < n; i++) { const f = (i + 1) / n, q = t - f * 0.36 - over * 0.05; if (q <= 0) continue; const p = at(Math.min(1, q)), s = (0.58 * (1 - f) ** 0.7 + 0.12) * puffs[i][2] * (1 - over); g.piece('fluff', p[0] + puffs[i][0] * (0.4 + f * 2), p[1] + puffs[i][1] * (0.4 + f * 2), p[2], s * 1.3, s * 1.3, s * 1.3, i, i * 2 + age / 300, i, 0, 1, (1 - f) ** 2 * 0.6 * dim, ramp(FIRE, f ** 0.7)); }
      if (age <= ms) { const p = at(t), q = at(Math.max(0, t - 0.03)), rot = Math.atan2(p[1] - q[1], p[0] - q[0]) - Math.PI / 4, s = 1.15 + 0.35 * Math.sin(k * Math.PI), near = clamp(age / 320); g.piece('comet', p[0], p[1], p[2], s, s, s, age / 160, age / 210, rot, 0, 1, 0.25 + 0.75 * dim); if (carry) g.piece(carry === 4 ? 'thunder' : 'gust', p[0], p[1] + 0.7, p[2] + 0.1, 0.8, 0.8, 0.8, 0, age / 200, 0, 0, 1, 0.6); g.glow(p[0], p[1], p[2] - 0.1, 2.6, [1, 0.66, 0.25], 0.5 * dim * near); g.lamp(p[0], p[1], Math.max(0.6, p[2]), [1, 0.55, 0.2], (0.5 + 1.8 * clamp(1 - p[2] / up)) * dim * near ** 2, 1.4 + p[2] * 0.6); g.glow(x1, y1, 0.42, mix(3, 0.9, k), [1, 0.62, 0.3], 0.4 * k * dim, S.ring); g.quad3(g.under, S.dot, x1, y1, -0.14, mix(2.8, 1.1, k), mix(2.8, 1.1, k), 0, 0.02, 0.01, 0.08, 0.55 * k); if (!this.soft) g.swing(side * 0.26 * Math.sin(k * Math.PI), -0.14 * Math.sin(k * Math.PI), 0, 0.85 * Math.sin(Math.min(1, k * 1.15) * Math.PI) ** 0.7); }
      if (k >= 1 && !landed) { landed = true; if (done) done(); }
    }, true);
  };
  P.impact = function (px, py, big = 1) {
    const [x, y] = this.at(px, py), W = this.g, dim = (0.25 + 0.75 * this.dim(0.3)) * (this.soft ? 0.6 : 1); W.kick(x, y, -26 * (this.soft ? 0.45 : big), 0.95); W.punch(x || 0.4, y || 0.3, (this.soft ? 0.35 : 1.15) * big); if (!this.soft) for (const r of [1, 2, 3]) this.later3(r * 70, () => { for (let a = 0; a < 6; a++) W.kick(x + Math.cos(a * 1.05) * r, y + Math.sin(a * 1.05) * r, 3.4 / r, 0.6); });
    this.show(760, (g, k) => { g.glow(x, y, 0.5, 1.7 * big * (1 - k) ** 2, [1, 0.96, 0.82], 0.9 * dim * (1 - k) ** 2); for (const s of [0, 0.14]) { const e = clamp((k - s) / (1 - s)); g.glow(x, y, 0.2 + e * 0.6, 4.4 * big * out(e), [1, 0.6, 0.25], 0.7 * dim * (1 - e) ** 1.6, S.ring); } g.lamp(x, y, 0.8, [1, 0.6, 0.25], 2.4 * dim * (1 - k) ** 2, 2.5 * big); g.quad3(g.under, S.dot, x, y, -0.13 + W.ground(x, y)[0], 1.7, 1.7, 0, 0.02, 0, 0.04, 0.6 * (1 - k)); });
    const n = this.soft ? 3 : 12; for (let i = 0; i < n * this.amount; i++) { const a = (i / n) * TAU + R(), v = 1.2 + R() * 1.4, s = 0.4 + R() * 0.35, h = 0.6 + R() * 1.4; this.show(560 + R() * 260, (g, k) => { const e = out(k), q = s * (0.5 + e) * (1 - k ** 2); g.piece('fluff', x + Math.cos(a) * v * e, y + Math.sin(a) * v * e, 0.2 + h * e, q * 1.4, q * 1.4, q * 1.3, a, a * 2, a, 0, 1, (1 - k) ** 3 * 0.5 * dim, ramp(FIRE, 0.12 + k * 0.95)); }); }
    for (let i = this.count((this.soft ? 3 : 14) * big); i > 0; i--) { const a = R() * TAU, v = 2.4 + R() * 4; this.bit({ mesh: i % 3 ? 'shard' : 'starlet', x, y, z: 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, vz: 5 + R() * 8, g: 16, drag: 0.3, s0: 0.18 + R() * 0.24, s1: 0.08, life: 900 + R() * 600, c: i % 3 ? [0.16, 0.2, 0.62] : [1, 0.62, 0.08], glow: 0.35, floor: 1 }); }
  };

  /* ---- The prism ---- */
  /* It climbs out of the board and turns; a fan of coloured light sweeps round beneath it. */
  P.crystal = function (px, py, life) {
    const [x, y] = this.at(px, py), W = this.g; W.kick(x, y, 12, 1); this.show(life + 420, (g, _k, age) => { const up = out(clamp(age / 260)), end = clamp((age - life) / 420), s = (1 + 1.15 * up) * (1 - end * end), z = 0.1 + 2.5 * up + end * 2, c = hue(age / 900); g.dim(0.55 * up * (1 - end)); g.swing(0.42 * Math.sin(age / 480) * up * (1 - end), -0.3 * up * (1 - end), 0.03 * up * (1 - end), 0.75 * up * (1 - end)); g.piece('prism', x, y, z, s, s, s * 1.2, 0.6 + 0.3 * Math.sin(age / 260), age / 230, age / 600, 0, 1, 0.9);
      const N = 12; for (let k = 0; k < N; k++) { const a = age / 480 + (k / N) * TAU, h = hue(k / N), L = 4.6 * up * (1 - end), sway = 0.18 * Math.sin(age / 200 + k); g.band([[x + Math.cos(a) * 0.35, y + Math.sin(a) * 0.35, z - 0.1, 0.06, ...h, 0.62 * (1 - end)], [x + Math.cos(a + sway * 0.5) * L * 0.5, y + Math.sin(a + sway * 0.5) * L * 0.5, z * 0.55, 0.55, ...h, 0.3 * (1 - end)], [x + Math.cos(a + sway) * L, y + Math.sin(a + sway) * L, 0.15, 1.35, ...h, 0]]); }
      g.glow(x, y, z + 0.2, 2.6 * s, [1, 1, 1], 0.4, S.spark, -age / 500); g.glow(x, y, z - 0.4, 3 * s, c, 0.35); g.lamp(x, y, z, c, 1.5 * (1 - end), 3); }, true);
    this.later3(life + 60, () => { W.kick(x, y, -18, 1.2); W.punch(0.5, y || 0.5, 1); for (let q = this.count(this.soft ? 10 : 34); q > 0; q--) { const a = R() * TAU, v = 2.5 + R() * 6; this.bit({ mesh: 'shard', x, y, z: 2.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, vz: R() * 8 - 1, g: 11, drag: 0.3, s0: 0.2 + R() * 0.34, s1: 0.06, life: 1000 + R() * 700, c: sq(hue(q / 17)), glow: 0.8, floor: 1 }); } });
  };

  /* ---- Pairs ---- */
  /* Two specials rise together, circle each other faster and faster, and slam down as one. */
  P.fuse = function (a, b, from, to, ms, huge) {
    const [x, y] = to, W = this.g; let hit = false; this.show(ms + 40, (g, _k, age) => { const k = clamp(age / ms), up = k < 0.75 ? out(k / 0.75) : 1 - ((k - 0.75) / 0.25) ** 2.2, turn = k * k * 7.6, r = 0.62 * (1 - k) + 0.05, z = 0.2 + 5 * up, s = 1.05 + 0.55 * up; g.dim(0.3 * k); g.swing((huge ? 0.5 : 0.32) * Math.sin(k * Math.PI * 0.9), -0.26 * Math.sin(k * Math.PI * 0.9), 0.04 * k, (huge ? 0.9 : 0.65) * Math.sin(k * Math.PI * 0.95)); [a, b].forEach((n, i) => { const q = turn + i * Math.PI, X = mix(i ? from[0] : x, x, k), Y = mix(i ? from[1] : y, y, k); const m = n === 'prism' ? s * 0.68 : s; g.piece(n, X + Math.cos(q) * r, Y + Math.sin(q) * r, z, m, m, m, k * 3, turn * 0.6, 0, 0, 1, n === 'prism' ? 0 : 0.05 + 0.25 * k); }); const pts = [[], []]; for (let i = 0; i <= 14; i++) for (const w of [0, 1]) { const q = Math.max(0, turn - i * 0.2) + w * Math.PI; pts[w].push([x + Math.cos(q) * (r + 0.25), y + Math.sin(q) * (r + 0.25), z - i * 0.05, 0.4 * (1 - i / 15), w ? 0.6 : 1, 0.8, w ? 1 : 0.6, 0.34 * k * (1 - i / 15)]); } pts.forEach((p) => g.band(p)); if (k >= 1 && !hit) { hit = true; this.slam(x, y, huge); } }, true);
  };
  /* The moment two specials become one: everything jumps. */
  P.slam = function (x, y, huge) {
    const W = this.g, T = W.T, f = huge ? 1 : 0.72, dim = 0.5 + 0.5 * this.dim(0.5); W.kick(x, y, -34 * f, 1.5); W.punch(x || 0.5, y || 0.5, 2 * f);
    for (let i = 0; i < T.z.length; i++) if (T.real[i]) { const X = (i % T.W) + 0.5 - T.W / 2, Y = T.H / 2 - ((i / T.W) | 0) - 0.5, d = Math.hypot(X - x, Y - y); this.later3(d * 42, () => { W.kick(X, Y, 5.5 * f * Math.exp(-d * 0.16), 0.6); W.light1(i, [0.45, 0.32, 0.95], Math.exp(-d * 0.3) * 0.55); }); }
    this.show(780, (g, k) => { for (const s of [0, 0.12, 0.24]) { const e = clamp((k - s) / (1 - s)); g.glow(x, y, 0.3 + e * 1.4, 11 * f * out(e), [0.8, 0.62, 1], 0.36 * (1 - e) ** 1.7 * dim, S.ring); } g.glow(x, y, 0.8, 2.6 * f * (1 - k), [1, 0.9, 0.8], 0.5 * (1 - k) ** 2 * dim); g.lamp(x, y, 1.4, [0.8, 0.65, 1], 1.1 * (1 - k) ** 2 * dim, 3.4); }, true);
    for (let i = this.count(44 * f); i > 0; i--) { const a = R() * TAU, v = 3 + R() * 8; this.bit({ mesh: i % 3 ? 'shard' : 'starlet', x, y, z: 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, vz: R() < 0.25 ? 14 + R() * 7 : 3 + R() * 9, g: 13, drag: 0.3, s0: 0.16 + R() * 0.26, s1: 0.06, life: 900 + R() * 700, c: sq(hue(R())), glow: 0.6, floor: 1 }); }
  };
  /* One tornado in the middle that swallows everything the winds tear loose. */
  P.maelstrom = function (x, y, life) {
    const W = this.g; this.vortex = { x, y, end: this.t + life }; W.gale = 1.4; this.show(life + 420, (g, _k, age) => { const grow = out(clamp(age / 300)), end = clamp((life + 420 - age) / 420), h = 7.4 * grow * (0.5 + 0.5 * end), sway = Math.sin(age / 190) * 0.25; g.dim(0.35 * grow * end); g.swing(0.5 * Math.sin(age / 520) * end, -0.32 * grow * end, -0.05, 0.95 * grow * end); g.funnel(x, y, h, 3 * grow, 0.95 * end, age / 1100, sway); g.funnel(x, y, h * 0.92, 2.1 * grow, 0.8 * end, age / 800 + 3, sway); for (let s = 0; s < 5; s++) { const pts = []; for (let i = 0; i <= 24; i++) { const q = i / 24, a = age / 75 + s * (TAU / 5) + q * 7.5, r = 0.35 + q * q * 3.1, l = q * h; pts.push([x + Math.cos(a) * r + sway * q * 3, y + 0.8 * l + Math.sin(a) * r * 0.55, 0.15 + 0.6 * l + Math.sin(a) * r * 0.75, 0.16 + 0.3 * q, 0.7, 1, 0.98, Math.sin(q * Math.PI) ** 0.6 * end * 0.5]); } g.band(pts); } g.lamp(x, y + 1, 2.4, [0.5, 0.95, 1], 1.2 * end, 4); }, true); for (let t = 80; t < life; t += 90) this.later3(t, () => W.kick(x, y, 3.2, 2.2));
  };
  /* The whole board stands up in a wave of colour, row by row or outwards from a point. */
  P.colourWave = function (x, y, step, colour = true) { const W = this.g, T = W.T; if (!T) return; for (let i = 0; i < T.z.length; i++) if (T.real[i]) { const X = (i % T.W) + 0.5 - T.W / 2, Y = T.H / 2 - ((i / T.W) | 0) - 0.5, d = Math.abs(X - x) + Math.abs(Y - y); this.later3(d * step, () => { W.flip(X, Y, 1, colour ? sq(hue(d / 9)).map((v) => v * 0.8) : null); W.kick(X, Y, 8.5, 0.7); }); } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
