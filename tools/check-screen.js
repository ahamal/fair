/* Plays the real game, on the real screen, in an invisible browser.
   A simulated player goes through all 60 levels while we check that the picture always
   matches the rules, the counters are right, nothing fails, and nothing is requested from
   the internet. Then it leaves a level half way and comes back.
   Run with: node tools/check-screen.js, or add 3d for the 3D view */
'use strict';
const open = require('./browser.js');
const HELP = `
window.flush = async () => { for (let i = 0; i < 8; i++) await null; };
window.run = async (ms) => { for (let t = 0; t < ms; t += 33) { game.tick(33); await flush(); } };
window.until = async (f, max = 60000) => { let t = 0; while (!f() && t < max) { game.tick(33); t += 33; await flush(); } return t; };
window.step = async () => { if (game.game.meter >= FW.METER_MAX) game.act('burst'); else { game.hint(); const c = game.stage.pointAt.cells; c.length > 1 ? game.turn('swap', c[0], c[1]) : game.turn('tap', c[0]); } await flush(); await until(() => !game.stage.busy); if (!game.over) await run(900); };
game.hold = true; game.sound.unlock(); for (const l of FW.LEVELS) if (l.teach) game.save.seen[l.teach.key] = 1;`;
(async () => {
  const problems = [], page = await open(); if (process.argv.includes('3d')) await page.run('await game.setView(true); if (!game.view3) throw new Error("3D did not start")'); await page.run(HELP);
  await page.run('const end = game.gfx.end.bind(game.gfx); let n = 0; game.gfx.end = (d) => { if (++n % 30 === 0) end(d); };');
  let turns = 0, tries = 0, longest = 0;
  for (let id = 1; id <= 60; id++) {
    const r = await page.run(`let turns = 0, tries = 0, hud = 0, card = 0; do { await game.play(${id}, { seed: FW.STARTS[${id}][tries++] }); await flush(); await run(1300); while (!game.over && turns < 400) { await step(); turns++; if (!game.over && game.game.goals.some((g, i) => g.left !== game.ui.goalNow[i])) hud++; } card = await until(() => game.ui.open); } while (game.game.status !== 'won' && tries < 6); return { turns, tries, hud, card, won: game.game.status === 'won', faults: game.stage.faults || 0, failed: game.stage.clock.failed || 0 };`);
    turns += r.turns; tries += r.tries; longest = Math.max(longest, r.card);
    if (!r.won) problems.push(`level ${id} was not won in ${r.tries} tries`); if (r.hud) problems.push(`level ${id}: a counter was wrong ${r.hud} times`); if (r.faults || r.failed) problems.push(`by level ${id}: ${r.faults} picture faults, ${r.failed} failed effects`); if (r.card >= 60000) problems.push(`level ${id}: no card at the end`);
  }
  console.log(`  60 levels, ${tries} tries, ${turns} turns, longest finale ${(longest / 1000).toFixed(1)} s`);
  const before = await page.run('await game.play(20, { seed: FW.STARTS[20][3] }); await run(1300); for (let i = 0; i < 5 && !game.over; i++) await step(); const g = game.game; return JSON.stringify([[...g.type], [...g.kind], g.next, g.moves, g.score, g.meter]);');
  await page.send('Page.reload'); await new Promise((r) => setTimeout(r, 600)); await page.run('while (!window.game || !document.body.classList.contains("ready")) await new Promise((r) => setTimeout(r, 50))');
  const after = await page.run('document.querySelector("[data-do=continue]").click(); await new Promise((r) => setTimeout(r, 900)); const g = game.game; return g ? JSON.stringify([[...g.type], [...g.kind], g.next, g.moves, g.score, g.meter]) : "no game";');
  console.log(`  half-played level restored exactly: ${before === after}`); if (before !== after) problems.push('a half-played level came back different');
  // Daydream, opened straight from the title, with reduced effects and an impatient player.
  await page.send('Page.reload'); await new Promise((r) => setTimeout(r, 600)); await page.run('while (!window.game || !document.body.classList.contains("ready")) await new Promise((r) => setTimeout(r, 50))'); await page.run(HELP);
  const dream = await page.run('game.setting("full", false); document.querySelector("[data-do=daydream]").click(); await flush(); await run(1200); let n = 0; for (let i = 0; i < 40; i++) { const before = game.game.moveCount, sun = game.game.meter >= FW.METER_MAX; if (sun) game.act("burst"); else { game.hint(); const c = game.stage.pointAt.cells; c.length > 1 ? game.turn("swap", c[0], c[1]) : game.turn("tap", c[0]); } await flush(); if (i % 4 === 3) { await run(200); game._hurry(); } await until(() => !game.stage.busy); await run(300); if (sun || game.game.moveCount > before) n++; } return { n, faults: game.stage.faults || 0, failed: game.stage.clock.failed || 0 };');
  console.log(`  Daydream: ${dream.n} of 40 turns played`); if (dream.n < 40 || dream.faults || dream.failed) problems.push('Daydream: ' + JSON.stringify(dream));
  const outside = page.requests.filter((u) => !/^(file|data|about|blob):/.test(u)); if (outside.length) problems.push('asked the internet for ' + outside.join(', ')); problems.push(...page.logs);
  await page.close(); console.log(problems.length ? problems.join('\n') : '  No errors, no wrong pictures, no internet requests'); process.exitCode = problems.length ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
