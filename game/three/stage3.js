/* The board in 3D. All timing and all decisions come from the 2D view; this file only
   changes how pieces are drawn, how the board is built and how a finger finds a tile. */
(function (root) {
  'use strict';
  const FW = root.FW, T3 = FW.T3, { TYPE, SPEC, KINDS } = FW, { Clay, clamp, lin, blend } = T3;
  const DEPTH = { sun: 0.225, drop: 0.25, leaf: 0.17, moon: 0.2, kite: 0.215, cloud: 0.27, gloom: 0.36 };
  const FACE_AT = { sun: [0, 0], drop: [0, -0.13], leaf: [0.01, -0.01], moon: [-0.14, -0.12], kite: [0, 0.06], cloud: [0, -0.07], gloom: [0, 0.03] };

  class Stage3 extends FW.Stage {
    layout(rect) { super.layout(rect); this.g.fit(this.ox, this.oy, this.cell, this.geo.W, this.geo.H); }
    /* 3D takes its time where there is something to see, and hurries where too much happens at once. */
    pace(p) { const n = (k) => p.ev.filter((e) => e.e === k).length, g = n('gust'), all = g + n('thunder') + n('comet') + n('prism'); if (this.fx.amount < 1) return 1; if (g > 10) return 0.55; if (this.game.ending) return all > 3 ? 0.9 : 1.15; if (n('wave')) return 1.25; if (n('prism')) return 1.2; return all && all <= 2 ? 1.75 : all && all <= 5 ? 1.4 : 1; }
    /* A pair gets half a second to rise and meet before anything else happens. */
    _clear(p) { const c = p.ev.find((e) => e.e === 'combo'); if (!c || this.fx.amount < 1) return super._clear(p); const D = 560 / this.pace(p) - 105, late = (t) => (t > 0 ? t + D : t); return super._clear({ ...p, dur: p.dur + D, ev: p.ev.map((e) => ({ ...e, t: late(e.t), ...(e.t1 ? { t1: late(e.t1) } : {}), ...(e.links ? { links: e.links.map((l) => ({ ...l, t: late(l.t) })) } : {}) })) }); }
    _w(i) { const { W, H } = this.geo; return [(i % W) + 0.5 - W / 2, H / 2 - ((i / W) | 0) - 0.5]; }

    _event(e, k, phase) {
      const g = this.g, fx = this.fx, w = e.cell !== undefined && e.cell >= 0 ? this._w(e.cell) : null; if (fx.amount < 1) return super._event(e, k, phase);
      switch (e.e) {
        case 'combo': {
          const c = this.clock, a = this._w(e.at), b = this._w(e.from), names = e.ids.map((id) => this.pieces.get(id)).filter(Boolean).map((p) => this._name(p)), huge = /Rainbow|jet|mon|starfall|supercell/.test(e.name), [px, py] = this.at(e.at); e.ids.forEach((id) => this.pieces.delete(id)); fx.fuse(names[0] || 'gust', names[1] || names[0] || 'gust', b, a, 560, huge); if (e.name === 'squall') c.after(540, () => fx.maelstrom(a[0], a[1], 1250)); this.s.combo(huge ? 2 : 1);
          c.after(440, () => { this.hooks.word(PAIRS3[e.name] || '', 'pair'); }); c.after(560, () => { this.jolt(huge ? 0.6 : 0.4); this.pulse(huge ? 0.7 : 0.45, px); g.wave(px, py, this.cell * (huge ? 9 : 5), this.cell * 0.4, 700); this.freeze(huge ? 90 : 60); }); return;
        }
        case 'thunder': this.hitAt = w; break;
        case 'land': this.hitAt = w; break;
        case 'wave': { const c = this.clock; c.after(FW.TIME.prismCharge * k, () => fx.colourWave(w[0], w[1], FW.TIME.waveStep * k)); fx.show(1700, (q, t) => { const a = Math.sin(Math.min(1, t * 1.25) * Math.PI); q.swing(0.45 * Math.sin(t * 5), -0.36 * a, -0.04 * a, 0.9 * a); }, true); break; }
        case 'make': if (w) g.kick(w[0], w[1], 9, 0.9); break;
        case 'frost': { const p = this.pieces.get(e.id); if (w && p) { fx.shatter3('ice', w[0], w[1], 0.15, { power: e.left ? 0.55 : 0.85, glow: 0.5 }); g.kick(w[0], w[1], -5, 0.8); } break; }
        case 'gloom': if (w) { g.kick(w[0], w[1], -7, 0.8); if (!e.left) fx.shatter3('gloom1', w[0], w[1], 0.1, { power: 0.8 }); } break;
        case 'smog': if (w) { fx.shatter3('smog', w[0], w[1], 0.2, { power: 0.9 }); g.kick(w[0], w[1], -5, 0.8); } break;
        case 'grey': { const b = this.greys.get(e.id); if (b) { const x = b.x + 0.5 - this.geo.W / 2, y = this.geo.H / 2 - b.y - 0.5; g.kick(x, y, e.left ? -10 : -24, 1.6); g.punch(x || 0.4, y || 0.4, e.left ? 0.5 : 1.4); } break; }
        case 'mist': if (w) g.kick(w[0], w[1], 3, 0.7); break;
        default:
      }
      super._event(e, k, phase);
    }
    /* Sprites that leave the game are handed to the show. */
    _pop(e, at, k) {
      const p = this.pieces.get(e.id); if (!p || p.type !== TYPE.SPRITE || this.fx.amount < 1) { super._pop(e, at, k); return; } const fx = this.fx, [x, y] = this._w(e.cell); p.kind3 = KINDS[p.kind]; p.fy = (FACE_AT[p.kind3] || [0, 0])[1]; this.pieces.delete(e.id); this._shove(p.x, p.y, 0.7); this.popped = (this.popped || 0) + 1;
      if (e.by === 'merge') { const [tx, ty] = this._w(e.to), a0 = Math.atan2(y - ty, x - tx), d = Math.hypot(x - tx, y - ty); fx.show(210, (g, q) => { const a = a0 + q * q * 5, r = d * (1 - q) ** 1.2, s = 1 - 0.55 * q; g.piece(p.kind3, tx + Math.cos(a) * r, ty + Math.sin(a) * r, 0.1 + 1.5 * Math.sin(q * Math.PI * 0.8), s, s, s, q * 5, q * 7, 0, 0, 1, q); }, true); return; }
      if (e.by === 'gust') fx.sweepUp(p, x, y, this._blow(e.cell)); else if (e.by === 'match') fx.leap(p, x, y, Math.max(0, FW.TIMING.swell - e.t * k), this.popped % 3); else if (e.by === 'prism') fx.refract(p, x, y, this.popped); else { const h = this.hitAt || [x, y - 1], d = Math.hypot(x - h[0], y - h[1]); fx.blast(p, x, y, h, 40 + d * 45); }
    }
    /* The finale: the camera walks slowly round while every move left becomes a light that dives in. */
    async _gold(p) { if (this.fx.amount === 1) { const W = this.g, t0 = this.now; this.fx.show(5200, (g, k) => { const a = Math.sin(Math.min(1, k * 1.1) * Math.PI); g.swing(0.4 * Math.sin((this.now - t0) / 1150), -0.2 * a, 0.02 * a, 0.45 * a); }, true); this.fx.colourWave(0, -this.geo.H / 2, 62, true); W.punch(0.3, 0.6, 1); } return super._gold(p); }
    _press(p, hard) { super._press(p, hard); if (this.fx.amount === 1) { const { W, H } = this.geo; this.g.kick(p.x + 0.5 - W / 2, H / 2 - p.y - 0.5, -2.6 * hard, 0.7); } }
    cellAt(x, y) { const { W, H, real } = this.geo, [X, Y] = this.g.toBoard(x, y), c = Math.floor(X + W / 2), r = Math.floor(H / 2 - Y); return c < 0 || r < 0 || c >= W || r >= H || !real[r * W + c] ? -1 : r * W + c; }
    _fly(goal, name, at, left) { const [X, Y] = this.g.at(at[0], at[1]); super._fly(goal, name, this.g.toScreen(X, Y, 0.3), left); }

    /* A tray with a soft tile for every place. */
    _paint() {
      const { W, H, real, exits, bottom } = this.geo, g = new Clay(), u = this.cell; this.pad = u * 0.42; this.boardW = W * u + this.pad * 2; this.boardH = H * u + this.pad * 2;
      const frame = [lin('#aebcff'), lin('#7486e0')], deep = lin('#141c52'), X = (i) => (i % W) + 0.5 - W / 2, Y = (i) => H / 2 - ((i / W) | 0) - 0.5;
      // A tray: a plate at the back and a wall wherever the board ends.
      for (let i = 0; i < W * H; i++) if (real[i]) { const c = i % W, r = (i / W) | 0, x = X(i), y = Y(i), no = (a, b) => a < 0 || b < 0 || a >= W || b >= H || !real[b * W + a], wall = (a, b) => blend(frame[1], frame[0], b + 0.5), M = [0.75, 0.04, 0.2]; g.block(x, y, -1.2, 1.06, 1.06, 0.3, 0.02, deep, [0.3, 0, 0], 1); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (no(c + dx, r - dy)) g.block(x + dx * 0.585, y + dy * 0.585, -0.62, dx ? 0.17 : 1.34, dx ? 1.34 : 0.17, 1.02, 0.08, wall, M, 3); }
      const tone = Array.from({ length: W * H }, (_, i) => lin(this.geo.lanes.some((l) => l.row === ((i / W) | 0)) ? '#3f93ba' : ((i % W) + ((i / W) | 0)) % 2 ? '#5566b8' : '#4959ac')); this.g.tiles(W, H, real, tone);
      for (const l of this.geo.lanes) { const cs = l.cells.map((i) => i % W), a = Math.min(...cs), b = Math.max(...cs), y = H / 2 - l.row - 0.5, d = l.dir, ink = lin('#e9fbff'); for (let k = a - 0.62; k <= b + 0.7; k += k < a || k >= b ? (k < a ? 0.62 : 9) : 1) { const x = k + 1 - W / 2, z = k < a || k > b ? -0.12 : -0.15, s = k < a || k > b ? 0.16 : 0.1; g.tube([[x - d * s * 0.5, y + s, z, 0.032], [x + d * s * 0.5, y, z, 0.032], [x - d * s * 0.5, y - s, z, 0.032]], ink, [0.4, 0.35, 0], 6); } }
      if (this.level.seeds) for (let k = 0; k < W; k++) if (exits[k]) { const x = k + 0.5 - W / 2, y = H / 2 - ((bottom[k] / W) | 0) - 1.16; g.ball(x, y - 0.04, -0.06, 0.42, 0.13, 0.24, (h) => blend(lin('#5a3a28'), lin('#9a6c4a'), h * 0.5 + 0.5), [0.1, 0, 0], 16, 8); for (const s of [-1, 1]) g.tube([[x, y + 0.05, 0.08, 0.022], [x + s * 0.07, y + 0.16, 0.1, 0.03], [x + s * 0.17, y + 0.18, 0.1, 0.012]], lin('#6fd35f'), [0.4, 0.05, 0.4], 6); }
      const old = this.tray; this.tray = new THREE.Mesh(g.build(), this.g.trayMat || (this.g.trayMat = this.g.material(T3.PROP_VS, T3.PROP_FS.replace(',0.),1.); }', ',1.),1.); }'), { board: true }))); this.g.tray = this.tray; this.tray.renderOrder = 1; this.tray.frustumCulled = false; this.g.board.add(this.tray); if (old) { this.g.board.remove(old); old.geometry.dispose(); }
    }

    _drawPiece(p) {
      if (p.a <= 0.01) return; const g = this.g, u = this.cell, { W, H } = this.geo, calm = this.fx.amount < 1, o = this._idle(p, u), q = clamp(p.sq, -0.24, 0.34), sx = p.sx * (1 + q * 0.62) * o.sx, sy = p.sy * (1 - q) * o.sy, fade = p.a < 1 && p.ghost ? (this.fx.soft ? clamp(p.a) ** 1.6 / Math.max(1, p.s) : clamp(p.a * 1.15) ** 0.6) : 1, s = p.s * (1 + 0.08 * p.lift) * fade, A = p.ghost && p.type !== TYPE.GLOOM ? 1 : p.a;
      let x = p.x + 0.5 - W / 2 + (p.dx + p.ox + (p.ndx || 0) + o.x) / u, y = H / 2 - p.y - 0.5 - (p.dy + p.oy + (p.ndy || 0) + o.y + (1 - sy) * u * 0.42) / u, z = 0.03 + p.lift * 0.45 + (p.top ? 0.12 : 0); const E = g.ground(x, y); z += E[0]; const pull = this.fx.pull; if (pull && this.fx.t - pull.t < 60 && !p.ghost) { const dx = x - pull.x, dy = y - pull.y, d = Math.hypot(dx, dy) / pull.r, f = Math.exp(-d * d * 1.6) * pull.k, a = 0.7 * f, c = Math.cos(a), n = Math.sin(a), m = 1 - 0.14 * f; x = pull.x + (dx * c - dy * n) * m; y = pull.y + (dx * n + dy * c) * m; z += 1.5 * f + 0.12 * f * Math.sin(this.now / 70 + p.seed * 9); } if (this.joy && !calm) z += Math.max(0, Math.sin(this.now / 210 - p.x * 0.75 - p.y * 0.3)) * 0.45; const foot = y; if (p.wob) { x += p.wob[0] / u; y -= p.wob[1] / u; }
      if (p.pick) { z += 0.18 + 0.1 * Math.abs(Math.sin(this.now / 190)); y += 0.04 * Math.abs(Math.sin(this.now / 190)); }
      if (p.arc > 0 && p.bend) { const e = Math.sin(p.arc * Math.PI); z += e * (p.top ? 0.75 : -0.1); }
      const name = this._name(p), k = name.split('-')[0], mood = name.split('-')[1] || 'calm', rz = -(p.rot + clamp(p.tl, -0.5, 0.5) + o.r) + (p.type === TYPE.SPECIAL && p.spec === SPEC.GUST_V ? Math.PI / 2 : 0);
      // Pieces turn a little as they move, so light slides over them.
      let ry = calm ? 0 : clamp((p.dx + p.ox + (p.ndx || 0)) / u * 0.9 + p.tl * 0.9, -0.6, 0.6) + 0.07 * Math.sin(this.now / 1900 + p.seed * 3), rx = calm ? 0 : clamp((p.dy + p.oy) / u * 0.7, -0.5, 0.5) + clamp((1 - p.sy) * -1.2, -0.3, 0.2);
      rx += clamp(-E[2] * 0.75, -0.6, 0.6); ry += clamp(-E[1] * 0.75, -0.6, 0.6); if (p.arc > 0 && p.arc < 1 && !calm) ry += Math.sin(p.arc * Math.PI) * 0.55 * (p.bend && p.bend[1] ? Math.sign(p.tlv || 1) : 0.3); if (p.pick && !calm) ry += 0.22 * Math.sin(this.now / 340);
      if (k === 'prism' && !calm) ry += 0.35 * Math.sin(this.now / 900 + p.seed);
      if (!p.ghost) g.quad3(g.under, T3.SHAPE.dot, x + 0.03, foot - 0.09 - p.lift * 0.05, -0.155 + E[0], s * sx * (0.98 + z * 0.35), s * (0.92 + z * 0.3), 0, 0.02, 0.02, 0.12, Math.max(0.1, 0.6 - Math.max(0, z - E[0]) * 0.4) * p.a);
      let glow = 0; if (p.type === TYPE.SPECIAL) { const c = LIGHT[k], b = 0.75 + 0.25 * Math.sin(this.now / 420 + p.seed); glow = 0.08 + 0.16 * b; g.glow(x, y, z - 0.1, 1.5, c, 0.2 * p.a * b); if (k === 'thunder' && !calm) { const f = (this.now / 1000 + p.seed) % 3.2; if (f < 0.5) glow += 1.1 * Math.sin((f / 0.5) * Math.PI); } }
      const w = s * sx, h = s * sy, d = s * (0.5 + 0.5 * (sx + sy) / 2); const fast = this.movers.length > 14 && p.sy > 1.03 ? Math.min(1, (p.sy - 1.03) / 0.09) * clamp((this.movers.length - 14) / 18) : 0; if (fast) z -= 0.16 * fast; const white = p.white * (this.fx.soft ? 0.25 : 0.75); g.piece(k, x, y, z, w, h, d, rx, ry, rz, white, A, glow);
      const fk = k.startsWith('gloom') ? 'gloom' : k; if (FACE_AT[fk]) { const f = FACE_AT[fk], c = Math.cos(rz), e = Math.sin(rz), fx = f[0] * w, fy = f[1] * h, D = (DEPTH[fk] + 0.012) * d; g.face(fk, fk === 'gloom' ? (p.hp > 1 ? 'grump' : 'worry') : mood, x + fx * c - fy * e + Math.sin(ry) * D, y + fx * e + fy * c - Math.sin(rx) * D, z + D * Math.cos(ry) * Math.cos(rx), w, h, rx, ry, rz, A, white); }
      if (p.frost) g.piece('ice', x, y, z, p.s, p.s, p.s * (p.frost > 1 ? 1.12 : 0.9), 0, 0, 0, p.white * 0.5, p.a, p.frost > 1 ? 1 : 0);
      if (p.type === TYPE.SPECIAL && p.s > 0.9 && !p.ghost && !calm) { const v = (this.now / 1500 + p.seed) % 1, n = Math.floor(this.now / 1500 + p.seed), e = Math.sin(v * Math.PI) ** 2; g.glow(x + Math.cos(n * 2.4) * 0.33, y + Math.sin(n * 2.4) * 0.33, z + 0.34, 0.42 * e, [1, 1, 0.92], 0.9 * e * p.a, T3.SHAPE.spark, v); }
    }

    draw() {
      const g = this.g, { W, H, top } = this.geo, a = this.show, S = T3.SHAPE; if (a <= 0) return; this.gusts = this.gusts || []; g.calmBoard = this.fx.amount < 1 || !this.shakeOn; const at = (i) => [(i % W) + 0.5 - W / 2, H / 2 - ((i / W) | 0) - 0.5]; /* A whole boardful raining down is a pattern of bright and dark racing past, so it falls in a softer light. */ const rush = clamp((this.movers.length - 14) / 18); if (rush > 0) g.dim(0.5 * rush); this.tray.visible = true; this.tray.scale.setScalar(0.9 + 0.1 * a);
      this.next.forEach((n, c) => { if (top[c] < 0 || n.s <= 0.01) return; const x = c + 0.5 - W / 2, y = H / 2 - ((top[c] / W) | 0) + 0.5, lag = Math.sin(this.now / 620 - c * 0.55) * 0.02, k = n.n === 'seed' ? 'seed' : KINDS[n.n]; g.quad3(g.under, S.disc, x, y, -0.12, 0.68, 0.68, 0, 0.07, 0.09, 0.3, 0.62 * a); const s = 0.56 * n.s * a, Y = y - lag + (1 - Math.min(1, n.s)) * 0.2; g.piece(k, x, Y, 0, s, s, s, 0, 0, (1 - n.s) * -0.7); if (FACE_AT[k]) g.face(k, 'calm', x + FACE_AT[k][0] * s, Y + FACE_AT[k][1] * s, (DEPTH[k] + 0.012) * s, s, s, 0, 0, 0, 1, 0); });
      for (const i of this.geo.cells) { const m = this.mist[i]; if (m && m.a > 0.01) { const [x, y] = at(i), Z = g.ground(x, y)[0], k = Math.min(1, m.a) * a, dr = Math.sin(this.now / 1400 + i) * 0.05; g.quad3(g.under, S.flat, x, y, -0.155 + Z, 0.94, 0.94, 0, 0.86, 0.91, 1, (m.n === 2 ? 0.62 : 0.36) * k); g.quad3(g.over, S.puff, x + dr, y - 0.24, 0.36, 1.25, 0.62, i, 0.95, 0.97, 1, (m.n === 2 ? 0.5 : 0.26) * k); if (m.n === 2) g.quad3(g.over, S.puff, x - dr, y + 0.22, 0.34, 1.15, 0.55, i + 2, 0.95, 0.97, 1, 0.4 * k); if (m.a > 1) g.glow(x, y, 0.2, 1.2, [1, 1, 1], (m.a - 1) * 0.6); } }
      if (this.cursor >= 0) { const [x, y] = at(this.cursor); g.glow(x, y, 0.5, 1.34, [1, 0.92, 0.5], 0.95, S.ring); }
      if (this.picked >= 0) { const [x, y] = at(this.picked), e = 1.42 + 0.06 * Math.sin(this.now / 190); g.glow(x, y, -0.1, 2, [1, 0.95, 0.7], 0.6); g.glow(x, y, 0.1, e, [1, 1, 0.85], 0.9, S.ring); }
      const chosen = this.picked >= 0 ? this.find(this.picked) : null; if (this.chosen !== chosen) { if (this.chosen) this.chosen.pick = false; if (chosen) { chosen.pick = true; chosen.sqv -= 2.6; } this.chosen = chosen; }
      const pt = this.pointAt; for (const p of this.pieces.values()) p.wob = null; if (pt) { const q = 0.5 + 0.5 * Math.sin((this.now - pt.t) / 210); for (const i of pt.cells) { const [x, y] = at(i); g.glow(x, y, -0.1, 2, [1, 0.94, 0.6], 0.3 + 0.4 * q); g.glow(x, y, 0.45, 1.3 + 0.12 * q, [1, 0.95, 0.7], 0.85, S.ring); } if (pt.cells.length > 1) { const [p, r] = pt.cells, dx = (r % W) - (p % W), dy = ((r / W) | 0) - ((p / W) | 0), v = this.cell * 0.13 * q, A = this.find(p), B = this.find(r); if (A) A.wob = [dx * v, dy * v]; if (B) B.wob = [-dx * v, -dy * v]; } }
      for (const p of this.pieces.values()) this._drawPiece(p);
      for (const b of this.greys.values()) { const x = b.x + 0.5 - W / 2, y = H / 2 - b.y - 0.5, s = b.s, z = 0.16 + (b.gone ? 0.8 : 0), bob = Math.sin(this.now / 800) * 0.03; g.quad3(g.under, S.dot, x, y - 0.3, -0.15, 2.1 * s, 1.5 * s, 0, 0.02, 0.02, 0.12, 0.6 * b.a); g.piece('grey', x, y + bob, z, s * b.sx * 0.98, s * b.sy, s, 0, 0.06 * Math.sin(this.now / 1300), -b.rot, b.gone ? 0.35 : 0, b.a * a, 0); g.face('grey', b.mood, x, y - 0.12 + bob, z + 0.62 * s, 2.2 * s, 2.2 * s, 0, 0, -b.rot, b.a, 0); if (!b.gone) { const k = b.hp / b.max; g.quad3(g.over, S.flat, x, y - 0.78, 0.6, 1.2, 0.2, 0, 0.05, 0.06, 0.2, 0.85 * a); if (k < 1) g.quad3(g.over, S.flat, x - 0.55 * k, y - 0.78, 0.62, 1.1 * (1 - k), 0.12, 0, 1, 0.62, 0.12, a); } }
      this.fx.draw(false); this.fx.draw(true);
      for (const f of this.fliers) { const k = clamp(f.age / f.life), t = k * k * (3 - 2 * k), s = 1 - t, u = this.cell, x = s * s * f.x0 + 2 * s * t * f.cx + t * t * f.x1, y = s * s * f.y0 + 2 * s * t * f.cy + t * t * f.y1, z = u * (0.95 - 0.42 * t) * (k < 0.12 ? 1 + k * 2 : 1.24 - 0.24 * k); if (f.el) f.el.style.transform = `translate(${x - 32}px,${y - 32}px) rotate(${f.rot * t}rad) scale(${z / 64})`; }
    }
  }
  const PAIRS3 = { crosswind: 'Crosswind', squall: 'Squall', supercell: 'Supercell', meteorShower: 'Meteor Shower', tailwind: 'Tailwind', stormChaser: 'Storm Chaser', jetStream: 'Jet Stream', monsoon: 'Monsoon', starfall: 'Starfall', doubleRainbow: 'Double Rainbow' };
  const LIGHT = { gust: [0.35, 0.95, 0.9], comet: [1, 0.62, 0.3], thunder: [0.55, 0.45, 1], prism: [1, 0.85, 0.95] };

  T3.Stage3 = Stage3; T3.SPEC_LIGHT = LIGHT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
