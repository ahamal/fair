/* Plays the sounds and the music.

   One musical clock runs all the time. It knows which chord is sounding, so every match
   can play a note that fits, and chain steps can land on the beat. The music is written
   as notes and played live, layer by layer, so that it can follow the game. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const { SR, midi, NOTES, HITS, LOOPS, padLoop, echo } = FW.synth;

  const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10] };
  const FIVE = { major: [0, 1, 2, 4, 5], lydian: [0, 1, 2, 4, 5], mixolydian: [0, 1, 2, 4, 5], dorian: [0, 2, 3, 4, 6], minor: [0, 2, 3, 4, 6] };

  /* root: home note. chords: one per bar, as steps of the scale. tune: [beat, step of the
     scale, length in beats]. pulse: eighth notes, as chord notes (-1 is a rest). */
  const SONGS = {
    dawn: { bpm: 92, root: 55, mode: 'major', chords: [0, 4, 5, 3, 0, 3, 4, 0], pulse: [0, 2, 1, 2, 3, 2, 1, 2], band: ['kite', 'sun', 'moon'], drums: 0.5,
      tune: [[0, 4, 1], [1, 2, 0.5], [1.5, 4, 0.5], [2, 7, 1.5], [3.5, 6, 0.5], [4, 4, 2], [6, 1, 1], [7, 2, 1], [8, 5, 1], [9, 4, 0.5], [9.5, 2, 0.5], [10, 4, 1.5], [11.5, 2, 0.5], [12, 0, 2], [14, 2, 1], [15, 3, 1], [16, 4, 1], [17, 2, 0.5], [17.5, 4, 0.5], [18, 7, 1.5], [19.5, 8, 0.5], [20, 9, 1.5], [21.5, 7, 0.5], [22, 5, 1], [23, 7, 1], [24, 8, 1.5], [25.5, 6, 0.5], [26, 4, 1], [27, 6, 1], [28, 7, 3]] },
    harbour: { bpm: 84, root: 50, mode: 'dorian', chords: [0, 3, 0, 6, 2, 6, 3, 0], pulse: [0, -1, 1, 2, -1, 1, 3, -1], band: ['vibes', 'vibes', 'cloud'], drums: 0.3,
      tune: [[0, 0, 1.5], [1.5, 2, 0.5], [2, 4, 2], [4, 5, 1.5], [5.5, 4, 0.5], [6, 3, 2], [8, 2, 1], [9, 4, 1], [10, 7, 2], [12, 6, 1.5], [13.5, 4, 0.5], [14, 6, 2], [16, 6, 1.5], [17.5, 7, 0.5], [18, 9, 2], [20, 8, 1.5], [21.5, 6, 0.5], [22, 6, 2], [24, 5, 1], [25, 7, 1], [26, 5, 1], [27, 3, 1], [28, 4, 1], [29, 2, 1], [30, 0, 2]] },
    frost: { bpm: 80, root: 52, mode: 'lydian', chords: [0, 1, 0, 4, 5, 1, 4, 0], pulse: [0, -1, 2, -1, 3, -1, 1, -1], band: ['cloud', 'moon', 'cloud'], drums: 0,
      tune: [[0, 4, 3], [3, 6, 1], [4, 5, 3], [7, 3, 1], [8, 4, 2], [10, 7, 2], [12, 6, 3], [15, 4, 1], [16, 9, 3], [19, 7, 1], [20, 8, 2], [22, 5, 2], [24, 6, 2], [26, 8, 2], [28, 7, 4]] },
    cliffs: { bpm: 104, root: 57, mode: 'mixolydian', chords: [0, 6, 3, 0, 0, 6, 3, 4], pulse: [0, 1, 2, 3, 2, 1, 2, 1], band: ['leaf', 'flute', 'kite'], drums: 0.9,
      tune: [[0, 4, 0.5], [0.5, 4, 0.5], [1, 2, 0.5], [1.5, 4, 0.5], [2, 7, 1], [3, 4, 1], [4, 6, 1], [5, 5, 0.5], [5.5, 3, 0.5], [6, 1, 1], [7, 3, 1], [8, 5, 0.5], [8.5, 5, 0.5], [9, 3, 0.5], [9.5, 5, 0.5], [10, 7, 1], [11, 5, 1], [12, 4, 3], [16, 4, 0.5], [16.5, 4, 0.5], [17, 2, 0.5], [17.5, 4, 0.5], [18, 7, 1], [19, 9, 1], [20, 8, 1], [21, 6, 1], [22, 8, 1], [23, 10, 1], [24, 10, 1], [25, 7, 1], [26, 5, 1], [27, 7, 1], [28, 8, 1], [29, 6, 1], [30, 4, 2]] },
    storm: { bpm: 96, root: 52, mode: 'minor', chords: [0, 5, 2, 6, 0, 5, 3, 4], pulse: [0, 0, 2, 0, 3, 0, 2, 1], band: ['leaf', 'vibes', 'moon'], drums: 1,
      tune: [[0, 0, 1.5], [1.5, 0, 0.5], [2, 2, 1], [3, 4, 1], [4, 5, 2], [6, 4, 1], [7, 2, 1], [8, 4, 1.5], [9.5, 2, 0.5], [10, 6, 2], [12, 6, 1], [13, 5, 1], [14, 3, 2], [16, 7, 1.5], [17.5, 7, 0.5], [18, 9, 1], [19, 7, 1], [20, 9, 2], [22, 7, 1], [23, 5, 1], [24, 7, 1], [25, 5, 1], [26, 3, 2], [28, 4, 1], [29, 6, 1], [30, 4, 2]] },
    aurora: { bpm: 76, root: 58, mode: 'major', chords: [0, 5, 3, 4, 0, 2, 3, 4], pulse: [0, -1, -1, 2, -1, -1, 3, -1], band: ['moon', 'cloud', 'moon'], drums: 0,
      tune: [[0, 2, 2], [2, 4, 2], [4, 7, 3], [7, 5, 1], [8, 5, 2], [10, 3, 2], [12, 4, 4], [16, 4, 2], [18, 7, 2], [20, 9, 3], [23, 6, 1], [24, 7, 2], [26, 5, 2], [28, 6, 2], [30, 4, 2]] },
  };

  /* Which layers sound in each mood: pad, bass, pulse, second tune, sparkle, drums. */
  const MOODS = {
    off: [0, 0, 0, 0, 0, 0], menu: [1, 0.6, 0.55, 0, 0, 0], calm: [1, 0.5, 0.3, 0, 0, 0], play: [1, 1, 0.9, 0, 0, 0.7],
    chain: [1, 1, 1, 0.9, 0.5, 1], burst: [1, 1, 1, 1, 1, 1], low: [0.95, 0, 0.45, 0, 0, 0], rest: [0.12, 0, 0, 0, 0, 0], tune: [0.9, 0.9, 0.5, 0, 0.35, 0.6],
  };
  const LAYERS = ['pad', 'bass', 'pulse', 'second', 'sparkle', 'drums'];
  const LEVEL = { pad: 0.028, bass: 0.2, pulse: 0.17, second: 0.14, sparkle: 0.09, drums: 0.15 };
  const PITCHES = [54, 60, 66, 72, 78, 84, 90, 96];

  class Sound {
    constructor() {
      this.ctx = null; this.raw = new Map(); this.bank = new Map();
      this.level = { music: 0.75, sounds: 0.9 };
      this.world = 'dawn'; this.mood = 'menu'; this.voices = []; this.last = {};
      this.start = 0; this.lastStart = -1; this.playingTune = 0; this.vibrate = true; this.quietUntil = 0;
      this.lowMoves = false;
    }

    /* Work out all samples ahead of time, a few per frame. */
    async prepare() {
      const jobs = [];
      for (const k of ['sun', 'drop', 'leaf', 'moon', 'kite', 'cloud', 'vibes', 'flute']) for (const m of PITCHES) if (!(k === 'vibes' || k === 'flute') || m <= 84) jobs.push(['n:' + k + m, () => NOTES[k](midi(m))]);
      for (const m of [31, 37, 43, 49]) jobs.push(['n:bass' + m, () => NOTES.bass(midi(m))]);
      for (const m of [50, 57, 64]) jobs.push(['pad' + m, () => padLoop(midi(m))]);
      for (const k of Object.keys(HITS)) jobs.push(['h:' + k, HITS[k]]);
      jobs.push(['echo0', () => echo(0)], ['echo1', () => echo(1)]);
      let t = performance.now();
      for (const [key, run] of jobs) { this.raw.set(key, run()); if (performance.now() - t > 9) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } }
      this.prepared = true;
      if (this.ctx) this._fill();
    }

    /* Browsers only allow sound after a tap. */
    unlock() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
        this.build(new AC({ latencyHint: 'interactive' }));
        this.timer = setInterval(() => this._tick(), 25);
      }
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
    }
    sleep(hidden) { if (!this.ctx) return; if (hidden) this.ctx.suspend(); else this.ctx.resume().then(() => this._restart()); }

    build(ctx) {
      this.ctx = ctx;
      const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
      // Set by measurement: busy play comes out near -19 LUFS, with peaks below -2 dB.
      this.trim = g(0.82, ctx.destination);
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14; lim.connect(this.trim);
      this.master = g(1, lim);
      this.sfx = g(this.level.sounds, this.master);
      this.music = g(this.level.music, this.master); this.duckGain = g(1, this.music);
      this.amb = g(1, this.music);
      this.send = g(1); this.room = ctx.createConvolver(); this.send.connect(this.room); this.room.connect(g(0.5, this.master));
      this.layer = {}; LAYERS.forEach((k) => { this.layer[k] = g(0, this.duckGain); });
      this.musicSend = g(0.3, this.send); this.duckGain.connect(this.musicSend);
      this._fill(); this._restart(); this._ambience(); this.setMood(this.mood, true);
    }
    _fill() {
      if (!this.prepared) return;
      for (const [k, y] of this.raw) if (!this.bank.has(k)) this.bank.set(k, this._buffer([y]));
      // The echo must be stored at the rate the device plays at, or the browser refuses it.
      const e = this.ctx.createBuffer(2, this.raw.get('echo0').length, this.ctx.sampleRate); [0, 1].forEach((i) => e.getChannelData(i).set(this.raw.get('echo' + i))); this.room.buffer = e; this._ambience();
    }
    _buffer(chs) { const b = this.ctx.createBuffer(chs.length, chs[0].length, SR); chs.forEach((c, i) => b.getChannelData(i).set(c)); return b; }

    setVolume(kind, v) { this.level[kind] = v; const n = kind === 'music' ? this.music : this.sfx; if (n) n.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }

    /* ---- The musical clock ---- */

    get song() { return SONGS[this.world]; }
    get beat() { return 60 / this.song.bpm; }
    _restart() { this.t0 = this.ctx.currentTime + 0.12; this.step = 0; this.bar = 0; }
    setWorld(id) { if (id === this.world) return; this.world = id; this.start = 0; if (this.ctx) { this._restart(); this._ambience(); this.playingTune = 0; } }
    setMood(m, now) { this.mood = m; if (!this.ctx) return; const v = MOODS[m] || MOODS.play, t = this.ctx.currentTime; LAYERS.forEach((k, i) => this.layer[k].gain.setTargetAtTime(v[i], now ? t : t + 0.05, m === 'off' ? 0.12 : 0.55)); }
    chordAt(t) { const s = this.song, bar = Math.max(0, Math.floor((t - this.t0) / (this.beat * 4) + 1e-4)); return s.chords[bar % s.chords.length]; }
    /* A step of the scale as a note number. */
    note(deg, base = this.song.root) { const sc = SCALE[this.song.mode]; const o = Math.floor(deg / 7); return base + o * 12 + sc[deg - o * 7]; }
    ladder() { const s = this.song, five = FIVE[s.mode]; let base = s.root; while (base < 64) base += 12; const out = []; for (let i = 0; i < 11; i++) out.push(this.note(five[i % 5] + 7 * Math.floor(i / 5), base)); return out; }
    /* Seconds until the next sixteenth note, for lining chain steps up with the music. */
    untilGrid(from = 0) { if (!this.ctx || this.ctx.state !== 'running') return 0; const g = this.beat / 4, t = this.ctx.currentTime + from - this.t0; return (Math.ceil(t / g - 1e-3) * g - t); }

    /* ---- Playing one sound ---- */

    _play(key, { at = 0, gain = 1, rate = 1, pan = 0, send = 0, to, loop = false, len = 0, cut = 0 } = {}) {
      const b = this.bank.get(key), c = this.ctx; if (!b || !c || c.state === 'suspended' || !Number.isFinite(rate * gain * (at + 1))) return null;
      const t = c.currentTime + Math.max(0, at), s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; s.playbackRate.value = rate; s.loop = loop; g.gain.value = gain; s.connect(g);
      let out = g; if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; g.connect(f); out = f; }
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); out.connect(p); out = p; }
      out.connect(to || this.sfx); let sn = null; if (send) { sn = c.createGain(); sn.gain.value = send * (to ? 1 : this.level.sounds); out.connect(sn); sn.connect(this.send); }
      s.start(t); if (len) { g.gain.setTargetAtTime(0, t + len, 0.03); s.stop(t + len + 0.25); }
      const v = { s, g, t }; s.onended = () => { g.disconnect(); if (out !== g) out.disconnect(); if (sn) sn.disconnect(); const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); };
      if (!to && !loop) { this.voices.push(v); if (this.voices.length > 26) { const old = this.voices.shift(); old.g.gain.setTargetAtTime(0, c.currentTime, 0.012); try { old.s.stop(c.currentTime + 0.08); } catch (e) { /* already stopped */ } } }
      return v;
    }
    tone(inst, m, o = {}) { const list = inst === 'bass' ? [31, 37, 43, 49] : PITCHES; let best = list[0]; for (const p of list) if (Math.abs(p - m) < Math.abs(best - m) && this.bank.has('n:' + inst + p)) best = p; return this._play('n:' + inst + best, { ...o, rate: Math.pow(2, (m - best) / 12 + (o.wide ? 0 : (Math.random() - 0.5) * 0.0035)), gain: (o.gain === undefined ? 0.5 : o.gain) * (0.92 + Math.random() * 0.16) }); }
    hit(key, o = {}) { const now = this.ctx ? this.ctx.currentTime : 0, gap = o.gap || 0.02; if (now + (o.at || 0) - (this.last[key] || -1) < gap) return null; this.last[key] = now + (o.at || 0); return this._play('h:' + key, { ...o, rate: (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.vary === undefined ? 0.1 : o.vary)), gain: (o.gain === undefined ? 0.5 : o.gain) * (0.88 + Math.random() * 0.24) }); }
    duck(depth = 0.5, back = 0.5) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.duckGain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.02); g.setTargetAtTime(1, t + 0.12, back / 2.5); }
    buzz(ms) { if (this.vibrate && root.navigator && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } }

    /* ---- What the game asks for ---- */

    /* A match. `step` counts along a chain: each one climbs the five-note scale. */
    match(kind, count, step, pan = 0) {
      if (!this.ctx) return; const c = this.ctx, lad = this.ladder(), ch = this.chordAt(c.currentTime), tones = [0, 2, 4].map((k) => (ch + k) % 7), five = FIVE[this.song.mode];
      if (step <= 1) { const ok = [0, 1, 2, 3, 4].filter((i) => tones.includes(five[i]) && i !== this.lastStart); this.start = ok.length ? ok[Math.floor(Math.random() * ok.length)] : 0; this.start = Math.min(this.start, 3); this.lastStart = this.start; }
      const i = Math.min(10, this.start + step - 1), inst = FW.KINDS[kind], g = 0.44 + Math.min(step, 6) * 0.022;
      this.tone(inst, lad[i], { gain: g, pan, send: 0.2 + Math.min(step, 8) * 0.03 });
      if (count >= 4) this.tone(inst, lad[Math.min(10, i + 2)], { gain: g * 0.8, pan, send: 0.3, at: 0.07 });
      if (count >= 5) this.tone(inst, lad[Math.min(10, i + 4)] , { gain: g * 0.75, pan, send: 0.35, at: 0.14 });
      if (step >= 4) this.tone('moon', lad[Math.max(0, Math.min(10, i) - 2)], { gain: 0.16 + step * 0.008, pan: -pan, send: 0.5 });
      if (step >= 7) this.tone('cloud', lad[Math.min(10, i)] - 12, { gain: 0.22, send: 0.6 });
      this.hit('pop', { gain: 0.16, rate: 0.9 + step * 0.05, pan, gap: 0.05 }); this.buzz(count >= 4 ? 15 : 10);
    }
    /* The end of a chain comes home to the chord. */
    settle(steps) { if (!this.ctx || steps < 3) return; const ch = this.chordAt(this.ctx.currentTime), b = this.song.root + (this.song.root < 56 ? 12 : 0), n = Math.min(4, 1 + Math.floor(steps / 2)); for (let k = 0; k < n; k++) this.tone(k % 2 ? 'cloud' : 'moon', this.note(ch + [0, 2, 4, 7][k], b), { gain: 0.24, at: 0.02 + k * 0.045, send: 0.6, pan: (k - 1.5) * 0.25 }); }

    swap() { this.hit('tick', { gain: 0.3, rate: 0.92 }); }
    nope() { this.hit('nope', { gain: 0.32, vary: 0.02 }); }
    land(pan, n) { this.hit('land', { gain: 0.1 + Math.min(n, 6) * 0.012, pan, gap: 0.028, vary: 0.3 }); }
    make(spec, pan) { this.hit('make', { gain: 0.3, pan, send: 0.35 }); const ch = this.chordAt(this.ctx ? this.ctx.currentTime : 0), b = this.song.root + 24; [0, 2, spec > 3 ? 4 : 2].forEach((k, i) => this.tone('cloud', this.note(ch + k, b), { gain: 0.2, at: 0.1 + i * 0.05, send: 0.5, pan })); }
    /* Wind with the current chord inside it: noise through filters tuned to the notes. */
    gust(pan = 0, big = 1) {
      if (!this.ctx) return; this.hit('wind', { gain: 0.42 * big, pan, send: 0.25, gap: 0.045, vary: 0.2 });
      const c = this.ctx, t = c.currentTime, ch = this.chordAt(t), src = this.bank.get('h:wind'); if (!src || t - (this.last.reed || 0) < 0.07) return; this.last.reed = t;
      [0, 2, 4, 7].forEach((k, i) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = src; s.playbackRate.value = 0.8 + i * 0.05; f.type = 'bandpass'; f.Q.value = 34; f.frequency.value = midi(this.note(ch + k, this.song.root + (this.song.root < 56 ? 24 : 12))); g.gain.value = 0.95 * big; s.connect(f); f.connect(g); g.connect(this.sfx); g.connect(this.send); s.start(t + i * 0.035); s.onended = () => g.disconnect(); });
      this.duck(0.62, 0.4); this.buzz(20);
    }
    comet(ms, pan = 0) {
      if (!this.ctx) return; const d = ms / 1000; this.hit('rise', { gain: 0.26, pan, gap: 0.06, rate: 0.6 / d });
      const lad = this.ladder(); for (let i = 0; i < 6; i++) this.tone('cloud', lad[Math.min(10, i + 2)] + 12, { gain: 0.07 + i * 0.016, at: (d * (i + 1)) / 7.4, send: 0.5, pan: pan * (1 - i / 3) });
    }
    impact(pan = 0) { this.hit('thump', { gain: 0.4, pan, gap: 0.04 }); this.hit('shatter', { gain: 0.2, pan, send: 0.3, gap: 0.05 }); const ch = this.chordAt(this.ctx ? this.ctx.currentTime : 0); [0, 4].forEach((k, i) => this.tone('moon', this.note(ch + k, this.song.root + 24), { gain: 0.22, at: i * 0.03, pan, send: 0.5 })); this.buzz(18); }
    charge(ms) { this.hit('creep', { gain: 0.5, rate: 550 / Math.max(ms, 120) / 1.8, gap: 0.08 }); }
    thunder(size = 1, pan = 0) { this.duck(0.42, 0.9); this.hit('crack', { gain: 0.5 + 0.12 * size, pan, send: 0.4, gap: 0.05 }); this.hit('boom', { gain: 0.42 + 0.14 * size, gap: 0.05 }); this.hit('roll', { gain: 0.3 + 0.12 * size, at: 0.05, send: 0.25, gap: 0.12, pan: pan * 0.5 }); this.buzz(28); }
    link(i, pan = 0) { const lad = this.ladder(), n = Math.min(10, i % 11); this.tone('moon', lad[n], { gain: 0.24, pan, send: 0.45 }); this.tone('cloud', lad[n] + 12, { gain: 0.1, pan, send: 0.5 }); }
    prism() { this.duck(0.55, 1); this.hit('rise', { gain: 0.2, rate: 1.5 }); }
    combo(size) { this.duck(0.3, 1.1); this.hit('make', { gain: 0.42, rate: 0.7, send: 0.5 }); const ch = this.chordAt(this.ctx ? this.ctx.currentTime : 0), b = this.song.root; [0, 2, 4, 7, 9].forEach((k, i) => { this.tone('sun', this.note(ch + k, b), { gain: 0.3, at: i * 0.022, send: 0.4, pan: (i - 2) * 0.2 }); if (size > 1) this.tone('moon', this.note(ch + k, b + 12), { gain: 0.18, at: 0.05 + i * 0.022, send: 0.6 }); }); this.buzz([20, 30, 40]); }
    burst() { if (!this.ctx) return; this.duck(0.5, 1.6); const ch = this.chordAt(this.ctx.currentTime), b = this.song.root + (this.song.root < 56 ? 12 : 0); for (let i = 0; i < 9; i++) this.tone(i % 2 ? 'cloud' : 'kite', this.note(ch + [0, 2, 4, 7, 9, 11, 14, 16, 18][i], b), { gain: 0.22 + i * 0.012, at: i * 0.075, send: 0.6, pan: (i - 4) * 0.12 }); this.hit('shuffle', { gain: 0.2, send: 0.4 }); [0, 2, 4].forEach((k) => this.tone('vibes', this.note(ch + k, b), { gain: 0.26, at: 0.1, send: 0.5 })); }
    ready() { if (!this.ctx) return; const ch = this.chordAt(this.ctx.currentTime); [0, 4, 7].forEach((k, i) => this.tone('moon', this.note(ch + k, this.song.root + 24), { gain: 0.2, at: i * 0.09, send: 0.5 })); }

    mist(left, pan) { this.hit('puff', { gain: 0.2, rate: left ? 0.9 : 1.15, pan, gap: 0.03 }); }
    gloom(left, pan) { if (left) this.hit('sigh', { gain: 0.24, pan, gap: 0.05, rate: 0.85 + left * 0.06, vary: 0.16 }); else { this.hit('cheer', { gain: 0.3, pan, gap: 0.06, vary: 0.2, send: 0.2 }); this.hit('puff', { gain: 0.16, pan, gap: 0.04 }); } }
    frost(left, pan) { this.hit(left ? 'ice' : 'shatter', { gain: left ? 0.24 : 0.28, pan, gap: 0.03, send: 0.25 }); }
    smog(pan) { this.hit('smog', { gain: 0.3, pan, gap: 0.05 }); }
    creep(pan) { this.hit('creep', { gain: 0.42, pan }); }
    grey(share, pan) { if (share <= 0) { this.hit('laugh', { gain: 0.6, send: 0.35, vary: 0 }); this.combo(1); } else this.hit(share > 0.5 ? 'hum' : 'huh', { gain: 0.42, pan, gap: 0.07, rate: 1.24 - share * 0.3 }); }
    seed(pan) { const lad = this.ladder(); [0, 2, 4, 5].forEach((k, i) => this.tone('leaf', lad[k], { gain: 0.3, at: i * 0.07, pan, send: 0.4 })); this.hit('pop', { gain: 0.3, rate: 1.2, pan }); }
    shuffle() { this.hit('shuffle', { gain: 0.5, send: 0.3 }); }
    goal() { this.hit('tick', { gain: 0.1, rate: 1.5, gap: 0.045 }); }
    goalDone() { const ch = this.chordAt(this.ctx ? this.ctx.currentTime : 0); [0, 2, 4].forEach((k, i) => this.tone('moon', this.note(ch + k, this.song.root + 24), { gain: 0.24, at: i * 0.06, send: 0.5 })); }
    click() { this.hit('tock', { gain: 0.26 }); }
    star(n) { const lad = this.ladder(); [0, 4].forEach((k, i) => this.tone('moon', lad[Math.min(10, n * 2 + k)], { gain: 0.36, at: i * 0.07, send: 0.6 })); this.hit('make', { gain: 0.24, rate: 0.9 + n * 0.12 }); this.buzz(15); }
    word(n) { const ch = this.chordAt(this.ctx ? this.ctx.currentTime : 0); for (let i = 0; i < Math.min(7, 2 + Math.ceil(n / 2)); i++) this.tone('cloud', this.note(ch + [0, 2, 4, 7, 9, 11, 14][i], this.song.root + 24), { gain: 0.13, at: i * 0.045, send: 0.6 }); }
    /* The place's own tune, in full. Kept for wins. */
    gold() { if (!this.ctx) return; const b = this.beat, now = this.ctx.currentTime - this.t0; this.t0 += Math.ceil(now / b + 0.2) * b; this.step = 0; this.playingTune = 1; this.setMood('tune'); }
    lose() { if (!this.ctx) return; const b = this.song.root + 12; [[4, 0], [3, 0.34], [1, 0.68]].forEach(([d, at]) => this.tone('vibes', this.note(d, b), { gain: 0.2, at, send: 0.5 })); }

    /* ---- The band ---- */

    _tick() {
      const c = this.ctx; if (!c || c.state !== 'running' || !this.prepared) return;
      const g = this.beat / 4; if (this.t0 + this.step * g < c.currentTime - 0.4) this.step = Math.ceil((c.currentTime - this.t0) / g);
      while (this.t0 + this.step * g < c.currentTime + 0.13) { if (this.step >= 0) this._score(this.step, this.t0 + this.step * g - c.currentTime); this.step++; }
    }
    _score(step, at) {
      const s = this.song, b = this.beat, six = step % 16, bar = Math.floor(step / 16), ch = s.chords[bar % s.chords.length], half = Math.floor(bar / 8), low = s.root > 54 ? s.root - 12 : s.root;
      const L = this.layer, tone = (inst, m, k, o) => this.tone(inst, m, { to: L[k], gain: LEVEL[k] * (o.v || 1), at: at + (o.at || 0), pan: o.pan || 0, len: o.len || 0 });
      // After three rounds of sixteen bars the band rests, and the weather plays alone.
      const round = Math.floor(bar / 16) % 4, resting = round === 3 && bar % 16 < 12 && !this.playingTune && this.mood !== 'burst';
      if (six === 0) { const v = resting ? 0.0 : 1; if (this.resting !== resting) { this.resting = resting; this.duckGain.gain.setTargetAtTime(v, this.ctx.currentTime + at, 1.2); } }
      if (resting) return;
      if (six === 0) this._pad(ch, at, b * 4);
      if (six === 0 || (six === 8 && bar % 2) || (six === 10 && !(bar % 2) && s.drums > 0.4)) tone('bass', this.note(six === 0 ? ch : ch + 4, low - 12) < 30 ? this.note(six === 0 ? ch : ch + 4, low) : this.note(six === 0 ? ch : ch + 4, low - 12), 'bass', { len: b * 1.6, v: six ? 0.75 : 1 });
      if (six % 2 === 0) { const p = s.pulse[(six / 2) % 8]; if (p >= 0 && !(half % 2 && six === 14)) tone(s.band[0], this.note(ch + [0, 2, 4, 7][p], s.root + (s.root < 54 ? 12 : 0)), 'pulse', { v: six % 8 === 0 ? 1.1 : 0.72, pan: six % 4 ? 0.22 : -0.22 }); }
      if (six === 2) tone(s.band[2], this.note(ch + 4, s.root + 12), 'second', { v: 0.9, pan: 0.3 });
      if (six === 8) tone(s.band[2], this.note(ch + 6 - (bar % 2), s.root + 12), 'second', { v: 0.7, pan: 0.3 });
      if (six === 12) tone(s.band[2], this.note(ch + 7, s.root + 12), 'second', { v: 0.8, pan: 0.3 });
      if (six % 4 === 2 && Math.random() < 0.55) tone('moon', this.note(ch + [0, 2, 4, 7][Math.floor(Math.random() * 4)], s.root + 24), 'sparkle', { v: 0.5 + Math.random() * 0.5, pan: Math.random() * 1.2 - 0.6 });
      if (s.drums) { if (six % 4 === 2 || (s.drums > 0.8 && six % 2 === 0)) this._play('h:shaker', { to: L.drums, gain: LEVEL.drums * s.drums * (six % 4 === 2 ? 1 : 0.5), at, pan: 0.35 }); if (six === 0 || (six === 10 && s.drums > 0.8)) this._play('h:thump', { to: L.drums, gain: LEVEL.drums * 1.5 * s.drums, at }); if (s.drums > 0.6 && six === 8) this._play('h:tock', { to: L.drums, gain: LEVEL.drums * 0.7 * s.drums, at, pan: -0.25 }); }
      if (this.playingTune) {
        const beat = (step / 4) % 32; let base = s.root + 12; while (base < 64) base += 12; if (base > 72) base -= 12;
        for (const [when, deg, len] of s.tune) if (Math.abs(when - beat) < 0.01) { const m = this.note(deg, base); this.tone(s.band[1], m, { to: this.duckGain, gain: 0.3, at, send: 0.1, len: Math.max(0.35, len * b * 1.5) }); this.tone('moon', m + (m < 76 ? 12 : 0), { to: this.duckGain, gain: 0.1, at, len: Math.max(0.35, len * b * 1.6) }); }
        if (step >= 127) this.playingTune = 0;
      }
    }
    _pad(ch, at, sec) {
      const c = this.ctx, t = c.currentTime + at, b = this.song.root > 56 ? this.song.root - 12 : this.song.root;
      [0, 2, 4, 7].forEach((k, i) => { const m = this.note(ch + k, b), src = [50, 57, 64].reduce((a, p) => (Math.abs(p - m) < Math.abs(a - m) ? p : a), 50), buf = this.bank.get('pad' + src); if (!buf) return; const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = buf; s.loop = true; s.playbackRate.value = Math.pow(2, (m - src) / 12); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + sec * 0.5); f.frequency.linearRampToValueAtTime(800, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(LEVEL.pad * [1, 0.8, 0.75, 0.5][i] * 2.4, t + 0.7); g.gain.setValueAtTime(LEVEL.pad * [1, 0.8, 0.75, 0.5][i] * 2.4, t + sec - 0.25); g.gain.linearRampToValueAtTime(0, t + sec + 0.75); s.connect(f); f.connect(g); g.connect(this.layer.pad); s.start(t, i * 0.31); s.stop(t + sec + 0.8); s.onended = () => g.disconnect(); });
    }
    _ambience() {
      if (!this.ctx || !this.prepared || this.ambWorld === this.world) return; this.ambWorld = this.world; const c = this.ctx, t = c.currentTime;
      if (this.ambV) { const o = this.ambV; o.g.gain.setTargetAtTime(0, t, 0.6); o.s.stop(t + 3); }
      const key = 'loop:' + this.world, id = this.world, go = () => { if (this.world !== id) { this.ambWorld = null; this._ambience(); return; } const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.bank.get(key); s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime({ dawn: 0.24, harbour: 0.1, frost: 0.09, cliffs: 0.1, storm: 0.22, aurora: 0.1 }[id], c.currentTime, 1.2); s.connect(g); g.connect(this.amb); s.start(); this.ambV = { s, g }; };
      if (this.bank.has(key)) go(); else if (typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext) { this.bank.set(key, this._buffer([LOOPS[id]()])); go(); } else setTimeout(() => { this.bank.set(key, this._buffer([LOOPS[id]()])); go(); }, 60);
    }
  }

  FW.Sound = Sound; FW.SONGS = SONGS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
