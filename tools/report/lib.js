/* Layout helpers for the design report: page frame, styles, sources and charts. */
'use strict';
const FW = require('../../game/js/art.js');
const art = FW.art;

/* ---------- Sources: cite('key') numbers them in order of first use ---------- */
const SOURCES = require('./sources.js');
const order = [];
const cite = (...keys) => `<sup class="c">${keys.map((k) => {
  if (!SOURCES[k]) throw new Error('Unknown source ' + k);
  if (!order.includes(k)) order.push(k);
  return order.indexOf(k) + 1;
}).join(', ')}</sup>`;
const sourceList = () => order.map((k) => {
  const [who, what, url] = SOURCES[k];
  return `<li><b>${who}.</b> ${what} <a href="${url}">${new URL(url).hostname.replace(/^www\./, '')}</a></li>`;
}).join('');

/* ---------- Pages ---------- */
const PARTS = {
  0: { name: '', color: '#1f2a5c' },
  1: { name: 'What makes it fun', color: '#c43c28' },
  2: { name: 'The game', color: '#1d64c4' },
  3: { name: 'Look and sound', color: '#6a3fcf' },
  4: { name: 'Levels', color: '#167a48' },
  5: { name: 'Building it', color: '#9a5700' },
};
const pages = [];
function page({ part = 0, title, lead, body, cls = '', id }) {
  const n = pages.length + 1, p = PARTS[part];
  pages.push({ n, part, title, html: `<section class="page ${cls}" id="p${n}" ${id ? `data-id="${id}"` : ''} style="--part:${p.color}">
<div class="tab"></div>
${title ? `<h1>${title}</h1>` : ''}${lead ? `<p class="lead">${lead}</p>` : ''}
<div class="body">${body}</div>
<footer><span>Fairweather game design report</span><span>${p.name}</span><b>${n}</b></footer>
</section>` });
}
const build = (items, title = 'What we build') => `<aside class="do"><div class="sun">${art.svg('sun', 'joy', 'width="34" height="34"')}</div><div><h2>${title}</h2><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul></div></aside>`;
const table = (head, rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((d) => `<td>${d}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const icon = (name, size = 22, mood) => art.svg(name, mood, `width="${size}" height="${size}" class="ic"`);
/* An icon on a board tile, for things that are too pale to show on white paper. */
const tileIcon = (inner, size = 34) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" class="ic"><rect width="100" height="100" rx="18" fill="#3b4a92"/>${inner}</svg>`;
const figure = (svg, title, note) => `<figure>${title ? `<figcaption class="t">${title}</figcaption>` : ''}${svg}${note ? `<figcaption>${note}</figcaption>` : ''}</figure>`;

const CSS = `
@page { size: 8.5in 11in; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact }
body { font: 400 9.5pt/1.47 "Avenir Next", Avenir, "Segoe UI", sans-serif; color: #2b3357; background: #fff; font-feature-settings: "kern"; }
.page { width: 8.5in; height: 11in; padding: .6in .72in .74in; position: relative; overflow: hidden; break-after: page; display: flex; flex-direction: column }
.page:last-child { break-after: auto }
.tab { position: absolute; left: .72in; top: 0; width: .5in; height: .13in; background: var(--part) }
h1 { font-weight: 700; font-size: 23pt; line-height: 1.14; letter-spacing: -.012em; color: #17204f; text-wrap: balance; margin-top: .06in }
.lead { font-size: 11.6pt; line-height: 1.45; color: #3f4a78; margin-top: .09in; max-width: 6.35in; text-wrap: pretty }
.body { flex: 1; margin-top: .19in; display: flex; flex-direction: column; gap: .165in; min-height: 0 }
h2 { font-weight: 700; font-size: 11.2pt; line-height: 1.3; color: #17204f; margin-bottom: .045in }
h3 { font-weight: 600; font-size: 9.5pt; color: #17204f }
p + p { margin-top: .07in }
p { text-wrap: pretty }
b, strong { font-weight: 600; color: #1d2656 }
sup.c { font-size: 6.6pt; line-height: 0; color: var(--part); font-weight: 600; margin-left: 1px }
a { color: inherit; text-decoration: none }
footer { position: absolute; left: .72in; right: .72in; bottom: .36in; display: flex; gap: .2in; font-size: 7.6pt; color: #66709b; align-items: baseline }
footer span:nth-child(2) { margin-left: auto } footer b { min-width: .22in; text-align: right; color: #17204f; font-size: 8.6pt }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: .3in } .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: .24in }
.wide-left { display: grid; grid-template-columns: 1.45fr 1fr; gap: .32in } .wide-right { display: grid; grid-template-columns: 1fr 1.45fr; gap: .32in }
table { width: 100%; border-collapse: collapse; font-size: 8.5pt; line-height: 1.4 }
th { text-align: left; font-weight: 600; color: #525d8a; padding: 0 .11in .04in 0; border-bottom: 1.2px solid #17204f; vertical-align: bottom }
td { padding: .052in .11in .052in 0; border-bottom: .6px solid #d9dfef; vertical-align: top }
td:first-child { color: #17204f; font-weight: 600 } td:last-child, th:last-child { padding-right: 0 }
table.tight td { padding-top: .036in; padding-bottom: .036in } table.mid td { vertical-align: middle }
td .ic, li .ic { vertical-align: middle; margin: -.03in .03in -.02in 0 }
.num { font-variant-numeric: tabular-nums; white-space: nowrap }
ul, ol { padding-left: .17in } li { margin-top: .038in } li::marker { color: var(--part); font-weight: 600 }
.do { margin-top: auto; background: #fff3cf; padding: .13in .2in .15in .15in; display: flex; gap: .13in; border-radius: 9px; font-size: 9.2pt; line-height: 1.44 }
.do h2 { font-size: 10.6pt; margin-bottom: .02in } .do .sun { flex: none; margin-top: -.01in } .do li::marker { color: #c07a00 }
figure figcaption { font-size: 7.9pt; line-height: 1.4; color: #5b6592; margin-top: .05in } figure .t { font-size: 9.2pt; font-weight: 600; color: #17204f; margin: 0 0 .06in }
svg { display: block } .ic { display: inline-block }
svg text { font-family: "Avenir Next", Avenir, sans-serif }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: .24in } .stat b { display: block; font-size: 17.5pt; line-height: 1.25; white-space: nowrap; font-weight: 700; color: var(--part); letter-spacing: -.015em } .stat span { font-size: 8.6pt; line-height: 1.38; display: block; color: #3f4a78 }
.points { display: grid; gap: .085in; align-content: start } .points p { margin: 0 } .points h2 { margin-bottom: -.045in } .points > div h2 { margin-bottom: .025in } .points h2:not(:first-child) { margin-top: .05in }
.note { font-size: 8.3pt; line-height: 1.42; color: #5b6592 }
`;

/* ---------- Charts ---------- */
const T = { ink: '#191f45', soft: '#5b6592', grid: '#e3e7f3', base: '#aab3d0' };
const BLUE = ['#84b9f3', '#257de0', '#0e3d7e'];
const f = (n) => +n.toFixed(2);
const bar = (x, y, w, h, color, r = 4) => { const q = Math.min(r, w, h / 2); return `<path d="M${f(x)} ${f(y)}h${f(w - q)}a${q} ${q} 0 0 1 ${q} ${q}v${f(h - 2 * q)}a${q} ${q} 0 0 1 ${-q} ${q}h${f(-(w - q))}z" fill="${color}"/>`; };
const column = (x, y, w, h, color, r = 4) => { const q = Math.min(r, h, w / 2); return `<path d="M${f(x)} ${f(y + h)}v${f(-(h - q))}a${q} ${q} 0 0 1 ${q} ${-q}h${f(w - 2 * q)}a${q} ${q} 0 0 1 ${q} ${q}v${f(h - q)}z" fill="${color}"/>`; };
const text = (x, y, s, o = {}) => `<text x="${f(x)}" y="${f(y)}" font-size="${o.size || 11}" fill="${o.fill || T.soft}" text-anchor="${o.anchor || 'start'}" font-weight="${o.weight || 400}" ${o.attrs || ''}>${s}</text>`;
const svgBox = (w, h, inner, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" ${attrs}>${inner}</svg>`;

/* Grouped horizontal bars. rows: [{label, values:[..]}], series: [{name, color}] */
function groupedBars({ rows, series, width = 680, labelW = 120, max, thick = 11, fmt = (v) => v }) {
  const gap = 2, block = series.length * (thick + gap) + 13, top = 24, h = top + rows.length * block, plot = width - labelW - 44;
  let out = '', x = labelW;
  for (const s of series) { out += `<rect x="${x}" y="3" width="10" height="10" rx="3" fill="${s.color}"/>` + text(x + 15, 12, s.name, { fill: T.ink }); x += 27 + s.name.length * 6.1; }
  rows.forEach((r, i) => {
    const y = top + i * block;
    out += text(labelW - 12, y + (series.length * (thick + gap)) / 2 + 3, r.label, { anchor: 'end', fill: T.ink, weight: 500 });
    r.values.forEach((v, k) => { const yy = y + k * (thick + gap), w = (v / max) * plot; out += bar(labelW, yy, w, thick, series[k].color) + text(labelW + w + 6, yy + thick - 1.6, fmt(v), { fill: T.ink, size: 10.5 }); });
  });
  out += `<path d="M${labelW} ${top - 4}V${h - 9}" stroke="${T.base}" stroke-width="1"/>`;
  return svgBox(width, h, out);
}
/* One horizontal bar per row. rows: [{label, value, color, text}] */
function bars({ rows, width = 680, labelW = 150, max, thick = 14, pitch = 22, color = BLUE[1], fmt = (v) => v }) {
  const h = rows.length * pitch + 4, plot = width - labelW - 46;
  return svgBox(width, h, rows.map((r, i) => {
    const y = i * pitch + 3, w = (r.value / max) * plot;
    return text(labelW - 12, y + thick - 3, r.label, { anchor: 'end', fill: T.ink, weight: 500 }) + bar(labelW, y, w, thick, r.color || color) + text(labelW + w + 7, y + thick - 3, r.text || fmt(r.value), { fill: T.ink });
  }).join('') + `<path d="M${labelW} 0V${h - 2}" stroke="${T.base}" stroke-width="1"/>`);
}
/* Columns with a value on each cap. */
function columns({ rows, width = 320, height = 150, max, color = BLUE[1], fmt = (v) => v, wide = 24, unit = '' }) {
  const base = height - 20, step = width / rows.length;
  return svgBox(width, height, rows.map((r, i) => {
    const x = step * i + (step - wide) / 2, h = (r.value / max) * (base - 20);
    return column(x, base - h, wide, h, r.color || color) + text(x + wide / 2, base - h - 6, fmt(r.value), { anchor: 'middle', fill: T.ink, weight: 600, size: 12 }) + text(x + wide / 2, height - 5, r.label, { anchor: 'middle' });
  }).join('') + `<path d="M0 ${base}H${width}" stroke="${T.base}" stroke-width="1"/>` + (unit ? text(0, 10, unit) : ''));
}

/* ---------- Boards ---------- */
const LETTER = { S: 'sun', R: 'drop', L: 'leaf', M: 'moon', K: 'kite', C: 'cloud', '-': 'gust', '|': 'gust', '*': 'comet', '@': 'thunder', '%': 'prism', 1: 'gloom1', 2: 'gloom2', 3: 'gloom3', s: 'seed', x: 'smog' };
const place = (name, x, y, size, mood, turn) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(size / 100)})${turn ? ' rotate(90 50 50)' : ''}">${art.inner(name, mood)}</g>`;
/* A small board with real sprites. marks: cells to highlight; dim: cells to fade. */
function board(rows, { cell = 34, marks = [], hit = [], dim = false, mist, pad = 5, extra = '', w, h } = {}) {
  const H = rows.length, W = rows[0].length;
  let out = `<rect x="0" y="0" width="${W * cell + pad * 2}" height="${H * cell + pad * 2}" rx="9" fill="#26326b"/>`;
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '#') return;
    const x = pad + c * cell, y = pad + r * cell, on = marks.some(([a, b]) => a === r && b === c), struck = hit.some(([a, b]) => a === r && b === c);
    out += `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="6" fill="${struck ? '#ffd75e' : on ? '#6f8df0' : '#3b4a92'}"/>`;
    if (mist && /[12]/.test(mist[r][c])) out += place('mist' + mist[r][c], x + 1, y + 1, cell - 2);
    if (LETTER[ch]) { const s = cell * 0.86, o = (cell - s) / 2; out += `<g opacity="${dim && !on && !struck ? 0.45 : 1}">${place(LETTER[ch], x + o, y + o, s, undefined, ch === '|')}</g>`; }
  }));
  const vw = W * cell + pad * 2, vh = H * cell + pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${w || vw}" height="${h || (w ? (w * vh) / vw : vh)}">${out}${extra}</svg>`;
}
const arrow = (x1, y1, x2, y2, color = '#fff', width = 3) => {
  const a = Math.atan2(y2 - y1, x2 - x1), s = width * 2.6, px = x2 - Math.cos(a) * s, py = y2 - Math.sin(a) * s;
  return `<path d="M${f(x1)} ${f(y1)}L${f(px)} ${f(py)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/><path d="M${f(x2)} ${f(y2)}L${f(px - Math.sin(a) * s * 0.7)} ${f(py + Math.cos(a) * s * 0.7)}L${f(px + Math.sin(a) * s * 0.7)} ${f(py - Math.cos(a) * s * 0.7)}Z" fill="${color}"/>`;
};

module.exports = { tileIcon, FW, art, cite, sourceList, order, SOURCES, PARTS, pages, page, build, table, icon, figure, CSS, T, BLUE, f, bar, column, text, svgBox, groupedBars, bars, columns, board, place, arrow };
