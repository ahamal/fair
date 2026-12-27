/* The board on screen. It keeps a picture of every piece and plays back the engine's
   timeline as movement, light and sound. It never decides anything about the rules. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const { TYPE, SPEC, KINDS, TIME } = FW;
  const R = Math.random;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

  /* All timings in one place, in milliseconds. */
  const T = { swap: 190, back: 240, swell: 60, burst: 170, clear: 180, merge: 190, gap: 420, tick: 46, land: 120, chain: 0.06, floor: 0.74, fly: 560 };
  /* Falling: starts at 6 tiles a second and gains 42 each second, up to 23. */
  const V0 = 6, ACC = 42, VMAX = 23, TC = (VMAX - V0) / ACC, DC = V0 * TC + 0.5 * ACC * TC * TC;
  const fell = (ms) => { const t = ms / 1000; return t <= 0 ? 0 : t < TC ? V0 * t + 0.5 * ACC * t * t : DC + VMAX * (t - TC); };
  const timeFor = (d) => 1000 * (d <= DC ? (-V0 + Math.sqrt(V0 * V0 + 2 * ACC * d)) / ACC : TC + (d - DC) / VMAX);

  const EASE = {
    swing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
    line: (t) => t, inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * t,
    back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, spring: (t) => 1 - Math.exp(-5.5 * t) * Math.cos(11 * t),
  };

  /* Game time. It can be slowed, hurried or held still without touching the effects. */
  class Clock {
    constructor() { this.t = 0; this.speed = 1; this.hold = 0; this.jobs = []; this.tweens = []; this.n = 0; }
    at(t, run) { this.jobs.push({ t, run, n: this.n++ }); this.dirty = true; }
    after(ms, run) { this.at(this.t + ms, run); }
    wait(ms) { return new Promise((r) => { this.at(this.t + Math.max(0, ms), r); this.jobs[this.jobs.length - 1].wake = true; }); }
    tween(o, to, ms, ease = 'out', delay = 0, done) { const w = { o, to, ms: Math.max(1, ms), ease: EASE[ease] || ease, t0: this.t + delay, from: null, done }; for (const old of this.tweens) if (old.o === o && old.from) for (const k in to) delete old.to[k]; this.tweens.push(w); return w; }
    clear() { this.jobs.length = 0; this.tweens.length = 0; this.hold = 0; this.speed = 1; }
    update(dt) {
      if (this.hold > 0) { this.hold -= dt; return 0; }
      const step = dt * this.speed; this.t += step;
      if (this.jobs.length) { if (this.dirty) { this.jobs.sort((a, b) => a.t - b.t || a.n - b.n); this.dirty = false; } let guard = 0; while (this.jobs.length && this.jobs[0].t <= this.t && guard++ < 4000) { const job = this.jobs.shift(); try { job.run(); } catch (e) { /* a broken effect must never stop the game */ this.failed = (this.failed || 0) + 1; console.error(e); } if (this.dirty) { this.jobs.sort((a, b) => a.t - b.t || a.n - b.n); this.dirty = false; } } }
      for (let i = this.tweens.length - 1; i >= 0; i--) {
        const w = this.tweens[i]; if (!w || this.t < w.t0) continue; if (!w.from) { w.from = {}; for (const k in w.to) w.from[k] = w.o[k]; }
        const k = clamp((this.t - w.t0) / w.ms), e = w.ease(k); for (const q in w.to) w.o[q] = w.from[q] + (w.to[q] - w.from[q]) * e;
        if (k >= 1) { this.tweens.splice(i, 1); if (w.done) w.done(); }
      }
      return step;
    }
  }

  const SPEC_LIGHT = { [SPEC.GUST_H]: [0.45, 0.95, 0.9], [SPEC.GUST_V]: [0.45, 0.95, 0.9], [SPEC.COMET]: [1, 0.72, 0.4], [SPEC.THUNDER]: [0.62, 0.52, 1], [SPEC.PRISM]: [1, 0.9, 0.95] };
  const PAIRS = { crosswind: 'Crosswind', squall: 'Squall', supercell: 'Supercell', meteorShower: 'Meteor Shower', tailwind: 'Tailwind', stormChaser: 'Storm Chaser', jetStream: 'Jet Stream', monsoon: 'Monsoon', starfall: 'Starfall', doubleRainbow: 'Double Rainbow' };
  const GOAL_ICON = { mist: 'mist2', gloom: 'gloom1', frost: 'frost1', smog: 'smog', seed: 'seed', grey: 'grey-joy' };
  const WORDS = { 3: 'Bright!', 5: 'Radiant!', 7: 'Dazzling!', 9: 'Glorious!' };

  class Stage {
    constructor(gfx, fx, sound) {
      this.g = gfx; this.fx = fx; this.s = sound; this.clock = new Clock();
      this.pieces = new Map(); this.greys = new Map(); this.movers = []; this.fliers = []; this.mist = []; this.next = [];
      this.hooks = { goal() {}, score() {}, meter() {}, moves() {}, word() {}, target() { return [0, 0]; }, flier() { return null; } };
      this.shakeOn = true; this.flashOn = true; this.trauma = 0; this.lastFlash = -9999; this.now = 0; this.busy = false; this.show = 0; this.debug = false;
      this.picked = -1; this.cursor = -1; this.pointAt = null; this.pose = { x: 0, y: 0, r: 0, sx: 1, sy: 1 };
    }

    /* ---- Where things are ---- */

    layout(rect) {
      const { W, H } = this.geo; this.rect = rect;
      const u = Math.floor(Math.min(rect.w / (W + 0.34), rect.h / (H + 1.3), 86)); this.cell = u; this.fx.cell = u;
      this.ox = Math.round(rect.x + (rect.w - W * u) / 2); this.oy = Math.round(rect.y + (rect.h - (H + 1.1) * u) / 2 + u * 0.98); this._paint();
    }
    at(i) { const { W } = this.geo; return [this.ox + ((i % W) + 0.5) * this.cell, this.oy + (((i / W) | 0) + 0.5) * this.cell]; }
    pan(x) { return clamp((x / this.g.w - 0.5) * 1.1, -0.6, 0.6); }
    cellAt(x, y) { const { W, H, real } = this.geo, c = Math.floor((x - this.ox) / this.cell), r = Math.floor((y - this.oy) / this.cell); return c < 0 || r < 0 || c >= W || r >= H || !real[r * W + c] ? -1 : r * W + c; }

    /* The board's own background, painted once for each level and size. */
    _paint() {
      const { W, H, real, bottom, exits } = this.geo, d = this.g.dpr, u = this.cell * d, pad = u * 0.42, cv = document.createElement('canvas'), seeds = !!this.level.seeds;
      cv.width = Math.ceil(W * u + pad * 2); cv.height = Math.ceil(H * u + pad * 2 + (seeds ? u * 0.3 : 0)); const c = cv.getContext('2d');
      const shape = (grow, rad) => { const p = new Path2D(); for (let i = 0; i < W * H; i++) if (real[i]) { const x = pad + (i % W) * u, y = pad + ((i / W) | 0) * u; p.roundRect(x - grow, y - grow, u + grow * 2, u + grow * 2, rad); if (i % W < W - 1 && real[i + 1]) p.rect(x + u / 2, y - grow, u, u + grow * 2); if (i + W < W * H && real[i + W]) p.rect(x - grow, y + u / 2, u + grow * 2, u); } return p; };
      const soil = () => { for (let k = 0; k < W; k++) if (exits[k]) { const x = pad + (k + 0.5) * u, y = pad + (((bottom[k] / W) | 0) + 1) * u + u * 0.12; c.fillStyle = '#6d4a35'; c.beginPath(); c.ellipse(x, y + u * 0.06, u * 0.44, u * 0.14, 0, 0, 7); c.fill(); c.fillStyle = '#8a6144'; c.beginPath(); c.ellipse(x, y + u * 0.02, u * 0.38, u * 0.09, 0, 0, 7); c.fill(); c.strokeStyle = '#69c95b'; c.lineWidth = u * 0.05; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * u * 0.05, y - u * 0.1, x + s * u * 0.15, y - u * 0.11); c.stroke(); } } };
      c.save(); c.shadowColor = 'rgba(8,12,44,.6)'; c.shadowBlur = u * 0.26; c.shadowOffsetY = u * 0.08; c.fillStyle = '#93a6ee'; c.fill(shape(u * 0.155, u * 0.34)); c.restore();
      c.fillStyle = '#19225c'; c.fill(shape(u * 0.095, u * 0.29));
      for (let i = 0; i < W * H; i++) if (real[i]) { const x = pad + (i % W) * u, y = pad + ((i / W) | 0) * u, odd = ((i % W) + ((i / W) | 0)) % 2, windy = this.geo.lanes.some((l) => l.row === ((i / W) | 0)); const g = c.createLinearGradient(0, y, 0, y + u); g.addColorStop(0, windy ? '#4b9cc0' : odd ? '#46569f' : '#3e4d95'); g.addColorStop(1, windy ? '#3a82ab' : odd ? '#3a4990' : '#334186'); c.fillStyle = g; c.beginPath(); c.roundRect(x + u * 0.022, y + u * 0.022, u * 0.956, u * 0.956, u * 0.2); c.fill(); }
      for (const l of this.geo.lanes) { const y = pad + (l.row + 0.5) * u, arrow = (x, s, ink) => { c.strokeStyle = ink; c.lineWidth = s * 0.42; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - l.dir * s * 0.5, y - s); c.lineTo(x + l.dir * s * 0.5, y); c.lineTo(x - l.dir * s * 0.5, y + s); c.stroke(); }; const cs = l.cells.map((i) => i % W), a = Math.min(...cs), b = Math.max(...cs); for (let k = a; k < b; k++) arrow(pad + (k + 1) * u, u * 0.13, '#e9fbff'); for (const x of [pad + a * u - u * 0.13, pad + (b + 1) * u + u * 0.13]) { c.fillStyle = '#93a6ee'; c.beginPath(); c.roundRect(x - u * 0.22, y - u * 0.36, u * 0.44, u * 0.72, u * 0.2); c.fill(); arrow(x, u * 0.17, '#17305f'); } }
      if (seeds) soil();
      this.pad = pad / d; this.boardW = cv.width / d; this.boardH = cv.height / d; this.g.setBoard(cv);
    }

    /* ---- Loading a level ---- */

    load(game, level, rect, enter = true) {
      this.clock.clear(); this.fx.clear(); this.pieces.clear(); this.greys.clear(); this.movers = []; for (const f of this.fliers) if (f.el) f.el.remove(); this.fliers = [];
      this.game = game; this.level = level; this.geo = game.geo; this.busy = false; this.picked = -1; this.pointAt = null; this.trauma = 0; this.joy = false;
      this.layout(rect); const { W, H } = this.geo;
      this.mist = Array.from(game.mist, (m) => ({ n: m, a: m ? 1 : 0 }));
      for (const i of this.geo.cells) this._add(i);
      this.next = game.next.map((n) => ({ n, s: 0 }));
      this.show = enter ? 0 : 1;
      if (enter) {
        this.clock.tween(this, { show: 1 }, 380, 'out');
        for (const p of [...this.pieces.values(), ...this.greys.values()]) { const r = p.y, c = p.x; p.s = 0; p.y = r - 0.7; this.clock.tween(p, { s: 1, y: r }, 420, 'back', 120 + (H - r) * 22 + Math.abs(c - W / 2) * 26); }
        this.next.forEach((n, c) => this.clock.tween(n, { s: 1 }, 260, 'back', 620 + c * 30));
      } else this.next.forEach((n) => { n.s = 1; });
    }
    _add(i) {
      const q = this.game.cell(i), { W } = this.geo; if (q.type === TYPE.EMPTY) return null;
      if (q.type === TYPE.GREY) { const e = this.game.greys[q.hp]; if (!this.greys.has(e.id)) { const c = e.cells[0]; this.greys.set(e.id, { id: e.id, cells: e.cells, x: (c % W) + 0.5, y: ((c / W) | 0) + 0.5, s: 1, sx: 1, sy: 1, hp: e.hp, max: e.max, a: 1, rot: 0, mood: this._greyMood(e.hp / e.max) }); } return null; }
      return this._piece(q.id, q.type, q.kind, q.spec, i % W, (i / W) | 0, q.frost, q.hp);
    }
    _piece(id, type, kind, spec, x, y, frost = 0, hp = 0) { const p = { id, type, kind, spec, x, y, s: 1, sx: 1, sy: 1, rot: 0, a: 1, lift: 0, white: 0, frost, hp, mood: 'calm', moodT: 0, sq: 0, sqv: 0, tl: 0, tlv: 0, ox: 0, oy: 0, oxv: 0, oyv: 0, arc: 0, seed: R() * 99, act: this.now + 1500 + R() * 26000, blink: this.now + 1200 + R() * 7000, dx: 0, dy: 0 }; this.pieces.set(id, p); return p; }
    _greyMood(k) { return k <= 0 ? 'joy' : k < 0.45 ? 'worry' : 'grump'; }

    /* Make sure the picture matches the game exactly once everything has settled. */
    check() {
      const { W, cells } = this.geo, g = this.game, seen = new Set(); let bad = 0;
      for (const i of cells) {
        const q = g.cell(i); if (q.type === TYPE.EMPTY || q.type === TYPE.GREY) continue; seen.add(q.id); let p = this.pieces.get(q.id);
        if (!p) { p = this._add(i); bad++; } else if (Math.abs(p.x - (i % W)) > 0.01 || Math.abs(p.y - ((i / W) | 0)) > 0.01 || p.kind !== q.kind || p.spec !== q.spec || p.type !== q.type || p.frost !== q.frost) bad++;
        p.x = i % W; p.y = (i / W) | 0; p.s = p.sx = p.sy = p.a = 1; p.rot = p.lift = p.white = p.dx = p.dy = 0; p.kind = q.kind; p.spec = q.spec; p.type = q.type; p.frost = q.frost; p.hp = q.hp;
      }
      for (const [id, p] of this.pieces) if (!seen.has(id) && !p.ghost) { this.pieces.delete(id); bad++; }
      cells.forEach((i) => { const m = this.mist[i]; if (m.n !== g.mist[i]) { m.n = g.mist[i]; bad++; } m.a = m.n ? 1 : 0; });
      this.next.forEach((n, c) => { if (n.n !== g.next[c]) { n.n = g.next[c]; } n.s = 1; });
      if (bad) { this.faults = (this.faults || 0) + bad; if (this.debug) console.warn('Board picture was corrected in', bad, 'places'); }
      return bad;
    }

    /* ---- Soft bodies ----
       Every piece has three small springs: squash, tilt and a sideways nudge. They only
       change how a piece is drawn, never where it is, so they can overlap with anything. */
    _springs(dt) {
      const n = Math.max(1, Math.ceil(dt / 9)), h = Math.min(dt, 60) / 1000 / n;
      for (const p of this.pieces.values()) {
        if (p.liftTo !== undefined) { p.lift += (p.liftTo - p.lift) * (1 - Math.exp(-dt / 42)); if (Math.abs(p.liftTo - p.lift) < 0.01) { p.lift = p.liftTo; if (!p.liftTo) { p.liftTo = undefined; p.top = false; } } }
        if (!p.sq && !p.sqv && !p.tl && !p.tlv && !p.ox && !p.oy && !p.oxv && !p.oyv) continue;
        for (let i = 0; i < n; i++) { p.sqv += (-430 * p.sq - 15 * p.sqv) * h; p.sq += p.sqv * h; p.tlv += (-270 * p.tl - 11 * p.tlv) * h; p.tl += p.tlv * h; p.oxv += (-400 * p.ox - 21 * p.oxv) * h; p.ox += p.oxv * h; p.oyv += (-400 * p.oy - 21 * p.oyv) * h; p.oy += p.oyv * h; }
        if (Math.abs(p.sq) + Math.abs(p.tl) < 0.002 && Math.abs(p.ox) + Math.abs(p.oy) < 0.08 && Math.abs(p.sqv) + Math.abs(p.tlv) < 0.06 && Math.abs(p.oxv) + Math.abs(p.oyv) < 2) p.sq = p.sqv = p.tl = p.tlv = p.ox = p.oy = p.oxv = p.oyv = 0;
      }
    }
    /* A landing presses on the pieces underneath, each a little less than the last. */
    _press(p, hard) { for (const q of this.pieces.values()) { if (q === p || q.ghost || Math.round(q.x) !== Math.round(p.x)) continue; const d = q.y - p.y; if (d > 0.5 && d < 3.5) q.sqv += (2.1 * hard) / d; } }
    /* A sprite that goes away gives its neighbours a gentle shove. */
    _shove(x, y, power) { const v = this.cell * power; for (const q of this.pieces.values()) { if (q.ghost || q.frost) continue; const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy); if (d < 0.4 || d > 1.6) continue; q.oxv += (dx / d / d) * v; q.oyv += (dy / d / d) * v; q.tlv += (dx / d) * 0.5; } }
    /* Picking up, dragging and letting go. The neighbour makes room as you drag. */
    hold(p) { p.liftTo = 0.85; p.top = true; p.sqv += 2.6; }
    drag(p, i, dx, dy) { p.dx = dx; p.dy = dy; p.tl += (dx / this.cell) * 0.02; const { W, real } = this.geo, flat = Math.abs(dx) > Math.abs(dy), m = flat ? dx : dy, j = Math.abs(m) < 2 ? -1 : i + (flat ? Math.sign(dx) : Math.sign(dy) * W), ok = j >= 0 && real[j] && (!flat || ((j / W) | 0) === ((i / W) | 0)), q = ok ? this.find(j) : null; if (this.near && this.near !== q) this._free(this.near); this.near = q; if (q && !q.frost && this.game._loose(j)) { q.ndx = -dx * 0.42; q.ndy = -dy * 0.42; } }
    _free(q) { q.ox += q.ndx || 0; q.oy += q.ndy || 0; q.ndx = q.ndy = 0; }
    drop(p) { p.liftTo = 0; p.ox += p.dx; p.oy += p.dy; p.dx = p.dy = 0; p.sqv -= 1.6; if (this.near) this._free(this.near); this.near = null; }

    /* What a piece does while nothing happens: it breathes, sways in its own way, and
       now and then one hops, wiggles or looks about. */
    _idle(p, u) {
      const o = this.pose; o.x = o.y = o.r = 0; o.sx = o.sy = 1; if (this.fx.amount < 1 || p.ghost) return o; const t = this.now / 1000, s = p.seed;
      if (p.frost) { if ((t + s) % 9 < 0.35) o.r = 0.018 * Math.sin(t * 70); return o; }
      const b = Math.sin(t * 2.1 - p.x * 0.5 - p.y * 0.36); o.sy += 0.02 * b; o.sx -= 0.012 * b;
      if (p.type === TYPE.SPECIAL) { if (p.spec === SPEC.COMET) { o.r = 0.09 * Math.sin(t * 2.3 + s); o.y = -0.02 * u * Math.sin(t * 3.1 + s); } else if (p.spec === SPEC.THUNDER) { const q = (t * 0.7 + s) % 3; if (q < 0.4) o.x = 0.02 * u * Math.sin(q * 62); } else if (p.spec === SPEC.PRISM) { o.r = 0.12 * Math.sin(t * 1.3 + s); o.sx += 0.025 * Math.sin(t * 2.6 + s); o.sy += 0.025 * Math.sin(t * 2.6 + s); } else { const w = 0.045 * Math.sin(t * 4.2 + s); o.sx += w; o.sy -= w * 0.6; } return o; }
      if (p.type !== TYPE.SPRITE) { if (p.type === TYPE.SMOG) o.x = 0.02 * u * Math.sin(t * 1.4 + s); return o; }
      switch (KINDS[p.kind]) { case 'leaf': o.r = 0.055 * Math.sin(t * 1.25 + s) + 0.02 * Math.sin(t * 3.1 + s); break; case 'kite': o.r = 0.05 * Math.sin(t * 1.6 + s); o.y = 0.014 * u * Math.sin(t * 2.2 + s); break; case 'moon': o.r = 0.05 * Math.sin(t * 0.95 + s); break; case 'cloud': o.x = 0.018 * u * Math.sin(t * 0.9 + s); o.y = 0.013 * u * Math.sin(t * 1.4 + s); break; case 'sun': o.r = 0.045 * Math.sin(t * 0.8 + s); break; default: o.sx += 0.014 * Math.sin(t * 3.4 + s); o.sy -= 0.014 * Math.sin(t * 3.4 + s); }
      if (this.now > p.act) { const k = (this.now - p.act) / 820; if (k >= 1 || this.busy) p.act = this.now + 12000 + R() * 26000; else { const kind = (s | 0) % 3; if (kind === 0) { const j = k < 0.18 ? -0.5 * Math.sin((k / 0.18) * Math.PI) : k < 0.66 ? Math.sin(((k - 0.18) / 0.48) * Math.PI) : -0.42 * Math.sin(((k - 0.66) / 0.34) * Math.PI); o.y -= Math.max(0, j) * u * 0.15; o.sy += 0.13 * j; o.sx -= 0.09 * j; } else if (kind === 1) o.r += 0.2 * Math.sin(k * Math.PI * 5) * Math.sin(k * Math.PI); else { const j = Math.sin(k * Math.PI * 2) * Math.sin(k * Math.PI); o.x += j * u * 0.055; o.r += j * 0.12; } if (k > 0.1 && k < 0.7 && p.moodT < this.now) this._feel(p, 'joy', 200); } }
      return o;
    }

    /* ---- Feelings ---- */

    jolt(x) { if (this.shakeOn) this.trauma = Math.min(1, this.trauma + x); }
    freeze(ms) { if (this.fx.amount === 1) this.clock.hold = Math.max(this.clock.hold, ms); }
    /* The whole sky may brighten at most once a second. */
    pulse(amount, x) { if (!this.flashOn || this.now - this.lastFlash < 1050) return; this.lastFlash = this.now; this.flashPeak = amount * (this.fx.amount === 1 ? 1 : 0.45); this.g.flashX = clamp(x / this.g.w); }

    /* ---- Playing back a turn ---- */

    async play(res) {
      this.busy = true; this.pointAt = null; this.skipping = false; this.fx.soft = this.game.ending ? 3 : 0; // finales set off many specials, so each one is gentler
       const token = (this.token = {}); let steps = 0;
      for (let n = 0; n < res.phases.length; n++) {
        const p = res.phases[n]; if (this.token !== token) return false; if (this.skipping) break;
        if (p.type === 'swap') await this._swap(p);
        else if (p.type === 'clear') { if (!p.seeds) steps = Math.max(steps, p.step); await this._clear(p); } else if (p.type === 'fall') await this._fall(p, res.phases[n + 1]);
        else if (p.type === 'lanes') await this._lanes(p);
        else if (p.type === 'spread') await this._spread(p);
        else if (p.type === 'shuffle') await this._shuffle(p);
        else if (p.type === 'burst') await this._burst(p);
        else if (p.type === 'gold') await this._gold(p);
      }
      if (this.token !== token) return false;
      if (this.skipping) this._jump(); this.s.settle(steps); this.check(); this.busy = false; return true;
    }

    /* For players in a hurry: drop what is left of the show and go to the settled board. */
    skip() { if (!this.busy || this.skipping) return; this.skipping = true; const c = this.clock; c.hold = 0; c.speed = 1; const jobs = c.jobs; c.jobs = []; c.tweens = []; this.movers = []; for (const j of jobs) if (j.wake) j.run(); }
    _jump() { for (const f of this.fliers) if (f.el) f.el.remove(); this.fliers = []; this.gusts = []; const old = new Set(this.pieces.keys()); for (const p of this.pieces.values()) { p.ghost = p.top = p.happy = false; p.fresh = undefined; } for (const [id, b] of this.greys) { const e = this.game.greys.find((q) => q.id === id); if (!e || e.hp <= 0) this.greys.delete(id); else { b.hp = e.hp; b.mood = this._greyMood(e.hp / e.max); b.s = b.sx = b.sy = b.a = 1; b.rot = 0; } } const f = this.faults; this.check(); this.faults = f; for (const [id, p] of this.pieces) if (!old.has(id)) { p.s = 0.55; this.clock.tween(p, { s: 1 }, 220, 'back', (this.geo.H - p.y) * 9); } }

    find(i) { const { W } = this.geo, x = i % W, y = (i / W) | 0; for (const p of this.pieces.values()) if (!p.ghost && Math.round(p.x) === x && Math.round(p.y) === y) return p; return null; }

    async _swap({ a, b }) {
      const p = this.find(a), q = this.find(b), { W } = this.geo; this.s.swap(); if (!p || !q) return;
      p.liftTo = undefined; p.lift = Math.max(p.lift, 0.55); p.top = true; const c = this.clock, ax = a % W, ay = (a / W) | 0, bx = b % W, by = (b / W) | 0; p.dx = p.dy = 0;
      const mx = bx - ax, my = by - ay, soft = this.fx.amount === 1; if (this.near) this._free(this.near); this.near = null;
      // One goes over and the other under, leaning into the turn, and both give a little on arrival.
      if (soft) { p.tlv += (mx || 0.5) * 3.4; q.tlv -= (mx || 0.5) * 2.6; p.bend = [-my * 0.13, -Math.abs(mx) * 0.17]; q.bend = [my * 0.1, Math.abs(mx) * 0.1]; for (const o of [p, q]) { o.arc = 0; c.tween(o, { arc: 1 }, T.swap, 'line', 0, () => { o.arc = 0; }); } }
      c.tween(p, { x: bx, y: by }, T.swap, 'swing'); c.tween(p, { lift: 0 }, T.swap, 'in', 40); c.tween(q, { x: ax, y: ay }, T.swap, 'swing'); c.tween(q, { s: 0.88 }, T.swap / 2, 'inOut', 0, () => c.tween(q, { s: 1 }, T.swap / 2, 'out')); await c.wait(T.swap + 6); p.top = false; if (soft) { p.sqv += my ? 2.4 : -1.9; q.sqv += my ? 1.8 : -1.5; p.tlv -= mx * 1.6; q.tlv += mx * 1.3; }
    }
    /* A swap that matches nothing: part of the way there and back. */
    async refuse(a, b) {
      const p = this.find(a), q = this.find(b), { W } = this.geo, c = this.clock; if (!p || !q) return; this.busy = true; this.s.nope(); p.top = true; const dx = (b % W) - (a % W), dy = ((b / W) | 0) - ((a / W) | 0), h = T.back / 2;
      c.tween(p, { x: (a % W) + dx * 0.44, y: ((a / W) | 0) + dy * 0.44 }, h, 'out', 0, () => c.tween(p, { x: a % W, y: (a / W) | 0 }, h, 'back')); c.tween(q, { x: q.x - dx * 0.22, y: q.y - dy * 0.22 }, h, 'out', 0, () => c.tween(q, { x: b % W, y: (b / W) | 0 }, h, 'back')); p.liftTo = 0; if (this.near) this._free(this.near); this.near = null; c.after(h, () => { p.tlv += 6.5; q.tlv -= 3; q.sqv += 1.6; }); this._feel(p, 'oh', 500); await c.wait(T.back + 10); p.top = false; this.busy = false;
    }
    _feel(p, mood, ms) { p.mood = mood; p.moodT = this.now + ms; }

    /* ---- Clearing ---- */

    /* How long a crowded moment takes, compared with normal. The 3D view changes this. */
    pace() { return 1; }
    async _clear(p) {
      // Steps of a chain keep a minimum distance. Closer together, the board would flicker.
      const early = p.step > 1 && !p.seeds ? T.gap - (this.clock.t - this.lastClear) : 0; if (early > 0) await this.clock.wait(early); if (!p.seeds) this.lastClear = this.clock.t; if (this.skipping) return;
      const c = this.clock, k = Math.max(T.floor, 1 - T.chain * (Math.max(1, p.step) - 1)) * this.pace(p), t0 = c.t, ev = p.ev.map((e, i) => [e, i]).sort((x, y) => x[0].t - y[0].t || x[1] - y[1]);
      this.gusts = []; if (p.ev.some((e) => e.e === 'prism' && e.turnInto)) this.fx.soft = 3; let big = false, sum = 0, sx = 0, sy = 0, n = 0; const groups = p.ev.filter((e) => e.e === 'match');
      for (const [e] of ev) {
        c.at(t0 + e.t * k, () => this._event(e, k, p)); if (/^(gust|thunder|comet|prism|combo|wave)$/.test(e.e)) big = true;
        if (e.e === 'pop' && e.by !== 'match' && e.by !== 'merge') { sum += e.pts; const [x, y] = this.at(e.cell); sx += x; sy += y; n++; }
      }
      for (const g of groups) { let pts = 0; for (const e of p.ev) if (e.e === 'pop' && (e.by === 'match' || e.by === 'merge') && g.cells.includes(e.cell)) pts += e.pts; if (pts) { const [x, y] = this.at(g.at), ink = FW.TINT[KINDS[g.kind]]; c.at(t0 + 70, () => this.fx.number(String(pts), x, y - this.cell * 0.2, this.cell * (0.42 + Math.min(p.step, 8) * 0.03), ink.map((v) => 0.55 + v * 0.45))); } }
      if (n) c.at(t0 + p.dur * k + 40, () => this.fx.number(String(sum), sx / n, sy / n, this.cell * Math.min(1.15, 0.6 + n * 0.016), [1, 0.95, 0.7]));
      c.at(t0 + 60, () => { this.hooks.score(p.score); this.hooks.meter(p.meter); });
      const merged = groups.some((g) => g.make), tail = p.seeds ? 340 : big ? p.dur * k + (p.ev.some((e) => e.e === 'prism' || e.e === 'wave') ? 560 : 120) : Math.max(merged ? T.merge + 60 : T.clear, p.dur * k * 0.5 + T.clear * 0.6);
      await c.wait(tail);
    }

    _event(e, k, phase) {
      const fx = this.fx, c = this.clock, u = this.cell, s = this.s, at = e.cell !== undefined ? this.at(e.cell) : null, pan = at ? this.pan(at[0]) : 0;
      switch (e.e) {
        case 'match': {
          const [x] = this.at(e.at); s.match(e.kind, e.cells.length, e.step, this.pan(x)); const tint = FW.TINT[KINDS[e.kind]], soft = fx.dim(0.12);
          for (const i of e.cells) { const [a, b] = this.at(i), p = this.find(i); fx.show(280, (g, q) => g.put('glow', a, b, u * 1.9, u * 1.9, 0, tint[0], tint[1], tint[2], 0.5 * soft * (1 - q), true, 0.3)); if (p) { this._feel(p, 'joy', 900); if (!e.make) c.tween(p, { s: 1.13 }, T.swell, 'out'); } }
          if (e.step > 1) this.jolt(0.05); if (e.make) this.jolt(0.2); const w = WORDS[e.step]; if (w && !phase.said) { phase.said = true; this.hooks.word(w, 'chain'); s.word(e.step); } break;
        }
        case 'pop': this._pop(e, at, k); break;
        case 'make': {
          const { W } = this.geo, p = this._piece(e.id, TYPE.SPECIAL, -1, e.spec, e.cell % W, (e.cell / W) | 0); p.s = 0; p.top = true; c.tween(p, { s: 1 }, 260, 'back', 50, () => { p.top = false; }); p.white = 1; c.tween(p, { white: 0 }, 300, 'out', 120);
          const l = SPEC_LIGHT[e.spec]; c.after(60, () => { fx.ring(at[0], at[1], u * 2.7, l, 420, 0.85); fx.flash(at[0], at[1], u * 1.5, l, 260, 0.8); fx.twinkle(at[0], at[1], 6, u * 0.7, l); }); s.make(e.spec, pan); if (e.spec === SPEC.PRISM) this.pulse(0.25, at[0]); c.after(70, () => this.freeze(40)); break;
        }
        case 'fire': this.pieces.delete(e.id); break;
        case 'gust': {
          const { W, H } = this.geo, i = e.row * W + e.col, [x, y] = this.at(i), back = (e.flat ? e.col : e.row) * u, ahead = ((e.flat ? W - 1 - e.col : H - 1 - e.row)) * u; this.gusts.push(e); fx.gust(x, y, e.flat, back, ahead, TIME.gustStep * k, phase.ev.filter((q) => q.e === 'gust').length > 3 ? 0.62 : 1); s.gust(this.pan(x)); this.jolt(0.34); break;
        }
        case 'thunder': {
          const ms = TIME.thunderCharge * k, big = e.radius > 2 ? 1.7 : 1, cells = this.geo.cells.filter((i) => { const d = this.game._dist(i, e.cell); return d > 0 && d <= e.radius && (e.radius < 3 || d === e.radius || (d % 2 === 0 && R() < 0.5)); }).map((i) => this.at(i)); fx.charge(at[0], at[1], ms, big > 1 ? 1.35 : 1); s.charge(ms);
          c.after(ms, () => { fx.strike(at[0], at[1], cells, big); s.thunder(big, pan); this.g.wave(at[0], at[1], u * (big > 1 ? 8 : 4.4), u * (big > 1 ? 0.42 : 0.26), big > 1 ? 760 : 520); this.jolt(big > 1 ? 0.85 : 0.5); this.pulse(big > 1 ? 0.95 : 0.55, at[0]); this.freeze(big > 1 ? 100 : 55); }); break;
        }
        case 'comet': { const a = this.at(e.from), b = this.at(e.to), ms = (e.t1 - e.t) * k; fx.comet(a, b, ms, e.carry); if (!fx.soft) fx.puff(a[0], a[1], 3, [1, 0.9, 0.8], 0.4); s.comet(ms, this.pan(b[0])); break; }
        case 'land': fx.impact(at[0], at[1], e.carry ? 1.3 : 1); s.impact(pan); this.jolt(0.26); break;
        case 'prism': {
          const last = e.links.length ? e.links[e.links.length - 1].t - e.t : 200; fx.crystal(at[0], at[1], last * k + 240); s.prism(); this.jolt(0.2);
          e.links.forEach((l, i) => { const [x, y] = this.at(l.cell), when = (l.t - e.t) * k; c.after(Math.max(0, when - 150), () => fx.link(at[0], at[1], x, y, i, 150, Math.max(60, last * k - when + 60))); c.after(when, () => { s.link(i, this.pan(x)); const p = this.find(l.cell); if (p) { p.white = this.fx.dim(0.1); c.tween(p, { white: 0.2 * p.white }, 160); } const h = FW.hue(i / 9); fx.ring(x, y, u * 1.7, h, 300, 0.8); }); }); break;
        }
        case 'convert': this._convert(e, at); break;
        case 'combo': {
          const [ax, ay] = this.at(e.at), [bx, by] = this.at(e.from), pics = e.ids.map((id) => this.pieces.get(id)).filter(Boolean); e.ids.forEach((id) => this.pieces.delete(id)); const huge = /Rainbow|jet|mon|starfall/.test(e.name), mid = /squall|supercell/.test(e.name);
          fx.show(150, (g, q) => pics.forEach((p, i) => { const f = 1 - q, ang = q * 5 + i * Math.PI, r = u * 0.5 * f + 2, x = ax + (i ? (bx - ax) * f * 0.3 : 0) + Math.cos(ang) * r, y = ay + (i ? (by - ay) * f * 0.3 : 0) + Math.sin(ang) * r, z = u * (1 + 0.5 * q); g.put(this._name(p), x, y, z, z, ang * 0.4 + (p.spec === SPEC.GUST_V ? Math.PI / 2 : 0)); }), true);
          fx.flash(ax, ay, u * (huge ? 4.4 : 2.6), [1, 1, 1], 400, 0.5); fx.ring(ax, ay, u * (huge ? 7 : 4.5), [1, 1, 1], 520, 0.6); fx.twinkle(ax, ay, 14, u * 1.6); s.combo(huge ? 2 : 1); this.hooks.word(PAIRS[e.name] || '', 'pair'); this.jolt(huge ? 0.8 : mid ? 0.7 : 0.5); this.pulse(huge ? 0.9 : mid ? 0.8 : 0.5, ax); c.after(60, () => this.freeze(huge ? 110 : 80)); if (!/supercell/.test(e.name)) this.g.wave(ax, ay, u * (huge ? 9 : 5), u * 0.3, 640); break;
        }
        case 'wave': { const { W, H, cells } = this.geo, far = Math.max(...cells.map((i) => this.game._dist(i, e.cell))), ms = far * TIME.waveStep * k; fx.rainbow(this.ox + (W * u) / 2, this.oy + H * u * 0.98, W * u * 0.6, 1250); c.after(TIME.prismCharge * k, () => { fx.sweep(at[0], at[1], far * u * 0.86, ms); this.g.wave(at[0], at[1], far * u, u * 0.5, ms + 260); }); for (let i = 0; i < 11; i++) c.after(120 + i * 60, () => s.link(i, (i - 5) / 9)); break; }
        case 'mist': { const m = this.mist[e.cell]; m.n = e.left; if (!e.left) c.tween(m, { a: 0 }, 300); else { m.a = 1.4; c.tween(m, { a: 1 }, 260); } fx.puff(at[0], at[1], 2, [1, 1, 1], 0.42); s.mist(e.left, pan); break; }
        case 'gloom': {
          const p = this.pieces.get(e.id); s.gloom(e.left, pan); fx.puff(at[0], at[1], 3, [0.6, 0.64, 0.76], 0.6); this.jolt(0.04); if (!p) break;
          if (e.left) { p.hp = e.left; p.sx = 1.2; p.sy = 0.78; c.tween(p, { sx: 1, sy: 1 }, 320, 'spring'); p.white = 0.7; c.tween(p, { white: 0 }, 200); } else { p.ghost = true; p.happy = true; p.top = true; p.white = 1; c.tween(p, { white: 0 }, 260); c.tween(p, { s: 1.22 }, 200, 'back'); c.tween(p, { y: p.y - 1.5, a: 0 }, 820, 'in', 200, () => this.pieces.delete(e.id)); fx.twinkle(at[0], at[1], 4, u * 0.6); } break;
        }
        case 'frost': { const p = this.pieces.get(e.id); s.frost(e.left, pan); fx.shards(at[0], at[1], e.left ? 4 : 8); if (p) { p.frost = e.left; p.white = 0.6; c.tween(p, { white: 0 }, 220); if (!e.left) { this._feel(p, 'joy', 800); p.s = 1.18; c.tween(p, { s: 1 }, 260, 'back'); } } break; }
        case 'smog': { const p = this.pieces.get(e.id); s.smog(pan); fx.puff(at[0], at[1], 6, [0.52, 0.42, 0.48], 0.6); if (p) { p.ghost = true; c.tween(p, { s: 1.5, a: 0 }, 220, 'out', 0, () => this.pieces.delete(e.id)); } break; }
        case 'grey': {
          const b = this.greys.get(e.id); if (!b) break; const x = this.ox + (b.x + 0.5) * u, y = this.oy + (b.y + 0.5) * u; b.hp = e.left; s.grey(e.left / e.max, this.pan(x)); fx.puff(at[0], at[1], 3, [0.7, 0.74, 0.84], 0.55);
          if (e.left > 0) { b.mood = this._greyMood(e.left / e.max); b.sx = 1.12; b.sy = 0.88; b.rot = (R() - 0.5) * 0.16; c.tween(b, { sx: 1, sy: 1, rot: 0 }, 420, 'spring'); this.jolt(0.1); } else { b.mood = 'joy'; b.gone = true; c.tween(b, { s: 1.22 }, 320, 'back'); c.tween(b, { y: b.y - 3.4, a: 0 }, 1300, 'in', 420, () => this.greys.delete(e.id)); fx.flash(x, y, u * 4.4, [1, 0.96, 0.8], 520, 0.9); fx.ring(x, y, u * 6, [1, 0.95, 0.8], 620, 0.9); fx.twinkle(x, y, 26, u * 2); fx.petals(x, y, 24); this.g.wave(x, y, u * 6, u * 0.32, 680); this.pulse(0.7, x); this.jolt(0.4); this.hooks.word('Cheered up!', 'pair'); } break;
        }
        case 'seed': { const p = this.pieces.get(e.id); s.seed(pan); fx.petals(at[0], at[1] + u * 0.3, 16); fx.ring(at[0], at[1] + u * 0.2, u * 2.2, [1, 0.88, 0.5], 420, 0.7); if (p) { p.ghost = true; c.tween(p, { y: p.y + 0.55, s: 0.3, a: 0 }, 260, 'in', 0, () => this.pieces.delete(e.id)); } break; }
        case 'goal': { const g = this.game.goals[e.goal]; this._fly(e.goal, g.type === 'collect' ? KINDS[g.kind] + '-joy' : GOAL_ICON[g.type], at, e.left); break; }
        default:
      }
    }

    _pop(e, [x, y], k) {
      const p = this.pieces.get(e.id), c = this.clock, u = this.cell, kind = KINDS[e.kind], { W } = this.geo; if (!p) return; p.ghost = true; this._feel(p, 'joy', 2000); if (e.by !== 'gust') this._shove(p.x, p.y, e.by === 'match' ? 0.85 : this.fx.soft ? 0.4 : 1.25); const gone = () => this.pieces.delete(e.id);
      if (e.by === 'merge') { p.top = true; c.tween(p, { x: e.to % W, y: (e.to / W) | 0 }, T.merge * 0.8, 'in'); c.tween(p, { s: 0.45, white: 0.8 * this.fx.dim(0.05) }, T.merge * 0.8, 'in', 0, gone); this.fx.pop(kind, x, y, 0.5); } else if (e.by === 'gust') { const dir = this._blow(e.cell); c.tween(p, { x: p.x + dir[0] * 2.6, y: p.y + dir[1] * 2.6, rot: (R() - 0.5) * 7, a: 0, s: 0.7 }, 330, 'in', 0, gone); this.fx.pop(kind, x, y, 0.7, dir); } else if (e.by === 'match') { const wait = Math.max(0, T.swell - e.t * k); c.tween(p, { s: 0.2, a: 0 }, T.burst, 'in', wait, gone); c.after(wait + 20, () => this.fx.pop(kind, x, y, 1)); } else { p.white = this.fx.dim(0.14); c.tween(p, { s: 1.35, a: 0 }, 190, 'out', 0, gone); this.fx.pop(kind, x, y, 1.1); if (e.by === 'prism') this.fx.twinkle(x, y, 3, u * 0.5, [1, 1, 1]); }
    }
    /* Which way the nearest running gust is blowing at this tile. */
    _blow(i) { const { W } = this.geo, r = (i / W) | 0, c = i % W; let best = [R() < 0.5 ? -1 : 1, 0], d = 99; for (const g of this.gusts || []) { if (g.flat && g.row === r && Math.abs(c - g.col) < d) { d = Math.abs(c - g.col); best = [c < g.col ? -1 : c > g.col ? 1 : 0, 0]; } if (!g.flat && g.col === c && Math.abs(r - g.row) < d) { d = Math.abs(r - g.row); best = [0, r < g.row ? -1 : r > g.row ? 1 : 0]; } } return best; }

    _convert(e, [x, y]) {
      const { W } = this.geo, old = this.pieces.get(e.old), c = this.clock, u = this.cell; if (old) this.pieces.delete(e.old); const p = this._piece(e.id, TYPE.SPECIAL, -1, e.spec, e.cell % W, (e.cell / W) | 0), l = SPEC_LIGHT[e.spec]; p.s = 0.4; p.white = this.fx.dim(0.1); c.tween(p, { s: 1 }, 280, 'back'); c.tween(p, { white: 0 }, 320); this.fx.ring(x, y, u * 2.2, l, 360, 0.6); this.fx.flash(x, y, u * 1.4, l, 260, 0.45); this.fx.twinkle(x, y, 4, u * 0.6, l); if (e.move !== undefined) this.hooks.moves(e.move);
    }

    /* A cleared goal piece flies up to the counter. */
    _fly(goal, name, [x, y], left) {
      const [tx, ty] = this.hooks.target(goal); if (this.fliers.length > 22 || !tx) { this.hooks.goal(goal, left); return; }
      const side = R() < 0.5 ? -1 : 1, d = Math.hypot(tx - x, ty - y); this.fliers.push({ goal, name, left, el: this.hooks.flier(name), x0: x, y0: y, x1: tx, y1: ty, cx: (x + tx) / 2 + side * (40 + R() * d * 0.28), cy: Math.max(y, ty) - d * 0.12 + 40 * R(), age: -R() * 60, life: T.fly + R() * 160, rot: (R() - 0.5) * 1.4 });
    }

    /* ---- Falling ---- */

    async _fall(p, after) {
      const { W, top, H } = this.geo, c = this.clock, t0 = c.t, order = {}; let end = 0; const moves = [];
      // A big refill falls like rain, each column in its own time. Level rows racing past
      // together would flicker like a striped pattern.
      const many = p.drawn.length > 24, rain = Array.from({ length: W }, (_, n) => (many ? ((n * 5) % 8) * 38 + R() * 16 : 0));
      for (const tr of p.trips) {
        const col = tr.born ? -1 - tr.path[0] : tr.path[0] % W; let piece, pts, delay;
        if (tr.born) { const j = (order[col] = (order[col] === undefined ? -1 : order[col]) + 1), y0 = ((top[col] / W) | 0) - 1; pts = [[col, y0 - j], ...(j ? [[col, y0]] : []), ...tr.path.slice(1).map((i) => [i % W, (i / W) | 0])]; delay = Math.max(0, tr.start - j) * T.tick + 14; piece = this._piece(tr.id, tr.type, tr.kind, 0, col, y0 - j); piece.fresh = y0; piece.s = 0.6; if (j) piece.a = 0; } else { piece = this.pieces.get(tr.id); if (!piece) continue; pts = tr.path.map((i) => [i % W, (i / W) | 0]); delay = tr.start * T.tick + (H - pts[0][1]) * 3; }
        delay += rain[col]; const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.max(Math.abs(pts[i][1] - pts[i - 1][1]), Math.abs(pts[i][0] - pts[i - 1][0]) * 0.9)); const total = len[len.length - 1], ms = delay + timeFor(total); if (ms > end) end = ms; moves.push({ piece, pts, len, total, t0: t0 + delay, tall: total }); if (piece.type === TYPE.SPRITE && total > 1.4) this._feel(piece, 'oh', ms);
      }
      this.movers.push(...moves);
      // The forecast moves on: each used sprite is replaced a moment later.
      p.drawn.forEach((col) => { const n = this.next[col]; n.s = 0; }); p.next.forEach((n, col) => { const v = this.next[col]; if (p.drawn.includes(col)) c.after(120, () => { v.n = n; c.tween(v, { s: 1 }, 240, 'back'); }); });
      if (after && after.type === 'clear' && !after.seeds) { const wait = this.s.untilGrid ? this.s.untilGrid(end / 1000) * 1000 : 0; if (wait > 0 && wait < 95) end += wait; }
      await c.wait(end + (after && after.type === 'clear' ? 0 : 46));
    }
    _run() {
      for (let i = this.movers.length - 1; i >= 0; i--) {
        const m = this.movers[i], p = m.piece, t = this.clock.t - m.t0; if (t <= 0) continue; const d = Math.min(fell(t), m.total); let k = 1; while (k < m.len.length - 1 && m.len[k] < d) k++; const a = m.pts[k - 1], b = m.pts[k] || a, f = m.len[k] > m.len[k - 1] ? (d - m.len[k - 1]) / (m.len[k] - m.len[k - 1]) : 1; p.x = a[0] + (b[0] - a[0]) * f; p.y = a[1] + (b[1] - a[1]) * f;
        if (p.fresh !== undefined) { const q = clamp(p.y - p.fresh); p.s = 0.6 + 0.4 * q; p.a = clamp((p.y - p.fresh + 0.55) / 0.5); }
        const speed = Math.min(1, t / 260); p.sy = 1 + 0.12 * speed; p.sx = 1 - 0.075 * speed;
        if (d >= m.total) { this.movers.splice(i, 1); p.fresh = undefined; p.s = 1; p.a = 1; const hard = clamp(m.tall / 5, 0.25, 1); p.sy = p.sx = 1; p.sq = -0.1 * speed; p.sqv = 5.2 * hard + 1; p.tlv += (R() - 0.5) * 2.2 * hard; this._press(p, hard); this.s.land(this.pan(this.ox + p.x * this.cell), m.tall); }
      }
    }

    /* ---- Weather between moves ---- */

    async _lanes(p) {
      const { W } = this.geo, c = this.clock, ms = 260; this.s.gust(0, 0.35);
      for (const l of p.shifts) { const y = this.oy + (l.row + 0.5) * this.cell, x0 = this.ox + (l.dir > 0 ? 0 : W) * this.cell; for (let i = 0; i < 3; i++) { const off = (i - 1) * this.cell * 0.24, lag = i * 40; this.fx.show(ms + 260 + lag, (g, q, age) => { const h = ((age - lag) / ms) * W * this.cell, pts = []; for (let n = 0; n <= 10; n++) { const d = h - this.cell * 2.6 * (1 - n / 10); if (d < 0 || d > W * this.cell) continue; pts.push([x0 + l.dir * d, y + off + Math.sin(d / 26 + i) * 4, this.cell * 0.12, 0.8, 1, 1, 0.5 * Math.sin((n / 10) * Math.PI)]); } g.ribbon('soft', pts, true, 0.5); }); } l.ids.forEach((id, n) => { const q = this.pieces.get(id), to = l.cells[n] % W; if (!q) return; if (Math.abs(q.x - to) > 1.5) { c.tween(q, { x: q.x + l.dir * 0.9, a: 0, s: 0.7 }, ms * 0.45, 'in', 0, () => { q.x = to - l.dir * 0.9; c.tween(q, { x: to, a: 1, s: 1 }, ms * 0.5, 'out'); }); } else { c.tween(q, { x: to }, ms, 'inOut'); q.rot = l.dir * 0.12; c.tween(q, { rot: 0 }, ms + 80, 'spring'); } }); } await c.wait(ms + 30);
    }
    async _spread(p) { const { W } = this.geo, c = this.clock, old = this.pieces.get(p.old), [x, y] = this.at(p.to), from = this.at(p.from); this.s.creep(this.pan(x)); if (old) { this._feel(old, 'oh', 600); old.ghost = true; c.tween(old, { s: 0.3, a: 0 }, 240, 'in', 0, () => this.pieces.delete(p.old)); } const q = this._piece(p.id, TYPE.SMOG, -1, 0, p.from % W, (p.from / W) | 0); q.s = 0.5; c.tween(q, { x: p.to % W, y: (p.to / W) | 0, s: 1 }, 320, 'back'); this.fx.puff((x + from[0]) / 2, (y + from[1]) / 2, 5, [0.5, 0.4, 0.46], 0.55); await c.wait(330); }
    async _shuffle(p) { const { W } = this.geo, c = this.clock; this.hooks.word('Fresh breeze', 'pair'); this.s.shuffle(); const cx = this.ox + (W * this.cell) / 2, cy = this.oy + (this.geo.H * this.cell) / 2; this.fx.gust(cx, cy, true, W * this.cell * 0.5, W * this.cell * 0.5, 34, 1.4); for (const t of p.trips) { const q = this.pieces.get(t.id); if (!q) continue; q.top = true; c.tween(q, { x: t.to % W, y: (t.to / W) | 0 }, 620, 'inOut', R() * 90, () => { q.top = false; }); c.tween(q, { rot: (R() < 0.5 ? -1 : 1) * Math.PI * 2 }, 620, 'inOut', 0, () => { q.rot = 0; }); c.after(320, () => { q.kind = t.kind; if (t.special) { q.type = TYPE.SPECIAL; q.spec = t.special; q.kind = -1; } }); } await c.wait(760); }
    async _burst(p) { const c = this.clock, top = [this.g.w / 2, this.oy - this.cell * 2.4], t0 = c.t; this.s.burst(); this.hooks.meter(0); this.hooks.word('Sunburst!', 'pair'); const open = { v: 0 }; c.tween(open, { v: 1 }, 420, 'out'); c.tween(open, { v: 0 }, 900, 'inOut', 900); this.opening = open; for (const e of p.ev) { const [x, y] = this.at(e.cell); c.at(t0 + e.t - 360, () => this.fx.beam(top[0], top[1], x, y, 980)); c.at(t0 + e.t, () => { this._convert(e, [x, y]); this.jolt(0.12); }); } await c.wait(p.dur); }
    async _gold(p) { const c = this.clock, t0 = c.t, from = this.hooks.movesAt ? this.hooks.movesAt() : null; for (const e of p.ev) { const to = this.at(e.cell); c.at(t0 + e.t, () => { if (from) this.fliers.push({ goal: -1, name: 'spark', el: this.hooks.flier('spark'), x0: from[0], y0: from[1], x1: to[0], y1: to[1], cx: (from[0] + to[0]) / 2 + (R() - 0.5) * 160, cy: Math.min(from[1], to[1]) - 40, age: 0, life: 250, rot: 3 }); this.hooks.moves(e.move); this.s.link(p.ev.indexOf(e), this.pan(to[0])); }); c.at(t0 + e.t + 250, () => this._convert(e, to)); } await c.wait(p.dur + 230); }

    /* ---- Pointing at a move, for hints and teaching ---- */

    point(cells) { this.pointAt = cells ? { cells, t: this.now } : null; }

    /* ---- Every frame ---- */

    update(dt) {
      this.now += dt; this.clock.update(dt); this._run(); this._springs(dt); this.fx.update(dt); this.trauma = Math.max(0, this.trauma - dt * 0.0017);
      for (let i = this.fliers.length - 1; i >= 0; i--) { const f = this.fliers[i]; f.age += dt; if (f.age >= f.life) { this.fliers.splice(i, 1); if (f.el) f.el.remove(); if (f.goal >= 0) { this.hooks.goal(f.goal, f.left); this.s.goal(); this.fx.twinkle(f.x1, f.y1, 2, 14, [1, 0.95, 0.7], 300); } } }
      const age = this.now - this.lastFlash, pk = this.flashPeak || 0; this.g.flash = age < 70 ? pk * (age / 70) : pk * Math.exp(-(age - 70) / 210); if (this.opening) this.g.open = this.opening.v;
      // Gentle on purpose: a hard, fast shake makes the edge of the board flicker against the sky.
      const m = this.trauma ** 2 * this.cell * 0.075, t = this.now / 50; this.g.shake.x = m * Math.sin(t * 1.31 + 2) * Math.cos(t * 0.73); this.g.shake.y = m * Math.sin(t * 1.07 + 5) * Math.cos(t * 0.91 + 1);
    }

    _name(p) { if (p.type === TYPE.SPECIAL) return p.spec === SPEC.COMET ? 'comet' : p.spec === SPEC.THUNDER ? 'thunder' : p.spec === SPEC.PRISM ? 'prism' : 'gust'; if (p.type === TYPE.GLOOM) return p.happy ? 'cloud-joy' : 'gloom' + Math.max(1, p.hp); if (p.type === TYPE.SMOG) return 'smog'; if (p.type === TYPE.SEED) return 'seed'; let m = p.mood; if (p.moodT < this.now) m = this.joy ? 'joy' : 'calm'; if (m === 'calm' && this.now > p.blink) { m = 'blink'; if (this.now > p.blink + 120) p.blink = this.now + 2200 + R() * 8000; } return KINDS[p.kind] + '-' + m; }

    _drawPiece(p) {
      if (p.a <= 0.01) return; const g = this.g, u = this.cell, o = this._idle(p, u), q = clamp(p.sq, -0.24, 0.34), sx = p.sx * (1 + q * 0.62) * o.sx, sy = p.sy * (1 - q) * o.sy, s = u * 0.985 * p.s * (1 + 0.1 * p.lift), w = s * sx, h = s * sy;
      let x = this.ox + (p.x + 0.5) * u + p.dx + p.ox + (p.ndx || 0) + o.x, y = this.oy + (p.y + 0.5) * u + p.dy + p.oy + (p.ndy || 0) + (1 - sy) * u * 0.42; const floor = y; y += o.y - p.lift * u * 0.05; if (p.pick) y -= Math.abs(Math.sin(this.now / 190)) * u * 0.07; if (p.arc > 0 && p.bend) { const e = Math.sin(p.arc * Math.PI) * u; x += p.bend[0] * e; y += p.bend[1] * e; }
      if (p.wob) { x += p.wob[0]; y += p.wob[1]; }
      if (!p.ghost) g.put('dot', x, floor + u * (0.36 + p.lift * 0.1), w * (0.86 + p.lift * 0.1), h * 0.3, 0, 0.04, 0.05, 0.18, 0.34 * p.a);
      if (p.type === TYPE.SPECIAL) { const l = SPEC_LIGHT[p.spec]; const beat = 1 + 0.12 * Math.sin(this.now / 420 + p.seed); g.put('glow', x, y, s * 1.75 * beat, s * 1.75 * beat, 0, l[0], l[1], l[2], 0.42 * p.a, true, 0.35); }
      const rot = p.rot + clamp(p.tl, -0.5, 0.5) + o.r + (p.pick ? 0.05 * Math.sin(this.now / 190) : 0) + (p.type === TYPE.SPECIAL && p.spec === SPEC.GUST_V ? Math.PI / 2 : 0), name = this._name(p); g.put(name, x, y, rot && p.spec === SPEC.GUST_V ? h : w, rot && p.spec === SPEC.GUST_V ? w : h, rot, 1, 1, 1, p.a); if (p.white > 0.01) { g.put(name, x, y, w, h, rot, 1, 1, 1, p.white * p.a, true, 0.5); g.put(name, x, y, w, h, rot, 1, 1, 1, p.white * p.a * 0.8, true); }
      if (p.type === TYPE.SPECIAL && p.s > 0.9 && !p.ghost && this.fx.amount === 1) { const k = (this.now / 1500 + p.seed) % 1, n = Math.floor(this.now / 1500 + p.seed), e = Math.sin(k * Math.PI) ** 2, a = n * 2.4, z = u * 0.3 * e; g.put('spark', x + Math.cos(a) * u * 0.33, y + Math.sin(a) * u * 0.33, z, z, k, 1, 1, 0.92, 0.9 * e * p.a, true); }
      if (p.frost) g.put('frost' + p.frost, x, y, u * 0.98 * p.s, u * 0.98 * p.s, 0, 1, 1, 1, p.a);
    }

    draw() {
      const g = this.g, u = this.cell, { W, top } = this.geo; if (this.show <= 0) return; const a = this.show; this.gusts = this.gusts || [];
      this.next.forEach((n, c) => { if (top[c] < 0) return; const x = this.ox + (c + 0.5) * u, y = this.oy + (((top[c] / W) | 0) - 0.52) * u; g.put('disc', x, y, u * 0.66, u * 0.66, 0, 0.1, 0.14, 0.38, 0.62 * a); if (n.s > 0.01) { const lag = Math.sin(this.now / 620 - c * 0.55) * u * 0.018 * (this.fx.amount === 1 ? 1 : 0); const nm = n.n === 'seed' ? 'seed' : KINDS[n.n] + '-calm'; g.put(nm, x, y + lag - (1 - Math.min(1, n.s)) * u * 0.2, u * 0.56 * n.s, u * 0.56 * n.s, (1 - n.s) * 0.7, 1, 1, 1, a); } });
      g.boardHere(this.ox - this.pad, this.oy - this.pad, this.boardW, this.boardH, 0.95 * a);
      for (const i of this.geo.cells) { const m = this.mist[i]; if (m && m.a > 0.01) { const [x, y] = this.at(i); g.put(m.n === 2 ? 'mist2' : 'mist1', x, y, u, u, 0, 1, 1, 1, Math.min(1, m.a) * a); if (m.a > 1) g.put('mist1', x, y, u, u, 0, 1, 1, 1, m.a - 1, true); } }
      if (this.cursor >= 0) { const [x, y] = this.at(this.cursor), s = u * 1.36; g.put('ring', x, y, s, s, 0, 1, 0.92, 0.5, 0.95, true, 0.3); }
      if (this.picked >= 0) { const [x, y] = this.at(this.picked); g.put('glow', x, y, u * 2, u * 2, 0, 1, 0.95, 0.7, 0.75, true, 0.3); const e = u * (1.42 + 0.06 * Math.sin(this.now / 190)); g.put('ring', x, y, e, e, 0, 1, 1, 0.85, 0.9, true, 0.3); }
      const chosen = this.picked >= 0 ? this.find(this.picked) : null; if (this.chosen !== chosen) { if (this.chosen) this.chosen.pick = false; if (chosen) { chosen.pick = true; chosen.sqv -= 2.6; } this.chosen = chosen; }
      const pt = this.pointAt; for (const p of this.pieces.values()) p.wob = null; if (pt) { const q = 0.5 + 0.5 * Math.sin((this.now - pt.t) / 210); for (const i of pt.cells) { const [x, y] = this.at(i); g.put('glow', x, y, u * 2.1, u * 2.1, 0, 1, 0.94, 0.6, 0.35 + 0.45 * q, true, 0.25); g.put('ring', x, y, u * (1.3 + 0.12 * q), u * (1.3 + 0.12 * q), 0, 1, 0.95, 0.7, 0.9, true, 0.3); } if (pt.cells.length > 1) { const [p, r] = pt.cells, dx = (r % W) - (p % W), dy = ((r / W) | 0) - ((p / W) | 0), v = u * 0.13 * q; const A = this.find(p), B = this.find(r); if (A) A.wob = [dx * v, dy * v]; if (B) B.wob = [-dx * v, -dy * v]; } }
      this.fx.draw(false);
      const late = []; for (const p of this.pieces.values()) { if (p.top || p.lift > 0.02) late.push(p); else this._drawPiece(p); }
      for (const b of this.greys.values()) { const x = this.ox + (b.x + 0.5) * u, y = this.oy + (b.y + 0.5) * u, s = u * 2.06 * b.s; g.put('dot', x, y + u * 0.72, s * 0.9, s * 0.22, 0, 0.04, 0.05, 0.18, 0.35 * b.a); g.put('grey-' + b.mood, x, y + (1 - b.sy) * u * 0.8, s * b.sx, s * b.sy, b.rot, 1, 1, 1, b.a * a); if (!b.gone) { const k = b.hp / b.max, w = u * 1.1; g.put('flat', x, y + u * 0.74, w + 6, u * 0.15 + 4, 0, 0.08, 0.1, 0.3, 0.85 * a); if (k < 1) g.put('flat', x - (w * k) / 2, y + u * 0.74, w * (1 - k), u * 0.15, 0, 1, 0.82, 0.3, a); } }
      for (const p of late) this._drawPiece(p);
      this.fx.draw(true);
      for (const f of this.fliers) { const k = clamp(f.age / f.life), t = k * k * (3 - 2 * k), s = 1 - t, x = s * s * f.x0 + 2 * s * t * f.cx + t * t * f.x1, y = s * s * f.y0 + 2 * s * t * f.cy + t * t * f.y1, z = u * (0.95 - 0.42 * t) * (k < 0.12 ? 1 + k * 2 : 1.24 - 0.24 * k); g.put('glow', x, y, z * 1.8, z * 1.8, 0, 1, 0.95, 0.7, 0.4, true, 0.3); if (f.el) f.el.style.transform = `translate(${x - 32}px,${y - 32}px) rotate(${f.rot * t}rad) scale(${z / 64})`; }
    }
  }

  FW.Stage = Stage; FW.Clock = Clock; FW.TIMING = T;
})(typeof globalThis !== 'undefined' ? globalThis : this);
