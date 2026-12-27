/* Fairweather rules engine.

   Pure game logic: no drawing, no sound, no page access. Every action returns a
   timeline of what happened and when, which the renderer plays back. The same file
   runs in the browser and in Node, so the balance tools test the exact rules that
   players get. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});

  /* ---------- Vocabulary ---------- */

  const KINDS = ['sun', 'drop', 'leaf', 'moon', 'kite', 'cloud'];
  const EMPTY = 0, SPRITE = 1, SPECIAL = 2, SEED = 3, GLOOM = 4, SMOG = 5, GREY = 6;
  const GUST_H = 1, GUST_V = 2, COMET = 3, THUNDER = 4, PRISM = 5;
  const SPECIALS = ['none', 'gustH', 'gustV', 'comet', 'thunder', 'prism'];

  /* How long each effect takes to travel, in milliseconds. The rules need these
     because chain reactions depend on what is hit first. */
  const TIME = {
    chain: 60,          // a special that is hit waits this long before going off
    gustStep: 30,       // wind crosses one cell
    thunderCharge: 170, // the thunderhead swells before it strikes
    thunderStep: 42,    // the blast grows by one cell
    cometLaunch: 40,
    cometFlight: 560,
    prismCharge: 240,
    prismStep: 46,      // delay between one linked sprite and the next
    prismFire: 40,      // delay between specials created by a prism combo: one long ripple, not a strobe
    waveStep: 46,       // double rainbow, per cell of distance
  };

  const SCORE = {
    pop: 20, specialPop: 30, mist: 40, frost: 40, gloom: 40, smog: 40, grey: 80, seed: 400,
    make: [0, 120, 120, 100, 200, 400], moveLeft: 300,
  };

  const METER_MAX = 150;

  /* ---------- Repeatable random numbers ---------- */

  class Rng {
    constructor(seed) { this.s = seed >>> 0; }
    next() {
      this.s = (this.s + 0x6d2b79f5) | 0;
      let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(n) { return Math.floor(this.next() * n); }
    pick(list) { return list[this.int(list.length)]; }
    clone() { return new Rng(this.s); }
  }

  /* ---------- Board shape, worked out once per level ---------- */

  function geometry(level) {
    if (level._geo) return level._geo;
    const rows = level.board, H = rows.length, W = rows[0].length, N = W * H;
    for (const row of rows) if (row.length !== W) throw new Error(`Level ${level.id}: uneven board rows`);
    const real = new Uint8Array(N);
    const above = new Int16Array(N).fill(-1), below = new Int16Array(N).fill(-1);
    const top = new Int16Array(W).fill(-1), bottom = new Int16Array(W).fill(-1);
    for (let c = 0; c < W; c++) {
      let last = -1;
      for (let r = 0; r < H; r++) {
        const i = r * W + c;
        if (rows[r][c] === '#') continue;
        real[i] = 1;
        above[i] = last;
        if (last >= 0) below[last] = i; else top[c] = i;
        last = i;
      }
      bottom[c] = last;
    }
    const near = [];
    for (let i = 0; i < N; i++) {
      const r = (i / W) | 0, c = i % W, list = [];
      if (real[i]) {
        if (r > 0 && real[i - W]) list.push(i - W);
        if (c < W - 1 && real[i + 1]) list.push(i + 1);
        if (r < H - 1 && real[i + W]) list.push(i + W);
        if (c > 0 && real[i - 1]) list.push(i - 1);
      }
      near.push(list);
    }
    const cells = [];
    for (let i = 0; i < N; i++) if (real[i]) cells.push(i);
    const exits = new Uint8Array(W);
    for (let c = 0; c < W; c++) exits[c] = bottom[c] >= 0 && (!level.exits || level.exits[c] === 'v') ? 1 : 0;
    const lanes = (level.lanes || []).map(({ row, dir }) => {
      const list = [];
      for (let c = 0; c < W; c++) if (real[row * W + c]) list.push(row * W + c);
      return { row, dir, cells: dir > 0 ? list : list.reverse() };
    });
    const geo = { W, H, N, real, above, below, top, bottom, near, cells, exits, lanes };
    Object.defineProperty(level, '_geo', { value: geo, enumerable: false });
    return geo;
  }

  const LETTER = { S: 0, R: 1, L: 2, M: 3, K: 4, C: 5 };
  const PLACED = { '-': GUST_H, '|': GUST_V, '*': COMET, '@': THUNDER, '%': PRISM };

  /* ---------- The game ---------- */

  class Game {
    constructor(level, seed = 1, opts = {}) {
      if (level === null) return; // used by clone()
      this.level = level;
      this.geo = geometry(level);
      this.rng = new Rng(seed);
      this.record = opts.record !== false;
      this.squares = opts.squares !== false;
      this.colors = level.colors;
      const N = this.geo.N;
      this.type = new Uint8Array(N);
      this.kind = new Int8Array(N).fill(-1);
      this.spec = new Uint8Array(N);
      this.frost = new Uint8Array(N);
      this.hp = new Uint8Array(N);
      this.mist = new Uint8Array(N);
      this.id = new Int32Array(N);
      this.greys = [];
      this.nextId = 1;
      this.score = 0;
      this.meter = level.meter || 0;
      this.moves = level.moves;
      this.moveCount = 0;
      this.status = 'play';
      this.blind = false; // true while a simulated player looks ahead
      this.stats = { pops: 0, steps: 0, made: [0, 0, 0, 0, 0, 0], shuffles: 0, bursts: 0 };
      this._build(opts);
    }

    /* ---- Setting up ---- */

    _build(opts) {
      const { W, N, real } = this.geo, L = this.level;
      const seeds = L.seeds || { total: 0, start: 0, cap: 0 };
      this.seedsToSpawn = 0;
      this.seedCap = seeds.cap || 1;
      let seedsPlaced = 0;
      const fill = [];
      for (let i = 0; i < N; i++) {
        if (!real[i]) continue;
        const ch = L.board[(i / W) | 0][i % W];
        this.id[i] = this.nextId++;
        if (L.mist) {
          const m = L.mist[(i / W) | 0][i % W];
          if (m === '1' || m === '2') this.mist[i] = +m;
        }
        if (LETTER[ch] !== undefined) { this.type[i] = SPRITE; this.kind[i] = LETTER[ch]; }
        else if (PLACED[ch]) { this.type[i] = SPECIAL; this.spec[i] = PLACED[ch]; }
        else if (ch === '1' || ch === '2' || ch === '3') { this.type[i] = GLOOM; this.hp[i] = +ch; }
        else if (ch === 'x') this.type[i] = SMOG;
        else if (ch === 's') { this.type[i] = SEED; seedsPlaced++; }
        else if (ch === 'G') {
          const own = [i, i + 1, i + W, i + W + 1], n = this.greys.length;
          this.greys.push({ cells: own, hp: L.greyHp || 12, max: L.greyHp || 12, id: this.id[i] });
          for (const j of own) { this.type[j] = GREY; this.hp[j] = n; }
        } else if (ch === 'g') { /* the rest of a Grey One, set above */ }
        else {
          this.type[i] = SPRITE;
          if (ch === 'f') this.frost[i] = 1;
          if (ch === 'F') this.frost[i] = 2;
          fill.push(i);
        }
      }
      this.seedsToSpawn = Math.max(0, (seeds.total || 0) - seedsPlaced);
      for (let attempt = 0; attempt < 200; attempt++) {
        for (const i of fill) this.kind[i] = -1;
        for (const i of fill) {
          const options = this.colors.filter((k) => !this._makesMatch(i, k));
          this.kind[i] = options.length ? this.rng.pick(options) : this.rng.pick(this.colors);
        }
        if (!this.findMatches().length && this.legalMoves(3).length >= 3) break;
      }
      this.next = [];
      for (let c = 0; c < W; c++) this.next.push(this._draw());
      if (opts.assist) this._assist(opts.assist);
      this.goals = L.goals.map((g) => {
        const goal = { type: g.type, kind: g.kind === undefined ? -1 : KINDS.indexOf(g.kind), need: g.need || 0, left: 0 };
        goal.left = goal.need || this._count(goal.type);
        goal.need = goal.need || goal.left;
        return goal;
      });
      if (!this.legalMoves(1).length) { this._shuffle([]); this.stats.shuffles = 0; }
    }

    _assist(list) {
      const open = this.geo.cells.filter((i) => this.type[i] === SPRITE && !this.frost[i]);
      for (const spec of list) {
        if (!open.length) return;
        const i = open.splice(this.rng.int(open.length), 1)[0];
        this.type[i] = SPECIAL; this.kind[i] = -1;
        this.spec[i] = spec === GUST_H && this.rng.next() < 0.5 ? GUST_V : spec;
      }
    }

    _count(what) {
      let n = 0;
      for (const i of this.geo.cells) {
        if (what === 'mist' && this.mist[i]) n++;
        else if (what === 'gloom' && this.type[i] === GLOOM) n++;
        else if (what === 'frost' && this.frost[i]) n++;
        else if (what === 'smog' && this.type[i] === SMOG) n++;
      }
      if (what === 'grey') for (const g of this.greys) if (g.hp > 0) n++;
      return n;
    }

    clone() {
      const g = new Game(null);
      g.level = this.level; g.geo = this.geo; g.rng = this.rng.clone();
      g.record = false; g.squares = this.squares; g.colors = this.colors;
      g.type = this.type.slice(); g.kind = this.kind.slice(); g.spec = this.spec.slice();
      g.frost = this.frost.slice(); g.hp = this.hp.slice(); g.mist = this.mist.slice(); g.id = this.id.slice();
      g.greys = this.greys.map((x) => ({ cells: x.cells, hp: x.hp, max: x.max, id: x.id }));
      g.nextId = this.nextId; g.score = this.score; g.meter = this.meter; g.moves = this.moves;
      g.moveCount = this.moveCount; g.status = this.status; g.blind = this.blind;
      g.seedsToSpawn = this.seedsToSpawn; g.seedCap = this.seedCap;
      g.next = this.next.slice();
      g.goals = this.goals.map((x) => ({ type: x.type, kind: x.kind, need: x.need, left: x.left }));
      g.stats = { pops: 0, steps: 0, made: [0, 0, 0, 0, 0, 0], shuffles: 0, bursts: 0 };
      return g;
    }

    /* ---- Refills and the forecast ----
       next[c] is the sprite that will fall into column c next. It is shown to the
       player, and every colour is equally likely: the game never looks at how the
       player is doing before it picks one. */

    _draw() {
      if (this.blind) return -1;
      if (this.seedsToSpawn > 0) {
        let live = 0;
        for (const i of this.geo.cells) if (this.type[i] === SEED) live++;
        if (this.next) for (const n of this.next) if (n === 'seed') live++;
        if (live < this.seedCap && this.rng.next() < 0.3) { this.seedsToSpawn--; return 'seed'; }
      }
      return this.rng.pick(this.colors);
    }

    /* ---- Finding matches ---- */

    _colorAt(i) { return this.type[i] === SPRITE ? this.kind[i] : -1; }

    /* Would putting colour k on cell i complete a match? `skip` is the cell it is
       swapping with, which must not be counted. */
    _makesMatch(i, k, skip = -1) {
      if (k < 0) return false;
      const { W, H } = this.geo, { type, kind } = this;
      const r = (i / W) | 0, c = i % W;
      const is = (rr, cc) => {
        if (rr < 0 || cc < 0 || rr >= H || cc >= W) return false;
        const j = rr * W + cc;
        return j !== skip && type[j] === SPRITE && kind[j] === k;
      };
      const l1 = is(r, c - 1), r1 = is(r, c + 1), u1 = is(r - 1, c), d1 = is(r + 1, c);
      if (l1 && r1) return true;
      if (u1 && d1) return true;
      if (l1 && is(r, c - 2)) return true;
      if (r1 && is(r, c + 2)) return true;
      if (u1 && is(r - 2, c)) return true;
      if (d1 && is(r + 2, c)) return true;
      if (!this.squares) return false;
      if (l1 && u1 && is(r - 1, c - 1)) return true;
      if (r1 && u1 && is(r - 1, c + 1)) return true;
      if (l1 && d1 && is(r + 1, c - 1)) return true;
      if (r1 && d1 && is(r + 1, c + 1)) return true;
      return false;
    }

    findMatches(focus) {
      const { W, H, N } = this.geo, { type, kind } = this;
      const across = new Uint8Array(N), down = new Uint8Array(N), group = new Int16Array(N).fill(-1);
      const parent = [];
      const find = (x) => { while (parent[x] !== x) x = parent[x]; return x; };
      const join = (list) => {
        let g = -1;
        for (const i of list) if (group[i] >= 0) { const f = find(group[i]); if (g < 0) g = f; else parent[f] = g; }
        if (g < 0) { g = parent.length; parent.push(g); }
        for (const i of list) group[i] = g;
      };
      const color = (i) => (type[i] === SPRITE ? kind[i] : -1);
      for (let r = 0; r < H; r++) {
        for (let c = 0; c < W;) {
          const i = r * W + c, k = color(i);
          let n = 1;
          if (k >= 0) while (c + n < W && color(i + n) === k) n++;
          if (k >= 0 && n >= 3) { const list = []; for (let j = 0; j < n; j++) { across[i + j] = n; list.push(i + j); } join(list); }
          c += n;
        }
      }
      for (let c = 0; c < W; c++) {
        for (let r = 0; r < H;) {
          const i = r * W + c, k = color(i);
          let n = 1;
          if (k >= 0) while (r + n < H && color(i + n * W) === k) n++;
          if (k >= 0 && n >= 3) { const list = []; for (let j = 0; j < n; j++) { down[i + j * W] = n; list.push(i + j * W); } join(list); }
          r += n;
        }
      }
      const square = new Uint8Array(N);
      if (this.squares) {
        for (let r = 0; r < H - 1; r++) for (let c = 0; c < W - 1; c++) {
          const i = r * W + c, k = color(i);
          if (k >= 0 && color(i + 1) === k && color(i + W) === k && color(i + W + 1) === k) {
            square[i] = square[i + 1] = square[i + W] = square[i + W + 1] = 1;
            join([i, i + 1, i + W, i + W + 1]);
          }
        }
      }
      if (!parent.length) return [];
      const byRoot = new Map();
      for (let i = 0; i < N; i++) {
        if (group[i] < 0) continue;
        const g = find(group[i]);
        if (!byRoot.has(g)) byRoot.set(g, []);
        byRoot.get(g).push(i);
      }
      const out = [];
      for (const cells of byRoot.values()) {
        let h = 0, v = 0, cross = -1, sq = false;
        for (const i of cells) {
          if (across[i] > h) h = across[i];
          if (down[i] > v) v = down[i];
          if (across[i] >= 3 && down[i] >= 3) cross = i;
          if (square[i]) sq = true;
        }
        const long = Math.max(h, v);
        const make = long >= 5 ? PRISM : cross >= 0 ? THUNDER : long === 4 ? (h === 4 ? GUST_H : GUST_V) : sq ? COMET : 0;
        out.push({ cells, kind: kind[cells[0]], make, at: make ? this._birthplace(cells, focus, cross) : -1 });
      }
      return out;
    }

    _birthplace(cells, focus, cross) {
      const free = cells.filter((i) => !this.frost[i]);
      if (!free.length) return -1;
      if (focus) for (const f of focus) if (free.includes(f)) return f;
      if (cross >= 0 && free.includes(cross)) return cross;
      const { W } = this.geo;
      let sr = 0, sc = 0;
      for (const i of cells) { sr += (i / W) | 0; sc += i % W; }
      sr /= cells.length; sc /= cells.length;
      let best = free[0], bd = 1e9;
      for (const i of free) { const d = Math.abs(((i / W) | 0) - sr) + Math.abs((i % W) - sc); if (d < bd) { bd = d; best = i; } }
      return best;
    }

    /* ---- Which moves are allowed ---- */

    _loose(i) { const t = this.type[i]; return (t === SPRITE && !this.frost[i]) || t === SPECIAL || t === SEED; }

    isLegal(a, b) {
      const { W, real } = this.geo;
      if (a < 0 || b < 0 || !real[a] || !real[b]) return false;
      const d = Math.abs(a - b);
      if (d !== W && !(d === 1 && ((a / W) | 0) === ((b / W) | 0))) return false;
      if (!this._loose(a) || !this._loose(b)) return false;
      if (this.type[a] === SPECIAL || this.type[b] === SPECIAL) return true;
      const ka = this._colorAt(a), kb = this._colorAt(b);
      if (ka === kb) return false;
      return this._makesMatch(b, ka, a) || this._makesMatch(a, kb, b);
    }

    legalMoves(limit = Infinity) {
      const { W, N, real } = this.geo, out = [];
      for (let i = 0; i < N; i++) {
        if (!real[i]) continue;
        if (this.type[i] === SPECIAL) { out.push({ a: i, b: -1 }); if (out.length >= limit) return out; }
        if (i % W < W - 1 && this.isLegal(i, i + 1)) { out.push({ a: i, b: i + 1 }); if (out.length >= limit) return out; }
        if (i + W < N && this.isLegal(i, i + W)) { out.push({ a: i, b: i + W }); if (out.length >= limit) return out; }
      }
      return out;
    }

    /* ---- Player actions ---- */

    /* Swap cell a into cell b. Returns null when the swap is not allowed. */
    swap(a, b) {
      if (this.status !== 'play' || this.moves <= 0 || !this.isLegal(a, b)) return null;
      const phases = this._begin();
      const sa = this.type[a] === SPECIAL ? this.spec[a] : 0, sb = this.type[b] === SPECIAL ? this.spec[b] : 0;
      const ka = this._colorAt(a), kb = this._colorAt(b);
      this._exchange(a, b);
      if (this.record) phases.push({ type: 'swap', a, b });
      this._spend();
      let start;
      if (sa && sb) start = { combo: [sa, sb], at: b, from: a };
      else if (sa) start = { fire: b, kind: sa === PRISM ? kb : -1 };
      else if (sb) start = { fire: a, kind: sb === PRISM ? ka : -1 };
      this._settle(phases, start, [b, a]);
      return this._finish(phases);
    }

    /* Set off a special where it stands. */
    tap(i) {
      if (this.status !== 'play' || this.moves <= 0 || this.type[i] !== SPECIAL) return null;
      const phases = this._begin();
      this._spend();
      this._settle(phases, { fire: i, kind: -1 }, null);
      return this._finish(phases);
    }

    /* Spend a full sun meter: three sprites become a gust, a comet and a thunderhead. */
    burst() {
      if (this.status !== 'play' || this.meter < METER_MAX) return null;
      const open = this.geo.cells.filter((i) => this.type[i] === SPRITE && !this.frost[i]);
      if (!open.length) return null;
      const phases = this._begin();
      this.meter = 0;
      this.stats.bursts++;
      const ev = [];
      const chosen = [];
      for (const spec of [THUNDER, COMET, this.rng.next() < 0.5 ? GUST_H : GUST_V]) {
        if (!open.length) break;
        let best = -1, bs = -1e9;
        for (const i of open) {
          const far = chosen.length ? Math.min(...chosen.map((j) => this._dist(i, j))) : 3;
          const s = this._need(i) * 0.35 + Math.min(far, 3) + this.rng.next() * 3;
          if (s > bs) { bs = s; best = i; }
        }
        open.splice(open.indexOf(best), 1);
        chosen.push(best);
        this._convert(best, spec, 500 + chosen.length * 140, ev);
      }
      if (this.record) phases.push({ type: 'burst', ev, dur: 500 + chosen.length * 140 + 420 });
      this._finish(phases, true);
      return { phases, ...this._summary() };
    }

    /* After a win, every move left becomes a special and all of them go off. */
    finale() {
      const phases = this._begin();
      this.ending = true; // from here on, chains make no new specials, so the end is not drawn out
      const open = this.geo.cells.filter((i) => this.type[i] === SPRITE && !this.frost[i]);
      const ev = [];
      let t = 0;
      const cap = 12, extra = Math.max(0, this.moves - cap);
      let n = Math.min(this.moves, cap);
      while (n-- > 0 && open.length) {
        const i = open.splice(this.rng.int(open.length), 1)[0];
        const spec = this.rng.pick([GUST_H, GUST_V, COMET, THUNDER]);
        this.moves--;
        this.score += SCORE.moveLeft;
        this._convert(i, spec, t, ev, { move: this.moves + extra });
        t += 110;
      }
      this.score += extra * SCORE.moveLeft;
      this.moves = 0;
      if (this.record && ev.length) phases.push({ type: 'gold', ev, dur: t + 260 });
      for (let round = 0; round < 30; round++) {
        const live = this.geo.cells.filter((i) => this.type[i] === SPECIAL);
        if (!live.length) break;
        this._settle(phases, { all: live }, null);
      }
      return this._summaryWith(phases);
    }

    _begin() { this.smogHit = false; this.step = 0; return []; }
    _spend() { this.moves--; this.moveCount++; }

    _finish(phases, free) {
      const done = () => this.goals.every((g) => g.left <= 0);
      if (!free && !done()) {
        if (this.geo.lanes.length) this._blow(phases);
        if (!done() && this._count('smog') && !this.smogHit) this._spread(phases);
      }
      if (done()) this.status = 'won';
      else if (this.moves <= 0) this.status = 'lost';
      else if (!this.legalMoves(1).length) this._shuffle(phases);
      return this._summaryWith(phases);
    }

    _summary() {
      return { status: this.status, moves: this.moves, score: this.score, meter: this.meter, goals: this.goals.map((g) => ({ ...g })), steps: this.step };
    }
    _summaryWith(phases) { return { phases, ...this._summary() }; }

    _exchange(a, b) {
      for (const arr of [this.type, this.kind, this.spec, this.id]) { const t = arr[a]; arr[a] = arr[b]; arr[b] = t; }
    }

    _dist(i, j) { const { W } = this.geo; return Math.abs(((i / W) | 0) - ((j / W) | 0)) + Math.abs((i % W) - (j % W)); }

    /* ---- Resolving a move: clear, fall, look for new matches, repeat ---- */

    _settle(phases, start, focus) {
      // A special that is swapped goes off together with any match the swap also made.
      let first = start ? this._clear(phases, start, focus && !start.combo ? this.findMatches(focus) : []) : null;
      if (first) this._fall(phases);
      if (first && this.shallow) return;
      for (let guard = 0; guard < 60; guard++) {
        const groups = this.findMatches(first ? null : focus);
        first = true;
        if (!groups.length) break;
        this._clear(phases, null, groups);
        this._fall(phases);
        if (this.shallow) return;
      }
    }

    _clear(phases, start, groups) {
      this.step++;
      this.stats.steps++;
      const ev = (this.ev = []);
      this.queue = [];
      this.seq = 0;
      this.src = 1;
      this.struck = new Set();   // source and cell pairs already hit in this phase
      this.fresh = new Set();    // specials born in this phase, which cannot be hit yet
      this.aimed = new Set();    // cells a comet is already flying to
      this.end = 0;

      for (const g of groups) this._applyMatch(g);
      if (start) {
        if (start.combo) this._combo(start.combo[0], start.combo[1], start.at, start.from);
        else if (start.all) start.all.forEach((i, n) => this._at(n * 90, () => this._fire(i, n * 90, -1)));
        else this._fire(start.fire, 0, start.kind);
      }
      this._drain();
      if (this.record) phases.push({ type: 'clear', step: this.step, ev, dur: this.end, score: this.score, meter: this.meter });
      return true;
    }

    /* A small time-ordered to-do list. */
    _at(t, run) {
      const q = this.queue, item = { t, n: this.seq++, run };
      let i = q.length;
      q.push(item);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (q[p].t < item.t || (q[p].t === item.t && q[p].n < item.n)) break;
        q[i] = q[p]; i = p;
      }
      q[i] = item;
    }
    _drain() {
      const q = this.queue;
      while (q.length) {
        const topItem = q[0], last = q.pop();
        if (q.length) {
          let i = 0;
          for (;;) {
            let k = 2 * i + 1;
            if (k >= q.length) break;
            if (k + 1 < q.length && (q[k + 1].t < q[k].t || (q[k + 1].t === q[k].t && q[k + 1].n < q[k].n))) k++;
            if (last.t < q[k].t || (last.t === q[k].t && last.n < q[k].n)) break;
            q[i] = q[k]; i = k;
          }
          q[i] = last;
        }
        if (topItem.t > this.end) this.end = topItem.t;
        topItem.run();
      }
    }
    _say(t, e, data) { if (t > this.end) this.end = t; if (this.record) this.ev.push({ t, e, ...data }); }

    _applyMatch(g) {
      const src = this.src++;
      const focus = g.at >= 0 ? g.at : g.cells[(g.cells.length / 2) | 0];
      const make = g.at >= 0 && !this.ending ? g.make : 0;
      const ids = this.record ? g.cells.map((i) => this.id[i]) : null;
      if (this.record) this._say(0, 'match', { cells: g.cells.slice(), kind: g.kind, make, at: focus, step: this.step });
      for (const i of g.cells) {
        const t = make ? 0 : this._dist(i, focus) * 22;
        if (make) this._hit(i, 0, src, 'merge', focus);
        else this._at(t, () => this._hit(i, t, src, 'match', focus));
        this._at(t + 30, () => {
          for (const j of this.geo.near[i]) {
            const ty = this.type[j];
            if (ty === GLOOM || ty === SMOG || ty === GREY) this._hit(j, t + 30, src, 'near');
          }
        });
      }
      if (make) {
        const i = g.at;
        this.type[i] = SPECIAL; this.spec[i] = make; this.kind[i] = -1; this.id[i] = this.nextId++;
        this.fresh.add(i);
        this.stats.made[make]++;
        this._addMeter(3);
        this._points(i, 120, SCORE.make[make]);
        this._say(120, 'make', { cell: i, spec: make, id: this.id[i], kind: g.kind, ids, from: g.cells.slice() });
      }
    }

    /* One hit on one cell. Each source can hit a cell only once. */
    _hit(i, t, src, by, focus) {
      if (!this.geo.real[i]) return;
      const ty = this.type[i];
      const key = src * 256 + (ty === GREY ? 128 + this.hp[i] : i);
      if (this.struck.has(key)) return;
      this.struck.add(key);
      switch (ty) {
        case SPRITE:
          if (this.frost[i]) {
            this.frost[i]--;
            this._points(i, t, SCORE.frost);
            this._say(t, 'frost', { cell: i, id: this.id[i], left: this.frost[i] });
            if (!this.frost[i]) this._goal('frost', -1, 1, t, i);
            return;
          }
          this._pop(i, t, by, focus);
          break;
        case SPECIAL:
          if (this.fresh.has(i)) return;
          this._at(t + TIME.chain, () => this._fire(i, t + TIME.chain, -1));
          break;
        case GLOOM:
          this.hp[i]--;
          this._points(i, t, SCORE.gloom);
          this._say(t, 'gloom', { cell: i, id: this.id[i], left: this.hp[i] });
          if (!this.hp[i]) { this.type[i] = EMPTY; this.id[i] = 0; this._goal('gloom', -1, 1, t, i); }
          return;
        case SMOG:
          this.type[i] = EMPTY;
          this.smogHit = true;
          this._points(i, t, SCORE.smog);
          this._say(t, 'smog', { cell: i, id: this.id[i] });
          this.id[i] = 0;
          this._goal('smog', -1, 1, t, i);
          return;
        case GREY: {
          const n = this.hp[i], g = this.greys[n];
          if (g.hp <= 0) return;
          g.hp--;
          this._points(i, t, SCORE.grey);
          this._say(t, 'grey', { n, id: g.id, left: g.hp, max: g.max, cell: i });
          if (g.hp <= 0) {
            for (const j of g.cells) { this.type[j] = EMPTY; this.id[j] = 0; this.hp[j] = 0; }
            this._goal('grey', -1, 1, t, i);
          }
          return;
        }
        default:
      }
      if (this.mist[i]) {
        this.mist[i]--;
        this._points(i, t, SCORE.mist);
        this._say(t, 'mist', { cell: i, left: this.mist[i] });
        if (!this.mist[i]) this._goal('mist', -1, 1, t, i);
      }
    }

    _pop(i, t, by, focus) {
      const k = this.kind[i];
      this.type[i] = EMPTY; this.kind[i] = -1;
      this.stats.pops++;
      this._addMeter(1);
      const mult = Math.min(this.step, 8);
      const pts = (by === 'match' || by === 'merge' ? SCORE.pop : SCORE.specialPop) * mult;
      this.score += pts;
      const counted = this._goal('collect', k, 1, t, i);
      this._say(t, 'pop', { cell: i, id: this.id[i], kind: k, by, to: by === 'merge' ? focus : -1, pts, goal: counted });
      this.id[i] = 0;
    }

    _points(i, t, pts) { this.score += pts; }
    _addMeter(n) { this.meter = Math.min(METER_MAX, this.meter + n); }

    /* Count progress on a goal. Returns the goal's position, or -1. */
    _goal(type, kind, n, t, cell) {
      const goals = this.goals;
      if (!goals) return -1;
      for (let g = 0; g < goals.length; g++) {
        const goal = goals[g];
        if (goal.type !== type || (type === 'collect' && goal.kind !== kind) || goal.left <= 0) continue;
        goal.left = Math.max(0, goal.left - n);
        this._say(t, 'goal', { goal: g, left: goal.left, cell });
        return g;
      }
      return -1;
    }

    _convert(i, spec, t, ev, extra) {
      const k = this.kind[i], old = this.id[i];
      this.type[i] = SPECIAL; this.spec[i] = spec; this.kind[i] = -1; this.id[i] = this.nextId++;
      if (this.record) ev.push({ t, e: 'convert', cell: i, id: this.id[i], old, spec, kind: k, ...(extra || {}) });
    }

    /* ---- Special pieces ---- */

    _fire(i, t, kind) {
      if (this.type[i] !== SPECIAL) return;
      const spec = this.spec[i], id = this.id[i];
      this.type[i] = EMPTY; this.spec[i] = 0; this.id[i] = 0;
      this._say(t, 'fire', { cell: i, spec, id });
      this._under(i, t);
      this._launch(spec, i, t, kind, id);
    }

    /* The cell a special stood on counts as hit. */
    _under(i, t) {
      if (!this.mist[i]) return;
      this.mist[i]--;
      this._points(i, t, SCORE.mist);
      this._say(t, 'mist', { cell: i, left: this.mist[i] });
      if (!this.mist[i]) this._goal('mist', -1, 1, t, i);
    }

    _launch(spec, i, t, kind, id) {
      const { W } = this.geo, r = (i / W) | 0, c = i % W;
      if (spec === GUST_H) this._gust(r, c, true, t, id);
      else if (spec === GUST_V) this._gust(r, c, false, t, id);
      else if (spec === THUNDER) this._thunder(i, t, 2, id);
      else if (spec === COMET) { this._plus(i, t); this._comet(i, t, 0, id); }
      else if (spec === PRISM) this._prism(i, t, kind, 0, id);
    }

    _gust(r, c, flat, t, id) {
      const { W, H } = this.geo, src = this.src++;
      if (r < 0 || c < 0 || r >= H || c >= W) return;
      this._say(t, 'gust', { row: r, col: c, flat, id });
      const n = flat ? W : H, o = flat ? c : r;
      for (let k = 0; k < n; k++) {
        const j = flat ? r * W + k : k * W + c, tt = t + Math.abs(k - o) * TIME.gustStep;
        this._at(tt, () => this._hit(j, tt, src, 'gust'));
      }
    }

    _thunder(i, t, radius, id) {
      const { cells } = this.geo, src = this.src++;
      this._say(t, 'thunder', { cell: i, radius, id });
      for (const j of cells) {
        const d = this._dist(i, j);
        if (d > radius) continue;
        const tt = t + TIME.thunderCharge + d * TIME.thunderStep;
        this._at(tt, () => this._hit(j, tt, src, 'thunder'));
      }
    }

    _plus(i, t) {
      const src = this.src++, tt = t + TIME.cometLaunch;
      for (const j of this.geo.near[i]) this._at(tt, () => this._hit(j, tt, src, 'comet'));
    }

    _comet(i, t, carry, id, delay = 0) {
      const t0 = t + TIME.cometLaunch + 1 + delay, src = this.src++;
      this._at(t0, () => {
        const to = this._target();
        if (to < 0) return;
        this.aimed.add(to);
        const t1 = t0 + TIME.cometFlight;
        this._say(t0, 'comet', { from: i, to, t1, carry, id });
        this._at(t1, () => {
          const { W } = this.geo, r = (to / W) | 0, c = to % W;
          this._say(t1, 'land', { cell: to, carry });
          this._hit(to, t1, src, 'comet');
          if (carry === THUNDER) this._thunder(to, t1, 2, 0);
          else if (carry) this._gust(r, c, this._lineNeed(r, true) >= this._lineNeed(c, false), t1, 0);
        });
      });
    }

    /* How much a cell matters to the goals. Comets, the sun meter and hints use it. */
    _need(i) {
      let v = 0;
      const ty = this.type[i];
      if (ty === SPRITE || ty === GLOOM || ty === SMOG || ty === GREY || ty === EMPTY) v = ty === EMPTY ? 0 : 1;
      if (ty === GLOOM || ty === SMOG || ty === GREY || this.frost[i]) v = 4;
      for (const g of this.goals) {
        if (g.left <= 0) continue;
        if (g.type === 'mist' && this.mist[i]) v = Math.max(v, 9 + this.mist[i]);
        else if (g.type === 'gloom' && ty === GLOOM) v = Math.max(v, 10);
        else if (g.type === 'frost' && this.frost[i]) v = Math.max(v, 10);
        else if (g.type === 'smog' && ty === SMOG) v = Math.max(v, 12);
        else if (g.type === 'grey' && ty === GREY) v = Math.max(v, 11);
        else if (g.type === 'collect' && ty === SPRITE && this.kind[i] === g.kind) v = Math.max(v, 8);
        else if (g.type === 'seed') {
          const up = this.geo.above[i];
          if (up >= 0 && this.type[up] === SEED && ty !== SEED) v = Math.max(v, 9);
        }
      }
      return v;
    }

    _lineNeed(n, flat) {
      const { W, H } = this.geo;
      let s = 0;
      for (let k = 0; k < (flat ? W : H); k++) { const j = flat ? n * W + k : k * W + n; if (this.geo.real[j]) s += this._need(j); }
      return s;
    }

    _target() {
      let best = -1, bs = 0;
      for (const i of this.geo.cells) {
        if (this.aimed.has(i) || this.type[i] === SPECIAL || this.type[i] === SEED) continue;
        const v = this._need(i);
        if (v <= 0) continue;
        const s = v + this.rng.next() * 0.9;
        if (s > bs) { bs = s; best = i; }
      }
      return best;
    }

    _commonest() {
      const n = new Uint8Array(8);
      for (const i of this.geo.cells) if (this.type[i] === SPRITE && this.kind[i] >= 0) n[this.kind[i]]++;
      let best = 0;
      for (let k = 1; k < 8; k++) if (n[k] > n[best]) best = k;
      return best;
    }

    _prism(i, t, kind, turnInto, id) {
      this._at(t, () => {
        const k = kind >= 0 ? kind : this._commonest();
        const src = this.src++;
        const list = this.geo.cells.filter((j) => this.type[j] === SPRITE && this.kind[j] === k);
        list.sort((x, y) => this._dist(i, x) - this._dist(i, y) || x - y);
        const t0 = t + TIME.prismCharge;
        this._say(t, 'prism', { cell: i, kind: k, id, turnInto, links: list.map((j, n) => ({ cell: j, t: t0 + n * TIME.prismStep })) });
        if (!turnInto) {
          list.forEach((j, n) => { const tt = t0 + n * TIME.prismStep; this._at(tt, () => this._hit(j, tt, src, 'prism')); });
          return;
        }
        const made = [];
        list.forEach((j, n) => {
          const tt = t0 + n * TIME.prismStep;
          this._at(tt, () => {
            if (this.type[j] !== SPRITE) return;
            if (this.frost[j]) { this._hit(j, tt, src, 'prism'); return; }
            this._goal('collect', k, 1, tt, j);
            const spec = turnInto === GUST_H ? (this.rng.next() < 0.5 ? GUST_H : GUST_V) : turnInto;
            this._convert(j, spec, tt, this.ev);
            this.fresh.add(j);
            made.push(j);
          });
        });
        const t1 = t0 + list.length * TIME.prismStep + (turnInto === COMET ? 700 : 260); // a held breath
        this._at(t1, () => {
          made.forEach((j, n) => {
            const tt = t1 + n * TIME.prismFire;
            this._at(tt, () => { this.fresh.delete(j); this._fire(j, tt, -1); });
          });
        });
      });
    }

    _combo(s1, s2, at, from) {
      const { W } = this.geo, r = (at / W) | 0, c = at % W;
      const isGust = (s) => s === GUST_H || s === GUST_V;
      const ids = [this.id[at], this.id[from]];
      for (const i of [at, from]) { this.type[i] = EMPTY; this.spec[i] = 0; this.id[i] = 0; this._under(i, 0); }
      const has = (s) => s1 === s || s2 === s, gust = isGust(s1) || isGust(s2);
      const t = 120;
      const name = has(PRISM) ? (s1 === s2 ? 'doubleRainbow' : gust ? 'jetStream' : has(THUNDER) ? 'monsoon' : 'starfall')
        : has(COMET) ? (s1 === s2 ? 'meteorShower' : gust ? 'tailwind' : 'stormChaser')
          : has(THUNDER) ? (gust ? 'squall' : 'supercell') : 'crosswind';
      this._say(0, 'combo', { name, at, from, ids });
      switch (name) {
        case 'crosswind': this._gust(r, c, true, t); this._gust(r, c, false, t); break;
        case 'squall':
          for (let d = -1; d <= 1; d++) { this._gust(r + d, c, true, t + Math.abs(d) * 60); this._gust(r, c + d, false, t + Math.abs(d) * 60); }
          break;
        case 'supercell': this._thunder(at, t, 5, 0); break;
        case 'meteorShower': this._plus(at, t); for (let n = 0; n < 5; n++) this._comet(at, t, 0, 0, n * 80); break;
        case 'tailwind': this._plus(at, t); this._comet(at, t, GUST_H, 0); break;
        case 'stormChaser': this._plus(at, t); this._comet(at, t, THUNDER, 0); break;
        case 'jetStream': this._prism(at, t, -1, GUST_H, 0); break;
        case 'monsoon': this._prism(at, t, -1, THUNDER, 0); break;
        case 'starfall': this._prism(at, t, -1, COMET, 0); break;
        case 'doubleRainbow': {
          const src = this.src++;
          this._say(t, 'wave', { cell: at });
          for (const j of this.geo.cells) {
            const tt = t + TIME.prismCharge + this._dist(at, j) * TIME.waveStep;
            this._at(tt, () => this._hit(j, tt, src, 'prism'));
          }
          break;
        }
        default:
      }
    }

    /* ---- Falling ----
       Sprites drop straight down, passing over gaps in the board. Cells under a fixed
       blocker are filled by sprites sliding in diagonally from the sides. */

    _fall(phases) {
      const { W, H, N, real, above, below, bottom, exits } = this.geo;
      const { type, kind, spec, id, frost } = this;
      for (let round = 0; round < 12; round++) {
        const trips = this.record ? new Map() : null;
        const drawn = [];
        let tick = 0, any = false;
        const move = (from, to) => {
          type[to] = type[from]; kind[to] = kind[from]; spec[to] = spec[from]; id[to] = id[from];
          type[from] = EMPTY; kind[from] = -1; spec[from] = 0; id[from] = 0;
          if (trips) {
            let trip = trips.get(id[to]);
            if (!trip) { trip = { id: id[to], start: tick, path: [from] }; trips.set(id[to], trip); }
            trip.path.push(to);
          }
        };
        const loose = (i) => (type[i] === SPRITE && !frost[i]) || type[i] === SPECIAL || type[i] === SEED;
        for (; tick < 200; tick++) {
          let moved = false;
          const busy = new Uint8Array(N);
          for (let r = H - 1; r >= 0; r--) for (let c = 0; c < W; c++) {
            const i = r * W + c;
            if (!real[i] || type[i] !== EMPTY) continue;
            const up = above[i];
            if (up < 0) {
              const n = this.next[c];
              type[i] = n === 'seed' ? SEED : SPRITE;
              kind[i] = n === 'seed' ? -1 : n;
              spec[i] = 0;
              id[i] = this.nextId++;
              busy[i] = 1;
              this.next[c] = this._draw();
              if (trips) { trips.set(id[i], { id: id[i], start: tick, path: [-1 - c, i], born: true, type: type[i], kind: kind[i] }); drawn.push(c); }
              moved = true;
            } else if (loose(up) && !busy[up]) { move(up, i); busy[i] = 1; moved = true; }
          }
          for (let r = H - 1; r > 0; r--) for (let c = 0; c < W; c++) {
            const i = r * W + c;
            if (!real[i] || type[i] !== EMPTY || !this._cutOff(i)) continue;
            const first = (tick + r) % 2 ? -1 : 1;
            for (const d of [first, -first]) {
              const cc = c + d;
              if (cc < 0 || cc >= W) continue;
              const j = (r - 1) * W + cc;
              if (!real[j] || !loose(j) || busy[j]) continue;
              const under = below[j];
              if (under >= 0 && type[under] === EMPTY) continue;
              move(j, i); busy[i] = 1; moved = true;
              break;
            }
          }
          if (!moved) break;
          any = true;
        }
        const landed = [];
        for (let c = 0; c < W; c++) {
          const i = bottom[c];
          if (i >= 0 && exits[c] && type[i] === SEED) landed.push(i);
        }
        if (this.record && (any || landed.length)) {
          phases.push({ type: 'fall', trips: [...trips.values()], ticks: tick, next: this.next.slice(), drawn });
        }
        if (!landed.length) return;
        this.ev = []; this.end = 0;
        for (const i of landed) {
          this._points(i, 0, SCORE.seed);
          this._say(0, 'seed', { cell: i, id: id[i] });
          type[i] = EMPTY; id[i] = 0;
          this._goal('seed', -1, 1, 0, i);
          this._addMeter(5);
        }
        if (this.record) phases.push({ type: 'clear', step: this.step, ev: this.ev, dur: 260, score: this.score, meter: this.meter, seeds: true });
      }
    }

    /* True when nothing can reach this empty cell from directly above. */
    _cutOff(i) {
      const { above } = this.geo;
      let u = above[i];
      while (u >= 0) {
        const t = this.type[u];
        if (t === EMPTY) { u = above[u]; continue; }
        return t === GLOOM || t === SMOG || t === GREY || (t === SPRITE && this.frost[u] > 0);
      }
      return false;
    }

    /* ---- What the weather does between moves ---- */

    _blow(phases) {
      const shifts = [];
      for (const lane of this.geo.lanes) {
        const cells = lane.cells, n = cells.length;
        if (cells.some((i) => !this._loose(i))) continue;
        const keep = cells.map((i) => [this.type[i], this.kind[i], this.spec[i], this.id[i]]);
        cells.forEach((i, k) => {
          const [t, kd, s, d] = keep[(k + n - 1) % n];
          this.type[i] = t; this.kind[i] = kd; this.spec[i] = s; this.id[i] = d;
        });
        shifts.push({ row: lane.row, dir: lane.dir, cells: cells.slice(), ids: cells.map((i) => this.id[i]) });
      }
      if (!shifts.length) return;
      if (this.record) phases.push({ type: 'lanes', shifts });
      this._fall(phases);
      this._settle(phases, null, null);
    }

    _spread(phases) {
      const options = [];
      for (const i of this.geo.cells) {
        if (this.type[i] !== SMOG) continue;
        for (const j of this.geo.near[i]) if (this.type[j] === SPRITE && !this.frost[j]) options.push([i, j]);
      }
      if (!options.length) return;
      const [from, to] = this.rng.pick(options);
      const old = this.id[to];
      this.type[to] = SMOG; this.kind[to] = -1; this.id[to] = this.nextId++;
      for (const g of this.goals) if (g.type === 'smog') g.left++;
      if (this.record) phases.push({ type: 'spread', from, to, old, id: this.id[to] });
    }

    /* Smog can swallow every sprite, or frost can hold them all. Then there is nothing to
       shuffle, so one stuck tile turns into a comet and the game goes on. */
    _rescue(phases) {
      const stuck = this.geo.cells.filter((i) => this.type[i] === SMOG || (this.type[i] === SPRITE && this.frost[i]));
      const i = stuck.length ? this.rng.pick(stuck) : this.geo.cells.find((j) => this.type[j] === GLOOM);
      if (i === undefined) return;
      const goal = this.type[i] === SMOG ? 'smog' : this.type[i] === GLOOM ? 'gloom' : 'frost';
      this.ev = []; this.end = 0; this.frost[i] = 0; this.hp[i] = 0;
      this._convert(i, COMET, 0, this.ev);
      this._goal(goal, -1, 1, 0, i);
      if (this.record) phases.push({ type: 'clear', step: 1, ev: this.ev, dur: 300, score: this.score, meter: this.meter, seeds: true });
      this._fall(phases); this._settle(phases, null, null);
      if (this.goals && this.goals.every((g) => g.left <= 0)) this.status = 'won';
    }

    _shuffle(phases) {
      const open = this.geo.cells.filter((i) => this.type[i] === SPRITE && !this.frost[i]);
      if (!open.length) { this._rescue(phases); return; }
      const before = this.record ? new Map(open.map((i) => [this.id[i], i])) : null;
      this.stats.shuffles++;
      let ok = false;
      for (let attempt = 0; attempt < 160 && !ok; attempt++) {
        for (let n = open.length - 1; n > 0; n--) {
          const m = this.rng.int(n + 1), a = open[n], b = open[m];
          if (a !== b) this._exchange(a, b);
        }
        if (attempt >= 80) for (const i of open) this.kind[i] = this.rng.pick(this.colors);
        ok = !this.findMatches().length && this.legalMoves(1).length > 0;
      }
      if (!ok && open.length) { const i = this.rng.pick(open); this.type[i] = SPECIAL; this.spec[i] = COMET; this.kind[i] = -1; }
      if (this.record) {
        phases.push({
          type: 'shuffle',
          trips: open.map((i) => ({ id: this.id[i], from: before.get(this.id[i]), to: i, kind: this.kind[i], special: this.type[i] === SPECIAL ? this.spec[i] : 0 })),
        });
      }
    }

    /* ---- Looking ahead, for hints and simulated players ----
       Plays a move on a copy of the board. Sprites that have not been forecast stay
       unknown, so the result is only what a careful person could work out. */

    preview(move, shallow = false) {
      const g = this.clone();
      g.blind = true;
      g.shallow = shallow; // see the first clear and what drops, but no cascades
      const phases = g._begin();
      if (move.b < 0) { g.type[move.a] === SPECIAL && g._settle(phases, { fire: move.a, kind: -1 }, null); } else {
        const { a, b } = move;
        const sa = g.type[a] === SPECIAL ? g.spec[a] : 0, sb = g.type[b] === SPECIAL ? g.spec[b] : 0;
        const ka = g._colorAt(a), kb = g._colorAt(b);
        g._exchange(a, b);
        let start;
        if (sa && sb) start = { combo: [sa, sb], at: b, from: a };
        else if (sa) start = { fire: b, kind: sa === PRISM ? kb : -1 };
        else if (sb) start = { fire: a, kind: sb === PRISM ? ka : -1 };
        g._settle(phases, start, [b, a]);
      }
      return g;
    }

    /* A plain read-out of one cell, for the renderer and the tests. */
    cell(i) {
      return { type: this.type[i], kind: this.kind[i], spec: this.spec[i], frost: this.frost[i], hp: this.hp[i], mist: this.mist[i], id: this.id[i] };
    }
  }

  Object.assign(FW, {
    Game, Rng, geometry, KINDS, SPECIALS, TIME, SCORE, METER_MAX,
    TYPE: { EMPTY, SPRITE, SPECIAL, SEED, GLOOM, SMOG, GREY },
    SPEC: { GUST_H, GUST_V, COMET, THUNDER, PRISM },
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = FW;
})(typeof globalThis !== 'undefined' ? globalThis : this);
