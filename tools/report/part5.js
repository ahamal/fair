'use strict';
const L = require('./lib.js');
const { art, cite, page, build, table, icon, figure, place, text, svgBox, T, BLUE } = L;

module.exports = (sources) => {
  /* ---------- 28 ---------- */
  page({ part: 5, id: 'screens', title: 'Screens and saving', lead: 'Few screens, one tap apart, and never more than two taps from the title to the next move.', body: `
<div class="screens"><div><img class="real" src="data:image/jpeg;base64,${require('fs').readFileSync(require('path').join(__dirname, 'play.jpg')).toString('base64')}" alt="The play screen on a phone"><p class="note" style="margin-top:.08in;max-width:2.4in">The play screen on a phone, photographed from the finished game: level 5, with the first useful swap marked.</p></div>
<div class="points">
<div><h2>Play</h2><p>From top to bottom: pause; the goal with what is left; moves left; a score bar with three stars; the forecast row; the board; then hint, sun meter and sound. Everything you touch often is within reach of a thumb.</p></div>
<div><h2>Map</h2><p>Six places in one scrolling journey, from dawn to the stars. Places you have not finished are grey, and each win brings back a little more colour. Tap any open level to play it.</p></div>
<div><h2>Before a level</h2><p>A small card: the name, the goal, your best stars, a “hard” label where it is fair to warn, and one button: Play.</p></div>
<div><h2>After a win</h2><p>Golden Hour, then stars, points and Next. A tap skips the celebration.</p></div>
<div><h2>After a loss</h2><p>One sentence, such as “4 misty tiles left.” Then “Same board” and “New board” side by side, and a smaller “Map”. After three losses, “Start with a Tailwind” and “Skip ahead” appear as well.</p></div>
<div><h2>Pause</h2><p>All settings, the cards for ideas you have met, the ten promises, and a way back to the map. Nothing on this screen can lose your progress.</p></div>
<div><h2>Daydream</h2><p>Open from the start. Choose a place and just play: no goals, no limit, no score pressure, music and weather all around. The board, the specials and the sounds are the same.</p></div>
</div></div>
<div class="two"><div class="points"><h2>What is saved</h2><p>Stars, best scores, settings and the level you are in the middle of. All of it stays in the browser on your own device. There are no accounts, and nothing is sent anywhere.</p></div>
<div class="points"><h2>How a half-played level is saved</h2><p>The same seed and the same moves always give the same board. So we store the seed and the list of moves, a few dozen characters, and play them back in an instant when you return.</p></div></div>
${build(['Six screens: title, map, play, pause, win and loss, plus Daydream.', 'A layout that works from a 360-pixel phone, upright, to a wide desktop window.', 'Reload in the middle of a level and you are back where you were.'])}` });

  /* ---------- 29 ---------- */
  page({ part: 5, id: 'plan', title: 'The build plan', lead: 'A web page you open with a double click. No installation, no account, no internet connection, nothing to download.', body: `
<div class="wide-left"><div><h2>The parts</h2>${table(['File', 'What it does', 'State'], [
    ['engine.js', 'All the rules. No pictures, no sound', '<b>Working</b>'], ['levels.js, balance.js, starts.js', '60 levels, their limits and fair starts', '<b>Working</b>'], ['art.js, scenes.js, life.js', 'Characters, painted places and the life in them', '<b>Working</b>'], ['gfx.js', 'Fast drawing with the graphics chip: light, glow, bent air', '<b>Working</b>'], ['stage.js, fx.js', 'Plays the engine’s report as movement and effects', '<b>Working</b>'], ['synth.js, audio.js', 'Instruments, music, mix', '<b>Working</b>'], ['game.js, ui.js', 'Touch, keyboard, screens, saving', '<b>Working</b>'],
  ], 'tight')}</div>
<div><h2>Speed budget</h2>${table(['Limit', 'Value'], [
    ['Frames a second', '60 on an ordinary laptop or phone'], ['Our own work per frame', '10 ms of the 16.7 available'], ['Pieces of artwork', 'All in one sheet, drawn in one go' + cite('mdn')], ['Sparks at once', '400 on phones, 1,500 on computers'], ['Glow', 'Computed at a quarter of the size'], ['Screen sharpness', 'Capped at 2 pixels per point'],
  ], 'tight')}<p class="note" style="margin-top:.06in">On phones the cost of an effect is the area it covers, not the number of sparks.${cite('arm')} If frames run late, glow goes first, then bent air, then sparks.</p></div></div>
<div class="two"><div><h2>The order of work</h2><ol><li><b>Rules and levels.</b> Done, tested and measured.</li><li><b>Board on screen.</b> Done, with the timings from page 18.</li><li><b>Effects.</b> Done: specials, pairs, Sunburst, Golden Hour.</li><li><b>Sound.</b> Done and measured. Still to be judged by ear.</li><li><b>Screens.</b> Done: map, cards, teaching, settings, saving.</li><li><b>Polish.</b> Speed and flashes checked. Tuning with real players comes next.</li></ol></div>
<div><h2>It is finished when</h2><ol><li>All 60 levels can be won, each within 6 points of its target.</li><li>The biggest pair keeps 60 frames a second on a laptop.</li><li>No second of play contains more than three flashes.</li><li>It can be played with the sound off, without colour vision, and with only a keyboard.</li><li>Closing the page in mid-level loses nothing.</li><li>It works with no internet connection at all.</li><li>A simulated player can finish every level through the real screen without an error.</li></ol></div></div>
<div class="two"><div class="points"><h2>What could go wrong</h2><p><b>Too much at once.</b> Effects are added one by one, and each must pass the five rules on page 17.</p><p><b>Sound that grates.</b> Judged by playing for twenty minutes, not two.</p></div>
<div class="points"><h2>What can wait</h2><p>More levels, a level editor, other languages, a phone app and sharing scores. The engine and level format already allow for all of these, so none of them needs a rewrite.</p></div></div>
${build(['Play it, and listen to it for twenty minutes. Numbers cannot judge a tune.', 'Watch a few real people play the first ten levels, and note where they stop.'], 'Next')}` });

  /* ---------- 30 ---------- */
  page({ part: 5, id: 'sources', cls: 'src', title: 'Sources', body: `<p class="note">All checked on 26 December 2026. In the PDF, each website name is a link. “Abstract”, “press release” and “session description” mean that only that part was read. Figures marked “we measured” come from the simulators in this project’s tools folder, which anyone can run again.</p><ol class="srcs">${sources()}</ol>` });
};
