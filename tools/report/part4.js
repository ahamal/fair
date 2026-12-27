'use strict';
const L = require('./lib.js');
const { art, cite, page, build, table, icon, figure, place, text, svgBox, T, BLUE, bar } = L;
const f = L.f, F = require('./facts.js');
const { M, B, LEVELS, WORLDS, lever, pc, starts } = F;
const won = (id) => B[id - 1].real.casual.win * 100;

/* ---------- The difficulty curve ---------- */
function curve() {
  const w = 720, h = 232, x0 = 34, x1 = w - 6, y0 = 196, y1 = 12, px = (id) => x0 + 8 + ((id - 1) / 59) * (x1 - x0 - 16), py = (v) => y0 - ((v - 40) / 60) * (y0 - y1); let o = '';
  WORLDS.forEach((z, i) => { const a = px(i * 10 + 1) - 5.8, b = px(i * 10 + 10) + 5.8; o += `<rect x="${f(a)}" y="${y1 - 6}" width="${f(b - a)}" height="${y0 - y1 + 6}" fill="${i % 2 ? '#ffffff' : '#f3f6fc'}"/>` + text((a + b) / 2, y0 + 15, z.name, { anchor: 'middle', fill: T.ink, size: 10.2, weight: 500 }); });
  [40, 60, 80, 100].forEach((v) => { o += `<path d="M${x0} ${f(py(v))}H${x1}" stroke="${v === 40 ? T.base : T.grid}"/>` + text(x0 - 6, py(v) + 4, v + '%', { anchor: 'end', size: 10 }); });
  o += `<path d="${LEVELS.map((l, i) => `${i ? 'L' : 'M'}${f(px(l.id))} ${f(py(won(l.id)))}`).join('')}" fill="none" stroke="#a9bfe9" stroke-width="2" stroke-linejoin="round"/>`;
  const mark = (tag, x, y) => tag === 'hard' ? `<path d="M${f(x)} ${f(y - 6)}l6 6l-6 6l-6 -6z" fill="#d8402f" stroke="#fff" stroke-width="1.6"/>` : tag === 'relief' ? `<circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#fff" stroke="#167a48" stroke-width="2.6"/>` : tag === 'finale' ? `<rect x="${f(x - 5.2)}" y="${f(y - 5.2)}" width="10.4" height="10.4" rx="2" fill="#3a4058" stroke="#fff" stroke-width="1.6"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="3.5" fill="${BLUE[1]}" stroke="#fff" stroke-width="1.2"/>`;
  LEVELS.forEach((l) => { o += mark(l.tag, px(l.id), py(won(l.id))); });
  let x = x0 + 2; [['', 'Ordinary level'], ['hard', 'Hard level'], ['relief', 'Relief level'], ['finale', 'A Grey One']].forEach(([t, n]) => { o += mark(t, x + 6, h - 7) + text(x + 17, h - 3, n, { fill: T.ink, size: 10.4 }); x += 34 + n.length * 6; });
  return svgBox(w, h, o);
}

function limitChart() {
  const w = 340, h = 196, x0 = 36, y0 = 160, y1 = 12, px = (m) => x0 + ((m - 4) / 24) * (w - x0 - 8), py = (v) => y0 - (v / 100) * (y0 - y1), pts = M.curve.filter((c) => c.moves <= 28); let o = '';
  [0, 50, 100].forEach((v) => { o += `<path d="M${x0} ${f(py(v))}H${w - 4}" stroke="${v ? T.grid : T.base}"/>` + text(x0 - 6, py(v) + 4, v + '%', { anchor: 'end', size: 10 }); });
  [5, 10, 15, 20, 25].forEach((m) => { o += text(px(m), y0 + 15, m, { anchor: 'middle', size: 10 }); });
  const want = pts.find((c) => c.win >= 80);
  o += `<path d="M${x0} ${f(py(want.win))}H${f(px(want.moves))}V${y0}" fill="none" stroke="${T.soft}" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  o += `<path d="${pts.map((c, i) => `${i ? 'L' : 'M'}${f(px(c.moves))} ${f(py(c.win))}`).join('')}" fill="none" stroke="${BLUE[1]}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${f(px(want.moves))}" cy="${f(py(want.win))}" r="5" fill="${BLUE[1]}" stroke="#fff" stroke-width="2"/>`;
  o += text(px(want.moves) + 9, py(want.win) + 17, `${want.moves} moves: 4 wins in 5`, { fill: T.ink, size: 10.6, weight: 500 }) + text((x0 + w) / 2, h - 3, 'Move limit', { anchor: 'middle', size: 10.4 });
  return { svg: svgBox(w, h, o), steep: Math.round(Math.max(...pts.slice(1).map((c, i) => c.win - pts[i].win))) };
}

function leverChart() {
  const rows = [['One more colour (six)', 'colors+1'], ['Twice the mist', 'mist x2'], ['One more layer of gloom', 'gloom+1'], ['Mist pushed into corners', 'corners'], ['A smaller board (7 by 7)', 'smaller'], ['One colour fewer (four)', 'colors-1']], w = 340, mid = 210, unit = 1.42, pitch = 26, h = rows.length * pitch + 8; let o = '';
  rows.forEach(([n, k], i) => {
    const v = pc(lever(k)), y = i * pitch + 4, len = Math.abs(v) * unit, up = v > 0;
    o += text(up ? mid - 10 : mid + 10, y + 13, n, { anchor: up ? 'end' : 'start', fill: T.ink, size: 10.4, weight: 500 });
    o += up ? bar(mid, y + 2, len, 14, '#d8402f') : `<g transform="translate(${mid * 2} 0) scale(-1 1)">${bar(mid, y + 2, len, 14, '#257de0')}</g>`;
    o += text(up ? mid + len + 6 : mid - len - 6, y + 13, (up ? '+' : '−') + Math.abs(v) + '%', { anchor: up ? 'start' : 'end', fill: T.ink, size: 10.6, weight: 600 });
  });
  return svgBox(w, h, o + `<path d="M${mid} 0V${h}" stroke="${T.base}"/>`);
}

function startsChart() {
  const w = 340, x0 = 92, px = (v) => x0 + (v / 100) * (w - x0 - 32); let o = '';
  [0, 25, 50, 75, 100].forEach((v) => { o += `<path d="M${f(px(v))} 6V70" stroke="${T.grid}"/>` + text(px(v), 84, v + '%', { anchor: 'middle', size: 10 }); });
  [['Any start', starts.worst, starts.best, '#b9c6e6'], ['Our 24 starts', starts.keptWorst, starts.keptBest, BLUE[1]]].forEach(([n, a, b, c], i) => { const y = 22 + i * 30; o += text(x0 - 12, y + 4, n, { anchor: 'end', fill: T.ink, size: 10.6, weight: 500 }) + `<path d="M${f(px(a))} ${y}H${f(px(b))}" stroke="${c}" stroke-width="10" stroke-linecap="round"/>` + text(px(a) - 10, y + 4, a, { anchor: 'end', fill: T.ink, size: 10.4 }) + text(px(b) + 9, y + 4, b, { fill: T.ink, size: 10.4 }); });
  return svgBox(w, 90, o);
}

/* ---------- Which element appears where ---------- */
function schedule() {
  const txt = (l) => l.board.join(''), teach = (k) => (l) => l.teach && l.teach.key === k;
  const rows = [['Gust', null, 'gust'], ['Comet', null, 'comet'], ['Thunderhead', null, 'thunder'], ['Prism', null, 'prism'], ['Sun meter', null, 'burst'], ['Pairs', null, 'combo'], ['Mist', (l) => !!l.mist, 'mist'], ['Grey One', (l) => /G/.test(txt(l)), 'grey'], ['Gloom', (l) => /[123]/.test(txt(l)), 'gloom'], ['Frost', (l) => /[fF]/.test(txt(l)), 'frost'], ['Sunseeds', (l) => !!l.seeds, 'seed'], ['Breeze', (l) => !!l.lanes, 'lane'], ['Smog', (l) => /x/.test(txt(l)), 'smog']];
  const w = 720, x0 = 88, cw = (w - x0 - 4) / 60, ph = 14.4; let o = '';
  WORLDS.forEach((z, i) => { o += `<rect x="${f(x0 + i * 10 * cw)}" y="16" width="${f(10 * cw)}" height="${rows.length * ph + 6}" fill="${i % 2 ? '#fff' : '#f3f6fc'}"/>` + text(x0 + (i * 10 + 5) * cw, 10, z.name, { anchor: 'middle', fill: T.ink, size: 10.2, weight: 500 }); });
  rows.forEach(([n, has, key], r) => {
    const y = 19 + r * ph, start = LEVELS.findIndex(teach(key)); o += text(x0 - 9, y + 11, n, { anchor: 'end', fill: T.ink, size: 10.6, weight: 500 });
    LEVELS.forEach((l, i) => { const on = has ? has(l) : i > start; if (on || i === start) o += `<rect x="${f(x0 + i * cw + 1)}" y="${y + 2.4}" width="${f(cw - 2)}" height="10" rx="2.6" fill="${i === start ? '#f0a000' : has ? BLUE[1] : '#cfdbf3'}"/>`; });
  });
  return svgBox(w, rows.length * ph + 26, o);
}

/* ---------- Small pictures of the levels ---------- */
const TILE = '#6f86d6';
function mini(l) {
  const H = l.board.length, W = l.board[0].length, s = 10, S = 9; let o = '';
  l.board.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '#') return;
    const x = c * s, y = r * s, m = l.mist ? l.mist[r][c] : '.', lane = (l.lanes || []).find((q) => q.row === r);
    o += `<rect x="${x + 0.5}" y="${y + 0.5}" width="9" height="9" rx="2" fill="${m === '2' ? '#f4f7ff' : m === '1' ? '#c3d0f5' : TILE}" ${m === '2' ? 'stroke="#8ea2de" stroke-width=".9"' : ''}/>`;
    if (lane) o += `<path d="${lane.dir > 0 ? `M${x + 3.4} ${y + 2.6}l3.2 2.4l-3.2 2.4` : `M${x + 6.6} ${y + 2.6}l-3.2 2.4l3.2 2.4`}" fill="none" stroke="${m === '.' ? '#fff' : '#4a60b4'}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (/[123]/.test(ch)) { o += `<rect x="${x + 0.5}" y="${y + 0.5}" width="9" height="9" rx="2.6" fill="#454c68"/>`; for (let k = 0; k < +ch; k++) o += `<circle cx="${x + 5 + (k - (ch - 1) / 2) * 2.5}" cy="${y + 5}" r="1" fill="#fff"/>`; }
    if (/[fF]/.test(ch)) o += `<rect x="${x + 0.9}" y="${y + 0.9}" width="8.2" height="8.2" rx="1.8" fill="#a8ecff" stroke="#fff" stroke-width=".9"/>` + (ch === 'F' ? `<path d="M${x + 2.6} ${y + 5}l2.4 -2.4M${x + 5} ${y + 7.4}l2.4 -2.4" stroke="#1d86b4" stroke-width="1.3" stroke-linecap="round"/>` : `<path d="M${x + 3.6} ${y + 6.4}l2.8 -2.8" stroke="#1d86b4" stroke-width="1.3" stroke-linecap="round"/>`);
    if (ch === 's') o += `<circle cx="${x + 5}" cy="${y + 5}" r="3" fill="#ffcf4a" stroke="#8a5a00" stroke-width="1"/>`;
    if (ch === 'x') o += `<rect x="${x + 0.5}" y="${y + 0.5}" width="9" height="9" rx="3" fill="#8b5a6b"/><path d="M${x + 2.6} ${y + 5.2}q1.2 -1.6 2.4 0t2.4 0" fill="none" stroke="#f3d9df" stroke-width="1"/>`;
    if (ch === 'G') o += '';
    if (/[-|*@%]/.test(ch)) o += `<path d="M${x + 5} ${y + 1.6}L${x + 6} ${y + 4}L${x + 8.4} ${y + 5}L${x + 6} ${y + 6}L${x + 5} ${y + 8.4}L${x + 4} ${y + 6}L${x + 1.6} ${y + 5}L${x + 4} ${y + 4}Z" fill="#fff6c8"/>`;
  }));
  l.board.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'G') { const x = c * s, y = r * s; o += `<rect x="${x + 0.5}" y="${y + 0.5}" width="19" height="19" rx="6" fill="#2b3048"/><circle cx="${x + 7}" cy="${y + 9}" r="1.5" fill="#fff"/><circle cx="${x + 13}" cy="${y + 9}" r="1.5" fill="#fff"/><path d="M${x + 7} ${y + 14.4}q3 -2.6 6 0" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>`; } }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * s} ${H * s}" width="${(W * S * 0.93).toFixed(1)}" height="${(H * S * 0.93).toFixed(1)}">${o}</svg>`;
}
const goalIcon = { mist: 'mist2', gloom: 'gloom2', frost: 'frost1', seed: 'seed', smog: 'smog', grey: 'grey' };
function levelCard(l) {
  const goals = l.goals.map((g) => `<span>${g.type === 'mist' ? '<svg viewBox="0 0 10 10" width="11" height="11" style="margin:0 1px"><rect x=".5" y=".5" width="9" height="9" rx="2" fill="#c3d0f5" stroke="#8ea2de" stroke-width=".9"/></svg>' : art.svg(g.type === 'collect' ? g.kind : goalIcon[g.type], undefined, 'width="13" height="13"')}${g.type === 'collect' || g.type === 'seed' ? g.need : 'all'}</span>`).join('');
  const tag = { hard: 'hard', relief: 'relief', finale: 'finale' }[l.tag];
  return `<div class="lv"><h3>${l.id}. ${l.name}</h3><div class="lb">${mini(l)}<div><b>${l.moves}</b> moves<div class="gl">${goals}</div>${Math.round(won(l.id))}%${tag ? `<i class="${tag}">${tag}</i>` : ''}</div></div></div>`;
}
const colorsOf = { 4: 'four colours', 5: 'five colours', 6: 'six colours' };
const worldBlock = (i, what) => `<div class="wb"><h2>World ${i + 1}: ${WORLDS[i].name}</h2><p>${what}</p><div class="lvs">${LEVELS.slice(i * 10, i * 10 + 10).map(levelCard).join('')}</div></div>`;

module.exports = () => {
  /* ---------- 23 ---------- */
  const six = LEVELS.filter((l) => l.colors.length === 6).map((l) => l.id), four = LEVELS.filter((l) => l.colors.length === 4 && l.id > 10).map((l) => l.id);
  const mv = LEVELS.map((l) => l.moves);
  page({ part: 4, id: 'hard', title: 'How hard should it be?', lead: 'A rising zigzag. Each world opens gently, climbs to a peak, gives you a rest and climbs again, and each is a little harder than the last.', body: `
${figure(curve(), 'Share of first tries won by the casual player, level by level', 'We measured 1,000 games per level with the final move limits. The careful player wins at least nine in ten everywhere, which is how we know that every level can be beaten.')}
<div class="wide-left"><div><h2>What other games do</h2>${table(['Game or studio', 'Tries per win'], [
    [`Lily’s Garden, first levels${cite('lily')}`, '1.1 to 1.4'], ['Lily’s Garden, after level 100', '3.2, and 7 or more for hard levels'], [`Another match game, all rounds${cite('ascarza')}`, '2.6'], [`Room 8 Studio’s targets${cite('room8')}`, '2 for easy levels, 8 to 10 for hard'], [`Wooga’s peak levels${cite('wooga')}`, 'up to 20'], ['<b>Fairweather, casual player</b>', '<b>1.0 to 2.0</b>'],
  ], 'tight')}</div>
<div class="points"><h2>Kinder on purpose</h2><p>Those games sell a way past the wall. We have nothing to sell, and the strongest evidence we found says that gentler levels keep more people playing (page 7).</p><p>Real people may do better or worse than our casual player, so the first job after release is to compare the two.</p></div></div>
<div class="two"><div class="points"><h2>Rest after every peak</h2><p>Wooga builds its curve from build-up, peak and relief.${cite('wooga')} King also follows many hard levels with a light one.${cite('kingLevels')} Ours come at the fifth level of each world after the first, with a big, generous four-colour level straight after. The ninth is the hardest, the tenth is an event with a Grey One, and then the next world starts easy again.</p></div>
<div class="points"><h2>Short, and no wall at the end</h2><p>King’s data says longer levels are less fun, and that hard ones should be shorter still. Its level 65, once the last in the game, lost more players than any other.${cite('kingFun')} Our levels run from ${Math.min(...mv)} to ${Math.max(...mv)} moves, ${Math.round(F.mean(mv))} on average, and the final level is easier than the one before it.</p></div></div>
${build([`60 levels in six worlds of ten. Candy Crush launched with 65.${cite('king65')}`, 'In each world: gentle start, first peak at five, relief at six, second peak at nine, a Grey One at ten.', `Four colours for relief (levels ${four.join(', ')}). Six only in ${six.length} levels: ${six.join(', ')}.`])}` });

  /* ---------- 24 ---------- */
  const lim = limitChart();
  page({ part: 4, id: 'limits', title: 'Setting the move limits', lead: 'The move limit is the finest dial there is. Simulated players let us set it from evidence instead of guesswork.', body: `
<div class="two">${figure(lim.svg, 'How the limit decides the win rate', `One test level, 2,000 games. Near the middle, a single move changes the win rate by up to ${lim.steep} points.`)}
<div class="points"><h2>How we do it</h2><ol><li>The casual player plays the level 1,000 times <b>with no limit</b>, and we note how many moves each win took.</li><li>That single batch gives the win rate for every possible limit. The makers of Lily’s Garden use the same trick.${cite('krist21')}</li><li>We pick the limit that lands on the target.</li><li>A second batch, played with the limit, sets the star scores and checks that careful players nearly always win and random swapping rarely does.</li></ol><p>All 60 levels came out within ${F.miss} points of their target on average.</p></div></div>
<div class="two">${figure(leverChart(), 'How much each change lengthens a level', 'Change in the moves the casual player needs, against the same base level.')}
<div>${figure(startsChart(), 'Win rate from the unluckiest to the luckiest start', 'Average over all 60 levels. We tried 70 starts for each and played every one 60 times.')}
<div style="margin-top:.12in"><h2>Taming the luck of the start</h2><p>EA found one level where the starting board alone moved the win rate from 15% to 75%.${cite('xue')} Ours swung just as widely, so each level ships with the 24 starts closest to its average.</p></div></div></div>
<div class="two"><div class="points"><h2>Coarse first, fine last</h2><p>Colours and board shape set the character of a level. Obstacles and goals set its length. The move limit comes last and only fine-tunes. If a level is far from its target, the layout is wrong, not the limit.</p></div>
<div class="points"><h2>How far to trust simulated players</h2><p>King’s best published system predicted win rates to within 4 points, after learning from 12 million real moves.${cite('king18')} Simple ones like ours put levels in roughly the right order, but can be well off on the exact figure.${cite('krist20')} So read our percentages as a ranking.</p></div></div>
${build(['A balancing tool that measures all 60 levels in about a minute, run again after any change to the rules.', '24 fair starts per level. “Same board” repeats one exactly.', 'Still to do: ten or so real testers on a dozen levels, to line our numbers up with people.'])}` });

  /* ---------- 25 ---------- */
  const T10 = [['First Light', 'Swapping', 'A small board. The first match is one swap away and glows.'], ['Morning Dew', 'The forecast', 'Two colours to collect, so a look upwards pays off.'], ['A Fresh Breeze', 'Gust', 'A line of four with one sprite out of place.'], ['Low Mist', 'Mist', 'A block of mist in the middle, where matches happen anyway.'], ['Shooting Star', 'Comet', 'Mist in the corners, which only a comet reaches easily.'], ['First Rumble', 'Thunderhead', 'An L one swap away, above two layers of mist.'], ['Sunburst', 'The sun meter', 'The meter starts nearly full.'], ['Every Colour', 'Prism', 'Five in a line, one swap away, and one colour to collect.'], ['Better Together', 'Pairs', 'A gust and a thunderhead already side by side.'], ['The First Grey One', 'A Grey One', 'One big target and nothing in the way.']];
  page({ part: 4, id: 'teach', title: 'Levels that teach', lead: 'Nobody reads instructions in a puzzle game. So each new idea gets a level built around it, in which the right move is the obvious one.', body: `
${figure(schedule(), 'When each idea arrives, and where it returns', 'Orange marks the level that teaches it. Pale rows are tools that stay available from then on.')}
${table(['Level', 'Teaches', 'How the board does it'], T10.map(([n, a, b], i) => [`${i + 1}. ${n}`, a, b]), 'tight ten')}
<div class="two"><div><h2>The pattern</h2><p>Other games add about one idea per level for ten levels, then one every eight to ten. So do we. A new idea first appears alone, with the right move ready to make, and only later mixes with older ones.</p></div>
<div><h2>What the player reads</h2><p>One short card per idea: a picture, a title and one sentence. It appears once and can be reopened from the pause screen.</p></div></div>
<div><h2>Rules for a good layout</h2><p><b>One idea per level.</b> If it takes two sentences to describe, it is two levels. <b>Mostly symmetrical.</b> Across 504 Candy Crush levels, the typical board was a perfect mirror image, left to right.${cite('volz')} <b>Every corner gets supplies.</b> An area cut off from the rest needs its own falling sprites, or a comet’s help. <b>Shapes with character.</b> A globe, a lighthouse, a staircase, a crescent moon: people remember “the snow globe one”.</p></div>
${build(['Ten teaching levels, then new weather at the start of every world but the last.', 'In teaching levels the useful swap is marked at the start, and any other move is allowed too.'])}` });

  /* ---------- 26, 27 ---------- */
  const key = [['Plain tile', `<rect x=".5" y=".5" width="9" height="9" rx="2" fill="${TILE}"/>`], ['Mist, one or two layers', '<rect x=".5" y=".5" width="9" height="9" rx="2" fill="#c3d0f5"/>', '<rect x=".5" y=".5" width="9" height="9" rx="2" fill="#f4f7ff" stroke="#8ea2de" stroke-width=".9"/>'], ['Gloom (dots show layers)', '<rect x=".5" y=".5" width="9" height="9" rx="2.6" fill="#454c68"/><circle cx="3.8" cy="5" r="1" fill="#fff"/><circle cx="6.2" cy="5" r="1" fill="#fff"/>'], ['Frost', '<rect x=".9" y=".9" width="8.2" height="8.2" rx="1.8" fill="#a8ecff" stroke="#9fc4dc" stroke-width=".6"/><path d="M3.6 6.4l2.8 -2.8" stroke="#1d86b4" stroke-width="1.3" stroke-linecap="round"/>'], ['Sunseed', '<circle cx="5" cy="5" r="3" fill="#ffcf4a" stroke="#8a5a00"/>'], ['Smog', '<rect x=".5" y=".5" width="9" height="9" rx="3" fill="#8b5a6b"/>'], ['Breeze', `<rect x=".5" y=".5" width="9" height="9" rx="2" fill="${TILE}"/><path d="M3.4 2.6l3.2 2.4l-3.2 2.4" fill="none" stroke="#fff" stroke-width="1.3"/>`], ['Special', `<rect x=".5" y=".5" width="9" height="9" rx="2" fill="${TILE}"/><path d="M5 1.6L6 4L8.4 5L6 6L5 8.4L4 6L1.6 5L4 4Z" fill="#fff6c8"/>`]];
  const legend = `<div class="key">${key.map(([n, ...s]) => `<span>${s.map((q) => `<svg viewBox="0 0 10 10" width="13" height="13">${q}</svg>`).join('')}${n}</span>`).join('')}</div>`;
  page({ part: 4, id: 'levels1', cls: 'levels', title: 'The levels, 1 to 30', body: `<p class="note" style="font-size:8.7pt">Each card shows the board, the move limit, the goals, and how often our casual player wins on the first try.</p>${legend}
${worldBlock(0, 'Teaches the whole game. Wide open boards, five colours at most, and no way to get stuck for long.')}${worldBlock(1, 'Brings gloom, which holds up everything above it. The skill is choosing where to open the board first.')}${worldBlock(2, 'Brings frost. The board stops being something you rearrange and becomes something you wait for and steer.')}` });
  page({ part: 4, id: 'levels2', cls: 'levels', title: 'The levels, 31 to 60', body: `${worldBlock(3, 'Brings sunseeds and breezes. Planning turns from “what is here” to “what will be here next move”.')}${worldBlock(4, 'Brings smog, the one obstacle that will not wait. Every move is a choice between the goal and the threat.')}${worldBlock(5, 'Nothing new. Everything learned so far, mixed in fresh ways, ending with two Grey Ones and a sunrise.')}
<p class="note" style="font-size:8.7pt;margin-top:auto">Boards, goals and limits here are the ones in the working game files. They may still move a little once real people have played them.</p>` });
};
