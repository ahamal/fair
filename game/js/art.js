/* All of Fairweather's artwork, drawn as vector shapes in code.

   FW.art.inner(name, mood) returns the shapes for one picture on a 100 by 100 grid.
   FW.art.svg(name, mood)   wraps them as a stand-alone picture.
   The renderer turns these into textures, the menus use them as they are, and the
   design report is printed with the same ones. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  let uid = 0;

  const INK = '#1c2145';

  /* Light, middle, dark and outline colour of each sprite. */
  const COLORS = {
    sun: ['#ffe98a', '#ffc02e', '#f28a0c', '#a94f00'],
    drop: ['#8fdcff', '#2f9bf5', '#1259c9', '#0b3a8c'],
    leaf: ['#b4f07a', '#4cbf4b', '#178243', '#0c5530'],
    moon: ['#d9bcff', '#9a68f5', '#5f35c8', '#3a1d8c'],
    kite: ['#ffa38f', '#f4504a', '#bf1f3a', '#7c0f2c'],
    cloud: ['#ffffff', '#eaf1fd', '#b4c5ea', '#6f84b8'],
  };

  const f = (n) => +n.toFixed(2);

  /* A glossy toy-like body: outline, shaded fill, light from the top left. */
  function body(path, c, o = {}) {
    const n = ++uid, gx = o.gx || 36, gy = o.gy || 26;
    return `<defs>
<radialGradient id="b${n}" cx="${gx}%" cy="${gy}%" r="${o.r || 82}%"><stop offset="0" stop-color="${c[0]}"/><stop offset=".48" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>
<linearGradient id="r${n}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".42" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="c${n}"><path d="${path}"/></clipPath></defs>
<path d="${path}" fill="${c[3]}" stroke="${c[3]}" stroke-width="${o.line || 6}" stroke-linejoin="round"/>
<path d="${path}" fill="url(#b${n})"/>
<g clip-path="url(#c${n})"><ellipse cx="54" cy="104" rx="48" ry="28" fill="${c[0]}" opacity=".3"/><path d="${path}" fill="none" stroke="url(#r${n})" stroke-width="${o.rim || 7}"/>${o.inside || ''}</g>`;
  }

  /* Eyes, mouth and cheeks. Moods: calm, blink, joy, oh, grump, worry, sleepy. */
  function face(x, y, s, mood = 'calm', o = {}) {
    const ink = o.ink || INK, dx = (o.gap || 10.5) * s, out = [];
    const eye = (cx, side) => {
      if (mood === 'blink') return `<path d="M${f(cx - 4.4 * s)} ${f(y)}q${f(4.4 * s)} ${f(3.2 * s)} ${f(8.8 * s)} 0" fill="none" stroke="${ink}" stroke-width="${f(2.6 * s)}" stroke-linecap="round"/>`;
      if (mood === 'joy') return `<path d="M${f(cx - 5 * s)} ${f(y + 1.8 * s)}q${f(5 * s)} ${f(-7.5 * s)} ${f(10 * s)} 0" fill="none" stroke="${ink}" stroke-width="${f(3 * s)}" stroke-linecap="round"/>`;
      if (mood === 'sleepy') return `<path d="M${f(cx - 4.6 * s)} ${f(y - 0.6 * s)}h${f(9.2 * s)}a${f(4.6 * s)} ${f(5 * s)} 0 0 1 ${f(-9.2 * s)} 0z" fill="${ink}"/><circle cx="${f(cx - 1.4 * s)}" cy="${f(y + 1.2 * s)}" r="${f(1.1 * s)}" fill="#fff"/>`;
      const ry = mood === 'oh' ? 6.6 : 5.9, brow = mood === 'grump' ? `<path d="M${f(cx - 6.4 * s)} ${f(y - (side < 0 ? 9.4 : 5.6) * s)}L${f(cx + 6.4 * s)} ${f(y - (side < 0 ? 5.6 : 9.4) * s)}" stroke="${ink}" stroke-width="${f(3.2 * s)}" stroke-linecap="round"/>`
        : mood === 'worry' ? `<path d="M${f(cx - 5.4 * s)} ${f(y - (side < 0 ? 7.4 : 10.4) * s)}L${f(cx + 5.4 * s)} ${f(y - (side < 0 ? 10.4 : 7.4) * s)}" stroke="${ink}" stroke-width="${f(2.8 * s)}" stroke-linecap="round"/>` : '';
      return `<ellipse cx="${f(cx)}" cy="${f(y)}" rx="${f(4.6 * s)}" ry="${f(ry * s)}" fill="${ink}"/><circle cx="${f(cx - 1.5 * s)}" cy="${f(y - 2.2 * s)}" r="${f(1.9 * s)}" fill="#fff"/><circle cx="${f(cx + 1.7 * s)}" cy="${f(y + 2 * s)}" r="${f(0.95 * s)}" fill="#fff" opacity=".85"/>${brow}`;
    };
    if (o.cheeks !== false) out.push(`<ellipse cx="${f(x - dx - 5.4 * s)}" cy="${f(y + 6.6 * s)}" rx="${f(4.4 * s)}" ry="${f(2.9 * s)}" fill="${o.blush || '#ff6f91'}" opacity="${o.blushA || 0.42}"/><ellipse cx="${f(x + dx + 5.4 * s)}" cy="${f(y + 6.6 * s)}" rx="${f(4.4 * s)}" ry="${f(2.9 * s)}" fill="${o.blush || '#ff6f91'}" opacity="${o.blushA || 0.42}"/>`);
    out.push(eye(x - dx, -1), eye(x + dx, 1));
    const my = y + 6.4 * s, line = `fill="none" stroke="${ink}" stroke-width="${f(2.5 * s)}" stroke-linecap="round"`;
    if (mood === 'joy') out.push(`<path d="M${f(x - 5.4 * s)} ${f(my - 0.6 * s)}h${f(10.8 * s)}a${f(5.4 * s)} ${f(6.6 * s)} 0 0 1 ${f(-10.8 * s)} 0z" fill="#7a1631"/><ellipse cx="${f(x)}" cy="${f(my + 4.2 * s)}" rx="${f(2.9 * s)}" ry="${f(1.7 * s)}" fill="#ff7d92"/>`);
    else if (mood === 'oh') out.push(`<ellipse cx="${f(x)}" cy="${f(my + 2 * s)}" rx="${f(2.7 * s)}" ry="${f(3.3 * s)}" fill="#7a1631"/>`);
    else if (mood === 'grump') out.push(`<path d="M${f(x - 4.4 * s)} ${f(my + 3 * s)}q${f(4.4 * s)} ${f(-4.4 * s)} ${f(8.8 * s)} 0" ${line}/>`);
    else if (mood === 'worry') out.push(`<path d="M${f(x - 5 * s)} ${f(my + 1.6 * s)}q${f(2.5 * s)} ${f(-3 * s)} ${f(5 * s)} 0t${f(5 * s)} 0" ${line}/>`);
    else if (mood === 'sleepy') out.push(`<path d="M${f(x - 3 * s)} ${f(my + 1 * s)}h${f(6 * s)}" ${line}/>`);
    else out.push(`<path d="M${f(x - 4 * s)} ${f(my)}q${f(4 * s)} ${f(4.6 * s)} ${f(8 * s)} 0" ${line}/>`);
    return out.join('');
  }

  const shine = (x, y, rx, ry, turn, a = 0.8) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})" fill="#fff" opacity="${a}"/>`;

  function rays(n, inner, outer, cx = 50, cy = 50, turn = 0) {
    let d = '';
    for (let k = 0; k <= n; k++) {
      const a = turn + (k / n) * Math.PI * 2, m = a - Math.PI / n;
      const x = f(cx + Math.cos(a) * inner), y = f(cy + Math.sin(a) * inner);
      d += k ? `Q${f(cx + Math.cos(m) * outer)} ${f(cy + Math.sin(m) * outer)} ${x} ${y}` : `M${x} ${y}`;
    }
    return d + 'Z';
  }
  function star(points, outer, inner, cx, cy, turn = -Math.PI / 2) {
    const p = [];
    for (let k = 0; k < points * 2; k++) { const r = k % 2 ? inner : outer, a = turn + (k * Math.PI) / points; p.push(`${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}`); }
    return `M${p.join('L')}Z`;
  }

  const PUFF = 'M27 80C6 82 2 56 19 51C14 31 39 21 50 34C59 15 88 25 82 47C100 51 98 81 77 80Z';

  const DRAW = {
    /* ---- The six weather sprites ---- */
    sun: (m) => body(rays(12, 36.5, 55), COLORS.sun, { gx: 42, gy: 34 })
      + `<circle cx="50" cy="50" r="28.5" fill="#fff3b0" opacity=".55"/><circle cx="50" cy="50" r="28.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/>`
      + shine(37, 31, 8.5, 4.2, -34, 0.85) + face(50, 49, 1.06, m, { blush: '#ff7a3d', blushA: 0.6 }),
    drop: (m) => body('M50 5C56 22 84 40 84 63A34 33 0 0 1 16 63C16 40 44 22 50 5Z', COLORS.drop, { gx: 38, gy: 40 })
      + shine(33, 47, 9, 4.4, -58, 0.8) + shine(66, 82, 7, 2.6, -28, 0.35) + face(50, 63, 1.02, m),
    leaf: (m) => `<path d="M10 94Q17 84 27 76" stroke="${COLORS.leaf[3]}" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M10 94Q17 84 27 76" stroke="#6fce54" stroke-width="4.4" stroke-linecap="round" fill="none"/>`
      + body('M20 82C2 48 24 9 92 9C96 64 62 100 20 82Z', COLORS.leaf, { gx: 40, gy: 26, inside: '<path d="M22 81C42 62 62 40 90 12" stroke="#0f6b38" stroke-opacity=".42" stroke-width="3.2" fill="none"/><path d="M40 63C38 50 40 38 45 27M58 45C60 33 65 24 72 16M40 63C54 66 66 64 77 57M58 45C69 47 79 45 88 39" stroke="#0f6b38" stroke-opacity=".26" stroke-width="2.4" fill="none"/>' })
      + shine(34, 36, 10, 4.4, -52, 0.62) + face(51, 51, 1.02, m),
    moon: (m) => body('M56 7A44 44 0 1 0 93 62A35 35 0 0 1 56 7Z', COLORS.moon, { gx: 24, gy: 34, inside: '<circle cx="24" cy="38" r="4.6" fill="#4a269f" opacity=".2"/><circle cx="58" cy="86" r="3.8" fill="#4a269f" opacity=".22"/><circle cx="37" cy="21" r="2.8" fill="#4a269f" opacity=".2"/>' })
      + shine(19, 48, 8, 3.4, -72, 0.6) + `<path d="${star(4, 9.5, 3.4, 78, 26)}" fill="#fff4b8" stroke="#fff4b8" stroke-width="2.4" stroke-linejoin="round"/>` + face(35, 63, 0.94, m, { gap: 10 }),
    kite: (m) => `<path d="M50 80q-9 5 0 10t-1 9" fill="none" stroke="${COLORS.kite[3]}" stroke-width="5" stroke-linecap="round"/><path d="M50 80q-9 5 0 10t-1 9" fill="none" stroke="#ffd9a0" stroke-width="2" stroke-linecap="round"/>`
      + body('M50 4L86 41L50 84L14 41Z', COLORS.kite, { gx: 38, gy: 24, line: 8, inside: '<path d="M50 0V90L90 41Z" fill="#8f1230" opacity=".2"/><path d="M14 41H86L50 90Z" fill="#ffd36b" opacity=".34"/><path d="M50 4V84M14 41H86" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>' })
      + `<path d="M40 90l8-3v8zM60 93l-9-4v8z" fill="#ffce58" stroke="${COLORS.kite[3]}" stroke-width="1.6" stroke-linejoin="round"/>` + shine(35, 25, 9, 3.6, -46, 0.7) + face(50, 42, 1.0, m),
    cloud: (m) => body(PUFF, COLORS.cloud, { gx: 44, gy: 30, r: 78, inside: '<path d="M10 74C34 88 70 88 92 70V96H8Z" fill="#8fa6dc" opacity=".34"/><path d="M50 35C44 40 42 46 43 52" stroke="#9db1df" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" fill="none"/>' })
      + shine(33, 37, 9, 4.6, -28, 0.95) + face(50, 60, 1.05, m, { blush: '#ff8fb0', blushA: 0.6 }),

    /* ---- Special pieces ---- */
    gust: () => {
      const n = ++uid, line = (d, w, c, a = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${a}"/>`;
      const arrow = 'M20 34L5 50L20 66M80 34L95 50L80 66';
      return `<defs><radialGradient id="g${n}" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#f3fffd"/><stop offset=".5" stop-color="#7fe6df"/><stop offset="1" stop-color="#1d9bb0"/></radialGradient></defs>`
        + line(arrow, 13, '#0b5566') + line(arrow, 7, '#e8fffb')
        + `<circle cx="50" cy="50" r="30" fill="url(#g${n})" stroke="#0b5566" stroke-width="5"/>`
        + line('M50 50c5-6 14-1 12 7c-2 10-17 12-24 3c-8-11 0-27 14-27c15 0 24 13 20 27', 6.4, '#0b6f80', 0.35) + line('M50 49c5-6 14-1 12 7c-2 10-17 12-24 3c-8-11 0-27 14-27c15 0 24 13 20 27', 5.2, '#ffffff')
        + shine(37, 31, 8, 3.6, -34, 0.9);
    },
    comet: () => {
      const n = ++uid, s = star(5, 33, 17.5, 61, 40, -1.35);
      return `<defs><linearGradient id="t${n}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset=".55" stop-color="#ff5d8f"/><stop offset="1" stop-color="#8a5bff" stop-opacity=".9"/></linearGradient><radialGradient id="s${n}" cx="40%" cy="32%" r="75%"><stop offset="0" stop-color="#fffef0"/><stop offset=".5" stop-color="#ffe168"/><stop offset="1" stop-color="#ff9d1c"/></radialGradient></defs>
<path d="M40 24C26 46 14 70 5 95C32 88 58 78 80 62Z" fill="url(#t${n})" stroke="#6d1d55" stroke-width="5" stroke-linejoin="round"/>
<path d="M44 44C32 60 22 76 14 88M60 60C46 70 32 80 21 87" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round" fill="none"/>
<path d="${s}" fill="#9c4b00" stroke="#9c4b00" stroke-width="15" stroke-linejoin="round"/><path d="${s}" fill="url(#s${n})" stroke="#ffd447" stroke-width="7" stroke-linejoin="round"/>` + shine(51, 25, 7, 3.4, -38, 0.9);
    },
    thunder: () => {
      const n = ++uid, bolt = 'M55 37L33 68H49L41 97L71 58H54L63 37Z';
      return body('M25 70C4 72 1 46 18 42C14 20 40 11 51 25C61 6 91 16 84 38C102 43 99 71 77 70Z', ['#a59cf0', '#5b54b8', '#2a2668', '#14113c'], { gx: 40, gy: 24, inside: '<path d="M4 62C34 74 70 74 98 58V80H4Z" fill="#14113c" opacity=".38"/>' })
        + `<defs><linearGradient id="z${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset=".5" stop-color="#ffdf3d"/><stop offset="1" stop-color="#ff9d0a"/></linearGradient></defs><path d="${bolt}" fill="#7a3a00" stroke="#7a3a00" stroke-width="8" stroke-linejoin="round"/><path d="${bolt}" fill="url(#z${n})" stroke="#fff3a6" stroke-width="2" stroke-linejoin="round"/>` + shine(32, 28, 9, 4, -28, 0.75);
    },
    prism: () => {
      const hues = ['#ff5a5f', '#ff9f2e', '#ffe23f', '#4fd06a', '#3aa8ff', '#9a63ff'], n = ++uid, P = (k, r) => { const a = -Math.PI / 2 + (k * Math.PI) / 3; return `${f(50 + Math.cos(a) * r)} ${f(50 + Math.sin(a) * r)}`; };
      let hex = '', facets = '', core = '';
      for (let k = 0; k < 6; k++) { hex += (k ? 'L' : 'M') + P(k, 43); core += (k ? 'L' : 'M') + P(k, 21); facets += `<path d="M${P(k, 43)}L${P(k + 1, 43)}L${P(k + 1, 21)}L${P(k, 21)}Z" fill="${hues[k]}"/>`; }
      return `<defs><radialGradient id="p${n}" cx="36%" cy="28%" r="85%"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#eaf6ff"/><stop offset="1" stop-color="#bcd4ff"/></radialGradient></defs>
<path d="${hex}Z" fill="#2b1c66" stroke="#2b1c66" stroke-width="9" stroke-linejoin="round"/>${facets}
<path d="M${P(0, 43)}L${P(0, 21)}M${P(1, 43)}L${P(1, 21)}M${P(2, 43)}L${P(2, 21)}M${P(3, 43)}L${P(3, 21)}M${P(4, 43)}L${P(4, 21)}M${P(5, 43)}L${P(5, 21)}" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" stroke-linecap="round"/>
<path d="M${P(5, 43)}L${P(0, 43)}L${P(1, 43)}L${P(1, 34)}L${P(0, 34)}L${P(5, 34)}Z" fill="#fff" opacity=".36"/>
<path d="${core}Z" fill="url(#p${n})" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><path d="${star(4, 13, 4, 50, 50)}" fill="#ffd84a" stroke="#ffd84a" stroke-width="2" stroke-linejoin="round"/>` + shine(33, 27, 8, 3.4, -30, 0.9);
    },

    /* ---- Things in the way ---- */
    /* Gloom fills its whole tile like a slab, so it never looks like the friendly cloud. */
    gloom1: (m) => gloom(['#a9b1c9', '#8790ad', '#5b6483'], ['#eceff6', '#c3cada', '#98a1ba', '#5a6280'], m || 'worry', 2),
    gloom2: (m) => gloom(['#6d7694', '#565f7e', '#363d5b'], ['#b4bbcf', '#8890aa', '#5c6483', '#343a57'], m || 'grump', 3),
    gloom3: (m) => gloom(['#454c69', '#343a56', '#1d2138'], ['#8289a4', '#5a617f', '#363c59', '#1a1e34'], m || 'grump', 4),
    seed: () => {
      const n = ++uid, fluff = [-64, -40, -18, 0, 18, 40, 64].map((a) => { const r = (a * Math.PI) / 180, x = f(50 + Math.sin(r) * 36), y = f(47 - Math.cos(r) * 37); return `<path d="M50 48L${x} ${y}" stroke="#f3e4c0" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="7" fill="#fffaf0" stroke="#c9a86a" stroke-width="1.8"/>`; }).join('');
      return `<defs><radialGradient id="d${n}" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#e0a03a"/><stop offset="1" stop-color="#9c5a16"/></radialGradient></defs>${fluff}
<path d="M50 40C66 50 72 66 50 95C28 66 34 50 50 40Z" fill="url(#d${n})" stroke="#5f330a" stroke-width="5" stroke-linejoin="round"/>` + shine(43, 58, 6.5, 3, -66, 0.75) + face(50, 65, 0.62, 'calm', { gap: 9 });
    },
    smog: (m) => body('M22 84C4 84 4 62 14 56C4 40 22 26 34 32C40 14 66 14 70 30C88 24 98 44 86 56C100 66 94 86 76 84C66 94 34 94 22 84Z', ['#b6a69c', '#7d6a72', '#4b3a4e', '#261a2c'], { r: 80, inside: '<path d="M20 44c10-8 18 6 28-2s16 4 26-4M16 72c12-6 20 6 32 0s20 6 34-2" stroke="#d6c7b4" stroke-opacity=".32" stroke-width="4.4" fill="none" stroke-linecap="round"/>' }) + shine(33, 38, 7, 3.4, -28, 0.4) + face(50, 58, 1.0, m || 'sleepy', { cheeks: false, ink: '#160d1c' }),
    frost1: () => {
      const n = ++uid;
      return `<defs><linearGradient id="i${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#b9ecff" stop-opacity=".16"/><stop offset=".7" stop-color="#9adfff" stop-opacity=".13"/><stop offset="1" stop-color="#5bb8f0" stop-opacity=".5"/></linearGradient></defs>
<rect x="4" y="4" width="92" height="92" rx="19" fill="url(#i${n})" stroke="#e9fbff" stroke-width="4"/><rect x="9" y="9" width="82" height="82" rx="14" fill="none" stroke="#5cb4e6" stroke-opacity=".55" stroke-width="2"/>
<path d="M13 30L30 13M13 44L44 13M72 88L88 72" stroke="#fff" stroke-width="4.6" stroke-linecap="round" opacity=".9"/><path d="M4 20C4 10 10 4 20 4M96 80C96 90 90 96 80 96" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`;
    },
    frost2: () => DRAW.frost1() + `<path d="M4 21C4 10 11 4 25 4H75C89 4 96 10 96 21C90 28 84 19 77 23C70 29 64 19 56 23C48 30 42 20 34 23C26 28 20 21 14 26C9 28 4 26 4 21Z" fill="#fff" stroke="#9fd6f3" stroke-width="2.6" stroke-linejoin="round"/>
<path d="M4 83C10 76 18 85 26 81C36 75 44 85 54 81C64 76 74 85 82 80C90 77 96 80 96 84C95 92 88 96 75 96H25C11 96 5 92 4 83Z" fill="#eefaff" opacity=".94" stroke="#9fd6f3" stroke-width="2.6" stroke-linejoin="round"/>`,
    mist1: () => mist(0.55),
    mist2: () => mist(0.96) + `<path d="M12 62c10-9 20 3 31-4s20 5 32-3 12 3 14 3" stroke="#fff" stroke-width="5" stroke-opacity=".8" fill="none" stroke-linecap="round"/>`,
    grey: (m) => {
      const mood = m || 'grump', happy = mood === 'joy';
      const c = happy ? ['#ffffff', '#f2f6ff', '#c3d2f2', '#7f93c4'] : mood === 'worry' ? ['#dde2ee', '#aeb6cc', '#7780a0', '#474e6c'] : ['#c2c8da', '#868ea9', '#4f5775', '#2a2f4b'];
      return body('M22 86C2 86 0 64 11 57C0 40 17 24 31 30C34 9 63 6 69 25C86 18 100 34 91 51C103 62 98 86 79 86C68 94 34 94 22 86Z', c, { line: 4.4, rim: 5, r: 80, inside: `<path d="M4 76C32 90 70 90 98 72V99H4Z" fill="${c[3]}" opacity=".26"/>` })
        + shine(31, 39, 7.5, 3.6, -28, 0.7) + face(50, 57, 1.14, mood, { cheeks: happy, blushA: 0.6, gap: 12 });
    },

    /* ---- Icons for the menus, drawn in the current text colour ---- */
    star: () => { const s = star(5, 40, 19, 50, 53); return `<path d="${s}" fill="currentColor" stroke="currentColor" stroke-width="12" stroke-linejoin="round"/>`; },
    pause: () => '<path d="M34 24V76M66 24V76" stroke="currentColor" stroke-width="17" stroke-linecap="round"/>',
    play: () => '<path d="M34 22L78 50L34 78Z" fill="currentColor" stroke="currentColor" stroke-width="12" stroke-linejoin="round"/>',
    again: () => '<path d="M76 38A31 31 0 1 0 80 56" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/><path d="M82 16V42H56Z" fill="currentColor" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>',
    map: () => '<path d="M14 26L38 16L62 26L86 16V74L62 84L38 74L14 84Z" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round"/><path d="M38 18V72M62 28V82" stroke="currentColor" stroke-width="7"/>',
    close: () => '<path d="M26 26L74 74M74 26L26 74" stroke="currentColor" stroke-width="14" stroke-linecap="round"/>',
    gear: () => { let t = ''; for (let k = 0; k < 8; k++) t += `<rect x="42" y="6" width="16" height="22" rx="6" transform="rotate(${k * 45} 50 50)" fill="currentColor"/>`; return t + '<circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" stroke-width="15"/>'; },
    lock: () => '<rect x="20" y="44" width="60" height="42" rx="11" fill="currentColor"/><path d="M33 46V33A17 17 0 0 1 67 33V46" fill="none" stroke="currentColor" stroke-width="10"/>',
    check: () => '<path d="M22 54L42 73L79 29" fill="none" stroke="currentColor" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>',
    sound: () => '<path d="M14 38H30L50 20V80L30 62H14Z" fill="currentColor" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M64 36Q74 50 64 64M76 24Q94 50 76 76" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>',
    muted: () => '<path d="M14 38H30L50 20V80L30 62H14Z" fill="currentColor" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M65 38L89 62M89 38L65 62" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>',
    next: () => '<path d="M34 20L66 50L34 80" fill="none" stroke="currentColor" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>',
  };

  function gloom(slab, cloud, mood, drops) {
    const n = ++uid, rain = [[30, 84], [50, 88], [70, 84], [40, 91]].slice(0, drops).map(([x, y]) => `<path d="M${x} ${y - 7}q5 7 0 10q-5-3 0-10z" fill="#9fd4ff" stroke="${cloud[3]}" stroke-width="1.4"/>`).join('');
    return `<defs><linearGradient id="h${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${slab[0]}"/><stop offset="1" stop-color="${slab[1]}"/></linearGradient></defs><rect x="2" y="2" width="96" height="96" rx="21" fill="${slab[2]}"/><rect x="5" y="4" width="90" height="87" rx="18" fill="url(#h${n})"/><path d="M11 24Q12 10 27 10H73Q88 10 89 24" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="4" stroke-linecap="round"/>${rain}
<g transform="translate(6 -5) scale(.88)">${body(PUFF, cloud, { r: 80 })}${face(50, 60, 1.08, mood, { cheeks: false, ink: '#141830' })}</g>`;
  }

  function mist(a) {
    const n = ++uid;
    return `<defs><radialGradient id="m${n}" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity="${a}"/><stop offset="1" stop-color="#c9d8f2" stop-opacity="${f(a * 0.82)}"/></radialGradient></defs><rect width="100" height="100" rx="16" fill="url(#m${n})"/>
<path d="M10 34c12-10 22 4 34-4s20 4 34-3M14 84c12-8 22 4 34-3s22 4 36-4" stroke="#fff" stroke-width="5" stroke-opacity="${f(a * 0.85)}" fill="none" stroke-linecap="round"/>`;
  }

  /* The game's name, drawn as rounded strokes so it needs no font file. */
  const GLYPHS = {
    F: [58, 'M12 90V12H52M12 50H44'], a: [56, 'M46 40V90M46 65A20 23 0 1 1 6 65A20 23 0 1 1 46 65'], i: [22, 'M11 42V90M11 17V17.5'], r: [38, 'M10 42V90M10 64Q13 42 34 43'],
    w: [76, 'M7 42L22 88L38 48L54 88L69 42'], e: [56, 'M8 66H46A20 24 0 1 0 41 82'], t: [42, 'M19 20V74Q19 90 36 88M6 42H34'], h: [54, 'M10 10V90M10 62Q14 42 29 42T44 62V90'],
  };
  function logo(o = {}) {
    let x = 0, d = '';
    for (const ch of 'Fairweather') { const [w, path] = GLYPHS[ch]; d += `<path transform="translate(${x} 0)" d="${path}"/>`; x += w + 6; }
    const n = ++uid, line = (w, c) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -8 ${x + 22} 122" ${o.attrs || ''}><defs><linearGradient id="l${n}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#fffdf0"/><stop offset=".5" stop-color="#ffe06a"/><stop offset="1" stop-color="#ff9d3c"/></linearGradient></defs><g transform="translate(0 5)">${line(27, '#1d2a63')}</g>${line(27, '#2b3d8a')}${line(15, `url(#l${n})`)}<g transform="translate(-1.6 -2.6)" opacity=".75">${line(2.6, '#ffffff')}</g></svg>`;
  }

  const inner = (name, mood) => { if (!DRAW[name]) throw new Error('No artwork called ' + name); return DRAW[name](mood); };
  const svg = (name, mood, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 108 108" ${attrs}>${inner(name, mood)}</svg>`;

  FW.art = { inner, svg, face, logo, COLORS, INK, names: Object.keys(DRAW) };
  if (typeof module !== 'undefined' && module.exports) module.exports = FW;
})(typeof globalThis !== 'undefined' ? globalThis : this);
