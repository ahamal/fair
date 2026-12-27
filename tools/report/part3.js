'use strict';
const L = require('./lib.js');
const { art, cite, page, build, table, icon, figure, place, text, svgBox, T, BLUE, bar } = L;
const f = L.f;

/* ---------- Small paintings of the effects ---------- */
let gid = 0;
const glow = (x, y, r, c, a = 0.9) => { const n = 'gl' + ++gid; return `<defs><radialGradient id="${n}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${n})"/>`; };
const neon = (d, c, w = 3, core = '#fff') => [[w * 5, 0.1], [w * 3.2, 0.2], [w * 1.9, 0.45]].map(([ww, a]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(ww)}" stroke-opacity="${a}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + `<path d="${d}" fill="none" stroke="${core}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const spark = (x, y, s, c = '#fff', a = 1) => `<path d="M${f(x - s)} ${y}Q${x} ${y} ${x} ${f(y - s)}Q${x} ${y} ${f(x + s)} ${y}Q${x} ${y} ${x} ${f(y + s)}Q${x} ${y} ${f(x - s)} ${y}Z" fill="${c}" opacity="${a}"/>`;
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const W = 214, H = 132, C = 30;
function scene(rows, inner, o = {}) {
  let t = '';
  const ox = (W - 7 * C) / 2, oy = (H - 4 * C) / 2 + 1, ch = { S: 'sun', R: 'drop', L: 'leaf', M: 'moon', K: 'kite', C: 'cloud' };
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) t += `<rect x="${ox + c * C + 1}" y="${oy + r * C + 1}" width="${C - 2}" height="${C - 2}" rx="6" fill="#34427f"/>`;
  rows.forEach((row, r) => [...row].forEach((k, c) => { if (ch[k]) t += `<g opacity="${o.fade || 1}">${place(ch[k], ox + c * C + 3, oy + r * C + 3, C - 6, o.mood)}</g>`; }));
  const at = (c, r) => [ox + c * C + C / 2, oy + r * C + C / 2];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%"><defs><clipPath id="cl${++gid}"><rect width="${W}" height="${H}" rx="9"/></clipPath></defs><g clip-path="url(#cl${gid})"><rect width="${W}" height="${H}" fill="${o.bg || '#1f2a60'}"/>${t}${inner(at)}</g></svg>`;
}
const PAINT = {
  gust: () => scene(['RLKSRLM', 'K.....S', 'MSRLKCR', 'LKMSRLK'], (at) => {
    const r = dice(42), y = at(0, 1)[1]; let o = `<rect x="0" y="${y - 15}" width="${W}" height="30" fill="#bff7f2" opacity=".2"/>`;
    for (let k = 0; k < 15; k++) { const yy = y - 12 + r() * 24, x = r() * 170, w = 26 + r() * 60; o += `<path d="M${f(x)} ${f(yy)}q${f(w * 0.3)} ${f(-3 + r() * 6)} ${f(w)} 0" stroke="#eafffc" stroke-width="${f(0.8 + r() * 2)}" stroke-opacity="${f(0.35 + r() * 0.5)}" fill="none" stroke-linecap="round"/>`; }
    o += neon(`M8 ${y + 5}C46 ${y - 15} 74 ${y + 15} 112 ${y - 2}S178 ${y - 11} 192 ${y - 7}a6 6 0 1 1 -7 7`, '#6fe9df', 2.6);
    for (let k = 0; k < 7; k++) { const x = 20 + k * 27 + r() * 8, yy = y - 13 + r() * 26; o += `<ellipse cx="${f(x)}" cy="${f(yy)}" rx="5" ry="2.3" transform="rotate(${f(r() * 160)} ${f(x)} ${f(yy)})" fill="${['#7be07a', '#ffd257', '#8fd6ff'][k % 3]}"/>`; }
    return o + place('gust', at(3, 1)[0] - 14, y - 14, 28);
  }),
  comet: () => scene(['RLKSRLM', 'KSMRLKS', 'MSRLKCR', 'LKMSRLK'], (at) => {
    const [x, y] = at(5, 3), n = 'ct' + ++gid; const d = `M32 112C40 40 104 6 146 34S${x - 6} ${y - 34} ${x} ${y}`; let o = '';
    [[17, 0.12], [11, 0.24], [6, 0.6]].forEach(([w, a]) => { o += `<path d="${d}" fill="none" stroke="url(#${n})" stroke-width="${w}" stroke-opacity="${a}" stroke-linecap="round"/>`; });
    o = `<defs><linearGradient id="${n}" gradientUnits="userSpaceOnUse" x1="30" y1="110" x2="${x}" y2="${y}"><stop offset="0" stop-color="#8a5bff" stop-opacity=".1"/><stop offset=".5" stop-color="#ff5d9a"/><stop offset="1" stop-color="#ffd968"/></linearGradient></defs>` + o + `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-opacity=".9"/>`;
    o += glow(x, y, 38, '#ffd968', 0.95) + `<circle cx="${x}" cy="${y}" r="24" fill="none" stroke="#fff3c0" stroke-width="2.4" opacity=".85"/><circle cx="${x}" cy="${y}" r="31" fill="none" stroke="#ff9ac0" stroke-width="1.4" opacity=".6"/>`;
    const r = dice(9); for (let k = 0; k < 16; k++) { const t = r(), px = 36 + t * 140, py = 88 - Math.sin(t * 3) * 66 + r() * 26 - 12; o += spark(f(px), f(py), 2 + r() * 3.6, ['#fff', '#ffe08a', '#ffb3d1'][k % 3], 0.9); }
    return o + place('comet', x - 17, y - 18, 32);
  }),
  thunder: () => scene(['RLKSRLM', 'KSM.LKS', 'MS...CR', 'LKM.RLK'], (at) => {
    const [x, y] = at(3, 2), r = dice(5); let o = glow(x, y, 84, '#8f7bff', 0.75) + glow(x, y, 46, '#fff6b8', 0.9);
    const bolt = (tx, ty) => { let d = `M${x} ${y}`; for (let k = 1; k < 5; k++) { const t = k / 5; d += `L${f(x + (tx - x) * t + (r() - 0.5) * 13)} ${f(y + (ty - y) * t + (r() - 0.5) * 13)}`; } return d + `L${tx} ${ty}`; };
    [[3, 0], [1, 2], [5, 2], [2, 1], [4, 1], [2, 3], [4, 3]].forEach(([c, q]) => { const [a, b] = at(c, q); o += neon(bolt(a, b), '#ffe14d', 1.7) + glow(a, b, 13, '#fff3a0', 0.85); });
    return o + `<circle cx="${x}" cy="${y}" r="62" fill="none" stroke="#cfc4ff" stroke-width="3" opacity=".5"/>` + place('thunder', x - 17, y - 18, 34);
  }),
  prism: () => scene(['RLKSRLM', 'KSMRLKS', 'MSR.KCR', 'LKMSRLK'], (at) => {
    const [x, y] = at(3, 2); let o = '';
    [[0, 0], [4, 0], [3, 1], [6, 2], [2, 2], [4, 3]].forEach(([c, r], i) => { const [a, b] = at(c, r), hue = ['#ff5a5f', '#ff9f2e', '#ffe23f', '#4fd06a', '#3aa8ff', '#b07bff'][i], mx = (x + a) / 2 + (b - y) * 0.35, my = (y + b) / 2 - Math.abs(a - x) * 0.3 - 8; o += neon(`M${x} ${y}Q${f(mx)} ${f(my)} ${a} ${b}`, hue, 2.2) + glow(a, b, 19, hue, 0.9) + spark(a, b, 7); });
    return o + glow(x, y, 30, '#fff', 0.9) + place('prism', x - 16, y - 16, 32);
  }),
  burst: () => scene(['RLKSRLM', 'KSMRLKS', 'MSRLKCR', 'LKMSRLK'], (at) => {
    let o = `<rect width="${W}" height="${H}" fill="#ffb84d" opacity=".16"/>` + glow(107, -14, 96, '#ffe9a0', 1);
    [[1, 2, 'gust'], [3, 3, 'comet'], [5, 1, 'thunder']].forEach(([c, r, n]) => { const [a, b] = at(c, r), id = 'bm' + ++gid; o += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cf" stop-opacity=".85"/><stop offset="1" stop-color="#ffd357" stop-opacity=".3"/></linearGradient></defs><path d="M102 -6H112L${a + 15} ${b + 8}H${a - 15}Z" fill="url(#${id})"/>` + glow(a, b, 24, '#ffe58a', 0.95) + place(n, a - 14, b - 14, 28); });
    const r = dice(31); for (let k = 0; k < 18; k++) o += spark(f(r() * W), f(r() * H), 1.6 + r() * 3.4, '#fff4c4', 0.85); return o;
  }),
  gold: () => scene(['RLKSRLM', 'KSMRLKS', 'MSRLKCR', 'LKMSRLK'], (at) => {
    const n = 'gd' + ++gid; let o = `<defs><linearGradient id="${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a5c" stop-opacity=".25"/><stop offset="1" stop-color="#ffd35c" stop-opacity=".5"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${n})"/>`;
    [[1, 1, 'gust', '#8ff3ea'], [5, 0, 'thunder', '#b9a8ff'], [3, 2, 'comet', '#ff9ac0'], [6, 3, 'gust', '#8ff3ea']].forEach(([c, r, k, h]) => { const [a, b] = at(c, r); o += glow(a, b, 34, h, 0.75) + `<circle cx="${a}" cy="${b}" r="21" fill="none" stroke="#fff" stroke-width="1.8" opacity=".7"/>` + place(k, a - 14, b - 14, 28); });
    const r = dice(77); for (let k = 0; k < 44; k++) { const x = r() * W, y = r() * H; o += `<rect x="${f(x)}" y="${f(y)}" width="4.6" height="2.4" rx="1" transform="rotate(${f(r() * 180)} ${f(x)} ${f(y)})" fill="${['#ff6f91', '#ffd93d', '#6fe3a1', '#5bb8ff', '#c18bff', '#fff'][k % 6]}"/>`; } return o;
  }, { mood: 'joy', bg: '#4a3a78' }),
};

/* ---------- Timeline of one move ---------- */
function timeline() {
  const x0 = 178, w = 520, end = 1000, px = (t) => x0 + (t / end) * w, rowH = 21;
  const rows = [
    ['Touch: the sprite lifts', [[0, 60, BLUE[0]]]],
    ['Swap', [[60, 230, BLUE[1]]]],
    ['Note rings', [[230, 760, '#c9b8f5']], 230],
    ['Swell, then burst', [[230, 290, BLUE[0]], [292, 460, BLUE[1]]]],
    ['Sparks fade', [[290, 800, '#cfdbf3']]],
    ['Points float up', [[290, 940, '#cfdbf3']]],
    ['Sprite flies to the goal', [[330, 880, '#cfdbf3']]],
    ['Fall, three tiles', [[400, 670, BLUE[1]]]],
    ['Landing squash', [[670, 790, BLUE[0]]]],
    ['Next match in a chain', [[690, 750, BLUE[2]], [752, 920, BLUE[2]]], 690],
  ];
  const h = rows.length * rowH + 30; let o = '';
  for (let t = 0; t <= end; t += 100) o += `<path d="M${px(t)} 16V${h - 14}" stroke="${t % 500 ? '#eef1f8' : '#d5dbeb'}" stroke-width="1"/>` + (t % 200 ? '' : text(px(t), 10, t, { anchor: 'middle', size: 9.6 }));
  rows.forEach(([name, parts, dot], i) => {
    const y = 20 + i * rowH; o += text(x0 - 12, y + 12, name, { anchor: 'end', fill: T.ink, size: 10.6, weight: 500 });
    parts.forEach(([a, b, c]) => { o += `<rect x="${f(px(a))}" y="${y + 2}" width="${f(px(b) - px(a))}" height="12" rx="4" fill="${c}"/>`; });
    if (dot) o += `<circle cx="${f(px(dot))}" cy="${y + 8}" r="5.4" fill="#6a3fcf" stroke="#fff" stroke-width="2"/>`;
  });
  return svgBox(720, h, o + text(px(end), h - 3, 'thousandths of a second', { anchor: 'end', size: 9.6 }));
}

/* ---------- Pitch ladder ---------- */
function ladder() {
  const penta = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], names = ['C', 'D', 'E', 'G', 'A', 'C', 'D', 'E', 'G', 'A', 'C'], x0 = 34, step = 56, h = 182, y = (s) => 160 - s * 5.1; let o = '';
  [0, 12, 24].forEach((s) => { o += `<path d="M${x0 - 8} ${y(s)}H${x0 + step * 10 + 26}" stroke="#dfe4f2"/>` + text(x0 + step * 10 + 32, y(s) + 4, ['start', 'one octave up', 'two octaves up'][s / 12], { size: 10 }); });
  o += `<path d="${penta.map((s, i) => `${i ? 'L' : 'M'}${x0 + i * step} ${y(s)}`).join('')}" fill="none" stroke="#c9b8f5" stroke-width="2"/>`;
  penta.forEach((s, i) => { const k = ['sun', 'drop', 'leaf', 'moon', 'kite', 'cloud'][i % 6]; o += place(k, x0 + i * step - 13, y(s) - 13, 26) + text(x0 + i * step, y(s) - 19, names[i], { anchor: 'middle', fill: T.ink, weight: 600, size: 11 }) + text(x0 + i * step, h - 3, i + 1 + (i === 10 ? '+' : ''), { anchor: 'middle', size: 10.4 }); });
  return svgBox(700, h, o);
}

/* ---------- Music layers ---------- */
function layers() {
  const cols = [['Thinking', 120], ['Matching', 120], ['A long chain', 110], ['Sunburst', 100], ['Five moves left', 130]], x0 = 104;
  const tracks = [['Pad', [1, 1, 1, 1, 1], '#bda9f2'], ['Bass', [0.5, 1, 1, 1, 0], '#a78fec'], ['Pulse', [0, 1, 1, 1, 0.6], '#9176e3'], ['Second tune', [0, 0, 1, 1, 0], '#7a5cd6'], ['Sparkle', [0, 0, 0.6, 1, 0], '#6a3fcf']];
  let o = '', x = x0; const xs = cols.map(([n, w]) => { const a = x; x += w + 3; o += text(a + w / 2, 11, n, { anchor: 'middle', fill: T.ink, weight: 500, size: 10.6 }); return [a, w]; });
  tracks.forEach(([n, on, c], i) => { const y = 19 + i * 21; o += text(x0 - 12, y + 12, n, { anchor: 'end', fill: T.ink, weight: 500, size: 10.6 }); xs.forEach(([a, w], k) => { o += `<rect x="${a}" y="${y}" width="${w}" height="17" rx="4" fill="${on[k] ? c : '#eef0f8'}" opacity="${on[k] === 1 || !on[k] ? 1 : 0.5}"/>`; }); });
  return svgBox(x + 2, 126, o);
}

module.exports = () => {
  /* ---------- 17 ---------- */
  page({ part: 3, id: 'fx', title: 'Effects that help', lead: 'Effects make almost any game look better. Whether they make it better to play depends on what they say, and when they say it.', body: `
<div class="two"><div class="points"><h2>What was found</h2>
<p><b>Too much is as bad as nothing.</b> A study compared four strengths of effects with 3,018 players. None and extreme both did worse than medium and high, on play time, overall experience, motivation and performance.${cite('kao20')}</p>
<p><b>Louder is not better, truer is.</b> With 1,699 players, turning effects up made people feel less capable. Tying them to success made people feel more capable.${cite('kao24')}</p>
<p><b>It can make people ill.</b> In July 2026 King tested sweeps of colour across the whole Candy Crush board. Players reported nausea, headaches and pieces they could no longer see.${cite('king26')}</p></div>
<div><h2>Our five rules for effects</h2><ol><li><b>They report.</b> The bigger the play, the bigger the effect, and nothing big without a reason.</li><li><b>They never hide a sprite you can use.</b> They pass underneath, or are gone in 0.3 seconds.</li><li><b>One loud thing at a time.</b> If thunder strikes, everything else goes quiet.</li><li><b>A resting board rests.</b> Sprites blink; nothing else moves. So movement always means something.</li><li><b>Every effect has a switch.</b></li></ol></div></div>
${table(['What happened', 'How it moves', 'Sparks', 'Light', 'Shake', 'Pause'], [
    ['Match of three', 'The sprites pop', '6 each', 'Soft glow on the tiles', 'none', 'none'],
    ['A special is made', 'The sprites fly together into one', '10 each', 'One ring, two tiles wide', '0.2', '0.04 s'],
    ['A special goes off', 'Wind, flight, strike or links', 'about 100', 'Only along its path', '0.4', '0.06 s'],
    ['A pair goes off', 'A short wind-up, then half a second of release', 'about 250', 'One soft pulse of the sky', '0.8', '0.11 s'],
    ['Each step of a chain', 'Slightly faster than the last', '10% more, up to half again', 'Nothing added', '+0.05', 'none'],
    ['The last goal falls', 'Slow motion, then Golden Hour', 'up to 400', 'A slow golden wash', 'none', '0.4 s slow'],
  ], 'tight')}
<p class="note">“Shake” is a score from 0 to 1 that fades within a second. The screen moves by the square of that score, so one small event is invisible while a run of them builds up. The method is from a talk on game cameras.${cite('shake')} All figures are our own starting values.</p>
${build(['The ladder above, with the biggest effects kept for pairs and wins.', 'Words on screen for long chains only: <b>Bright!</b> at three steps, <b>Radiant!</b> at five, <b>Dazzling!</b> at seven, <b>Glorious!</b> at nine.'])}` });

  /* ---------- 18 ---------- */
  page({ part: 3, id: 'move', title: 'Anatomy of a move', lead: 'One ordinary match of three takes about eight tenths of a second. It repeats thousands of times, so every part of it has to be right.', body: `
${figure(timeline(), 'A match of three, from touch to rest', 'Purple dots mark the moments when a note is struck.')}
${table(['Moment', 'What it looks like', 'How long'], [
    ['Touch', 'The sprite grows by 8% and brightens, then follows your finger', 'the next frame'],
    ['Swap', 'One sprite arcs over the other, leaning into the turn', '0.19 s'],
    ['Swap that fails', 'Goes 40% of the way and springs back', '0.24 s'],
    ['Clear', 'Swells to 112%, then bursts into sparks of its own colour', '0.06 + 0.17 s'],
    ['Fall', 'Speeds up like a real object: one tile in 0.12 s, three in 0.27 s', 'by distance'],
    ['Landing', 'Squashes to 80% of its height and springs back. It never holds up play', '0.12 s'],
    ['Chain step', 'From one match to the next. Each step is 6% quicker, down to a floor', '0.46 s, never under 0.42'],
    ['Making a special', 'The sprites rush together and the new piece pops out with a bounce', '0.20 s'],
    ['Panels and menus', 'Slide in gently, leave faster than they came', '0.25 in, 0.20 out'],
  ], 'tight')}
<div class="two"><div class="points"><h2>Why these numbers</h2><p>A response within a tenth of a second feels instant, a limit that has held up since the 1960s.${cite('nng')} We found no published timings for the big match-3 games. Unity’s own sample game swaps in about 0.10 s, clears in 0.30 s and squashes sprites to 75% of their height on landing.${cite('unity')} Ours start from there.</p></div>
<div class="points"><h2>For players in a hurry</h2><p>Royal Match lets you move while other pieces are still falling. Candy Crush makes you wait.${cite('dof')} Long chains are fun to watch until the moment they are not, so touching the board during a chain jumps straight to its end. Playing it faster instead would flicker.</p></div></div>
${build(['The timings above, all kept in one file so that they can be tuned together.', 'Chain steps land on the beat of the music when it is close enough. The first note of a move is never delayed.', 'Touch the board to jump to the end of a chain.'])}` });

  /* ---------- 19 ---------- */
  const fx = (k, h, t) => `<div>${PAINT[k]()}<h2>${h}</h2><p>${t}</p></div>`;
  page({ part: 3, id: 'show', title: 'The effects, one by one', lead: 'Each special is a small piece of weather with its own movement, light and sound. You should be able to name it with your eyes half closed.', body: `
<div class="fxs">
${fx('gust', 'Gust', 'Ribbons of wind race out from the centre at 30 tiles a second. Sprites are blown off one by one, in the direction of travel, with leaves and droplets tumbling after them. Sound: a rising rush of air with a chord inside it.')}
${fx('comet', 'Comet', 'Leaps up, arcs across the board with a glittering tail and lands on something you need. Half a second of flight, so you can guess where it is going. Sound: a rising glissando, then a bright chime.')}
${fx('thunder', 'Thunderhead', 'The cloud swells and darkens for a sixth of a second. Then lightning reaches out to every tile it hits, a ring of bent air spreads from the middle and the board gives a kick. Sound: a crack, then a low roll.')}
${fx('prism', 'Prism', 'Arcs of colour leap to each matching sprite, nearest first. Every one lights up, rings a note higher than the last, and shatters into light. The sound climbs a scale as far as there are sprites to hit.')}
${fx('burst', 'Sunburst', 'The clouds behind the board part. Three beams slide down and rest on three sprites, which turn into specials. It is the one moment when the whole scene becomes brighter. Sound: a warm swelling chord.')}
${fx('gold', 'Golden Hour', 'Evening light spreads over everything, the sprites all smile, and your leftover moves go off in a ripple with confetti. Sound: the world’s own tune, played in full for the only time.')}
</div>
${table(['Pair', 'What makes it special to watch'], [
    [`${icon('gust', 18)}${icon('thunder', 18)}Squall`, 'Three rows and three columns of wind, with lightning running along them'],
    [`${icon('thunder', 18)}${icon('thunder', 18)}Supercell`, 'The two clouds merge and spin before the strike; the ring of bent air crosses the whole board'],
    [`${icon('comet', 18)}${icon('comet', 18)}Meteor Shower`, 'Five comets fan out like a hand opening, and land one after another'],
    [`${icon('prism', 18)}${icon('gust', 18)}Jet Stream, Monsoon, Starfall`, 'Links leap out, every linked sprite changes shape, a held breath, then all of them go off in a ripple'],
    [`${icon('prism', 18)}${icon('prism', 18)}Double Rainbow`, 'Two rainbows rise over the board and a wave of colour rolls outward from the swap, clearing everything it touches'],
  ], 'tight')}
${build(['Light is added on top of the scene, so effects glow instead of covering things up.', 'Bent-air rings one at a time, never two at once.', 'The background answers: thunder lights the clouds, wind moves the grass, wins clear the sky.'])}` });

  /* ---------- 20 ---------- */
  const flash = (() => {
    const x0 = 118, w = 560, px = (t) => x0 + (t / 3) * w; let o = '';
    [0, 1, 2, 3].forEach((t) => { o += `<path d="M${px(t)} 6V92" stroke="#d5dbeb"/>` + text(px(t), 105, t + (t === 1 ? ' second' : ' seconds'), { anchor: t === 3 ? 'end' : 'middle', size: 10 }); });
    o += text(x0 - 12, 30, 'A flash every step', { anchor: 'end', fill: T.ink, weight: 500, size: 10.8 }) + text(x0 - 12, 72, 'Fairweather', { anchor: 'end', fill: T.ink, weight: 500, size: 10.8 });
    for (let k = 0; k < 11; k++) o += `<path d="M${f(px(k * 0.27))} 40q5 -26 10 0z" fill="#d8403f"/>`;
    [0.27, 1.62].forEach((t) => { o += `<path d="M${f(px(t))} 84q44 -30 104 0z" fill="#8f76e6"/>`; });
    return svgBox(700, 110, o + text(px(3) - 4, 12, 'Nearly four a second: over the limit', { anchor: 'end', size: 10.4, fill: '#a42a2a' }) + text(px(3) - 4, 58, 'At most one soft pulse a second', { anchor: 'end', size: 10.4 }));
  })();
  page({ part: 3, id: 'comfort', title: 'Comfort and control', lead: 'Spectacle is welcome only if nobody gets hurt by it, and if everyone can turn it down.', body: `
${figure(flash, 'How a long chain can break the safety limit', 'The web accessibility standard allows no more than three flashes in any second unless they cover a small area.')}
<div class="two"><div class="points"><h2>The limit</h2><p>No more than three flashes a second over a large area, and bright red counts separately.${cite('flash')} Xbox’s guideline draws the line at about a fifth of the screen.${cite('xag')} A match-3 can cross both without anyone noticing: if each step of a fast chain lights up the board, that is already too many.</p></div>
<div class="points"><h2>How we stay inside it</h2><p>The whole screen may brighten at most once a second, slowly, and never to white or red. All other light stays on the tiles where something is happening. When many effects go off together, a dimmer softens each new one. We measure the brightness of every frame in the loudest moments instead of trusting our eyes. It is our own test, not a certified one.</p></div></div>
${table(['Setting', 'Choices', 'What it does'], [
    ['Effects', 'Full, reduced', 'Reduced: a quarter of the sparks, no bent air, no zoom, flashes become soft glows'],
    ['Screen shake', 'On, off', 'Off keeps the board perfectly still'],
    ['Flashes', 'On, off', 'Off removes every full-screen pulse'],
    ['Moving background', 'On, off', 'Off freezes the clouds, rain and snow'],
    ['Music, sounds', 'Two sliders', 'Separate volumes, down to silence'],
    ['Vibration', 'On, off', 'A short tick in Chrome on Android phones. Most other browsers do not offer it'],
  ], 'tight')}
<div class="two"><div class="points"><h2>It follows your device</h2><p>Phones and computers have a “reduce motion” setting, which every major browser passes on.${cite('motion')} If yours is on, the game starts in reduced mode. Falling is kept, because it tells you where things went.</p></div>
<div class="points"><h2>Playable in more ways</h2><p>Drag a sprite, or tap two in turn. On a computer, arrow keys and the space bar do everything the mouse does. No goal depends on colour alone, on sound, or on speed.</p></div></div>
${build(['All six settings, saved on the device and reachable from the pause button.', 'An automatic test that plays the biggest pairs and fails if any second contains more than three flashes.', 'Keyboard play from the first version, not added later.'])}` });

  /* ---------- 21 ---------- */
  page({ part: 3, id: 'notes', title: 'Every match is a note', lead: 'Each sprite is an instrument. Each match plays a note from the chord that the music is playing at that moment. You cannot play a wrong one.', body: `
${figure(ladder(), 'A chain climbs a five-note scale (shown here in C)', 'Steps in a chain, left to right. After the eleventh, the pitch stays put and the harmony grows richer instead.')}
<div class="two"><div class="points"><h2>Where the idea comes from</h2><p>Two approaches are on record. An outside analysis of Candy Crush heard each further step of a chain rise by one semitone.${cite('belcher')} The makers of Peggle 2 treated their pegs as “a melody instrument”, climbing a scale that fits the music behind it.${cite('peggle2')}</p><p>We follow the second. A plain semitone climb drifts out of key after two or three steps. A five-note scale contains no clashing neighbours, so even a chain of ten sounds deliberate.</p></div>
<div class="points"><h2>Why it feels good</h2><p>A steady climb lets you predict the next note, and when the chain ends we resolve it to the home note. That explanation is borrowed from music research; nobody has tested it on a match-3.</p><p>What has been tested: across six studies, sound effects raised enjoyment by a moderate amount.${cite('heikkila')} On the other hand, live tests with thousands of players found that removing sound made no measurable difference to how long people played.${cite('andersen')} So we do this for delight, not to keep anyone hooked.</p></div></div>
${table(['Sprite', 'Instrument', 'How the sound is made', 'Rings for'], [
    [`${icon('sun')}Sun`, 'Marimba', 'Three tones at 1, 4 and 10.7 times the note', '0.4 s'],
    [`${icon('drop')}Raindrop`, 'Water drop', 'One tone that slides upward as it fades', '0.2 s'],
    [`${icon('leaf')}Leaf`, 'Plucked string', 'A burst of noise circling in a short loop', '0.8 s'],
    [`${icon('moon')}Moon`, 'Soft bell', 'One tone bending another, most at the start', '1.2 s'],
    [`${icon('kite')}Kite`, 'Kalimba', 'Two tones, at 1 and 5.4 times the note', '0.6 s'],
    [`${icon('cloud')}Cloud`, 'Glass', 'Three tones at 1, 2.3 and 4.3 times the note', '0.9 s'],
  ], 'tight mid')}
<p class="note">The marimba recipe comes from a published synthesis toolkit.${cite('stk')} Everything is generated by the game itself while it loads. There are no sound files to download, and nothing is borrowed.</p>
${build(['Six instruments, told apart by how they start and fade, because phone speakers blur everything else.', 'The note always sounds at the instant of the match. Only what follows may wait for the beat.', 'Longer matches play two or three notes of the chord in quick succession.'])}` });

  /* ---------- 22 ---------- */
  page({ part: 3, id: 'music', title: 'Music and mix', lead: 'The music listens. It thickens when you are doing well, thins when moves run low, and leaves silence between rounds so that it never wears out its welcome.', body: `
${figure(layers(), 'Five layers, added and removed on the bar line', 'Pale means quieter. With five moves left the music thins out instead of speeding up: in one test, excited music lowered players’ sense of mastery.' + cite('rogers'))}
<div class="two"><div>${table(['Place', 'Scale', 'Beats a minute', 'Sounds like'], [
    ['Dawn Meadow', 'G major', 92, 'Kalimba, warm pads, birds'], ['Rain Harbour', 'D dorian', 84, 'Vibraphone, soft rain'], ['Frost Peaks', 'E lydian', 80, 'Glass, celesta, still air'], ['Kite Cliffs', 'A mixolydian', 104, 'Plucked strings, whistle, wind'], ['Storm Coast', 'E minor', 96, 'Low drums, distant thunder'], ['Aurora Night', 'B flat major', 76, 'Bells, slow pads, crickets'],
  ], 'tight')}</div>
<div>${table(['Sound', 'Level against a match note'], [['Special pieces', '3 dB louder'], ['Match notes', 'the reference'], ['Buttons', '8 dB quieter'], ['Music', '12 dB quieter; dips 5 dB more under specials'], ['Rain, wind, birds', '20 dB quieter']], 'tight')}
<p class="note" style="margin-top:.07in">Target loudness: about −18 to −20 LUFS in busy play, with peaks below −1 dB. A typical level for portable games is −18;${cite('itu18')} the World Health Organization’s safe-listening guide suggests −23,${cite('itu')} which our quiet preset meets.</p></div></div>
<div class="two"><div class="points"><h2>Half the audience may hear nothing</h2><p>King’s head of audio has said that up to around half of casual players have the sound off.${cite('mute')} So sound can add, but never inform on its own. Everything you hear, you can also see.</p>
<h2>Honest sounds</h2><p>Gamblers in one study overestimated their wins by 24% with sound on and 15% with it off.${cite('dixon')} We take the hint: no win sounds for anything that is not a win.</p></div>
<div class="points"><h2>So it never gets tiresome</h2><p>One composer’s advice is that a loop is fine twice, tiring by the fifth time and best followed by silence.${cite('loop')} Ours plays three times with changing layers, then gives way to birds or rain for half a minute.</p><p>No sound repeats exactly. Notes vary slightly in loudness, brightness and position, but hardly at all in pitch, so they stay in tune.</p></div></div>
${build(['One track for each place, written as notes and played live, so it can follow the game.', 'At most 16 sounds at once. Matches that land together merge into one chord.', 'Wind and thunder shaped from filtered noise, following a standard sound-design text.' + cite('farnell'), 'Sound starts at your first tap, as browsers require, and stops when you leave the tab.'])}` });
};
