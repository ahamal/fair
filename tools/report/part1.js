'use strict';
const L = require('./lib.js');
const { art, cite, page, build, table, icon, figure, groupedBars, BLUE } = L;
const M = require('../measurements.json');
const { games } = require('./facts.js');

module.exports = (toc) => {
  /* ---------- 1. Cover ---------- */
  const scatter = [['cloud', 60, 640, 150], ['sun', 560, 575, 170], ['kite', 120, 455, 128], ['drop', 330, 700, 132], ['leaf', 648, 772, 118], ['moon', 208, 812, 126], ['cloud', 470, 838, 190], ['comet', 640, 430, 116]];
  page({ cls: 'cover', body: `<svg class="sky" viewBox="0 0 816 1056" preserveAspectRatio="none"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16205a"/><stop offset=".34" stop-color="#3f4fa8"/><stop offset=".6" stop-color="#9f7fd0"/><stop offset=".8" stop-color="#ffb08a"/><stop offset="1" stop-color="#ffe2a0"/></linearGradient></defs>
<rect width="816" height="1056" fill="url(#sky)"/>${[...Array(70)].map((_, i) => { const x = (i * 197.3) % 816, y = ((i * 89.7) % 420) + 8, r = 0.7 + ((i * 7) % 5) * 0.32; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity="${(0.35 + ((i * 13) % 6) / 10).toFixed(2)}"/>`; }).join('')}
<g fill="#fff" opacity=".17"><ellipse cx="150" cy="640" rx="240" ry="34"/><ellipse cx="650" cy="560" rx="260" ry="30"/><ellipse cx="420" cy="760" rx="330" ry="36"/></g>
${scatter.map(([n, x, y, s]) => L.place(n, x, y, s, n === 'sun' ? 'joy' : undefined)).join('')}</svg>
<div class="ctext"><div class="clogo">${art.logo({ attrs: 'width="100%"' })}</div><h1>Game design report</h1><p>What makes a match-3 game fun, and the plan for building our own</p></div><div class="cdate">26 December 2026</div>` });

  /* ---------- 2. Contents ---------- */
  page({ id: 'contents', title: 'What is in this report', body: `<div class="wide-left"><div class="toc">${toc}</div><div class="points">
<div><h2>How it was made</h2><p>Five lines of research covered the rules, levels, effects, sound and psychology of match-3 games. The sources we use are listed on page 30, all checked on 26 December 2026.</p><p>Then we built the rules of our game as a working engine and let simulated players loose on it for about ${games} games. Every number marked “we measured” comes from there, not from real people.</p></div>
<div><h2>How to read it</h2><p>Small raised numbers point to a source. The yellow box at the foot of a page says what we will build because of it. Those boxes are the plan.</p></div>
<div><h2>What is not certain yet</h2><p>Simulated players rank levels from easy to hard well, but they cannot say how a level feels. Timings, volumes and difficulty are starting values, to be tuned by hand and with a few real testers.</p></div>
<div><h2>What this is not</h2><p>It is not a plan to copy Candy Crush. Fairweather shares the genre’s basic rules, which anyone may use, and nothing else: its characters, names, music, levels and look are its own.</p></div></div></div>` });

  /* ---------- 3. The short version ---------- */
  const p = (n) => `<span class="num">${n}</span>`;
  page({ id: 'short', title: 'The short version', lead: 'Ten things we learned, and what each one changes in the game.', body: table(['What we learned', 'What we build', 'Page'], [
    ['Fun comes from feeling capable, having real choices and not knowing quite what will happen. Perfectly matched difficulty matters far less than people say.', 'Clear choices, instant answers and frequent happy accidents. Difficulty stays on the kind side.', p(5)],
    ['A loss feels fair when you can name your own mistake.', 'A forecast row that shows what falls next, a “same board” retry, and a plain sentence about what was left.', p(6)],
    ['Easier boards bring more people back the next day. Broken streaks drive them away.', 'Open help after three losses. No streaks, timers, lives or offers.', p(7)],
    ['The number of colours is the strongest setting there is. Going from five to six makes a level 57% longer.', 'Five colours as standard, four for relief levels, six for a few hard ones.', p(11)],
    ['Four in a line, a square, an L or T, and five in a line: the genre has settled on four special pieces.', 'The same four jobs with our own weather, names and shapes, plus a sun meter that is ours alone.', p(13)],
    ['Medium to high effects beat both none and extreme. Effects should mark success, not every touch.', 'A ladder of spectacle that saves the biggest moments for the biggest plays.', p(17)],
    ['Flashing is a real risk in this genre. Players of Candy Crush reported nausea in a 2026 test.', 'Never more than one full-screen pulse a second, and separate switches for shake, flashes and motion.', p(20)],
    ['Sound adds enjoyment, yet up to about half of casual players have it off.', 'Matches play in tune with the music, and every sound has a visual twin.', p(21)],
    ['The starting board alone can swing a level from hopeless to trivial.', '24 tested starting boards for every level.', p(24)],
    ['Levels teach better than text: about one new idea per level for ten levels, then one every eight to ten.', 'Ten teaching levels, then one new kind of weather in each of the next five worlds.', p(25)],
  ], 'short') + build(['Swap little weather sprites on an 8 by 8 board to line up three or more, and clear the grey from the sky.', 'Reach the goal within a set number of moves. Bigger shapes make winds, comets, thunder and rainbows, and pairs of those make something bigger still.', '60 levels in six places, from a meadow at dawn to a night full of stars. No shop, no lives, no waiting. It runs in any web browser.'], 'The game in three lines') });

  /* ---------- 4. The genre ---------- */
  const years = [['1994', 'Shariki', 'The first game to swap two and line up three.'], ['2001', 'Bejeweled', 'Brings the idea to everyone. Its untimed mode shows people like to play calmly.'], ['2004', 'Bejeweled 2, Jewel Quest', 'Special pieces for longer matches; tiles to clear under the pieces.'], ['2007', 'Puzzle Quest', 'Matches become attacks and spells.'], ['2012', 'Candy Crush Saga', '65 levels, each with a goal and a fixed number of moves.'], ['2016', 'Gardenscapes', 'Levels pay for a story. Special pieces go off with a tap.'], ['2020', 'Royal Match', 'Bigger blasts, less waiting.'], ['2025', 'Candy Crush Saga', 'Adds square matches, so the big three now share four special pieces.']];
  page({ part: 1, id: 'genre', title: 'The genre in one page', lead: 'The core rule is more than thirty years old. What changed is everything around it.', body: `
<div class="years">${years.map(([y, n, t]) => `<div><i></i><b>${y}</b><strong>${n}</strong><span>${t}</span></div>`).join('')}</div>
<p class="note">Sources for the dates and firsts:${cite('juulHistory', 'wikiTile', 'king65', 'gardens', 'dof', 'fish')} Who influenced whom in the early years is disputed.</p>
${table(['', 'Candy Crush Saga', 'Royal Match', 'Homescapes', 'Fairweather'], [
    ['Four in a line', 'Striped candy: clears a row or column', 'Rocket: the same', 'Rocket: the same', `${icon('gust', 17)}Gust: blows along the line that made it`],
    ['Square of four', 'Fish: flies to a useful tile (since 2025)', 'Propeller: its neighbours, then a far target', 'Paper plane: the same', `${icon('comet', 17)}Comet: the same job`],
    ['L or T shape', 'Wrapped candy: a 3 by 3 blast, twice', 'TNT: two tiles in every direction', 'Bomb', `${icon('thunder', 17)}Thunderhead: a diamond, two steps out`],
    ['Five in a line', 'Colour bomb: clears one colour', 'Light ball: the same', 'Rainbow ball: the same', `${icon('prism', 17)}Prism: the same job`],
    ['Setting them off', 'Match them by colour', 'Tap or swap', 'Tap or swap', 'Tap or swap'],
    ['Next pieces', 'Hidden', 'Hidden', 'Hidden', '<b>Shown</b>, one for each column'],
    ['No moves left', 'Free shuffle', 'Free shuffle', 'Not stated', 'Free shuffle'],
    ['Leftover moves', 'Become fish or striped candies', 'Become boosters and explode', 'Not stated', 'Become specials: Golden Hour'],
    ['Lives and shop', 'Yes', 'Yes', 'Yes', '<b>None</b>'],
  ], 'tight cmp')}
<p class="note">Compiled from the makers’ own help pages and patent text.${cite('kingRules', 'rmPower', 'hsPower', 'naavikRep')} King’s patent describes the 2012–13 game, so details may have changed since. Rows marked “Hidden” are our own observation.</p>
${build(['Keep the four pairings of shape and effect. Players already know them, so the game teaches itself faster.', 'Make our mark elsewhere: the forecast row, the sun meter, the way gusts and thunder spread, and a world with no shop in it.'])}` });

  /* ---------- 5. Why it feels good ---------- */
  const step = (a, h, t) => `<div class="lp">${icon(a[0], 50, a[1])}<h3>${h}</h3><p>${t}</p></div>`;
  const chain = M.boards.find((b) => b.W === 8 && b.colors === 5).chain;
  page({ part: 1, id: 'fun', title: 'Why one more move feels good', lead: 'A move is a small decision with an uncertain result that you see at once. Repeated every few seconds, that loop is the engine of the whole genre.', body: `
<div class="loop">${step(['moon'], 'Look', 'Scan for a match. There is always at least one.')}<em>→</em>${step(['cloud'], 'Choose', 'Take the quick clear, or set up something bigger?')}<em>→</em>${step(['drop', 'oh'], 'Let go', 'The board answers within a tenth of a second.')}<em>→</em>${step(['sun', 'joy'], 'Surprise', `Pieces fall. ${Math.round(chain)}% of moves set off a chain that nobody planned.`)}</div>
<p class="note">The ${Math.round(chain)}% is our own measurement: plain swaps chosen at random on an 8 by 8 board with five colours.</p>
<div class="two"><div class="points"><h2>What the evidence supports</h2>
<p><b>Feeling capable and free to choose.</b> Across four studies, games that gave people more competence and choice were enjoyed more and wanted again. In one of them, competence alone predicted who kept playing.${cite('ryan')}</p>
<p><b>Curiosity.</b> In a test with 1,699 players, feedback tied to success raised both curiosity and the sense of being good at the game. Simply making effects bigger lowered it.${cite('kao24')}</p>
<p><b>Being pleasantly surprised.</b> How happy people feel from moment to moment follows results that beat expectations, not the running total. This held for 18,420 people.${cite('rutledge')}</p></div>
<div class="points"><h2>Popular ideas that are weaker than they sound</h2>
<p><b>“Match the difficulty to the player’s skill.”</b> A pre-registered test with 311 people found this changed neither enjoyment nor the wish to play again.${cite('cutting')}</p>
<p><b>“Unfinished tasks nag at you.”</b> A 2025 review found no memory advantage for unfinished tasks, only a tendency to pick them up again.${cite('zeig')}</p>
<p><b>A caution about all of this.</b> Research on match-3 itself is thin: mostly small student samples from one laboratory, and one very large commercial trial (page 7).</p></div></div>
<div><h2>How people actually play</h2><p>In short, frequent sittings, often to relax. Candy Crush players in the US averaged about four nine-minute sessions a day in 2023.${cite('dataai')} PopCap was surprised by how many people used Bejeweled to unwind and disliked losing, so it added a mode in which you cannot lose.${cite('zen')}</p></div>
${build(['At least one legal move on the board at all times, and a hint button for anyone who is stuck.', 'Something answers every touch within a tenth of a second.', 'Levels of one to two minutes, so a five-minute break feels complete.', '<b>Daydream</b>, a mode with no goals, no move limit and no way to lose.'])}` });

  /* ---------- 6. Skill, luck, fairness ---------- */
  const names = { mist: 'Clear the mist', gloom: 'Break gloom', collect: 'Collect colours', frost: 'Free from frost' };
  const get = (key, who) => M.players.find((r) => r.key === key && r.who === who);
  const rows = Object.keys(names).map((k) => ({ label: names[k], values: ['random', 'casual', 'careful'].map((w) => get(k, w).mean) }));
  const hid = Object.keys(names).map((k) => 100 * (1 - get(k, 'careful').mean / M.hidden.find((r) => r.key === k).mean));
  const mist = get('mist', 'casual');
  page({ part: 1, id: 'luck', title: 'Skill, luck and fair losses', lead: 'Luck brings surprise and skill brings pride. A good match-3 needs both, and has to be honest about which one just beat you.', body: `
${figure(groupedBars({ rows, series: [{ name: 'Random swaps', color: BLUE[0] }, { name: 'Casual player', color: BLUE[1] }, { name: 'Careful player', color: BLUE[2] }], max: 60, fmt: (v) => v.toFixed(0) }), 'Average moves needed to finish four test levels (fewer is better)', 'We measured 1,000 games for each bar, 2,500 for the careful player. The casual player notices about half of the possible moves and judges only what happens first. The careful one works out everything that can be foreseen.')}
<div class="two"><div class="points"><h2>Skill matters</h2><p>The careful player needs about a third of the moves that random swapping does. Thinking pays, on every kind of goal.</p>
<h2>So does luck</h2><p>The same casual player, on the same mist level, needed anywhere from ${mist.p10} to ${mist.p90} moves in eight games out of ten. Any single loss may just be bad luck.</p></div>
<div class="points"><h2>What makes a loss feel fair</h2><p>In a small test (85 people), players who blamed their own mistake rated a game 4.9 out of 10. Those who felt unlucky gave it 3.8.${cite('juulFail')}</p><p>Players also tend to suspect a rigged game where there is none.${cite('kapalka')} Sometimes they are right: EA has described steering difficulty through the choice of starting board, because players cannot see it.${cite('xue')}</p></div></div>
<div><h2>Showing our hand</h2><p>The forecast row shows the next sprite for every column. It gave our careful player ${Math.round(Math.min(...hid))}% to ${Math.round(Math.max(...hid))}% fewer moves across the four tests. That is small on purpose: it rewards a glance upwards without turning the game into arithmetic. It also proves that nothing is being fixed behind the scenes.</p></div>
${build(['A forecast row that is always truthful.', 'Every colour equally likely. The game never looks at how you are doing before it draws one.', 'After a loss: one plain sentence about what was left, then “Same board” or “New board”.', 'Starting boards tested in advance, so nobody begins with a hopeless one (page 24).'])}` });

  /* ---------- 7. Coming back ---------- */
  page({ part: 1, id: 'back', title: 'Reasons to come back', lead: 'Making progress is the best-supported reason to return. Streaks, timers and near misses work partly through fear of loss, so we leave them out.', body: `
<div class="stats"><div class="stat"><b>29.5% to 32.2%</b><span>Share who came back the next day when their boards were made easier, in a trial with over 300,000 players at risk of quitting.${cite('ascarza')}</span></div>
<div class="stat"><b>+22%</b><span>More rounds played on the first day of the same trial. Harder levels lost more players: the two moved together closely.</span></div>
<div class="stat"><b>66% against 58%</b><span>Share who carried on after an unbroken streak, and after a broken one. Pointing at the break made it worse.${cite('streak')}</span></div></div>
${table(['Layer', 'What is known', 'In Fairweather'], [
    ['A map of levels', `Passing more levels in a day went with a higher chance of playing the next day. Gates that made people wait raised quitting.${cite('ascarza')}`, 'An open path. After three losses you may move on and come back later.'],
    ['Stars', 'We found no direct evidence for or against them.', 'One to three per level, for pride only. They never lock anything.'],
    ['Restoring a place', `The makers of Homescapes kept their formula and changed mainly the story.${cite('homescapes')} No controlled study was found.`, 'Every win puts colour back into that world’s sky, on the map and behind the board.'],
    ['Near misses', `In a study of 57 Candy Crush players, near misses raised frustration, but the wish to continue only slightly.${cite('larche')}`, 'Stated as a fact: “3 misty tiles left.” No taunt and no offer.'],
    ['Streaks and daily gifts', 'They work until they break. Then they push people out.', 'None. The game counts what you have done and never takes it away.'],
    ['Timed events', `Reported to raise Royal Match’s revenue by 1 to 12% each.${cite('naavikRM')} Nothing shows that they raise enjoyment.`, 'None. Nothing expires.'],
  ])}
<div><h2>What this means for difficulty</h2><p>Studios that sell extra moves have a reason to make levels hard. We do not. The large trial is the strongest evidence in this whole report, and it says that struggling players stay when the game gets a little kinder. The difference is that the trial changed boards in secret. We do it in the open, by asking.</p></div>
${build(['Help offered plainly after three losses on a level: start with two free specials (<b>Tailwind</b>) or skip ahead.', 'The sky behind the board clears as you near the goal, so progress is something you can see.', 'A total that only goes up: levels cleared, stars earned, skies restored.'])}` });

  /* ---------- 8. Fair play ---------- */
  const promise = [['Free means free.', 'No purchases, adverts, lives or waiting. Try again at once, as often as you like.'], ['The same odds for everyone.', 'Colours are drawn at random. Difficulty never changes behind your back.'], ['Help is offered openly.', 'After three losses you can start with free specials or skip ahead. Saying yes costs nothing.'], ['Every level can be won.', 'Each one is played thousands of times by simulated players before it ships.'], ['Losses are stated plainly.', 'What was left, then buttons of equal size: try again, or back to the map.'], ['Nothing expires.', 'No streaks to break, no daily rewards, no limited offers.'], ['No false urgency.', 'There is no countdown anywhere in the game.'], ['Quiet by default.', 'The game never asks to send notifications.'], ['Easy to stop.', 'It saves after every move, so closing it costs you nothing.'], ['You are in control.', 'Music, effects, shake, flashes and background motion each have their own setting.']];
  page({ part: 1, id: 'fair', title: 'The fair-play promise', lead: 'A feature is fair if it still works when players fully understand it, can switch it off, and lose nothing by leaving.', body: `
<ol class="promise">${promise.map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('')}</ol>
<div class="two"><div><h2>Where the line is</h2><p>Researchers who first described dark patterns in games defined them by three things: they are deliberate, they work against the player, and they happen without the player’s consent.${cite('zagal')} Energy timers, paid rescues after a near miss and fake scarcity all fit. None of them is needed to make a good game. They are needed to sell something.</p></div>
<div><h2>Where the law is going</h2><p>On 11 November 2026 the European Commission proposed a Digital Fairness Act. It would require an off switch for features that reward daily play or punish missed days.${cite('dfa')} It is not law yet, and we could not confirm whether it would cover a game with nothing to buy. Following these ten promises should keep us well clear of it. This is not legal advice.</p></div></div>
${build(['These ten lines appear in the game’s settings screen, in the same words.', 'Every new idea has to pass the test at the top of this page before it goes in.'])}` });
};
