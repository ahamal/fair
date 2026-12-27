'use strict';
const L = require('./lib.js');
const { art, cite, page, build, table, icon, tileIcon, figure, columns, board, arrow, place, text, svgBox, T, BLUE, bar } = L;
const F = require('./facts.js');
const { M, FW, b8, lever, pc } = F;
const fs = require('fs'), path = require('path'), placePicture = (id) => `<img src="data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'places', id + '.jpg')).toString('base64')}" alt="">`;

/* Recolours a picture the way someone with a colour-vision deficiency would see it. */
const VIEW = {
  full: null,
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
  grey: [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]],
};
function seenAs(svg, view) {
  const m = VIEW[view]; if (!m) return svg;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const out = (v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); };
  return svg.replace(/#([0-9a-f]{6}|[0-9a-f]{3})(?=["'])/gi, (h) => {
    if (h.length === 4) h = '#' + [...h.slice(1)].map((x) => x + x).join('');
    const c = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
    return '#' + m.map((r) => out(r[0] * c[0] + r[1] * c[1] + r[2] * c[2])).join('');
  });
}

module.exports = () => {
  const kinds = ['sun', 'drop', 'leaf', 'moon', 'kite', 'cloud'];

  /* ---------- 9. The idea ---------- */
  page({ part: 2, id: 'idea', title: 'The idea: Fairweather', lead: 'Grey weather has settled over six places. You match weather sprites to bring the colour back.', body: `
<div class="worlds">${F.WORLDS.map((w, i) => `<div>${placePicture(w.id)}<b>${i + 1}. ${w.name}</b></div>`).join('')}</div>
<div class="two"><div class="points"><h2>Four ideas hold it together</h2>
<p><b>Weather explains the rules.</b> Wind blows along a line. Thunder hits what is around it. A rainbow links one colour. You can guess what a piece does before anyone tells you.</p>
<p><b>The game shows its hand.</b> The forecast row tells the truth about what falls next.</p>
<p><b>Every match is music.</b> Each sprite is an instrument, and matches play in tune with the tune behind them.</p>
<p><b>Kindness all the way through.</b> The obstacles are grumpy clouds. You do not destroy them, you cheer them up, and they float away smiling.</p></div>
<div><h2>Shared with the genre, and ours alone</h2>${table(['Shared by many games', 'Ours alone'], [
    ['Swapping two neighbours, matching three, falling pieces', 'All characters, artwork, names and music'],
    ['Goals with a limited number of moves', 'The forecast row'],
    ['Four special pieces with the usual four jobs', 'The sun meter and its three free specials'],
    ['Stars and a map of levels', 'Gusts that blow along the line that made them; the thunderhead’s diamond'],
    ['Obstacles that take several hits', 'The Grey Ones and their change of mood'],
    ['Turning leftover moves into a finish', 'All 60 level layouts'],
  ], 'tight plain')}</div></div>
<div class="two"><div><h2>Staying original</h2><p>Copyright does not protect a game’s idea or its method of play. It does protect artwork, text and characters.${cite('usco')} In the best-known case, over a Tetris copy, the court found that the rules were free to use but copying the overall look was not.${cite('xio')} We share rules with the genre, and nothing you can see or hear.</p></div>
<div><h2>One patent to avoid</h2><p>King holds a US patent on hints that appear by themselves after the player has paused for a while. It is listed as active until about March 2034.${cite('hint')} Our hint is a button you press. If you ever plan to sell the game, have a lawyer check patents and trade marks first. This page is not legal advice.</p></div></div>
<p class="note"><b>About the name.</b> Our first choice, Sunshower, is already a casual game on Steam and consoles. A search on 26 December 2026 found no game called Fairweather. Treat it as a working title.</p>
${build(['Six places of ten levels, each with its own landscape, weather, music and mood.', 'The sky itself is the reward. It starts grey and ends in full colour.', 'No enemies. Everything grumpy can be cheered up.'])}` });

  /* ---------- 10. Sprites ---------- */
  const looks = [['full', 'Full colour', 'Most players'], ['deutan', 'Weak green', 'The most common type'], ['protan', 'Weak red', 'Red also looks darker'], ['tritan', 'Weak blue', 'Rare'], ['grey', 'No colour', 'Outline and brightness only']];
  page({ part: 2, id: 'sprites', title: 'Six sprites you can tell apart', lead: 'You read the board hundreds of times in a level. So every sprite has its own outline, its own brightness and its own colour.', body: `
<div class="cvd">${looks.map(([k, a, b]) => `<div class="lab"><b>${a}</b><span>${b}</span></div>${kinds.map((n) => `<div class="cell">${seenAs(art.svg(n, 'calm', 'width="58" height="58"'), k)}</div>`).join('')}`).join('')}</div>
<p class="note">Simulated with a standard model of colour-vision deficiency. With weak green sight, the raindrop and moon, and the leaf and kite, come close in colour. Their outlines keep them apart.</p>
${table(['Sprite', 'Outline', 'Colour', 'Brightness', 'Sounds like'], [
    [`${icon('sun')}Sun`, 'Round, with twelve soft rays', 'Gold', 'Bright', 'Marimba'],
    [`${icon('drop')}Raindrop`, 'Pointed top, round base', 'Blue', 'Medium', 'Water drop'],
    [`${icon('leaf')}Leaf`, 'Leans to the right, with a stem', 'Green', 'Medium', 'Plucked string'],
    [`${icon('moon')}Moon`, 'Crescent, with a small star', 'Violet', 'Dark', 'Soft bell'],
    [`${icon('kite')}Kite`, 'Diamond, with a tail', 'Red', 'Medium', 'Kalimba'],
    [`${icon('cloud')}Cloud`, 'Wide and puffy', 'White', 'Brightest', 'Glass'],
  ], 'tight mid')}
<div class="two"><div><h2>Why outline comes first</h2><p>About 8% of men and 0.4% of women of European descent have some colour-vision deficiency; elsewhere the share differs.${cite('birch')} Even with full colour vision, the eye has limits. In one experiment any of five colours could be found at a glance, but with seven, two greens had to be searched for one by one.${cite('healey')}</p></div>
<div><h2>Why they have faces</h2><p>Faces cost nothing and give us a language. Sprites blink now and then, look surprised when they fall and beam when they match. The special pieces have no faces, so a tool never looks like a character.</p></div></div>
${build(['Six sprites in total, four to six in any one level, five as standard.', 'Tiles at least 44 pixels wide on a phone, the size recommended for touch.' + cite('target') + ' An 8-wide board on a 390-pixel screen gives 46.', 'The test: anyone can name every sprite from a half-size grey picture.'])}` });

  /* ---------- 11. Board ---------- */
  const five = [7, 8, 9].map((w) => M.boards.find((b) => b.W === w && b.colors === 5));
  const noSq = M.noSquares.find((b) => b.colors === 5);
  page({ part: 2, id: 'board', title: 'The board: eight by eight, five colours', lead: 'The number of colours changes how the game feels more than any other setting. We measured it before choosing.', body: `
<div class="two">${figure(columns({ rows: [4, 5, 6, 7].map((c) => ({ label: `${c} colours`, value: b8(c).chain, color: c === 5 ? BLUE[1] : '#b9c6e6' })), max: 66, fmt: (v) => Math.round(v) + '%' }), 'Moves that set off a chain')}
${figure(columns({ rows: [4, 5, 6, 7].map((c) => ({ label: `${c} colours`, value: b8(c).legal, color: c === 5 ? BLUE[1] : '#b9c6e6' })), max: 29, fmt: (v) => v.toFixed(0) }), 'Possible moves on a settled board')}</div>
<p class="note">We measured about 15,600 plain swaps per setting on an open 8 by 8 board, chosen at random, with special pieces taken away. A separate simulation written for the research notes gave the same picture: 42% of moves chained at five colours, against our ${Math.round(noSq.chain)}% under the same rules.</p>
<div class="two"><div class="points"><h2>What the numbers mean</h2>
<p><b>Four colours is a party.</b> Most moves chain, big pieces appear constantly and it is hard to fail. Good for relief levels, tiring as a diet.</p>
<p><b>Five is the sweet spot.</b> Chains are frequent enough to delight and rare enough to notice. There are about 16 moves to choose from.</p>
<p><b>Six makes you work.</b> Nearly 40% fewer moves to choose from, and special pieces come about half as often.</p>
<p><b>Seven starves the board.</b> About one move in a hundred ends with nothing left to match. We never use it.</p></div>
<div><h2>Does board size matter?</h2><p>Much less. With five colours:</p>${table(['Board', 'Possible moves', 'Moves that chain', 'Cleared per move'], five.map((b) => [`${b.W} by ${b.H}`, b.legal.toFixed(0), Math.round(b.chain) + '%', b.cleared.toFixed(1)]), 'tight num')}
<p style="margin-top:.1in"><b>Square matches are worth having.</b> Letting a two-by-two square count as a match adds about one more special piece every ten moves, while the number of possible moves barely changes (${noSq.legal.toFixed(0)} against ${b8(5).legal.toFixed(0)}).</p></div></div>
<div><h2>Colours are also our main difficulty dial</h2><p>On the same test level, the casual player needed ${pc(lever('colors+1'))}% more moves with six colours and ${pc(-lever('colors-1'))}% fewer with four. No other setting we tried came close (page 24).</p></div>
${build(['Five colours on an 8 by 8 board as standard. Shapes vary from 6 by 6 to 9 by 9, with gaps for character.', 'Four colours for relief levels, six for a few hard ones. Never seven.', 'Matches of three or more in a line, and squares of four.', 'If no move is left, a free gust reshuffles the board. It never costs a move.'])}` });

  /* ---------- 12. Moves ---------- */
  const fallBoard = board(['RLKSR', 'LK.RL', 'S2.MK', 'KL.SM'], { cell: 34, extra: '' });
  const swapFig = board(['RLKLR', 'SSLSC', 'KMSMK'], { cell: 34, marks: [[2, 2], [1, 2]], extra: arrow(90, 85, 90, 62, '#ffd75e', 5) });
  const slide = board(['RLKSR', 'LK2RL', 'SM.MK', 'KL.SM'], { cell: 34, extra: arrow(64, 67, 84, 88, '#ffd75e', 4) + arrow(90, 98, 90, 122, '#ffd75e', 4) });
  const cell = 34, forecast = (() => {
    const w = 5 * cell + 10; let s = '';
    ['cloud', 'sun', 'leaf', 'drop', 'kite'].forEach((n, i) => { s += `<circle cx="${5 + i * cell + 17}" cy="13" r="12" fill="#5c6fc4"/>` + place(n, 5 + i * cell + 7.5, 3.5, 19); });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 142" width="${w}" height="142">${s}<g transform="translate(0 29)">${board(['RLKSR', 'LKMRL', 'SMLMK'], { cell }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`;
  })();
  page({ part: 2, id: 'moves', title: 'Moves, matches and falling', lead: 'These eight rules decide everything that happens on the board, in this order. They are written so that there is never a doubt about what comes next.', body: `
<div class="figs4"><div>${swapFig}<p><b>Swap.</b> Two neighbours change places if that lines up three, or makes a square.</p></div><div>${forecast}<p><b>Forecast.</b> The next sprite for each column waits above the board.</p></div><div>${slide}<p><b>Slide.</b> A tile shut off from above is filled from the side.</p></div></div>
<ol class="rules">
<li><b>Choose.</b> Swap two sprites that touch along an edge, or tap a special piece. A swap that matches nothing springs back and costs no move. Swapping a special with anything sets it off.</li>
<li><b>Match.</b> Three or more of a kind in a line, or four in a square. When shapes overlap they count as one, and the best shape wins: five in a line, then L or T, then four in a line, then a square.</li>
<li><b>Clear.</b> All matches in the same step clear together. A special that is hit goes off a moment later, and can set off others.</li>
<li><b>Create.</b> The new special appears on the sprite you moved. In a chain, it appears at the middle of the shape.</li>
<li><b>Fall.</b> Sprites drop straight down, passing over gaps in the board. Only when a tile is shut off from above does a neighbour slide in diagonally.</li>
<li><b>Refill.</b> Each column takes its forecast sprite first. Every colour in the level is equally likely.</li>
<li><b>Repeat.</b> If the fallen sprites match, the chain goes on, and each step scores more than the last.</li>
<li><b>Settle.</b> When nothing moves: count the goals, let the breeze blow, let smog spread, then check that a move is left.</li></ol>
<div class="two"><div><h2>Why falling must be simple</h2><p>People plan by picturing what will drop. Straight down is easy to picture; sliding is not. So sideways slides happen only where a blocker makes them necessary.</p></div>
<div><h2>Already built and tested</h2><p>These rules run today. 26 tests check them one by one, and 12,000 random games were rebuilt from their own records, step by step, to prove that nothing on the board can go missing or appear from nowhere.</p></div></div>
${build(['A rules engine that knows nothing about pictures or sound. It only reports what happened and when.', 'The same number, a seed, always gives the same game. That is how “same board again” and saving work.'])}` });

  /* ---------- 13. Specials ---------- */
  const big = (n) => `<div class="mk">${art.svg(n, undefined, 'width="60" height="60"')}</div>`;
  const row = (shape, name, title, effect, what, think) => `<div class="sp"><div>${shape}</div>${big(name)}<div>${effect}</div><div class="tx"><h2>${title}</h2><p>${what}</p><p class="note">${think}</p></div></div>`;
  const c = 21, line = (cells) => cells;
  page({ part: 2, id: 'specials', title: 'Four shapes, four specials', lead: 'Bigger shapes make special pieces. Tap one, or swap it with a neighbour, to set it off. It costs one move, like any other.', body: `
<div class="sphead"><span>Make this shape</span><span>Get this</span><span>It hits these tiles</span><span></span></div>
${row(board(['RLKMR', 'SSSSL', 'KMRLK'], { cell: c, marks: line([[1, 0], [1, 1], [1, 2], [1, 3]]) }), 'gust', 'Gust', board(['RLKMR', 'LK-RL', 'KMRLK'], { cell: c, hit: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]], dim: true }), 'Four in a line. Wind sweeps the whole row or column, in the direction of the line that made it.', 'Think: line it up with the row you need. A line of four across blows across.')}
${row(board(['RSSMR', 'LSSKL', 'KMRLK'], { cell: c, marks: [[0, 1], [0, 2], [1, 1], [1, 2]] }), 'comet', 'Comet', board(['RLKMRL', 'LK*RLK', 'KMRLKM'], { cell: c, hit: [[0, 2], [1, 1], [1, 3], [2, 2], [0, 5]], dim: true, extra: `<path d="M60 34Q92 -6 112 12" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="1 6" stroke-linecap="round"/>` }), 'Four in a square. It clears the tiles that touch it, then flies to something the goal needs.', 'Think: perfect for the last awkward tile in a corner.')}
${row(board(['RLSMR', 'LKSRL', 'SSSLK'], { cell: c, marks: [[0, 2], [1, 2], [2, 2], [2, 0], [2, 1]] }), 'thunder', 'Thunderhead', board(['RLKMR', 'LKRLK', 'KM@RL', 'RLKML', 'MKLRK'], { cell: c - 4.4, hit: [[0, 2], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 3], [2, 4], [3, 1], [3, 2], [3, 3], [4, 2]], dim: true }), 'An L or a T. Lightning strikes every tile within two steps, a diamond of up to 13.', 'Think: strongest in the open middle, weakest in a corner.')}
${row(board(['RLKMR', 'SSSSS', 'KMRLK'], { cell: c, marks: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]] }), 'prism', 'Prism', board(['RLKRL', 'LR%KR', 'KMRLK'], { cell: c, hit: [[0, 0], [0, 3], [1, 1], [1, 4], [2, 2]], dim: true }), 'Five in a line. Swap it with a sprite and it clears every sprite of that kind.', 'Think: tapped alone, it picks the most common colour. Swapping lets you choose.')}
<div class="two" style="margin-top:.02in"><div><h2>How strong, how rare</h2>${table(['', 'Clears on average', 'Appears by luck'], [['Comet', '4.6 sprites, one of them aimed', `every ${Math.round(10 / b8(5).madePer10.comet)} moves`], ['Gust', '7.0', `every ${Math.round(10 / b8(5).madePer10.gust)} moves`], ['Thunderhead', '10.0', `every ${Math.round(10 / b8(5).madePer10.thunder)} moves`], ['Prism', '16.3', `every ${Math.round(10 / b8(5).madePer10.prism)} moves`]], 'tight')}</div>
<div><h2>Why they lose their colour</h2><p>In Candy Crush a special keeps its colour and waits for a match. Ours can go off at any time, as in the newer games. That makes them quicker to use and easier to explain, and it lets us draw each one as its own bold object instead of six versions of the same idea.</p></div></div>
${build(['The four pieces above. Thunderheads and prisms are harder to make, so they hit harder.', 'Specials that are hit go off too, 60 thousandths of a second later, so chains ripple instead of flashing all at once.'])}` });

  /* ---------- 14. Pairs ---------- */
  const val = (n) => M.specials.find((s) => s.name === n).cleared;
  const pairs = [['Meteor Shower', 'comet', 'comet', 'Five comets fly to five different targets'], ['Tailwind', 'gust', 'comet', 'The comet carries a gust and fires it where it lands'], ['Storm Chaser', 'comet', 'thunder', 'The comet carries thunder and strikes where it lands'], ['Crosswind', 'gust', 'gust', 'One full row and one full column'], ['Squall', 'gust', 'thunder', 'Three rows and three columns'], ['Supercell', 'thunder', 'thunder', 'Everything within five steps'], ['Starfall', 'prism', 'comet', 'The most common sprites all become comets'], ['Jet Stream', 'prism', 'gust', 'The most common sprites all become gusts'], ['Monsoon', 'prism', 'thunder', 'The most common sprites all become thunderheads'], ['Double Rainbow', 'prism', 'prism', 'The whole board, in one widening wave']];
  page({ part: 2, id: 'pairs', title: 'Ten pairs worth waiting for', lead: 'Swap two specials together and something bigger happens. This is where plans pay off, and where the most spectacular moments in the game live.', body: `
<table class="pairs mid"><thead><tr><th colspan="2">Pair</th><th>What happens</th><th style="width:2.35in">Sprites cleared, on average</th></tr></thead><tbody>
${pairs.map(([n, a, b, w]) => `<tr><td style="width:.72in">${icon(a, 25)}${icon(b, 25)}</td><td><b>${n}</b></td><td>${w}</td><td>${svgBox(226, 18, bar(0, 3, (val(n) / 64) * 188, 12, BLUE[1]) + text((val(n) / 64) * 188 + 7, 13.4, val(n).toFixed(0), { fill: T.ink, size: 11.5 }))}</td></tr>`).join('')}
</tbody></table>
<p class="note">We measured 3,000 firings of each pair at random spots on a full 8 by 8 board of 64 tiles. Only the first blast is counted, not the chains that follow. The three comet pairs look modest here because their hits are aimed at the goal.</p>
<div class="two"><div class="points"><h2>Three steps of power</h2><p><b>Everyday pairs</b> (8 to 13 sprites) come up in most levels. They should feel like a clever use of what is at hand.</p><p><b>Big pairs</b> (about 35) clear more than half the board. They turn a level around.</p><p><b>Prism pairs</b> (56 and up) clear nearly everything. They are rare, so each one has to be worth remembering.</p></div>
<div class="points"><h2>What testing changed</h2><p>In our first version, the Meteor Shower sent three comets and cleared fewer sprites than a plain gust. Two thunderheads were weaker than a gust with a thunderhead, although they are harder to make.</p><p>Both felt wrong on paper and measured wrong in play. The shower now sends five comets, and the Supercell reaches five steps instead of four. Whenever a piece changes, all 60 levels have to be balanced again. That takes about a minute.</p></div></div>
${build(['All ten pairs, each with its own name on screen, its own look and its own sound.', 'A pair costs one move and works in any direction.', 'Level 9 hands the player a ready-made pair, so nobody misses that this is possible.'])}` });

  /* ---------- 15. Sunburst, score, finish ---------- */
  const sc = FW.SCORE;
  page({ part: 2, id: 'sun', title: 'Sunburst, scoring and the finish', lead: 'Around the core rules sit a few helpers: a power you earn, a score worth chasing, and an ending that turns thrift into fireworks.', body: `
<div class="wide-right"><div class="meterfig">${svgBox(220, 176, (() => {
    const R = 66, cx = 110, cy = 82, P = 2 * Math.PI * R;
    return `<circle cx="${cx}" cy="${cy}" r="${R + 9}" fill="#26326b"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#475596" stroke-width="12"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#ffc93c" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(P * 0.74).toFixed(1)} ${P.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>${place('sun', cx - 43, cy - 43, 86, 'joy')}` + text(cx, 172, 'Three quarters full', { anchor: 'middle', size: 11.5 });
  })())}</div>
<div class="points"><h2>The sun meter</h2><p>Every sprite you clear adds one point of sunshine, making a special adds three and landing a seed adds five. At ${FW.METER_MAX} points the sun is ready. Tap it, and three sunbeams turn three sprites into a thunderhead, a comet and a gust, without using a move.</p><p>It fills in about ${Math.round(F.meter.casual)} moves for our casual player and ${Math.round(F.meter.careful)} for the careful one: once or twice in a level. You decide when to use it. Save it for the hard part, or spend it now and build a pair.</p><p>Many games sell this kind of help. Here you always earn it, inside the level you are playing.</p></div></div>
<div class="two"><div><h2>Points</h2>${table(['For', 'Points'], [
    ['Each sprite cleared by a match', `${sc.pop} × the chain step, up to 8`], ['Each sprite cleared by a special', `${sc.specialPop} × the chain step`], ['Making a comet or a gust', `${sc.make[3]} or ${sc.make[1]}`], ['Making a thunderhead or a prism', `${sc.make[4]} or ${sc.make[5]}`], ['Each hit on mist, frost, gloom or smog', sc.mist], ['Landing a sunseed', sc.seed], ['Each move left over at the end', sc.moveLeft],
  ], 'tight')}</div>
<div class="points"><h2>Stars</h2><p>Reaching the goal is always worth one star. The second goes to roughly the better half of the casual player’s wins, and the third to about the top fifth. Leftover moves are the best route to three, so playing neatly beats playing long.</p><h2>Hints and shuffles</h2><p>A hint button shows one good move, as often as you like. If the board runs dry, a gust reshuffles it for nothing.</p></div></div>
<div><h2>Golden Hour</h2><p>When the last goal falls, time slows for a breath, warm light spreads over the board, and each move you have left turns a sprite into a special. Then they all go off together. The genre has ended levels this way for years, for good reason: it rewards careful play and lets every win finish at its loudest. Peggle’s makers found that a big finish even helped new players understand what they had been aiming for.${cite('peggle')} A tap skips it.</p></div>
${build([`Sun meter: ${FW.METER_MAX} points, three free specials, used when the player chooses.`, 'Points as in the table. Star scores set from simulated wins, level by level.', 'Golden Hour: up to 12 leftover moves become specials, and any beyond that become points.'])}` });

  /* ---------- 16. Obstacles ---------- */
  const firstWith = (test) => F.LEVELS.find(test).id;
  const has = (re) => (l) => re.test(l.board.join(''));
  page({ part: 2, id: 'obstacles', title: 'Goals and obstacles', lead: 'Goals decide where you look. Obstacles decide what you must deal with first. Each one here asks for a different kind of thinking.', body: table(['', 'Rule', 'What it makes you think about', 'From level'], [
    [`${icon('sun', 34)}<br>Collect`, 'Clear a set number of one sprite, or of two or three kinds.', 'Colour. Save the right pieces, and use a prism on the kind you need.', 1],
    [`${tileIcon(art.inner('mist2'))}<br>Mist`, 'Lies on the tile under a sprite, in one or two layers. Clear the sprite and one layer lifts.', 'Place. Corners and edges first, while there are moves to spare.', firstWith((l) => !!l.mist)],
    [`${icon('grey', 38, 'grump')}<br>Grey One`, 'A big cloud covering four tiles. Every match beside it and every special that hits it cheers it up a little: grumpy, then worried, then smiling.', 'Focus. Bring everything you have to one spot.', firstWith(has(/G/))],
    [`${icon('gloom1', 32)}${icon('gloom2', 32)}<br>Gloom`, 'Fills a tile, never moves and holds up everything above it. A match beside it removes one layer of up to three.', 'Order. Open the way for falling sprites before anything else.', firstWith(has(/[123]/))],
    [`${icon('frost1', 34)}<br>Frost`, 'Holds a sprite still, under one or two layers. It cannot be swapped, but it can be matched where it stands.', 'Precision. The right colour has to come to it.', firstWith(has(/[fF]/))],
    [`${icon('seed', 36)}<br>Sunseed`, 'Falls like a sprite but never matches. Get it to the ground and it blooms.', 'Columns. Dig straight down beneath it.', firstWith((l) => !!l.seeds)],
    [`${tileIcon('<path d="M24 30L44 50L24 70M54 30L74 50L54 70" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>')}<br>Breeze`, 'After each move, a marked row slides along by one tile. What leaves one end comes back at the other.', 'Time. Picture the board one move ahead.', firstWith((l) => !!l.lanes)],
    [`${icon('smog', 34)}<br>Smog`, 'Match beside it to clear it. In any move where none is cleared, it takes over one more tile.', 'Attention. It will not wait while you do something else.', firstWith(has(/x/))],
  ], 'obst') + `
<div class="two"><div><h2>Why these eight</h2><p>King’s level team says that hard levels work better when they make players choose what to tackle first than when they pile on layers, and that an obstacle should behave the way it looks.${cite('kingLevels')} So we favour variety of thinking over number of hits. Nothing here needs more than three hits except the Grey Ones, and they are the event.</p></div>
<div><h2>What we left out</h2><p>Countdown bombs and timers, because they turn a calm game into a tense one and can end a level by surprise. Teleporters, because they make falling hard to picture. Keys and locks can come later, if 60 levels turn out not to be enough.</p></div></div>
${build(['No level mixes more than three of these. Playrix sets itself a limit of three or four.' + cite('playrix'), 'Each obstacle has a sound and a change of face for every hit, so progress is always visible.'])}` });
};
