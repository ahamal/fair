/* Screens, buttons and cards. Plain page elements over the drawing, so text stays
   sharp and everything can be reached with a keyboard. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const { art, KINDS } = FW;
  const $ = (q, el = document) => el.querySelector(q);
  const icon = (name, mood) => art.svg(name, mood, 'class="i" aria-hidden="true"');
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  const THING = { sun: ['sun', 'suns'], drop: ['raindrop', 'raindrops'], leaf: ['leaf', 'leaves'], moon: ['moon', 'moons'], kite: ['kite', 'kites'], cloud: ['cloud', 'clouds'], mist: ['misty tile', 'misty tiles'], gloom: ['gloomy cloud', 'gloomy clouds'], frost: ['frozen sprite', 'frozen sprites'], smog: ['patch of smog', 'patches of smog'], seed: ['sunseed', 'sunseeds'], grey: ['Grey One', 'Grey Ones'] };
  const count = (key, n) => `${n} ${THING[key][n === 1 ? 0 : 1]}`;
  const VERB = { mist: 'Clear all the mist', gloom: 'Cheer up every gloomy cloud', frost: 'Free every frozen sprite', smog: 'Clear all the smog', grey: 'Cheer up the Grey One' };
  const goalKey = (g) => (g.type === 'collect' ? (typeof g.kind === 'string' ? g.kind : KINDS[g.kind]) : g.type);
  const goalIcon = (g) => { const k = goalKey(g); return g.type === 'collect' ? icon(k) : k === 'mist' ? `<svg viewBox="-4 -4 108 108" class="i" aria-hidden="true"><rect width="100" height="100" rx="20" fill="#5468bd"/>${art.inner('mist2')}</svg>` : icon({ gloom: 'gloom1', frost: 'frost1', smog: 'smog', seed: 'seed', grey: 'grey' }[k]); };
  const goalText = (g, level) => (g.type === 'collect' ? `Collect ${count(goalKey(g), g.need)}` : g.type === 'seed' ? `Land ${count('seed', g.need)}` : g.type === 'grey' && level.board.join('').match(/G/g).length > 1 ? 'Cheer up both Grey Ones' : VERB[g.type]);

  const PROMISES = ['<b>Free means free.</b> No purchases, adverts, lives or waiting.', '<b>The same odds for everyone.</b> Colours are drawn at random. Difficulty never changes behind your back.', '<b>Help is offered openly.</b> After three losses you can start with free specials or skip ahead.', '<b>Every level can be won.</b> Each one was played thousands of times by simulated players.', '<b>Losses are stated plainly.</b> What was left, then try again or go back to the map.', '<b>Nothing expires.</b> No streaks, no daily rewards, no limited offers.', '<b>No false urgency.</b> There is no countdown anywhere.', '<b>Quiet by default.</b> The game never asks to send notifications.', '<b>Easy to stop.</b> It saves after every move.', '<b>You are in control.</b> Music, sounds, shake, flashes and background motion each have their own setting.'];
  const PIC = { swap: ['sun', 'joy'], forecast: ['cloud', 'oh'], gust: ['gust'], mist: null, comet: ['comet'], thunder: ['thunder'], burst: ['sun', 'joy'], prism: ['prism'], combo: null, grey: ['grey', 'grump'], gloom: ['gloom1'], frost: null, seed: ['seed'], lane: null, smog: ['smog'] };
  const teachPic = (k) => (k === 'combo' ? icon('gust') + icon('thunder') : k === 'mist' ? goalIcon({ type: 'mist' }) : k === 'frost' ? `<svg viewBox="-4 -4 108 108" class="i" aria-hidden="true">${art.inner('drop', 'oh')}${art.inner('frost1')}</svg>` : k === 'lane' ? '<svg viewBox="-4 -4 108 108" class="i" aria-hidden="true"><rect width="100" height="100" rx="20" fill="#5468bd"/><path d="M24 30L44 50L24 70M54 30L74 50L54 70" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>' : icon(...PIC[k]));

  class Ui {
    constructor(app) {
      this.app = app; this.root = $('#ui');
      this.root.innerHTML = `
<section id="title" class="screen" hidden><div class="logo">${art.logo({ attrs: 'role="img" aria-label="Fairweather"' })}</div>
  <div class="cast" aria-hidden="true">${KINDS.map((k, i) => `<span style="--n:${i}">${art.svg(k, i % 3 ? 'calm' : 'joy')}</span>`).join('')}</div>
  <div class="stack"><button class="btn big" data-do="continue"><span></span></button><div class="pair"><button class="btn soft" data-do="map">Map</button><button class="btn soft" data-do="daydream">Daydream</button></div><p class="so-far"></p></div>
  <div class="corner"><button class="round view" data-do="view" aria-label="Switch to 3D"><b>3D</b></button><button class="round" data-do="settings" aria-label="Settings">${icon('gear')}</button></div></section>
<section id="map" class="screen" hidden><header class="bar"><button class="round" data-do="title" aria-label="Back to the title">${icon('close')}</button><h1>The six skies</h1><span class="total chip"></span></header><div class="atlas"><canvas aria-hidden="true"></canvas><div class="world"></div></div><footer><p class="told"></p><button class="btn soft" data-do="whole">Whole map</button></footer></section>
<section id="play" class="screen" hidden>
  <div class="side a"><button class="round" data-do="pause" aria-label="Pause">${icon('pause')}</button><h1 class="name"></h1><div class="card goals"><ul></ul><div class="moves"><b>0</b><span>moves</span></div></div><div class="track" aria-hidden="true"><i></i>${[1, 2, 3].map((n) => `<em data-n="${n}">${icon('star')}</em>`).join('')}</div></div>
  <div id="slot"></div>
  <div class="side b"><button class="pill" data-do="hint">Hint</button><button class="sun" data-do="burst" aria-label="Sun meter"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="#18225a"/><circle cx="60" cy="60" r="47" fill="none" stroke="#46559a" stroke-width="11"/><circle class="fill" cx="60" cy="60" r="47" fill="none" stroke="#ffc93c" stroke-width="11" stroke-linecap="round" transform="rotate(-90 60 60)" pathLength="100" stroke-dasharray="0 100"/><g transform="translate(26 26) scale(.68)" class="face">${art.inner('sun')}</g></svg></button><button class="pill icon" data-do="mute" aria-label="Sound"></button></div>
</section>
<div id="flies" aria-hidden="true"></div><div id="words" aria-hidden="true"></div><div id="shade" hidden></div><div id="live" class="sr" aria-live="polite"></div>`;
      this.root.addEventListener('click', (e) => { const c = e.target.closest('.cast span'); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); app.sound.unlock(); app.sound.swap(); return; } const fold = e.target.closest('[data-fold]'); if (fold) { app.sound.click(); this._fold(fold); return; } const b = e.target.closest('[data-do]'); if (b && !b.disabled) { app.sound.unlock(); app.sound.click(); app.act(b.dataset.do, b.dataset); } });
      this.shown = null; this.goalNow = [];
    }

    /* A small picture that can fly over the score card. */
    flier(name) { this.pics = this.pics || {}; const g = this.app.gfx, r = g.regions[name]; if (!this.pics[name]) { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(g.sheetCanvas, r.x, r.y, r.w, r.h, 0, 0, 128, 128); this.pics[name] = c.toDataURL(); } const i = new Image(64, 64); i.src = this.pics[name]; i.alt = ''; $('#flies').append(i); return i; }
    viewSet(on) { const b = $('.view'); if (b) { $('b', b).textContent = on ? '2D' : '3D'; b.setAttribute('aria-label', on ? 'Switch to 2D' : 'Switch to 3D'); } const i = $('#shade [data-set=view3]'); if (i) i.checked = on; }
    /* A short message at the top that goes away by itself. */
    note(text) { document.querySelectorAll('.note').forEach((n) => n.remove()); const n = el(`<div class="note" role="status">${text}</div>`); document.body.append(n); setTimeout(() => n.remove(), 6500); }
    say(text) { $('#live').textContent = text; }
    screen(id) { for (const s of ['title', 'map', 'play']) $('#' + s).hidden = s !== id; this.shown = id; root.document.body.dataset.screen = id; }

    title() { const { app } = this, n = app.nextLevel(), saved = app.save.now; $('[data-do=continue] span').textContent = saved ? `Continue level ${saved.id}` : Object.keys(app.save.stars).length ? `Play level ${n}` : 'Play'; const got = Object.values(app.save.stars).reduce((a, b) => a + b, 0); $('.so-far').innerHTML = got ? `${icon('star')} ${got} of ${FW.LEVELS.length * 3} stars` : ''; this.screen('title'); }

    /* ---- The map ---- */
    map(trip) { const total = Object.values(this.app.save.stars).reduce((a, b) => a + b, 0); $('.total').innerHTML = `${icon('star')} ${total}`; this.screen('map'); this.atlas = this.atlas || new FW.Atlas(this.app); this.atlas.open(trip); }
    /* Paint a picture of each place for the tops of the cards, the one on show first, then the map. */
    async _pictures() {
      this.views = this.views || {}; const now = FW.WORLDS.findIndex((w) => w.id === this.app.world), list = FW.WORLDS.map((w, i) => [Math.abs(i - now), w.id]).sort((a, b) => a[0] - b[0]); for (const [, id] of list) if (this.views[id]) this._hang(id); if (this.painting) return; this.painting = true;
      try { for (const [, id] of list) { if (this.views[id]) continue; const cv = document.createElement('canvas'), wide = root.innerWidth > 760; cv.width = Math.min(1600, Math.round(1200 * Math.min(1.35, (wide ? 0.95 : 0.62) * (root.devicePixelRatio || 1)))); cv.height = Math.round((cv.width * 640) / 1200); await FW.paintPlace(cv, id); this.views[id] = cv; this._hang(id); } } finally { this.painting = false; } this.atlas = this.atlas || new FW.Atlas(this.app); this.atlas.prepare();
    }
    _hang() { this._hero(); }


    /* ---- During play ---- */
    level(level, game, free) {
      const p = $('#play'); p.classList.toggle('free', !!free); $('.name').innerHTML = free ? 'Daydream' : `<small>Level ${level.id}</small>${level.name}`;
      $('.goals ul').innerHTML = free ? '' : game.goals.map((g, i) => `<li data-g="${i}" title="${goalText(g, level)}">${goalIcon(g)}<b>${g.left}</b></li>`).join(''); this.goalNow = game.goals.map((g) => g.left); game.goals.forEach((g, i) => { if (!free && g.left <= 0) this.goal(i, 0, true); });
      this.stars = level.stars; [1, 2, 3].forEach((n) => { const e = $(`.track em[data-n="${n}"]`); e.style.left = `${n === 1 ? 3 : (100 * level.stars[n - 1]) / (level.stars[2] * 1.06)}%`; e.classList.remove('on'); }); this.score(game.score, true); this.moves(game.moves); this.meter(game.meter); this.screen('play');
    }
    goal(i, left, quiet) { const li = $(`.goals li[data-g="${i}"]`); if (!li || left > this.goalNow[i]) return false; const was = this.goalNow[i]; this.goalNow[i] = left; const b = $('b', li); if (left <= 0) { b.innerHTML = icon('check'); li.classList.add('done'); } else b.textContent = left; if (!quiet) { li.classList.remove('bump'); void li.offsetWidth; li.classList.add('bump'); } return was > 0 && left <= 0; }
    goalUp(i, left) { this.goalNow[i] = Infinity; const li = $(`.goals li[data-g="${i}"]`); if (li) li.classList.remove('done'); this.goal(i, left); }
    goalAt(i) { const li = $(`.goals li[data-g="${i}"] .i`); if (!li) return [0, 0]; const r = li.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    movesAt() { const r = $('.moves b').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    moves(n) { const m = $('.moves'), b = $('b', m); if (b.textContent !== String(n)) { const up = n > +b.textContent; b.textContent = n; b.classList.remove('tick', 'tock'); void b.offsetWidth; b.classList.add(up ? 'tock' : 'tick'); } $('span', m).textContent = n === 1 ? 'move' : 'moves'; m.classList.toggle('low', n <= 5); }
    score(n, now) { this.scoreTo = n; if (now) this.scoreNow = n; this._bar(); }
    _bar() { const s = this.stars; if (!s) return; $('.track i').style.width = `${Math.min(100, (100 * this.scoreNow) / (s[2] * 1.06))}%`; [2, 3].forEach((k) => $(`.track em[data-n="${k}"]`).classList.toggle('on', this.scoreNow >= s[k - 1])); $('.track em[data-n="1"]').classList.toggle('on', this.scoreNow > 0); }
    meter(v) { const k = Math.min(1, v / FW.METER_MAX), b = $('.sun'); $('.sun .fill').setAttribute('stroke-dasharray', `${(k * 100).toFixed(1)} 100`); const full = k >= 1; if (k > (this.meterWas || 0) + 0.001 && !full) { const f = $('.sun svg'); f.classList.remove('gulp'); void f.getBoundingClientRect(); f.classList.add('gulp'); } this.meterWas = k; if (full && !b.classList.contains('full')) this.app.sound.ready(); if (full !== b.classList.contains('full')) { b.classList.toggle('full', full); $('.sun .face').innerHTML = art.inner('sun', full ? 'joy' : 'calm'); } b.setAttribute('aria-label', full ? 'Sunburst is ready' : `Sun meter, ${Math.round(k * 100)} percent full`); b.setAttribute('aria-disabled', full ? 'false' : 'true'); }
    muted(on) { const b = $('[data-do=mute]'); b.innerHTML = icon(on ? 'muted' : 'sound'); b.setAttribute('aria-label', on ? 'Turn sound on' : 'Turn sound off'); }
    word(text, kind) { if (!text) return; const w = el(`<div class="word ${kind}"><svg width="1" height="1"><text>${text}</text></svg></div>`), s = this.app.stage; w.style.top = `${s.oy + s.geo.H * s.cell * 0.36}px`; w.style.left = `${s.ox + (s.geo.W * s.cell) / 2}px`; w.style.fontSize = `${Math.max(26, Math.min(s.cell * (kind === 'pair' ? 0.86 : 0.98), 74))}px`; const box = $('#words'); const now = performance.now(); if (kind === 'chain' && box.firstChild && this.wordKind !== 'chain' && now - this.wordAt < 800) return; /* one at a time, and a pair's name gets its moment */ this.wordAt = now; this.wordKind = kind; box.replaceChildren(w); setTimeout(() => w.remove(), 1500); }
    tick(dt) { if (this.scoreNow !== this.scoreTo) { const d = this.scoreTo - this.scoreNow; this.scoreNow = Math.abs(d) < 12 ? this.scoreTo : this.scoreNow + d * Math.min(1, dt / 130); this._bar(); $('.track').classList.toggle('run', this.scoreNow !== this.scoreTo); } }

    /* ---- Cards over the game ---- */
    sheet(html, cls = '', back, top) {
      const s = $('#shade'), place = top && FW.scenes[top.place]; this.before = this.before || document.activeElement; s.className = cls; s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${top ? `<header class="hero" data-hero="${top.place}" style="--a:${place.sky[1]};--b:${place.sky[3]}">${top.small ? `<small>${top.small}</small>` : ''}<h2>${top.title}</h2>${top.more || ''}</header>` : ''}<div class="body">${html}</div></div>`; s.hidden = false; this.back = back || null; this._hero(); const h = $('h2', s); if (h) { h.id = 'sheet-title'; $('.sheet', s).setAttribute('aria-labelledby', 'sheet-title'); } const x = $('.x', s); if (x) $('.sheet', s).append(x); const f = $('.main', s) || $('button', s); if (f) f.focus({ preventScroll: true });
      s.onkeydown = (e) => { if (e.key !== 'Tab') return; const all = [...s.querySelectorAll('button:not(:disabled),input,select')]; if (!all.length) return; const a = all[0], z = all[all.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } }; return s;
    }
    /* The painted strip at the top of a card, cut from the picture of that place. */
    _hero() { const h = $('#shade .hero'), id = h && h.dataset.hero, from = this.views && this.views[id]; if (!h || !from || $('canvas', h)) return; const cv = document.createElement('canvas'), W = from.width, sw = W / 1.45, sh = sw / 2.3, sx = Math.max(0, Math.min(W - sw, (FW.scenes[id].look / 1200) * W - sw / 2)); cv.width = 920; cv.height = 400; cv.getContext('2d').drawImage(from, sx, from.height - sh - W * 0.035, sw, sh, 0, 0, 920, 400); h.prepend(cv); }
    /* Sections glide open. Only one is open at a time, and the card itself never changes size. */
    _fold(b) {
      const box = b.parentNode, list = $('.body', b.closest('.sheet')), open = !box.classList.contains('open'), y0 = box.offsetTop; let above = 0;
      for (const f of list.querySelectorAll('.fold.open')) { if (f !== box && f.offsetTop < y0) above = $('.in', f).offsetHeight; f.classList.remove('open'); $('button', f).setAttribute('aria-expanded', 'false'); $('.in', f).inert = true; }
      if (!open) return; box.classList.add('open'); b.setAttribute('aria-expanded', 'true'); $('.in', box).inert = false;
      const from = list.scrollTop, to = y0 - above - list.offsetTop - 10, t0 = performance.now(), ms = document.body.classList.contains('calm') ? 1 : 380, go = () => { if (!b.isConnected) return; const k = Math.min(1, (performance.now() - t0) / ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; list.scrollTop = from + (to - from) * e; if (k < 1) root.requestAnimationFrame(go); }; go();
    }
    close() { const s = $('#shade'); if (s.hidden) return; if (!document.body.classList.contains('calm')) { const g = document.createElement('div'), y = $('.body', s) ? $('.body', s).scrollTop : 0; g.className = s.className + ' leaving'; g.inert = true; g.setAttribute('aria-hidden', 'true'); g.append(...s.childNodes); g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id')); s.after(g); const b = $('.body', g); if (b) b.scrollTop = y; setTimeout(() => g.remove(), 230); } s.hidden = true; s.innerHTML = ''; this.back = null; const b = this.before; this.before = null; if (b && b.isConnected && b.focus && b !== document.body) b.focus({ preventScroll: true }); }
    get open() { return !$('#shade').hidden; }

    before_level(l, help) {
      const best = this.app.save.stars[l.id] || 0, tag = l.tag === 'hard' ? '<p class="tag hard">Hard level</p>' : l.tag === 'relief' ? '<p class="tag easy">Take it easy</p>' : l.tag === 'finale' ? '<p class="tag">A Grey One is waiting</p>' : '';
      this.sheet(`<button class="round x" data-do="shut" aria-label="Close">${icon('close')}</button>${tag}<ul class="aims">${l.goals.map((g) => `<li>${goalIcon(g)}<span>${goalText(g, l)}</span></li>`).join('')}<li class="n"><b>${l.moves}</b><span>moves</span></li></ul><button class="btn big main wide-b" data-do="go" data-id="${l.id}">Play</button>${help ? `<button class="btn soft wide-b" data-do="go" data-id="${l.id}" data-help="1">Start with a Tailwind</button><p class="fine">A free gust and thunderhead. It costs nothing and changes nothing else.</p>` : ''}`, 'mid', 'shut', { place: FW.WORLDS[l.world].id, small: `${FW.WORLDS[l.world].name} · Level ${l.id}`, title: l.name, more: `<div class="mini">${[1, 2, 3].map((k) => `<i class="${k <= best ? 'on' : ''}">${icon('star')}</i>`).join('')}</div>` });
    }
    teach(t) { this.sheet(`<div class="pic">${teachPic(t.key)}</div><h2>${t.title}</h2><p>${t.text}</p><button class="btn big main" data-do="got">Got it</button>`, 'mid teach', 'got'); this.say(`${t.title}. ${t.text}`); }
    won(l, stars, score, best) {
      const last = l.id === FW.LEVELS.length; this.sheet(`<p class="pts"><b data-n="${score}">${score.toLocaleString('en-US')}</b> points${best ? '<span>Your best yet</span>' : ''}</p>${last ? '<p>Every place has its weather back. Thank you for playing.</p>' : ''}<button class="btn big main wide-b" data-do="${last ? 'map' : 'next'}">${last ? 'See the map' : 'Next level'}</button><div class="row even"><button class="btn soft" data-do="new">Play again</button><button class="btn soft" data-do="map">Map</button></div>`, 'mid win', 'map', { place: FW.WORLDS[l.world].id, small: `Level ${l.id}`, title: last ? 'The sky is clear' : l.id % 10 === 0 ? `${FW.WORLDS[l.world].name} is restored` : 'Well done', more: `<div class="won">${[1, 2, 3].map((k) => `<i data-k="${k}">${icon('star')}</i>`).join('')}</div>` });
      this._count($('#shade .pts b'), score);
      for (let k = 1; k <= stars; k++) setTimeout(() => { const i = $(`#shade .won i[data-k="${k}"]`); if (i) { i.classList.add('on'); this.app.sound.star(k - 1); } }, 260 + k * 300); this.say(`Level ${l.id} won with ${stars} of 3 stars and ${score} points.`);
    }
    /* Points roll up to their final number. */
    _count(b, to) { if (!b || document.body.classList.contains('calm')) return; const t0 = performance.now(), ms = 1000, go = () => { if (!b.isConnected) return; const k = Math.min(1, (performance.now() - t0 - 150) / ms), e = 1 - (1 - Math.max(0, k)) ** 3; b.textContent = Math.round(to * e).toLocaleString('en-US'); if (k < 1) root.requestAnimationFrame(go); }; go(); }
    lost(l, left, tries) {
      const what = left.filter((g) => g.left > 0).map((g) => count(goalKey(g), g.left)), text = (what.length > 1 ? what.slice(0, -1).join(', ') + ' and ' + what[what.length - 1] : what[0]) + ' left'; const next = l.id < FW.LEVELS.length;
      this.sheet(`<p class="sr">${text}.</p><ul class="aims" aria-hidden="true">${left.filter((g) => g.left > 0).map((g) => `<li>${goalIcon(g)}<span><b>${g.left}</b> left</span></li>`).join('')}</ul><div class="row even"><button class="btn main" data-do="same">Same board</button><button class="btn" data-do="new">New board</button></div>${tries >= 3 ? `<div class="help"><p>Three tries is plenty. Would you like some help?</p><div class="row even"><button class="btn soft" data-do="new" data-help="1">Start with a Tailwind</button>${next ? '<button class="btn soft" data-do="skip">Skip ahead</button>' : ''}</div></div>` : ''}<button class="link" data-do="map">Back to the map</button>`, 'mid sad', 'map', { place: FW.WORLDS[l.world].id, small: `Level ${l.id}`, title: 'Out of moves', more: `<div class="mope">${icon('cloud', 'oh')}</div>` }); this.say(`Out of moves. ${text}.`);
    }
    pause(l, free) {
      const o = this.app.save.set, flip = (k, name, note) => `<label class="opt"><span>${name}${note ? `<small>${note}</small>` : ''}</span><input type="checkbox" role="switch" data-set="${k}" ${o[k] ? 'checked' : ''}></label>`, slide = (k, name) => `<label class="opt"><span>${name}</span><input type="range" min="0" max="100" value="${Math.round(o[k] * 100)}" data-set="${k}"></label>`; const seen = FW.LEVELS.filter((x) => x.teach && this.app.save.seen[x.teach.key]).map((x) => x.teach);
      const fold = (name, body) => `<div class="fold"><button data-fold aria-expanded="false"><span>${name}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5L10 12.5L15 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="in" inert><div>${body}</div></div></div>`;
      const s = this.sheet(`<button class="round x" data-do="shut" aria-label="Close">${icon('close')}</button>${l ? `<button class="btn big main wide-b" data-do="shut">Keep playing</button><div class="row even">${free ? '<button class="btn soft" data-do="place">Next place</button>' : '<button class="btn soft" data-do="same">Start over</button>'}<button class="btn soft" data-do="${free ? 'title' : 'map'}">${free ? 'Leave' : 'Map'}</button></div>` : ''}<h3>Sound</h3><div class="opts">${slide('music', 'Music')}${slide('sounds', 'Sounds')}</div><h3>Picture and comfort</h3><div class="opts">${flip('view3', '3D view', 'The same game on a living stage')}${flip('full', 'Full effects', 'Off: fewer sparks, softer light')}${flip('shake', 'Screen shake')}${flip('flash', 'Flashes')}${flip('drift', 'Moving background')}${root.navigator && navigator.vibrate && navigator.maxTouchPoints > 0 ? flip('buzz', 'Vibration') : ''}</div><h3>Good to know</h3><div class="opts folds">${seen.length ? fold('Ideas you have met', `<ul class="ideas">${seen.map((t) => `<li>${teachPic(t.key)}<span><b>${t.title}.</b> ${t.text}</span></li>`).join('')}</ul>`) : ''}${fold('The fair-play promise', `<ol class="fair">${PROMISES.map((p) => `<li>${p}</li>`).join('')}</ol>`)}${fold('Keyboard', `<p>Arrow keys move the marker. Space picks up a sprite, then an arrow key swaps it. Space on a special sets it off. H gives a hint, S uses the sun, M turns sound on or off, Escape pauses.</p>`)}</div>`, 'tall', 'shut', { place: this.app.world, small: l && !free ? `Level ${l.id}, ${l.name}` : l ? FW.WORLDS[l.world].name : '', title: l ? (free ? 'Daydream' : 'Paused') : 'Settings' });
      s.querySelectorAll('input[type=range]').forEach((i) => { const f = () => i.style.setProperty('--v', i.value + '%'); f(); i.addEventListener('input', f); });
      s.querySelectorAll('[data-set]').forEach((i) => i.addEventListener('input', () => this.app.setting(i.dataset.set, i.type === 'checkbox' ? i.checked : i.value / 100)));
    }
  }

  FW.Ui = Ui; FW.icon = icon; FW.goalKey = goalKey; FW.el = el;
})(typeof globalThis !== 'undefined' ? globalThis : this);
