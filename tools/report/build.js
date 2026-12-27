/* Builds the design report. Run with: node tools/report/build.js <output.html> */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./lib.js');
const PARTS = L.PARTS;
const out = process.argv[2] || path.join(__dirname, 'report.html');

require('./part1.js')('<!--TOC-->');
require('./part2.js')();
require('./part3.js')();
require('./part4.js')();
require('./part5.js')(L.sourceList);

let toc = '', part = 0;
for (const p of L.pages) {
  if (p.n < 3) continue;
  if (p.part !== part) { part = p.part; toc += `<h2 style="color:${PARTS[part].color}">${PARTS[part].name}</h2>`; }
  toc += `<a href="#p${p.n}"><span>${p.title}</span><b>${p.n}</b></a>`;
}
const css = L.CSS + `
.cover { padding: 0; color: #fff } .cover .tab, .cover footer { display: none } .cover .body { margin: 0; display: block } .cover .sky { position: absolute; inset: 0; width: 100%; height: 100% }
.ctext { position: absolute; left: .85in; top: 1.05in; width: 6.7in } .clogo { width: 5.9in; margin-left: -.14in } .cover h1 { color: #fff; font-size: 31pt; margin-top: .22in } .cover p { font-size: 14.5pt; line-height: 1.45; margin-top: .09in; color: #eef1ff; max-width: 4.6in } .cdate { position: absolute; left: .85in; bottom: .62in; font-size: 11pt; font-weight: 600; color: #4a2f63 }
.toc h2 { margin: .115in 0 .02in } .toc h2:first-child { margin-top: 0 } .toc a { display: flex; justify-content: space-between; gap: .2in; padding: .024in 0; border-bottom: .6px solid #dfe4f2; font-size: 9.6pt } .toc a b { color: #525d8a; font-variant-numeric: tabular-nums }
table.short td { padding: .094in .16in .094in 0; font-size: 9.2pt; line-height: 1.43 } table.short td:first-child { font-weight: 400; color: #2b3357; width: 47% } table.short td:nth-child(2) { width: 45%; font-weight: 500; color: #17204f } table.short td:last-child, table.short th:last-child { text-align: right }
.years { display: grid; grid-template-columns: repeat(8, 1fr); gap: .1in; position: relative; padding-top: .16in } .years:before { content: ""; position: absolute; left: 0; right: 0; top: .055in; height: 1.5px; background: #cfd6ea } .years div { font-size: 7.5pt; line-height: 1.36; position: relative } .years i { position: absolute; top: -.145in; left: 0; width: .09in; height: .09in; border-radius: 50%; background: var(--part) } .years b { display: block; color: var(--part); font-size: 9pt } .years strong { display: block; line-height: 1.25; margin-bottom: .02in }
table.cmp td, table.cmp th { width: 21.5% } table.cmp td:first-child { width: 14% } table.cmp td:last-child { color: #17204f }
.loop { display: flex; gap: .06in; align-items: flex-start } .loop em { font-style: normal; font-size: 17pt; color: #b9c2de; padding-top: .15in } .lp { flex: 1; text-align: center; font-size: 8.5pt; line-height: 1.38 } .lp .ic { margin: 0 auto .04in } .lp h3 { font-size: 10.6pt }
.promise { display: grid; grid-template-columns: 1fr 1fr; gap: .17in .38in; padding-left: .22in; font-size: 10.4pt; line-height: 1.48; margin-bottom: .08in } .promise li::marker { font-size: 10pt }
.worlds { display: grid; grid-template-columns: repeat(6, 1fr); gap: .09in; font-size: 8pt } .worlds img { width: 100%; height: 104px; object-fit: cover; display: block; border-radius: 7px; margin-bottom: .04in } table.plain td:first-child { font-weight: 400; color: #2b3357 }
.cvd { display: grid; grid-template-columns: 1.24in repeat(6, 1fr); gap: .055in .06in; align-items: center } .cvd .lab { font-size: 8.2pt; line-height: 1.35 } .cvd .lab b { display: block; font-size: 9pt } .cvd .cell { background: #2f3c7c; border-radius: 8px; display: grid; place-items: center; padding: .035in 0 }
.cvd .cell svg { width: 46px; height: 46px }
.figs4 { display: grid; grid-template-columns: repeat(3, 1fr); gap: .24in; font-size: 8.7pt; line-height: 1.42; align-items: end } .figs4 p { margin-top: .06in } .rules li { margin-top: .052in }
.sphead, .sp { display: grid; grid-template-columns: 1.28in .86in 1.42in 1fr; gap: .14in; align-items: center } .sphead { font-size: 8.5pt; font-weight: 600; color: #525d8a; margin-bottom: -.08in } .sp { padding: .02in 0 } .sp .tx p { font-size: 9.2pt } .sp .tx p + p { margin-top: .03in; font-size: 8.4pt } .sp svg { max-width: 100% } .mk { display: grid; place-items: center }
.meterfig svg { max-width: 2.3in; margin: 0 auto } table.obst td { font-size: 8.8pt; padding: .058in .13in .058in 0; vertical-align: middle } table.obst td:first-child { width: 1.02in; line-height: 1.25 } table.obst td:nth-child(2) { width: 2.75in } table.obst td:last-child, table.obst th:last-child { text-align: right; width: .62in } table.obst .ic { margin: 0 }
table.ten td { padding-top: .026in; padding-bottom: .026in; font-size: 8.4pt } table.pairs td { font-size: 9pt; padding: .036in .1in .036in 0 } table.pairs .ic { margin: 0 .02in 0 0 }
.fxs { display: grid; grid-template-columns: repeat(3, 1fr); gap: .15in .22in; font-size: 8.3pt; line-height: 1.4 } .fxs h2 { margin: .055in 0 .01in; font-size: 10pt }
.levels .body { gap: .1in; margin-top: .1in } .key { display: flex; flex-wrap: wrap; gap: .04in .12in; font-size: 7.7pt; color: #3f4a78 } .key span { display: inline-flex; gap: .045in; align-items: center }
.wb h2 { margin-bottom: 0; color: var(--part) } .wb > p { font-size: 8.7pt; margin-bottom: .05in } .lvs { display: grid; grid-template-columns: repeat(5, 1fr); gap: .13in .12in } .lv h3 { font-size: 7.7pt; line-height: 1.25; white-space: nowrap; letter-spacing: -.01em } .lb { display: flex; gap: .07in; font-size: 7.4pt; line-height: 1.42; margin-top: .025in; color: #3f4a78 } .lb > svg { flex: none } .gl span { display: flex; align-items: center; gap: .025in } .lb i { font-style: normal; display: block; font-weight: 600 } .lb i.hard { color: #b8321f } .lb i.relief { color: #167a48 } .lb i.finale { color: #3a4058 }
.real { width: 100%; border-radius: 16px; display: block } .screens { display: grid; grid-template-columns: 2.56in 1fr; gap: .34in } .screens .points { gap: .085in }
.srcs { columns: 2; column-gap: .34in; font-size: 7.1pt; line-height: 1.33; padding-left: .22in } .srcs li { margin: 0 0 .034in; break-inside: avoid } .srcs a { color: #1d64c4; overflow-wrap: anywhere } .srcs b { font-weight: 600 } .src .body { margin-top: .12in }
`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fairweather: game design report</title><style>${css}</style></head><body>${L.pages.map((p) => p.html).join('\n').replace('<!--TOC-->', toc)}
<script>
/* Reports any page whose content does not fit. */
window.addEventListener('load', () => {
  const bad = [];
  document.querySelectorAll('.page').forEach((p) => {
    if (p.classList.contains('cover')) return;
    const limit = p.getBoundingClientRect().bottom - 0.56 * 96, right = p.getBoundingClientRect().right - 0.5 * 96;
    let low = 0, wide = 0; p.querySelectorAll('.body *').forEach((e) => { if (e.closest('svg') && e.tagName !== 'svg') return; const r = e.getBoundingClientRect(); if (r.bottom > low) low = r.bottom; if (r.right > wide) wide = r.right; });
    const spare = Math.round(limit - low); if (spare < 0 || wide > right + 1) bad.push(p.id + ' over by ' + -spare + 'px, wide ' + Math.round(wide - right)); else bad.push(p.id + ' ok, ' + spare + 'px spare');
  });
  document.title = document.title; const el = document.createElement('pre'); el.id = 'fit'; el.style.display = 'none'; el.textContent = bad.join('\\n'); document.body.appendChild(el);
});
</script></body></html>`;
fs.writeFileSync(out, html);
console.log(`${L.pages.length} pages, ${L.order.length} sources cited, ${Object.keys(L.SOURCES).length - L.order.length} unused: ${Object.keys(L.SOURCES).filter((k) => !L.order.includes(k)).join(', ')}`);
