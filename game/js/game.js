/* Ties everything together: levels, turns, input, saving. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const { Game, SPEC, TYPE, LEVELS, WORLDS, METER_MAX } = FW;
  const KEY = 'fairweather.1';

  const calm = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEFAULTS = () => ({ stars: {}, best: {}, losses: {}, skipped: {}, seen: {}, now: null, set: { music: 0.7, sounds: 0.9, full: !calm(), shake: !calm(), flash: true, drift: !calm(), buzz: true, mute: false, view3: false } });

  class App {
    constructor() {
      this.save = this._read(); this.canvas = document.querySelector('#c'); this.gfx = this.flat = new FW.Gfx(this.canvas); this.fx = new FW.Fx(this.gfx); this.sound = new FW.Sound(); this.stage = new FW.Stage(this.gfx, this.fx, this.sound); this.ui = new FW.Ui(this); this.life = new FW.Life(this.gfx);
      this.mode = 'title'; this.clearTo = 1; this.warmTo = 0; this.last = 0; this.idle = 0; this.slow = 0; this.frames = 0;
      const h = this.stage.hooks; h.goal = (i, left) => { if (this.ui.goal(i, left)) this.sound.goalDone(); }; h.score = (n) => this.ui.score(n); h.meter = (v) => this.ui.meter(v); h.moves = (n) => this.ui.moves(n); h.word = (t, k) => this.ui.word(t, k); h.target = (i) => this.ui.goalAt(i); h.movesAt = () => this.ui.movesAt(); h.flier = (n) => this.ui.flier(n);
      if (root.navigator.maxTouchPoints > 0 && Math.min(root.innerWidth, root.innerHeight) < 600) this.fx.max = 400; // phones
      root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.gfx.leanTo = [(e.clientX / root.innerWidth) * 2 - 1, (e.clientY / root.innerHeight) * 2 - 1]; }, { passive: true }); // the view shifts a little with the mouse
      this._apply(); this._listen();
    }

    /* ---- Saving ---- */
    _read() { const d = DEFAULTS(); try { const s = JSON.parse(root.localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') return this._mend({ ...d, ...s, set: { ...d.set, ...s.set } }, d); } catch (e) { /* private browsing: play on without saving */ } return d; }
    /* A damaged or outdated save must never stop the game from opening. */
    _mend(s, d) { for (const k of ['stars', 'best', 'losses', 'skipped', 'seen']) if (!s[k] || typeof s[k] !== 'object') s[k] = d[k]; const n = s.now; if (!n || !LEVELS[n.id - 1] || !Array.isArray(n.log) || typeof n.seed !== 'number' || !n.log.every((a) => Array.isArray(a) && a.length && a.every(Number.isInteger))) s.now = null; for (const k of ['music', 'sounds']) if (!(s.set[k] >= 0 && s.set[k] <= 1)) s.set[k] = d.set[k]; return s; }
    store() { try { root.localStorage.setItem(KEY, JSON.stringify(this.save)); } catch (e) { /* storage is full or blocked */ } }
    setting(k, v) { if (k === 'view3') { this.setView(v); return; } this.save.set[k] = v; if ((k === 'music' || k === 'sounds') && v > 0) this.save.set.mute = false; this._apply(); this.store(); if (k === 'sounds') this.sound.click(); }
    _apply() { const s = this.save.set; this.fx.amount = s.full ? 1 : 0.25; this.life && (this.life.amount = s.full ? 1 : 0.35); this.gfx.wavesOn = s.full; this.stage.shakeOn = s.shake && s.full; this.stage.flashOn = s.flash; this.gfx.still = !s.drift; this.sound.vibrate = s.buzz; this.sound.setVolume('music', s.mute ? 0 : s.music); this.sound.setVolume('sounds', s.mute ? 0 : s.sounds); this.ui.muted(s.mute || (!s.music && !s.sounds)); document.body.classList.toggle('calm', !s.full); }

    isOpen(id) { return id === 1 || !!this.save.stars[id] || !!this.save.stars[id - 1] || !!this.save.skipped[id - 1]; }
    nextLevel() { for (const l of LEVELS) if (!this.save.stars[l.id] && this.isOpen(l.id) && !this.save.skipped[l.id]) return l.id; for (const l of LEVELS) if (!this.save.stars[l.id] && this.isOpen(l.id)) return l.id; return LEVELS.length; }

    /* ---- Starting up ---- */
    async start() {
      this.resize(); const n = this.save.now ? this.save.now.id : this.nextLevel(); this.world = WORLDS[LEVELS[n - 1].world].id; this.sound.world = this.world;
      await Promise.all([this.gfx.load(), this.gfx.setPlace(this.world)]); this.sound.prepare(); this.toTitle(); const fell = this._fell(); if (this.save.set.view3 && !fell) await this.setView(true, true); document.body.classList.add('ready'); if (fell) this.ui.note('3D closed unexpectedly last time, so the game is back in 2D. You can switch it on again.'); root.requestAnimationFrame((t) => this.frame(t)); setTimeout(() => this.ui._pictures(), 1200); // the pictures for the map and the cards
    }
    resize() { const w = root.innerWidth, h = root.innerHeight; document.body.classList.toggle('wide', w / h > 1.12); this.gfx.resize(w, h); if (this.game && !this.ui_hidden()) this.stage.layout(this.slot()); if (this.ui.atlas) this.ui.atlas.resize(); this._frame3(); }
    /* ---- 2D and 3D: two ways to see the same game ---- */
    async setView(on, quiet) {
      if (this.switching || !!this.view3 === !!on) { this.save.set.view3 = !!on && !this.switching; this.ui.viewSet(!!this.view3); return; } this.switching = true; const body = document.body;
      try {
        if (on) {
          if (!quiet) { body.classList.add('building'); await new Promise((r) => setTimeout(r, 60)); } this._mark('open');
          for (const f of ['three.min', 'toy', 'world', 'places', 'fx3', 'show', 'stage3']) if (!document.querySelector(`script[src="three/${f}.js"]`)) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = `three/${f}.js`; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('The 3D files did not load')); }; document.head.append(s); });
          const T = FW.T3, c = document.createElement('canvas'), small = Math.min(root.innerWidth, root.innerHeight) < 600 && root.navigator.maxTouchPoints > 0; c.id = 'c3'; c.setAttribute('aria-hidden', 'true'); this.canvas.after(c); T.detail = small ? 0.5 : 1;
          const w = new T.World(c, this.flat); w.fine = small ? 1 : 2; w.maxDpr = 2; w.tall = root.innerHeight > root.innerWidth; w.clear = this.gfx.clear; await w.load(); w.resize(root.innerWidth, root.innerHeight); await w.setPlace(this.world); c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.view3) { this.setView(false); this.ui.note('The 3D picture stopped, so the game switched to 2D.'); } });
          await this._still(); const fx = new T.Fx3(w); this._swap(w, fx, new T.Stage3(w, fx, this.sound), new T.Life3(w)); w.warm3(); this.view3 = w; this.fx.max = small ? 420 : 1300; this.noWatch = false; this.slow = 0; this.flat.rest(); this._frame3(); body.classList.add('three');
        } else {
          const old = this.view3, fx = new FW.Fx(this.flat); await this._still(); this.view3 = null; await this.flat.wake(this.world); this._swap(this.flat, fx, new FW.Stage(this.flat, fx, this.sound), new FW.Life(this.flat)); this.noWatch = false; body.classList.remove('three'); this.resize(); setTimeout(() => { old.dispose(); old.canvas.remove(); }, 420); this._mark('closed');
        }
        this.save.set.view3 = !!on;
      } catch (e) { console.warn(e); const c = document.querySelector('#c3'); if (c) c.remove(); if (this.gfx !== this.flat) { this.view3 = null; await this.flat.wake(this.world); const fx = new FW.Fx(this.flat); this._swap(this.flat, fx, new FW.Stage(this.flat, fx, this.sound), new FW.Life(this.flat)); } this.view3 = null; body.classList.remove('three'); this.save.set.view3 = false; this._mark('closed'); this.ui.note('This device could not start the 3D view, so the game stays in 2D.'); }
      this.switching = false; body.classList.remove('building'); this.store(); this.ui.viewSet(!!this.view3);
    }
    /* A turn that is still playing out finishes first. */
    async _still() { if (this.stage.busy) this.stage.skip(); for (let i = 0; i < 200 && this.stage.busy; i++) await new Promise((r) => setTimeout(r, 25)); }
    _swap(gfx, fx, stage, life) { const old = this.stage; for (const k of ['clear', 'warm', 'lean', 'leanTo']) gfx[k] = this.gfx[k]; stage.hooks = old.hooks; stage.joy = old.joy; for (const f of old.fliers) if (f.el) f.el.remove(); this.gfx = gfx; this.fx = fx; this.life = life; this.stage = stage; this._apply(); if (this.onView) this.onView(); if (this.game && this.mode === 'play') { const joy = old.joy; stage.load(this.game, this.level, this.slot(), false); stage.joy = joy; } }
    /* Away from the board, the camera looks at the landscape from a comfortable distance. */
    _frame3() { const g = this.view3; if (!g || (this.game && this.mode === 'play')) return; const w = root.innerWidth, h = root.innerHeight, u = Math.min(w / 8.6, h / 10.4); g.fit(w / 2 - u * 4, h * 0.47 - u * 4, u, 8, 8); }
    /* A note that is cleared when the page closes properly. If it is still there, 3D crashed. */
    _mark(v) { try { root.localStorage.setItem(KEY + '.3d', v); } catch (e) { /* no storage */ } }
    _fell() { let v = null; try { v = root.localStorage.getItem(KEY + '.3d'); } catch (e) { /* no storage */ } if (v !== 'open') return false; this._mark('closed'); this.save.set.view3 = false; this.store(); return true; }

    ui_hidden() { return document.querySelector('#play').hidden; }
    slot() { const r = document.querySelector('#slot').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }

    frame(t) {
      root.requestAnimationFrame((q) => this.frame(q)); if (this.hold) return; if (this.view3 && this.idle > 2500 && !this.stage.busy && !this.ui.open && this.mode === 'play' && (this.half = !this.half)) return; /* 3D rests at half speed while you think */ const raw = this.view3 && this.idle > 2500 ? Math.min(16, t - this.last) : t - this.last || 16, gap = Math.min(t - this.last || 16, 60); this.last = t; this.tick(gap, raw);
    }
    /* One step of everything. Tests call this directly. */
    tick(dt, raw = dt) {
      if (this.mode === 'map' && this.ui.atlas) { this.ui.atlas.tick(dt); this.ui.tick(dt); return; } // the map covers everything
      this.frames++; const g = this.gfx, ease = 1 - Math.exp(-dt / 700); g.clear += (this.clearTo - g.clear) * ease; g.warm += (this.warmTo - g.warm) * (1 - Math.exp(-dt / 420));
      if (this.later && this.game && !this.stage.busy) { const l = this.later, i = this.stage.cellAt(l.x, l.y); this.later = null; if (performance.now() - l.t < 450 && i >= 0 && !this.over && !this.ui.open && this.game._loose(i)) this._tapped(i, false); }
      if (this.slowFor > 0) { this.slowFor -= dt; if (this.slowFor <= 0) this.stage.clock.speed = 1; }
      const on = !!this.game && this.mode === 'play'; if (on) this.stage.update(dt); else { this.fx.update(dt); } g.begin(); this.life.draw(); if (on) this.stage.draw(); g.end(dt); this.ui.tick(dt);
      if (on && !this.stage.busy && !this.ui.open) { this.idle += dt; if (this.idle > 11000 && this.sound.mood === 'play') this.sound.setMood('calm'); } if (this.moodFor > 0) { this.moodFor -= dt; if (this.moodFor <= 0) this._mood(); }
      this._watch(raw);
    }
    /* If frames keep arriving late, give up a little beauty for smoothness. Some devices
       simply show 30 frames a second, so first check that drawing really is slow. */
    _watch(ms) { if (document.hidden || ms > 120 || this.noWatch) { this.slow = 0; return; } this.slow = Math.max(0, this.slow + (ms > 21 ? 1 : -0.6)); if (this.slow > 90) { this.slow = 0; const g = this.gfx; if (g.cost() < 11) { this.noWatch = true; return; } if (g.maxDpr > 1.5) g.maxDpr = 1.5; else if (g.glowOn) g.glowOn = false; else if (g.maxDpr > 1) g.maxDpr = 1; else { g.wavesOn = false; this.noWatch = true; } this.fx.max = Math.max(350, this.fx.max * 0.7); this.resize(); } }

    /* ---- Moving between screens ---- */
    toTitle() { this._leave(); this.mode = 'title'; this._frame3(); this.clearTo = 1; this.warmTo = 0; this.sound.setMood('menu'); this.ui.title(); }
    toMap(trip) { this._leave(); this.mode = 'map'; this._frame3(); this.clearTo = 1; this.warmTo = 0; this.sound.setMood('menu'); this.ui.map(trip); }
    /* On to the next level by way of the map, so you see how far you have come. */
    onward() { const from = this.level.id, fresh = !!this.fresh; this.fresh = false; this.toMap({ from, fresh }); }
    arrived(id) { if (this.mode === 'map') this.ui.before_level(LEVELS[id - 1], this._stuck(id)); }
    _leave() { this.ui.close(); this.stage.token = null; this.game = null; this.later = null; if (this.ui.atlas) this.ui.atlas.close(); document.querySelector('#flies').textContent = ''; }

    async play(id, { seed, help, resume } = {}) {
      const level = LEVELS[id - 1], list = (FW.STARTS && FW.STARTS[id]) || [id * 7 + 1]; let pick = seed; if (pick === undefined) { do pick = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && pick === this.lastSeed); }
      this._leave(); this.free = false; this.level = level; this.lastSeed = this.seed = pick; this.help = !!help; this.log = [];
      const game = new Game(level, pick, help ? { assist: [SPEC.GUST_H, SPEC.THUNDER] } : {}); if (resume) for (const a of resume) { const r = a.length > 1 ? game.swap(a[0], a[1]) : a[0] < 0 ? game.burst() : game.tap(a[0]); if (!r) break; this.log.push(a); }
      await this._enter(level, game); this._keep();
      const t = level.teach; if (t && !this.save.seen[t.key] && !resume) this.ui.teach(t); else this._begin(!!resume); if (game.status === 'won') this._win(); else if (game.status === 'lost') this._lose();
    }
    async _enter(level, game) {
      const w = WORLDS[level.world].id; this.world = w; this.sound.setWorld(w); this.gfx.setPlace(w); this.game = game; this.mode = 'play'; this.warmTo = 0; this.ui.level(level, game, this.free); this.stage.load(game, level, this.slot()); this._sky(); this.sound.setMood('calm'); this.idle = 0; this.stage.cursor = -1; this.over = false;
    }
    _begin(quiet) { const t = this.level.teach; if (t && t.show && !quiet && this.game.moveCount === 0) this.stage.point(t.show.map(([r, c]) => r * this.game.geo.W + c)); this._mood(); const g = this.game; if (!this.free) this.ui.say(`Level ${this.level.id}, ${this.level.name}. ${g.moves} moves.`); }

    dream(place) { this._leave(); this.free = true; this.log = []; const w = place === undefined ? this.dreamAt || 0 : place % 6; this.dreamAt = w; const level = { id: 0, name: 'Daydream', world: w, colors: [[0, 1, 2, 3, 4], [0, 1, 2, 3, 5], [0, 1, 3, 4, 5], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4], [0, 1, 3, 4, 5]][w], goals: [{ type: 'collect', kind: 'sun', need: 1e9 }], board: Array(8).fill('........'), moves: 1e6, stars: [0, 1e9, 1e9] }; this.level = level; this._enter(level, new Game(level, (Math.random() * 1e9) | 0)); this.clearTo = 1; this._begin(true); }

    /* What to remember so that this exact game can be picked up again. */
    _keep() { this.save.now = this.free || !this.game || this.game.status !== 'play' ? null : { id: this.level.id, seed: this.seed, help: this.help, log: this.log }; this.store(); }

    /* ---- A turn ---- */
    _progress() { const g = this.game.goals; return g.reduce((a, x) => a + (1 - Math.min(1, x.left / Math.max(1, x.need))), 0) / g.length; }
    _sky() { this.clearTo = this.free ? 1 : 0.68 + 0.3 * this._progress(); }
    _mood() { if (!this.game) return; const low = !this.free && this.game.status === 'play' && this.game.moves <= 5; this.moodFor = 0; this.sound.setMood(low ? 'low' : 'play'); }

    async turn(kind, a, b) {
      const s = this.stage, g = this.game; if (!g || this.ui.open || this.over) return; this.idle = 0; if (s.busy) { this._hurry(); return; } s.picked = -1;
      let res; if (kind === 'swap') { if (!g.isLegal(a, b)) { await s.refuse(a, b); return; } res = g.swap(a, b); this.log.push([a, b]); } else if (kind === 'tap') { res = g.tap(a); this.log.push([a]); } else { res = g.burst(); this.log.push([-1]); }
      if (!res) return; if (this.free) g.moves = 1e6; s.point(null); this.ui.moves(g.moves); this._keep(); if (kind === 'burst') { this.sound.setMood('burst'); this.moodFor = 9000; } else this._mood();
      const game = g; const ok = await s.play(res); if (!ok || this.game !== game) return;
      for (let i = 0; i < g.goals.length && !this.free; i++) { if (g.goals[i].left > this.ui.goalNow[i]) this.ui.goalUp(i, g.goals[i].left); else this.ui.goal(i, g.goals[i].left, true); } this.ui.score(g.score); this.ui.meter(g.meter); this._sky();
      if (res.steps >= 4 && g.status === 'play') { this.sound.setMood('chain'); this.moodFor = 7000; } if (g.status === 'won') this._win(); else if (g.status === 'lost') this._lose();
    }

    async _win() {
      const g = this.game, l = this.level, s = this.stage; this.over = true; this.save.now = null; this.clearTo = 1; this.warmTo = 0.85; this.ui.word('Golden Hour', 'gold'); s.joy = true; this.sound.gold(); s.clock.speed = 0.3; this.slowFor = 420; this.skip = false;
      const res = g.finale(), stars = 1 + (g.score >= l.stars[1] ? 1 : 0) + (g.score >= l.stars[2] ? 1 : 0), best = g.score > (this.save.best[l.id] || 0); this.fresh = !this.isOpen(l.id + 1) || !this.save.stars[l.id]; this.save.stars[l.id] = Math.max(stars, this.save.stars[l.id] || 0); if (best) this.save.best[l.id] = g.score; this.save.losses[l.id] = 0; this.store();
      this.fx.confetti(this.gfx.w, -20, 90); await s.clock.wait(520); if (this.game !== g) return; const show = s.play(res); if (this.skip) s.skip(); await show; if (this.game !== g) return; this.ui.moves(0); this.ui.score(g.score); await s.clock.wait(260); if (this.game !== g) return; this.fx.confetti(this.gfx.w, -20, 60); this.ui.won(l, stars, g.score, best);
    }
    /* Touching the board jumps to the end of a chain, and skips the celebration after a win. */
    _hurry() { if (this.over && this.game && this.game.status === 'won') { this.skip = true; this.slowFor = 0; this.stage.clock.speed = 1; } this.stage.skip(); }
    async _lose() { const g = this.game, l = this.level; this.over = true; this.save.now = null; this.save.losses[l.id] = (this.save.losses[l.id] || 0) + 1; this.store(); this.sound.setMood('calm'); this.sound.lose(); await this.stage.clock.wait(520); if (this.game === g) this.ui.lost(l, g.goals.map((x) => ({ ...x })), this.save.losses[l.id]); }

    /* A good move, by looking at what each one would clear. */
    hint() {
      const g = this.game; if (!g || this.stage.busy || this.over) return; let best = null, bs = -1e9; const need = (q) => q.goals.reduce((a, x) => a + (x.left / Math.max(1, x.need)) * 60, 0), before = need(g);
      for (const m of g.legalMoves()) { const q = g.preview(m), v = before - need(q) + q.stats.pops * 0.12 + q.stats.made.reduce((a, n, i) => a + n * [0, 2, 2, 2, 3, 5][i], 0) - (m.b < 0 ? 1.5 : 0); if (v > bs) { bs = v; best = m; } } if (best) this.stage.point(best.b < 0 ? [best.a] : [best.a, best.b]);
    }

    act(what, d = {}) {
      const id = +d.id, ui = this.ui; switch (what) {
        case 'continue': { const n = this.save.now; if (n) this.play(n.id, { seed: n.seed, help: n.help, resume: n.log }); else ui.before_level(LEVELS[this.nextLevel() - 1], this._stuck(this.nextLevel())); break; }
        case 'map': this.toMap(this.over && this.fresh && this.level.id === LEVELS.length ? { from: this.level.id } : undefined); break; case 'title': this.toTitle(); break; case 'daydream': this.dream(); break; case 'place': this.dream((this.dreamAt || 0) + 1); break;
        case 'level': if (this.isOpen(id)) ui.before_level(LEVELS[id - 1], this._stuck(id)); break; case 'go': this.play(id, { help: !!d.help }); break;
        case 'next': this.onward(); break; case 'land': ui.atlas.land(id); break; case 'whole': ui.atlas.toggle(); break; case 'new': this.play(this.level.id, { help: !!d.help }); break; case 'same': this.play(this.level.id, { seed: this.seed, help: this.help }); break;
        case 'skip': this.save.skipped[this.level.id] = true; this.store(); this.fresh = false; this.onward(); break;
        case 'settings': ui.pause(null); break; case 'view': this.setView(!this.view3); break; case 'pause': ui.pause(this.level, this.free); break;
        case 'got': this.save.seen[this.level.teach.key] = true; this.store(); ui.close(); this._begin(); break;
        case 'shut': { const lost = this.over && this.mode === 'play'; ui.close(); if (lost) this.toMap(); break; }
        case 'hint': this.hint(); break; case 'burst': if (this.game && this.game.meter >= METER_MAX) this.turn('burst'); break; case 'mute': this.save.set.mute = !this.save.set.mute; if (!this.save.set.mute && !this.save.set.music && !this.save.set.sounds) { this.save.set.music = 0.7; this.save.set.sounds = 0.9; } this._apply(); this.store(); break; default:
      }
    }
    _stuck(id) { return (this.save.losses[id] || 0) >= 3; }

    /* ---- Touch, mouse and keyboard ---- */
    _listen() {
      const c = this.canvas; let s = this.stage, down = null; this.onView = () => { s = this.stage; down = null; }; const spot = (e) => s.cellAt(e.clientX, e.clientY);
      c.addEventListener('pointerdown', (e) => {
        this.sound.unlock(); if (this.mode !== 'play' || !this.game || this.ui.open) return; this.later = null; if (s.busy || this.over) { this._hurry(); down = this.over ? null : { late: true, x: e.clientX, y: e.clientY }; return; } const i = spot(e); s.cursor = -1; if (i < 0 || !this.game._loose(i)) { s.picked = -1; return; } this.idle = 0;
        if (s.picked >= 0 && s.picked !== i && this._near(s.picked, i)) { const a = s.picked; s.picked = -1; this.turn('swap', a, i); return; } down = { i, x: e.clientX, y: e.clientY, was: s.picked === i }; const p = s.find(i); if (p) { s.hold(p); s._feel(p, 'joy', 400); down.p = p; } try { c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events have no pointer to hold */ }
      });
      c.addEventListener('pointermove', (e) => {
        if (!down) return; if (down.late) { /* the touch began during a chain: take it up once the board is still */ if (s.busy || !this.game) return; const i = s.cellAt(down.x, down.y); if (i < 0 || !this.game._loose(i)) { down = null; return; } down = { i, x: down.x, y: down.y, was: false, p: s.find(i) }; if (down.p) s.hold(down.p); } const dx = e.clientX - down.x, dy = e.clientY - down.y, u = s.cell, flat = Math.abs(dx) > Math.abs(dy), d = flat ? dx : dy; if (down.p) { const m = u * 0.32; s.drag(down.p, down.i, flat ? Math.max(-m, Math.min(m, dx * 0.8)) : 0, flat ? 0 : Math.max(-m, Math.min(m, dy * 0.8))); }
        if (Math.abs(d) > u * 0.36) { const { W } = this.game.geo, i = down.i, j = i + (flat ? Math.sign(dx) : Math.sign(dy) * W), p = down.p; down = null; s.picked = -1; const ok = j >= 0 && j < this.game.geo.N && this.game.geo.real[j] && (!flat || ((i / W) | 0) === ((j / W) | 0)) && this.game._loose(j); if (ok) { if (p) { p.x += p.dx / u; p.y += p.dy / u; p.dx = p.dy = 0; } this.turn('swap', i, j); } else if (p) { s.drop(p); p.tlv += 5; this.sound.nope(); } }
      });
      const up = () => { if (!down) return; if (down.late) { this.later = { x: down.x, y: down.y, t: performance.now() }; down = null; return; } const { i, p, was } = down; down = null; if (p) s.drop(p); if (!this.game || s.busy) return; this._tapped(i, was); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { if (down && down.p) s.drop(down.p); down = null; });

      root.addEventListener('keydown', (e) => { document.body.classList.add('keys');
        if (e.metaKey || e.ctrlKey || e.altKey) return; this.sound.unlock(); const k = e.key, ui = this.ui; if (ui.open) { if (k === 'Escape' && ui.back) this.act(ui.back); return; } if (this.mode === 'map') { const m = ui.atlas; if (m && m.box.classList.contains('trip')) { if (k === ' ' || k === 'Enter' || k === 'Escape') { e.preventDefault(); m.skip(); } } else if (k === 'Escape') this.toTitle(); return; } if (this.mode !== 'play' || !this.game) return; const on = document.activeElement, button = on && on.tagName === 'BUTTON'; const { W, H, real, cells } = this.game.geo, step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[k];
        if (step) { e.preventDefault(); if (button) on.blur(); if (s.cursor < 0) { s.cursor = cells[Math.floor(cells.length / 2)]; return; } let r = (s.cursor / W) | 0, q = s.cursor % W; const next = () => { r += step[0]; q += step[1]; return r >= 0 && q >= 0 && r < H && q < W; }; if (s.picked >= 0) { if (next() && real[r * W + q]) { const a = s.picked; s.picked = -1; s.cursor = r * W + q; this.turn('swap', a, r * W + q); } return; } while (next()) if (real[r * W + q]) { s.cursor = r * W + q; break; } return; }
        if ((k === ' ' || k === 'Enter') && !button) { e.preventDefault(); if (s.busy || this.over) { this._hurry(); return; } const i = s.cursor; if (i < 0) { s.cursor = cells[Math.floor(cells.length / 2)]; return; } if (this.game.type[i] === TYPE.SPECIAL && s.picked < 0) { this.turn('tap', i); return; } if (this.game._loose(i)) { s.picked = s.picked === i ? -1 : i; this.sound.swap(); } return; }
        if (k === 'Escape') { if (s.picked >= 0) s.picked = -1; else this.act('pause'); } else if (k === 'h' || k === 'H') this.act('hint'); else if (k === 's' || k === 'S') this.act('burst'); else if (k === 'm' || k === 'M') this.act('mute');
      });
      root.addEventListener('resize', () => this.resize()); root.addEventListener('pagehide', () => { if (this.view3) this._mark('closed'); }); document.addEventListener('visibilitychange', () => { if (this.view3) this._mark(document.hidden ? 'closed' : 'open'); this.sound.sleep(document.hidden); this.last = performance.now(); }); root.addEventListener('pointerdown', () => { document.body.classList.remove('keys'); this.sound.unlock(); }, true); c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.store(); root.location.reload(); });
    }
    _tapped(i, again) { const s = this.stage; if (this.game.type[i] === TYPE.SPECIAL) this.turn('tap', i); else { s.picked = again ? -1 : i; if (!again) this.sound.swap(); } }
    _near(a, b) { const { W } = this.game.geo; return Math.abs(((a / W) | 0) - ((b / W) | 0)) + Math.abs((a % W) - (b % W)) === 1; }
  }

  FW.App = App;
})(typeof globalThis !== 'undefined' ? globalThis : this);
