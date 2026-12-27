/* The six places in Fairweather, painted by code on a 1200 by 700 grid.

   Each place is a stack of see-through sheets. `back` sheets stand behind the water and
   are mirrored in it, `front` sheets stand before it. A sheet can sway (trees, grass) or
   bob (boats, waves), and nearer sheets move further when the view shifts, which gives depth.

   `sky` runs from top to bottom. `grey` is how the sky looks before its weather is put right.
   Everything is painted for the exact size of the window, so it is always sharp. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});
  const TAU = Math.PI * 2;

  /* Small repeatable random numbers, so the scenery never changes between visits. */
  const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * Math.max(0, Math.min(1, k))).toString(16).padStart(2, '0')).join(''); };
  const fade = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
  /* A colour part way along a list of colours. */
  const along = (list, k) => { const x = Math.max(0, Math.min(0.999, k)) * (list.length - 1), i = Math.floor(x); return mix(list[i], list[i + 1], x - i); };
  /* A gently wandering line, the same for the same seed. */
  const wander = (seed, size, amp, detail = 3) => { const r = dice(seed), t = Array.from({ length: 512 }, () => r() * 2 - 1); return (x) => { let y = 0, a = amp, s = size; for (let o = 0; o < detail; o++) { const u = x / s + 40 + o * 17, i = Math.floor(u), f = u - i, k = f * f * (3 - 2 * f); y += a * (t[i & 511] * (1 - k) + t[(i + 1) & 511] * k); a *= 0.5; s *= 0.47; } return y; }; };

  /* ---- Brushes. `c` is a canvas whose units are the 1200 by 700 grid. ---- */

  const down = (c, y0, y1, cols) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
  const side = (c, x0, x1, cols) => { const g = c.createLinearGradient(x0, 0, x1, 0); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
  const poly = (c, pts, fill) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); };
  const blob = (c, x, y, rx, ry, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); };
  const line = (c, pts, w, col) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = w; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  const shine = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, fade(col, a)); g.addColorStop(0.35, fade(col, a * 0.42)); g.addColorStop(1, fade(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const edge = (c, top, x0 = -60, x1 = 1260, floor = 760) => { c.beginPath(); c.moveTo(x0, floor); for (let x = x0; x <= x1; x += 5) c.lineTo(x, top(x)); c.lineTo(x1, floor); c.closePath(); };

  /* Rolling ground: a lit upper edge, brush strokes that follow the slope, darker below. */
  function hill(c, top, cols, o = {}) {
    const { x0 = -60, x1 = 1260, seed = 7, strokes = 260, rim, depth = 150, light = '#ffffff', dark = '#000000', floor = 760 } = o, r = dice(seed);
    let hi = 999; for (let x = x0; x <= x1; x += 10) hi = Math.min(hi, top(x));
    c.save(); edge(c, top, x0, x1, floor); c.fillStyle = down(c, hi, hi + depth, cols); c.fill(); c.clip();
    for (let i = 0; i < strokes; i++) { const x = x0 + r() * (x1 - x0), k = r() ** 1.4, y = top(x) + 3 + k * depth, slope = Math.atan2(top(x + 12) - top(x - 12), 24) * (1 - k * 0.6), len = 14 + r() * 58; blob(c, x, y, len, 1.6 + r() * 4.5, fade(r() < 0.55 ? light : dark, 0.035 + r() * 0.065), slope); }
    if (rim) { c.beginPath(); for (let x = x0; x <= x1; x += 5) c.lineTo(x, top(x) + 1.5); c.lineWidth = 5; c.strokeStyle = rim; c.stroke(); }
    c.restore();
  }

  /* Mountains: each peak has a lit side, a shaded side, side ridges and perhaps snow. */
  function peaks(c, list, o) {
    const { light, dark, snow, snowShade = '#9db7dd', base = 600, sun = -1, seed = 3, line: snowline = 0.42, haze, rough = 1 } = o, r = dice(seed);
    for (const [px, py, w] of list) {
      const h = base - py, steps = 26, jag = (n) => (r() - 0.5) * n * rough, L = [], Rr = [], S = [];
      for (let i = 0; i <= steps; i++) { const k = i / steps, b = k ** 1.12; L.push([px - w * b + (i ? jag(w * 0.055) : 0), py + h * k + (i ? jag(h * 0.03) : 0)]); Rr.push([px + w * b + (i ? jag(w * 0.055) : 0), py + h * k + (i ? jag(h * 0.03) : 0)]); S.push([px + (i ? Math.sin(k * 9 + px) * w * 0.07 * k + jag(w * 0.07) : 0) - sun * w * 0.12 * k, py + h * k]); }
      const lit = sun < 0 ? L : Rr, shy = sun < 0 ? Rr : L;
      poly(c, [...lit, ...S.slice().reverse()], down(c, py, base, light)); poly(c, [...shy, ...S.slice().reverse()], down(c, py, base, dark));
      // Side ridges catch or lose the light.
      const ribs = (part, col, dir, n) => { for (let i = 0; i < n; i++) { const a = 2 + Math.floor(r() * (steps - 6)), [sx, sy] = part ? S[a] : S[a], out = part ? lit[Math.min(steps, a + 4)] : shy[Math.min(steps, a + 4)], t = 0.25 + r() * 0.6, ex = sx + (out[0] - sx) * t, ey = sy + h * (0.1 + r() * 0.16), m = 0.3 + r() * 0.4; poly(c, [[sx, sy], [sx + (ex - sx) * m + jag(8), sy + (ey - sy) * m - 3], [ex, ey], [sx + (ex - sx) * 0.45, ey + h * 0.05], [sx + dir * 2, sy + h * 0.09]], fade(col, 0.2 + r() * 0.22)); } };
      ribs(true, dark[0], -1, 9); ribs(false, light[0], 1, 8); ribs(false, dark[dark.length - 1], 1, 5);
      if (snow) {
        const cap = Math.floor(steps * snowline), hem = (from, to, n) => { const out = []; for (let i = 0; i <= n; i++) { const k = i / n, x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k; out.push([x, y + (i % 2 ? h * (0.05 + r() * 0.1) : -h * 0.035 * r())]); } return out; };
        poly(c, [...lit.slice(0, cap + 1), ...hem(lit[cap], S[cap], 7), ...S.slice(0, cap).reverse()], snow); poly(c, [...shy.slice(0, cap + 1), ...hem(shy[cap], S[cap], 7), ...S.slice(0, cap).reverse()], snowShade);
        for (let i = 0; i < 16; i++) { const a = Math.min(steps - 2, cap + Math.floor(r() * steps * 0.42)), T = r() < 0.6 ? lit : shy, k = r(), x = S[a][0] + (T[a][0] - S[a][0]) * k, y = S[a][1] + jag(8), n = (6 + r() * 16) * (w / 180); poly(c, [[x, y - n * 0.5], [x + n * 0.35, y + n * 0.6], [x + n * 0.1, y + n * 0.35], [x - n * 0.4, y + n * 0.8]], fade(T === lit ? snow : snowShade, 0.75)); }
        for (let i = 0; i < 8; i++) { const a = 1 + Math.floor(r() * cap * 0.9), T = r() < 0.5 ? lit : shy, k = 0.15 + r() * 0.6, x = S[a][0] + (T[a][0] - S[a][0]) * k, y = S[a][1] + h * 0.03; poly(c, [[x, y], [x + w * 0.02, y + h * 0.05], [x - w * 0.012, y + h * 0.085]], fade(dark[0], 0.4)); }
      }
    }
    if (haze) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = down(c, base - haze[2], base, [fade(haze[0], 0), fade(haze[0], haze[1])]); c.fillRect(-60, base - haze[2], 1320, 800); c.restore(); }
  }

  /* A leafy tree, built from many dabs that are lighter on the side facing the sun. */
  function tree(c, x, y, s, cols, o = {}) {
    const { sun = -1, seed = Math.round(x * 7 + y), bark = ['#7a5a40', '#3f2c22'], lobes = [[-0.78, -1.55, 0.62], [0.82, -1.6, 0.6], [-0.35, -1.12, 0.6], [0.42, -1.14, 0.6], [0.06, -2.2, 0.68], [-0.5, -1.95, 0.55], [0.56, -2.0, 0.52], [0, -1.6, 0.7]], dabs = 90 } = o, r = dice(seed), u = 46 * s;
    blob(c, x - sun * u * 0.35, y + 2 * s, u * 1.15, u * 0.13, 'rgba(10,30,40,.24)');
    const trunk = side(c, x - u * 0.16, x + u * 0.16, sun < 0 ? bark : bark.slice().reverse());
    c.beginPath(); c.moveTo(x - u * 0.2, y + 2); c.quadraticCurveTo(x - u * 0.08, y - u * 0.5, x - u * 0.09, y - u * 1.3); c.lineTo(x + u * 0.09, y - u * 1.3); c.quadraticCurveTo(x + u * 0.08, y - u * 0.5, x + u * 0.22, y + 2); c.closePath(); c.fillStyle = trunk; c.fill();
    line(c, [[x, y - u * 0.75], [x - u * 0.5, y - u * 1.4]], u * 0.09, bark[1]); line(c, [[x, y - u * 0.85], [x + u * 0.5, y - u * 1.45]], u * 0.08, bark[1]);
    for (const [lx, ly, lr] of lobes) blob(c, x + lx * u, y + ly * u, lr * u * 0.95, lr * u * 0.86, cols[0]);
    for (const [lx, ly, lr] of lobes) for (let i = 0; i < dabs; i++) { const a = r() * TAU, d = Math.sqrt(r()), dx = Math.cos(a) * d, dy = Math.sin(a) * d, high = (-ly - 1) / 1.9, lit = 0.36 + (dx * sun * 0.5 - dy * 0.62) * 0.52 + high * 0.22 + (r() - 0.5) * 0.26, k = (2.2 + r() * 3.4) * s; blob(c, x + (lx + dx * lr * 1.06) * u, y + (ly + dy * lr) * u, k * 1.5, k, along(cols, lit), r() * 3); }
  }

  /* A fir: tiers of drooping branches, with snow resting on them if asked. */
  function fir(c, x, y, s, cols, o = {}) {
    const { snow, sun = -1, seed = Math.round(x * 13 + y) } = o, r = dice(seed), H = 128 * s, W = 34 * s, tiers = 9;
    blob(c, x - sun * W * 0.4, y + 1, W * 1.1, W * 0.13, 'rgba(10,20,50,.22)');
    c.fillStyle = side(c, x - 4 * s, x + 4 * s, ['#6b4c3a', '#33231f']); c.fillRect(x - 4 * s, y - 20 * s, 8 * s, 21 * s);
    for (let t = 0; t < tiers; t++) {
      const k = t / tiers, by = y - 12 * s - k * H * 0.86, w = W * (1 - k) ** 0.86 + 3 * s, h = H * 0.2, n = Math.max(3, Math.round(8 * (1 - k * 0.6)));
      const tier = (x0, x1, col) => { c.beginPath(); c.moveTo(x, by - h); for (let i = 0; i <= n; i++) { const q = i / n, ex = x0 + (x1 - x0) * q, d = Math.abs(ex - x) / w; c.lineTo(ex, by - d * 1 * s * 5 + (i % 2 ? 7 : -1) * s * (0.7 + r() * 0.6)); } c.closePath(); c.fillStyle = col; c.fill(); };
      const lo = along(cols, 0.12 + k * 0.4), hi = along(cols, 0.55 + k * 0.4);
      tier(x - w, x + w, lo); tier(sun < 0 ? x - w : x, sun < 0 ? x + w * 0.1 : x + w, hi);
      if (snow) { for (let i = 0; i < 5; i++) { const q = (r() * 1.7 - 0.85), sx = x + q * w * 0.86, sy = by - (1 - Math.abs(q)) * h * 0.55 - 1 * s; blob(c, sx, sy, w * (0.15 + r() * 0.15), (2 + r() * 1.8) * s, q * -sun < 0.1 ? snow[0] : snow[1], q * 0.55); } }
    }
    if (snow) blob(c, x, y - H * 0.985, 3.4 * s, 5.5 * s, snow[0]);
  }

  /* Blades of grass along a line, darker at the root. */
  function grass(c, top, o) { const { x0 = -40, x1 = 1240, n = 1500, h = [8, 22], cols, drop = 26, lean = 0.1, seed = 5 } = o, r = dice(seed), rows = 6; for (let q = 0; q < rows; q++) for (let i = 0; i < n / rows; i++) { const x = x0 + r() * (x1 - x0), k = (q + r()) / rows, y = top(x) + k * drop, len = (h[0] + r() * (h[1] - h[0])) * (0.7 + k * 0.5), b = (r() - 0.5) * len * 0.8 + len * lean, w = 0.9 + r() * 1.5 + k; c.beginPath(); c.moveTo(x - w, y + 2); c.quadraticCurveTo(x + b * 0.2, y - len * 0.6, x + b, y - len); c.quadraticCurveTo(x + b * 0.4 + w, y - len * 0.5, x + w, y + 2); c.fillStyle = along(cols, r() * 0.8 + (1 - k) * 0.2); c.fill(); } }

  function flower(c, x, y, s, kind, col, r) {
    const lean = (r() - 0.5) * 9 * s, h = (20 + r() * 16) * s, X = x + lean, Y = y - h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * 0.5, X, Y); c.lineWidth = 1.7 * s; c.strokeStyle = '#2f7a3c'; c.stroke(); blob(c, x + lean * 0.3 + 4 * s, y - h * 0.4, 5 * s, 1.8 * s, '#3f9548', -0.6);
    if (kind === 'daisy') { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r(); blob(c, X + Math.cos(a) * 4.6 * s, Y + Math.sin(a) * 3.7 * s, 3.5 * s, 1.6 * s, i % 3 ? col : mix(col, '#8892c8', 0.18), a); } blob(c, X, Y, 2.7 * s, 2.3 * s, '#ffc52e'); blob(c, X - 0.7 * s, Y - 0.7 * s, 1.2 * s, 0.9 * s, '#ffe98a'); }
    else if (kind === 'poppy') { blob(c, X - 3 * s, Y, 5 * s, 4.6 * s, mix(col, '#5a1030', 0.25), -0.3); blob(c, X + 3 * s, Y, 5 * s, 4.6 * s, mix(col, '#5a1030', 0.12), 0.3); blob(c, X, Y + 1 * s, 5.4 * s, 4.2 * s, col); blob(c, X - 1.4 * s, Y - 0.6 * s, 2.6 * s, 1.5 * s, mix(col, '#ffffff', 0.35), -0.4); blob(c, X, Y - 1.4 * s, 1.7 * s, 1.2 * s, '#3a1a30'); }
    else { for (let i = 0; i < 9; i++) { const k = i / 9, w = (1 - k) * 3.6 * s + 1.1 * s; blob(c, X + (i % 2 ? w : -w) * 0.6, Y + 9 * s - k * 21 * s, w * 0.72, 2 * s, mix(col, '#ffffff', k * 0.4)); } }
  }
  const meadow = (c, top, n, cols, o = {}) => { const { s = [0.7, 1.3], seed = 21, x0 = -20, x1 = 1220, drop = 46 } = o, r = dice(seed), all = []; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), k = r(); all.push([x, top(x) + 6 + k * drop, s[0] + k * (s[1] - s[0]), r()]); } all.sort((a, b) => a[1] - b[1]).forEach(([x, y, z, q]) => { const col = cols[Math.floor(q * cols.length)]; flower(c, x, y, z, col[0], col[1], r); }); };

  /* A house seen a little from one side, so it has depth. */
  function house(c, x, y, s, o) {
    const { wall = '#fff1dc', roof = '#d8694f', lit = 0.6, side: d = 1, snow, tall = 1, timber, door = '#7b4b35', deep = 1 } = o, w = 34 * s, h = 36 * s * tall, z = 30 * s * d * deep, p = 24 * s, dark = mix(wall, '#3b3f78', 0.34), T = (a, b) => [x + a, y + b];
    blob(c, x + z * 0.4, y + 1, w * 1.2, 3.5 * s, 'rgba(15,25,55,.25)');
    const e = d > 0 ? w / 2 : -w / 2; poly(c, [T(e, 0), T(e + z, -3 * s), T(e + z, -h - 2 * s), T(e, -h)], dark);
    poly(c, [T(-w / 2, 0), T(w / 2, 0), T(w / 2, -h), T(0, -h - p), T(-w / 2, -h)], down(c, y - h - p, y, [mix(wall, '#ffffff', 0.35), wall]));
    if (timber) { for (const q of [-0.5, -0.17, 0.17, 0.5]) line(c, [T(w * q * 0.94, -1), T(w * q * 0.94, -h)], 1.7 * s, timber); line(c, [T(-w / 2, -h), T(w / 2, -h)], 2 * s, timber); line(c, [T(-w / 2, -h * 0.5), T(w / 2, -h * 0.5)], 1.6 * s, timber); }
    const rx = z, over = 4 * s; poly(c, [T(0, -h - p - 2 * s), T(rx * 1.04, -h - p - 4 * s), T(e + rx * 1.1, -h + 1 * s), T(e * 1.16, -h + 3 * s)], down(c, y - h - p, y - h, [roof, mix(roof, '#2b2050', 0.28)]));
    for (let i = 1; i < 5; i++) { const k = i / 5; line(c, [T(e * 1.16 * k, -h - p - 2 * s + (p + 5 * s) * k), T(rx * 1.04 + (e + rx * 1.1 - rx * 1.04) * k, -h - p - 4 * s + (p + 5 * s) * k)], 0.9 * s, fade('#2b1a3a', 0.22)); }
    line(c, [T(-w / 2 - over, -h + 3 * s), T(0, -h - p - 1.5 * s), T(w / 2 + over, -h + 3 * s)], 4 * s, mix(roof, '#ffffff', 0.12));
    if (snow) { poly(c, [T(0, -h - p - 5 * s), T(rx * 1.05, -h - p - 7 * s), T(e * 0.8 + rx * 1.08, -h - 5 * s), T(e * 0.95, -h - 3 * s)], snow); line(c, [T(-w / 2 - over, -h + 0.5 * s), T(0, -h - p - 5 * s), T(w / 2 + over, -h + 0.5 * s)], 5 * s, '#ffffff'); }
    const win = (a, b, q, k) => { const on = k < lit; if (on) shine(c, x + a, y + b, 17 * s, '#ffc861', 0.5); c.fillStyle = on ? '#ffd87a' : '#4a5f8c'; c.fillRect(x + a - q / 2, y + b - 4.5 * s, q, 9 * s); if (on) { c.fillStyle = '#fff3c4'; c.fillRect(x + a - q / 2, y + b - 4.5 * s, q, 4 * s); } line(c, [T(a, b - 4.5 * s), T(a, b + 4.5 * s)], 0.9 * s, mix(roof, '#2a2036', 0.4)); line(c, [T(a - q / 2, b), T(a + q / 2, b)], 0.9 * s, mix(roof, '#2a2036', 0.4)); c.fillStyle = mix(wall, '#ffffff', 0.5); c.fillRect(x + a - q / 2 - 1 * s, y + b + 4.5 * s, q + 2 * s, 1.6 * s); };
    const r = dice(Math.round(x * 3 + y * 5) + 1); for (let i = 0; i < 6; i++) r();
    for (let f = 0; f < Math.max(1, Math.round(tall * 1.3)); f++) { win(-w * 0.26, -h * (f ? 0.82 : 0.4) + (tall < 1.3 ? -6 * s : 0), 7.5 * s, r()); win(w * 0.26, -h * (f ? 0.82 : 0.4) + (tall < 1.3 ? -6 * s : 0), 7.5 * s, r()); win(e + z * 0.5, -h * (f ? 0.8 : 0.42) - 2 * s, 7 * s, r()); } win(0, -h - p * 0.3, 6 * s, r());
    c.fillStyle = door; c.beginPath(); c.roundRect(x - 4 * s, y - 15 * s, 8 * s, 15 * s, [4 * s, 4 * s, 0, 0]); c.fill();
    c.fillStyle = mix(roof, '#4a3040', 0.45); c.fillRect(x + rx * 0.55 - 3 * s, y - h - p - 11 * s, 7 * s, 13 * s); c.fillStyle = snow ? '#fff' : mix(roof, '#ffffff', 0.2); c.fillRect(x + rx * 0.55 - 4 * s, y - h - p - 12.5 * s, 9 * s, 3 * s);
  }

  function lighthouse(c, x, y, s, a, o = {}) {
    const H = 150 * s, w0 = 21 * s, w1 = 12.5 * s, at = (k) => w0 + (w1 - w0) * k; blob(c, x + 5 * s, y + 1, w0 * 1.5, 5 * s, 'rgba(10,15,40,.3)');
    const shape = (k0, k1, cols) => { const y0 = y - H * k0, y1 = y - H * k1; poly(c, [[x - at(k0), y0], [x + at(k0), y0], [x + at(k1), y1], [x - at(k1), y1]], side(c, x - w0, x + w0, cols)); };
    shape(0, 1, ['#ffffff', '#f4ecea', o.night ? '#8d86b0' : '#b7bcd4']); for (const k of [0.1, 0.42, 0.74]) shape(k, k + 0.17, [mix(a, '#ffffff', 0.22), a, mix(a, '#2a1b4a', 0.45)]);
    for (const k of [0.33, 0.64]) { c.fillStyle = '#3a3f6b'; c.beginPath(); c.roundRect(x - 3 * s, y - H * k - 5 * s, 6 * s, 9 * s, 3 * s); c.fill(); } c.fillStyle = '#4c3350'; c.beginPath(); c.roundRect(x - 5 * s, y - 17 * s, 10 * s, 17 * s, [5 * s, 5 * s, 0, 0]); c.fill();
    c.fillStyle = '#3a3557'; c.fillRect(x - 18 * s, y - H - 4 * s, 36 * s, 5 * s); for (let i = -3; i <= 3; i++) line(c, [[x + i * 5.4 * s, y - H - 4 * s], [x + i * 5.4 * s, y - H - 13 * s]], 1.1 * s, '#3a3557'); line(c, [[x - 17 * s, y - H - 13 * s], [x + 17 * s, y - H - 13 * s]], 1.4 * s, '#3a3557');
    shine(c, x, y - H - 15 * s, 60 * s, '#ffe08a', 0.75); c.fillStyle = '#ffeaa8'; c.fillRect(x - 9 * s, y - H - 26 * s, 18 * s, 22 * s); blob(c, x, y - H - 15 * s, 6 * s, 7 * s, '#ffffff'); for (const q of [-9, -3, 3, 9]) line(c, [[x + q * s, y - H - 26 * s], [x + q * s, y - H - 4 * s]], 1.1 * s, '#3a3557');
    c.beginPath(); c.moveTo(x - 13 * s, y - H - 26 * s); c.quadraticCurveTo(x - 9 * s, y - H - 41 * s, x, y - H - 43 * s); c.quadraticCurveTo(x + 9 * s, y - H - 41 * s, x + 13 * s, y - H - 26 * s); c.closePath(); c.fillStyle = side(c, x - 13 * s, x + 13 * s, [mix(a, '#ffffff', 0.25), mix(a, '#2a1b4a', 0.4)]); c.fill(); line(c, [[x, y - H - 43 * s], [x, y - H - 52 * s]], 1.6 * s, '#3a3557');
  }

  /* A sailing boat with its broken reflection underneath. */
  function boat(c, x, y, s, hull, sail, o = {}) {
    const draw = () => {
      poly(c, [[x + 1 * s, y - 14 * s], [x + 2 * s, y - 108 * s], [x - 2 * s, y - 108 * s], [x - 2 * s, y - 14 * s]], '#6b4a38');
      if (!o.furled) { const S = (pts, g) => { c.beginPath(); c.moveTo(...pts[0]); c.quadraticCurveTo(...pts[1], ...pts[2]); c.lineTo(...pts[3]); c.closePath(); c.fillStyle = g; c.fill(); };
        S([[x + 4 * s, y - 104 * s], [x + 54 * s, y - 62 * s], [x + 48 * s, y - 22 * s], [x + 4 * s, y - 20 * s]], side(c, x, x + 52 * s, [mix(sail, '#6a6ea8', 0.22), sail, mix(sail, '#ffffff', 0.6)])); S([[x - 4 * s, y - 92 * s], [x - 38 * s, y - 52 * s], [x - 40 * s, y - 20 * s], [x - 4 * s, y - 20 * s]], side(c, x - 40 * s, x, [mix(sail, '#ffffff', 0.4), mix(sail, '#6a6ea8', 0.3)])); for (const k of [0.35, 0.6, 0.82]) line(c, [[x + 4 * s, y - (104 - 84 * k) * s], [x + 46 * k ** 0.6 * s, y - (100 - 78 * k) * s]], 0.8 * s, fade('#4a4a80', 0.25)); }
      else { c.beginPath(); c.ellipse(x + 22 * s, y - 27 * s, 25 * s, 4 * s, -0.08, 0, TAU); c.fillStyle = mix(sail, '#77789f', 0.2); c.fill(); line(c, [[x, y - 106 * s], [x + 46 * s, y - 20 * s]], 0.8 * s, '#584b55'); line(c, [[x, y - 106 * s], [x - 44 * s, y - 20 * s]], 0.8 * s, '#584b55'); }
      c.beginPath(); c.moveTo(x - 50 * s, y - 20 * s); c.quadraticCurveTo(x, y - 9 * s, x + 54 * s, y - 23 * s); c.quadraticCurveTo(x + 46 * s, y + 3 * s, x + 30 * s, y + 5 * s); c.lineTo(x - 28 * s, y + 5 * s); c.quadraticCurveTo(x - 44 * s, y + 2 * s, x - 50 * s, y - 20 * s); c.closePath(); c.fillStyle = down(c, y - 20 * s, y + 5 * s, [mix(hull, '#ffffff', 0.25), hull, mix(hull, '#1c1840', 0.5)]); c.fill();
      c.beginPath(); c.moveTo(x - 49 * s, y - 17 * s); c.quadraticCurveTo(x, y - 6 * s, x + 53 * s, y - 20 * s); c.lineWidth = 2.6 * s; c.strokeStyle = '#fff3dc'; c.stroke();
      c.fillStyle = mix(hull, '#fff3dc', 0.75); c.beginPath(); c.roundRect(x - 26 * s, y - 27 * s, 20 * s, 14 * s, 3 * s); c.fill(); c.fillStyle = '#ffd87a'; c.fillRect(x - 22 * s, y - 24 * s, 5 * s, 5 * s); c.fillRect(x - 14 * s, y - 24 * s, 5 * s, 5 * s); poly(c, [[x, y - 108 * s], [x + 15 * s, y - 104 * s], [x, y - 99 * s]], hull);
    };
    c.save(); c.beginPath(); for (let i = 0; i < 16; i++) { const yy = y + 5 * s + i * i * 0.34 * s + i * 1.6 * s; c.rect(x - 70 * s + Math.sin(i * 2.1) * 5 * s, yy, 140 * s, (2.6 - i * 0.07) * s); } c.clip(); c.globalAlpha = 0.42; c.translate(0, y * 2 + 9 * s); c.scale(1, -1); draw(); c.restore(); draw(); blob(c, x, y + 6 * s, 48 * s, 1.6 * s, 'rgba(255,255,255,.4)');
  }

  function lamp(c, x, y, s, col = '#ffd98a') { c.fillStyle = side(c, x - 2 * s, x + 2.4 * s, ['#5a5570', '#2b2840']); c.fillRect(x - 1.9 * s, y - 74 * s, 3.8 * s, 74 * s); c.fillRect(x - 5 * s, y - 5 * s, 10 * s, 5 * s); shine(c, x, y - 82 * s, 66 * s, '#ffc861', 0.62); poly(c, [[x - 6 * s, y - 75 * s], [x + 6 * s, y - 75 * s], [x + 8 * s, y - 91 * s], [x - 8 * s, y - 91 * s]], col); blob(c, x, y - 82 * s, 4 * s, 5.5 * s, '#ffffff'); poly(c, [[x - 11 * s, y - 91 * s], [x + 11 * s, y - 91 * s], [x, y - 101 * s]], '#36324d'); }

  /* Layered rock with a lit side, cracks and a grassy lip. `pts` runs along the top. */
  function cliff(c, pts, floor, cols, o = {}) {
    const { seed = 9, sun = 1, turf } = o, r = dice(seed), x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1]));
    c.save(); poly(c, [...pts, [x1, floor], [x0, floor]], side(c, x0, x1, sun > 0 ? cols.slice().reverse() : cols)); c.clip();
    for (let y = y0; y < floor; y += 7 + r() * 9) { const wob = wander(Math.floor(y * 3) + 1, 60, 7, 2); c.beginPath(); for (let x = x0; x <= x1; x += 9) c.lineTo(x, y + wob(x)); c.lineWidth = 1 + r() * 4; c.strokeStyle = fade(r() < 0.5 ? cols[0] : cols[cols.length - 1], 0.16 + r() * 0.24); c.stroke(); }
    for (let i = 0; i < (x1 - x0) / 5; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (floor - y0), w = 6 + r() * 20, h = 14 + r() * 46; poly(c, [[x, y], [x + w * 0.6, y + h * 0.12], [x + w, y + h * 0.7], [x + w * 0.35, y + h], [x - w * 0.15, y + h * 0.55]], fade(r() < 0.5 ? cols[0] : cols[cols.length - 1], 0.1 + r() * 0.16)); }
    for (let i = 0; i < (x1 - x0) / 26; i++) { let x = x0 + r() * (x1 - x0), y = y0 + r() * (floor - y0) * 0.7; const crack = [[x, y]]; for (let k = 0; k < 5; k++) crack.push([x += (r() - 0.5) * 13, y += 8 + r() * 16]); line(c, crack, 1.2, fade(cols[0], 0.5)); }
    c.fillStyle = down(c, floor - 130, floor, [fade(cols[0], 0), fade(cols[0], 0.6)]); c.fillRect(x0, floor - 130, x1 - x0, 140); c.restore();
    if (turf) { const top = (x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0] || i === pts.length - 1) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return ay + ((by - ay) * (x - ax)) / (bx - ax || 1); } }; const [a, b] = turf; c.beginPath(); c.moveTo(a, top(a)); for (let x = a; x <= b; x += 5) c.lineTo(x, top(x) - 5); for (let x = b; x >= a; x -= 7) c.lineTo(x, top(x) + 7 + r() * 15); c.closePath(); c.fillStyle = down(c, y0 - 6, y0 + 40, ['#a6dc6a', '#4f9f47']); c.fill(); grass(c, (x) => top(x) - 4, { x0: a, x1: b, n: (b - a) * 1.5, h: [5, 13], drop: 12, cols: ['#3f8f43', '#68b74f', '#b5e277'], seed: seed + 4 }); }
  }

  /* A leafy or flowering branch that frames a corner of the picture. */
  function bough(c, pts, o) { const { leaves, n = 210, size = 8, spread = 44, seed = 33, bark = '#4c3428', w = 9 } = o, r = dice(seed), P = (k) => { const x = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; }; const twigs = []; for (let i = 0; i < 24; i++) line(c, [P(i / 24), P((i + 1) / 24)], w * (1 - i / 30), bark); for (let i = 0; i < 11; i++) { const k = 0.12 + (i / 11) * 0.88, [x, y] = P(k), a = 0.4 + r() * 1.1 + (i % 2 ? 0 : -1.2), l = spread * (0.6 + r() * 0.7), e = [x + Math.cos(a) * l * (pts[1][0] > pts[0][0] ? 1 : -1), y + Math.sin(a) * l]; line(c, [[x, y], [(x + e[0]) / 2 + 3, (y + e[1]) / 2 - 3], e], 2.2, bark); twigs.push([x, y, e[0], e[1]]); } for (let i = 0; i < n; i++) { const t = twigs[Math.floor(r() * twigs.length)], k = 0.25 + r() * 0.85, x = t[0] + (t[2] - t[0]) * k + (r() - 0.5) * size * 3.4, y = t[1] + (t[3] - t[1]) * k + (r() - 0.5) * size * 3.4; leaves(c, x, y, size * (0.65 + r() * 0.6), r, i / n); } }
  const blossom = (c, x, y, s, r, k) => { const col = along(['#c9628f', '#f08db4', '#ffb9d2', '#fff0f5'], 0.15 + k * 0.75 + r() * 0.12), a0 = r() * 3; for (let i = 0; i < 5; i++) { const a = a0 + (i / 5) * TAU; blob(c, x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.48, s * 0.36, col, a); } if (k > 0.45) blob(c, x, y, s * 0.18, s * 0.18, '#ffd66b'); };
  const rock = (c, x, y, w, h, cols, seed) => { const r = dice(seed), n = 9, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI; pts.push([x + Math.cos(a) * w * (0.86 + r() * 0.2), y + Math.sin(a) * h * (0.8 + r() * 0.3)]); } poly(c, pts, down(c, y - h, y, [cols[2], cols[1], cols[0]])); poly(c, [pts[2], pts[4], pts[5], [x - w * 0.1, y - h * 0.4]], fade(cols[2], 0.6)); poly(c, [pts[6], pts[8], pts[9], [x + w * 0.2, y - h * 0.2]], fade(cols[0], 0.5)); };

  /* A rolling sea wave: glassy body, bright crest, torn foam. */
  function wave(c, top, cols, o = {}) { const { seed = 5, foam = '#e6ecff' } = o, r = dice(seed); hill(c, top, cols, { seed, strokes: 420, depth: 170, light: '#aab6ff', dark: '#070a2c', x0: -90, x1: 1290 }); for (let x = -90; x < 1290; x += 3) { const y = top(x), up = (top(x - 14) + top(x + 14)) / 2 - y; if (up > 0.35) { const k = Math.min(1, up / 3); for (let i = 0; i < 3; i++) blob(c, x + (r() - 0.5) * 9, y + r() * 13 * k - 1.5, 2 + r() * 5 * k, 1.2 + r() * 2.8 * k, fade(foam, 0.3 + r() * 0.5)); if (r() < 0.3 * k) blob(c, x + r() * 14, y - r() * 17 * k, 1.1 + r() * 1.3, 1.1 + r() * 1.3, fade('#ffffff', 0.55)); } else if (r() < 0.4) blob(c, x, y + 5 + r() * 40, 5 + r() * 18, 0.7 + r() * 1.1, fade(foam, 0.13 + r() * 0.15), 0.05); } }

  /* ---- The places ---- */

  const GREENS = ['#14503f', '#23784a', '#4aa552', '#93d060', '#e2f08a'], SPRUCE = ['#123a4a', '#1f5a5e', '#3e8a7c', '#86c2a4'];
  const T = {}; // the lines of the ground, shared by the sheets that stand on them
  T.dawnFar = ((w) => (x) => 500 + w(x) + Math.sin(x / 210) * 15)(wander(31, 260, 22)); T.dawnMid = (x) => 590 - 78 * Math.exp(-(((x - 60) / 250) ** 2)) - 88 * Math.exp(-(((x - 1130) / 270) ** 2)) + 26 * Math.exp(-(((x - 600) / 210) ** 2)) + Math.sin(x / 47) * 2; T.dawnNear = (x) => 654 - 34 * Math.exp(-(((x - 60) / 230) ** 2)) - 30 * Math.exp(-(((x - 1160) / 220) ** 2)) + Math.sin(x / 90) * 5;
  T.frostMid = (x) => 602 - 74 * Math.exp(-(((x - 40) / 260) ** 2)) - 82 * Math.exp(-(((x - 1140) / 280) ** 2)) + Math.sin(x / 60) * 3; T.frostNear = (x) => 660 - 26 * Math.exp(-(((x - 120) / 200) ** 2)) - 34 * Math.exp(-(((x - 1080) / 240) ** 2)) + Math.sin(x / 70) * 6;
  T.cliffNear = (x) => 672 - 52 * Math.exp(-(((x - 10) / 230) ** 2)) - 52 * Math.exp(-(((x - 1190) / 240) ** 2)) + Math.sin(x / 80) * 4;
  T.nightMid = (x) => 612 - 66 * Math.exp(-(((x - 50) / 240) ** 2)) - 70 * Math.exp(-(((x - 1140) / 270) ** 2)) + Math.sin(x / 55) * 3; T.nightNear = (x) => 662 - 24 * Math.exp(-(((x - 80) / 220) ** 2)) - 28 * Math.exp(-(((x - 1120) / 220) ** 2)) + Math.sin(x / 75) * 5;
  const swell = (a, l, ph, h, l2 = 0.37) => (x) => { const q = Math.sin(x / l + ph); return h - a * (1 - Math.sqrt(1 - q * q * 0.96)) * 1.3 - a * 0.25 * Math.sin((x / l) * l2 + ph * 2); };

  const fields = (c) => { const r = dice(77), pal = ['#9ccf7a', '#c9dc7c', '#7fbf83', '#e8d98a', '#8ac795']; c.save(); edge(c, T.dawnFar); c.clip(); for (let i = 0; i < 26; i++) { const x = -40 + i * 50 + r() * 20, y = T.dawnFar(x) + 5 + r() * 42, w = 40 + r() * 46, h = 6 + r() * 9; poly(c, [[x, y], [x + w, y - 3], [x + w + 14, y + h], [x + 8, y + h + 3]], fade(pal[Math.floor(r() * 5)], 0.75)); for (let k = 0; k < 4; k++) line(c, [[x + 4 + k * 2, y + (h * k) / 4], [x + w + k * 3, y - 3 + (h * k) / 4]], 0.7, 'rgba(60,110,70,.25)'); } c.restore(); for (let i = 0; i < 90; i++) { const x = -30 + r() * 1260, y = T.dawnFar(x) + r() * 40, s = 4 + r() * 5; blob(c, x + 2, y, s * 1.1, s * 0.3, 'rgba(30,60,80,.2)'); blob(c, x, y - s * 0.8, s * 0.8, s, '#4f9a78'); blob(c, x - s * 0.25, y - s * 1.1, s * 0.5, s * 0.6, '#9bcf8a'); } };

  /* `look` is the part of the picture that a narrow phone screen shows. */
  const SCENES = {
    dawn: {
      sky: ['#4a78dc', '#92a9f0', '#ffc3b4', '#ffe7ad'], grey: ['#5f719f', '#8a93b8', '#c0b4c0', '#d6c8c0'], glow: '#ffe9a6',
      water: { top: 548, end: 640, deep: '#3f7fb4', mix: 0.24, chop: 0.4, glint: 0.9 }, mist: { y: 545, h: 70, col: '#fff0dc', a: 0.42 },
      back: [
        { depth: 0.4, top: 190, paint(c) { peaks(c, [[120, 330, 210], [430, 270, 260], [760, 250, 250], [1070, 310, 240]], { light: ['#c6c2ee', '#c9d4ee'], dark: ['#8a93d6', '#aebde4'], snow: '#fff6f0', snowShade: '#b8b9e8', base: 540, line: 0.3, seed: 11, haze: ['#f7dcd6', 0.85, 190] }); peaks(c, [[-10, 400, 190], [270, 390, 170], [590, 380, 190], [930, 372, 200], [1210, 398, 180]], { light: ['#9db9d8', '#b4d0cf'], dark: ['#6f8fc4', '#93b3c8'], base: 545, seed: 19, haze: ['#ffe6cf', 0.7, 110] }); } },
        { depth: 0.8, top: 440, paint(c) { hill(c, T.dawnFar, ['#a5d38f', '#7dbb8c', '#5a9f8a'], { seed: 3, depth: 70, rim: 'rgba(255,246,190,.75)', light: '#fff6b8', dark: '#2f7a78' }); fields(c); house(c, 470, 524, 0.4, { wall: '#fff4e0', roof: '#dd7a5e' }); house(c, 505, 528, 0.34, { wall: '#ffe9c9', roof: '#c9604f', side: -1 }); house(c, 720, 522, 0.4, { wall: '#fff4e0', roof: '#cf6b58' }); } },
      ],
      front: [
        { depth: 1.4, top: 440, paint(c) { hill(c, T.dawnMid, ['#a8da6b', '#64b75a', '#2f8a55'], { seed: 13, depth: 110, strokes: 420, rim: 'rgba(255,250,180,.9)', light: '#f6ffa8', dark: '#0f5a4a' }); const path = (k) => [1010 - 90 * k + Math.sin(k * 5) * 26, T.dawnMid(1010) + 3 + k * 90]; for (let i = 0; i < 40; i++) { const k = i / 40, [x, y] = path(k); blob(c, x, y, 7 + k * 20, 2 + k * 5, along(['#f3dcae', '#dcb983'], k)); } house(c, 992, T.dawnMid(992) + 4, 1.35, { wall: '#fff4e2', roof: '#e0684e', lit: 0.8, timber: '#9a6248' }); c.save(); const wx = 1112, wy = T.dawnMid(1112) + 4; poly(c, [[wx - 25, wy], [wx + 25, wy], [wx + 15, wy - 92], [wx - 15, wy - 92]], side(c, wx - 25, wx + 25, ['#fffaf0', '#f0dcc6', '#b9a2ae'])); for (let i = 1; i < 6; i++) line(c, [[wx - 24 + i * 1.6, wy - i * 15], [wx + 24 - i * 1.6, wy - i * 15]], 0.8, 'rgba(110,80,90,.25)'); poly(c, [[wx - 19, wy - 90], [wx + 19, wy - 90], [wx, wy - 118]], side(c, wx - 19, wx + 19, ['#ee8468', '#a8455a'])); c.fillStyle = '#7b4b35'; c.beginPath(); c.roundRect(wx - 6, wy - 20, 12, 20, [6, 6, 0, 0]); c.fill(); for (const h of [44, 68]) { shine(c, wx, wy - h, 15, '#ffc861', 0.5); c.fillStyle = '#ffd87a'; c.fillRect(wx - 4, wy - h - 5, 8, 10); } c.restore(); const r = dice(4); for (let i = 0; i < 15; i++) { const x = 860 + i * 17, y = T.dawnMid(x) + 26 + i * 0.6; line(c, [[x, y], [x + 0.5, y - 13]], 2.6, i % 2 ? '#c99a72' : '#e4bb8e'); if (i < 14) for (const h of [5, 10]) line(c, [[x, y - h], [x + 17, y - h + 0.6 + r()]], 1.8, '#dcb083'); } } },
        { depth: 1.5, top: 330, sway: 1.5, base: 560, paint(c) { for (const [x, s] of [[24, 1.35], [214, 0.9], [120, 1.15], [1190, 1.3], [886, 0.72], [300, 0.6]]) tree(c, x, T.dawnMid(x) + 8, s, x === 214 || x === 886 ? ['#a4446e', '#dd7299', '#ffa9c4', '#ffd9e4', '#fff6f8'] : GREENS); } },
        { depth: 2.4, top: 560, sway: 2.2, base: 690, paint(c) { hill(c, T.dawnNear, ['#7cc850', '#3f9f4e', '#1d6b48'], { seed: 23, depth: 80, strokes: 300, light: '#e8ff90', dark: '#0b4a40' }); grass(c, T.dawnNear, { n: 2600, h: [12, 30], drop: 60, cols: ['#1f7a48', '#46a94c', '#8fd457', '#dff07a'], seed: 9 }); meadow(c, T.dawnNear, 150, [['daisy', '#ffffff'], ['daisy', '#ffe1ee'], ['poppy', '#ff5d62'], ['poppy', '#ff9a3d'], ['spike', '#9a6cf0'], ['spike', '#5f8df5']], { s: [0.8, 1.7], drop: 60 }); } },
        { depth: 3.4, top: -20, pin: 1, paint(c) { bough(c, [[1230, 20], [1120, 44], [1010, 38], [905, 66]], { leaves: blossom, n: 330, size: 9, spread: 46 }); }, sway: 1.6, base: -260 },
      ],
    },
    harbour: {
      sky: ['#24527f', '#4f8db2', '#a3cdd2', '#ffe2bd'], grey: ['#44587a', '#6c8399', '#9fafb9', '#c4c2bd'], glow: '#fff0cf',
      water: { top: 520, end: 710, deep: '#17506e', mix: 0.34, chop: 0.42, glint: 0.7 }, mist: { y: 515, h: 66, col: '#dcecf0', a: 0.42 },
      back: [
        { depth: 0.4, top: 330, paint(c) { peaks(c, [[180, 400, 260], [560, 440, 230], [860, 410, 240], [1150, 380, 260]], { light: ['#8fb4c8', '#a9cbd2'], dark: ['#5f8ba8', '#86b0c0'], base: 530, seed: 5, haze: ['#cfe4e2', 0.75, 120] }); } },
        { depth: 0.8, top: 240, paint(c) {
          const L = (x) => 508 - 118 * Math.exp(-(((x + 20) / 190) ** 2)), Rr = (x) => 508 - 92 * Math.exp(-(((x - 1190) / 170) ** 2)) - 26 * Math.exp(-(((x - 1010) / 60) ** 2));
          hill(c, L, ['#7fae83', '#4c8576', '#2f6270'], { x1: 372, floor: 512, depth: 90, seed: 8 }); hill(c, Rr, ['#7fae83', '#4c8576', '#2f6270'], { x0: 866, floor: 512, depth: 90, seed: 9 });
          const wall = ['#ffd9b0', '#fff1dc', '#ffb9a0', '#b9dbe6', '#f7e39c', '#e9c3dc', '#cfe6c4'], roof = ['#c9584a', '#a8475a', '#4f6f9e', '#d9784e', '#6b5a8c'], r = dice(42);
          for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) { const x = -10 + i * 41 + (row % 2) * 19 + r() * 7, y = 508 - (3 - row) * 31 + r() * 4; if (y < L(x) - 2 || x > 340) continue; house(c, x, y, 0.82 + row * 0.07, { wall: wall[Math.floor(r() * 7)], roof: roof[Math.floor(r() * 5)], lit: 0.62, side: 1, tall: 1 + Math.floor(r() * 2) * 0.55, deep: 0.6 }); }
          for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) { const x = 1215 - i * 42 - (row % 2) * 20 - r() * 7, y = 508 - (2 - row) * 31 + r() * 4; if (y < Rr(x) - 2 || x < 880 || Math.abs(x - 1010) < 26) continue; house(c, x, y, 0.82 + row * 0.07, { wall: wall[Math.floor(r() * 7)], roof: roof[Math.floor(r() * 5)], lit: 0.62, side: -1, tall: 1 + Math.floor(r() * 2) * 0.55, deep: 0.6 }); }
          c.fillStyle = down(c, 506, 526, ['#a8a3a8', '#5f6478']); c.fillRect(-60, 506, 440, 18); c.fillRect(860, 506, 400, 18); for (let x = -50; x < 1250; x += 22) if (x < 372 || x > 862) line(c, [[x, 508], [x, 523]], 1, 'rgba(50,50,80,.35)'); lighthouse(c, 1010, 488, 1.12, '#e2574c');
        } },
      ],
      front: [
        { depth: 1.3, top: 420, bob: 2.2, paint(c) { boat(c, 430, 556, 0.62, '#7a4c8c', '#ffffff'); boat(c, 770, 562, 0.7, '#3f8a7c', '#ffe7bd', { furled: true }); boat(c, 236, 584, 1.12, '#cf4f41', '#fff4e0'); boat(c, 966, 594, 1.24, '#2f5f96', '#ffdf9e'); } },
        { depth: 1.7, top: 560, bob: 3.2, paint(c) { boat(c, 84, 640, 0.95, '#e0a03a', '#fff', { furled: true }); boat(c, 600, 650, 0.8, '#d65a6a', '#fff', { furled: true }); for (const [x, y, col] of [[330, 646, '#ff6f5a'], [820, 640, '#ffd04a'], [705, 612, '#ff6f5a']]) { blob(c, x, y + 8, 14, 2.5, 'rgba(255,255,255,.35)'); poly(c, [[x - 9, y + 7], [x + 9, y + 7], [x + 4, y - 14], [x - 4, y - 14]], side(c, x - 9, x + 9, [mix(col, '#ffffff', 0.35), col, mix(col, '#30204a', 0.4)])); c.fillStyle = '#fff'; c.fillRect(x - 7, y - 4, 14, 4); blob(c, x, y - 17, 3, 3.4, '#fff2b0'); } } },
        { depth: 2.4, top: 520, paint(c) {
          const r = dice(12), dock = (x0, x1, y) => { for (let x = x0 + 16; x < x1; x += 74) { c.fillStyle = side(c, x - 9, x + 9, ['#8a6a56', '#5a4038', '#33242a']); c.fillRect(x - 9, y - 4, 18, 90); blob(c, x, y + 66, 17, 3, 'rgba(255,255,255,.25)'); } for (let x = x0; x < x1; x += 15) { const k = r(); poly(c, [[x, y - 8], [x + 14, y - 8], [x + 14.5, y + 12], [x - 0.5, y + 12]], along(['#8f6a50', '#b48a68', '#caa27c'], k)); line(c, [[x + 3, y - 5], [x + 4, y + 9]], 0.8, 'rgba(70,40,30,.35)'); blob(c, x + 7, y - 5, 5, 1, 'rgba(255,255,255,.18)'); } c.fillStyle = down(c, y + 12, y + 24, ['#6d4a3a', '#3f2b2c']); c.fillRect(x0, y + 12, x1 - x0, 11); };
          dock(-60, 330, 662); dock(890, 1260, 660);
          const barrel = (x, y, s) => { c.fillStyle = side(c, x - 12 * s, x + 12 * s, ['#c98e5c', '#9a6240', '#54342c']); c.beginPath(); c.ellipse(x, y - 16 * s, 13 * s, 17 * s, 0, 0, TAU); c.fill(); for (const h of [6, 16, 26]) line(c, [[x - 12.4 * s, y - h * s], [x + 12.4 * s, y - h * s]], 2 * s, '#4c4a5e'); blob(c, x, y - 31 * s, 8.4 * s, 2.6 * s, '#5f3f34'); }, crate = (x, y, s) => { c.fillStyle = side(c, x - 15 * s, x + 15 * s, ['#d6a673', '#a87a50']); c.fillRect(x - 15 * s, y - 28 * s, 30 * s, 28 * s); c.lineWidth = 2.6 * s; c.strokeStyle = '#7a5238'; c.strokeRect(x - 14 * s, y - 27 * s, 28 * s, 26 * s); line(c, [[x - 13 * s, y - 2 * s], [x + 13 * s, y - 26 * s]], 2.6 * s, '#8a6040'); };
          barrel(38, 658, 1.2); barrel(68, 660, 1.05); crate(118, 658, 1.15); crate(112, 626, 0.8); crate(1120, 656, 1.25); barrel(1164, 658, 1.2); barrel(1196, 658, 1.3); lamp(c, 188, 656, 1.3); lamp(c, 1036, 654, 1.35); lamp(c, -4, 656, 1.3); lamp(c, 1226, 652, 1.35);
          const bulbs = (x0, y0, x1, y1) => { const P = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + 26 * 4 * k * (1 - k)]; for (let i = 0; i < 20; i++) line(c, [P(i / 20), P((i + 1) / 20)], 1.1, '#2b2840'); for (let i = 1; i < 9; i++) { const [x, y] = P(i / 9), col = ['#ffcf5a', '#ff8f7a', '#8fe0ff', '#b9f09a'][i % 4]; shine(c, x, y + 5, 17, col, 0.55); blob(c, x, y + 5, 3.2, 4.2, mix(col, '#ffffff', 0.45)); } }; bulbs(-4, 538, 188, 538); bulbs(1036, 532, 1226, 530);
          for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(266, 654 - i * 3, 17 - i, 5, 0, 0, TAU); c.lineWidth = 3.4; c.strokeStyle = i % 2 ? '#e8cf9e' : '#c9a873'; c.stroke(); } c.beginPath(); c.arc(960, 640, 13, 0, TAU); c.lineWidth = 7; c.strokeStyle = '#ff6a55'; c.stroke(); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(960, 640, 13, i * 1.571, i * 1.571 + 0.5); c.strokeStyle = '#fff'; c.stroke(); }
        } },
      ],
    },
    frost: {
      sky: ['#2f66c4', '#78aef0', '#c3def9', '#ffe6ea'], grey: ['#5a6d92', '#8ba0bd', '#b7c4d3', '#d0d4dc'], glow: '#ffffff',
      water: { top: 548, end: 650, deep: '#8fc4ea', mix: 0.3, chop: 0.1, glint: 0.8, ice: 1 }, mist: { y: 552, h: 78, col: '#ffffff', a: 0.6 },
      back: [
        { depth: 0.4, top: 130, paint(c) { peaks(c, [[60, 250, 230], [330, 170, 250], [640, 150, 270], [930, 190, 240], [1180, 230, 230]], { light: ['#a6bfe9', '#c6dcf5'], dark: ['#5d7fc4', '#8fb0e0'], snow: '#ffffff', snowShade: '#a9c4ee', base: 545, line: 0.62, seed: 21, haze: ['#e4f0fc', 0.8, 220] }); } },
        { depth: 0.8, top: 330, paint(c) { peaks(c, [[180, 372, 190], [470, 400, 170], [800, 385, 190], [1060, 366, 190]], { light: ['#9cb8e0', '#d2e4f6'], dark: ['#567ab8', '#9dbde4'], snow: '#ffffff', snowShade: '#bcd3f3', base: 552, line: 0.5, seed: 29, haze: ['#eef6ff', 0.75, 90] }); const r = dice(8), t = (x) => 540 + Math.sin(x / 90) * 6; for (let i = 0; i < 150; i++) { const x = -30 + r() * 1260; fir(c, x, t(x) + r() * 12, 0.2 + r() * 0.17, ['#3d6d90', '#5b93aa', '#93c2cc'], { snow: ['#f4faff', '#c3d9f2'] }); } } },
      ],
      front: [
        { depth: 1.4, top: 430, paint(c) { hill(c, T.frostMid, ['#ffffff', '#d6e7fa', '#a4c3ea'], { seed: 14, depth: 110, strokes: 360, light: '#ffffff', dark: '#5f8fd0', rim: 'rgba(255,255,255,.95)' }); house(c, 196, T.frostMid(196) + 5, 1.55, { wall: '#c98b5e', roof: '#8a4f48', lit: 1, snow: '#f3f9ff', timber: '#7a4a36' }); house(c, 1010, T.frostMid(1010) + 6, 1.2, { wall: '#d59a6a', roof: '#6f4a5a', lit: 1, snow: '#f3f9ff', side: -1, timber: '#7a4a36' }); const r = dice(3); for (let i = 0; i < 26; i++) { const k = i / 26; blob(c, 214 + k * 130 + Math.sin(k * 6) * 14, T.frostMid(200) + 12 + k * 62, 3.4 + k * 3, 1.6 + k * 1.2, 'rgba(110,150,210,.42)', 0.2 + r() * 0.2); } } },
        { depth: 1.6, top: 310, sway: 0.7, base: 580, paint(c) { for (const [x, s] of [[-14, 1.6], [306, 0.72], [60, 1.25], [118, 0.95], [262, 1.0], [906, 0.8], [1080, 1.15], [1196, 1.7], [1140, 1.35], [944, 1.05]]) fir(c, x, T.frostMid(x) + 8, s, SPRUCE, { snow: ['#ffffff', '#bfd6f4'] }); } },
        { depth: 2.4, top: 560, paint(c) { hill(c, T.frostNear, ['#ffffff', '#e4f0fd', '#b3cff0'], { seed: 26, depth: 80, strokes: 260, light: '#ffffff', dark: '#6a9ad8', rim: '#ffffff' }); const r = dice(6); for (let i = 0; i < 130; i++) { const x = -20 + r() * 1240, y = T.frostNear(x) + 6 + r() * 60, s = 0.8 + r() * 1.7; blob(c, x, y, s, s, fade(['#ffffff', '#d2f0ff', '#ffe3f4'][i % 3], 0.95)); }
          const X = 1090, Y = T.frostNear(1090) + 16, ball = (y, q) => { blob(c, X, y, q, q * 0.95, '#c5d9f3'); blob(c, X - q * 0.1, y - q * 0.08, q * 0.88, q * 0.84, '#eef6ff'); blob(c, X - q * 0.3, y - q * 0.32, q * 0.42, q * 0.36, '#ffffff'); }; blob(c, X + 8, Y + 21, 34, 5, 'rgba(90,130,200,.3)'); line(c, [[X - 16, Y - 22], [X - 40, Y - 38]], 2.6, '#6b4636'); line(c, [[X + 16, Y - 22], [X + 40, Y - 42]], 2.6, '#6b4636'); ball(Y, 25); ball(Y - 32, 18); ball(Y - 57, 13.5); line(c, [[X - 12, Y - 45], [X, Y - 42], [X + 12, Y - 45]], 6, '#e2504e'); line(c, [[X + 8, Y - 44], [X + 13, Y - 26]], 6, '#c93f48'); blob(c, X - 5, Y - 60, 1.8, 2.2, '#2b2a45'); blob(c, X + 5, Y - 60, 1.8, 2.2, '#2b2a45'); poly(c, [[X, Y - 57], [X - 14, Y - 53], [X, Y - 53]], '#ff9440'); c.fillStyle = '#3a3a5c'; c.fillRect(X - 14, Y - 71, 28, 4); c.fillRect(X - 9, Y - 87, 18, 17); c.fillStyle = '#e2504e'; c.fillRect(X - 9, Y - 75, 18, 4); for (const h of [8, -2, 30]) blob(c, X, Y - h, 1.8, 1.8, '#3a3a5c');
          for (const [x, s] of [[70, 1], [150, 0.7], [1190, 0.9]]) { rock(c, x, T.frostNear(x) + 26, 36 * s, 26 * s, ['#3f5f98', '#6d8fc6', '#a9c6ee'], x); blob(c, x - 2, T.frostNear(x) + 26 - 23 * s, 27 * s, 8 * s, '#ffffff'); } } },
        { depth: 3.4, top: -30, pin: -1, sway: 0.8, base: -260, paint(c) { bough(c, [[-40, 6], [70, 40], [180, 34], [276, 62]], { leaves: (g, x, y, s, r, k) => { for (let i = 0; i < 5; i++) line(g, [[x, y], [x + (i - 2) * s * 0.55, y + s * (1.3 - Math.abs(i - 2) * 0.2)]], 1.5, along(['#1f5a5e', '#3e8a7c', '#7fb9a2'], r())); if (k > 0.5) blob(g, x, y - 1, s * 1.05, s * 0.45, k > 0.75 ? '#ffffff' : '#d8e8fb', (r() - 0.5) * 0.7); }, n: 300, size: 11, spread: 40, seed: 17 }); } },
      ],
    },
    cliffs: {
      sky: ['#0f6fdc', '#43acf5', '#a8e2fb', '#fff0c4'], grey: ['#4c7099', '#7d9db9', '#adc0cc', '#cfcdc4'], glow: '#fff4c4',
      water: { top: 512, end: 710, deep: '#0f8fb8', mix: 0.44, chop: 0.75, glint: 1.3 }, mist: { y: 505, h: 50, col: '#ffffff', a: 0.35 },
      back: [
        { depth: 0.4, top: 400, paint(c) { peaks(c, [[330, 440, 170], [600, 420, 190], [860, 446, 170]], { light: ['#a9cfe6', '#bfe2ec'], dark: ['#76a9d4', '#9ccbe2'], base: 516, seed: 15, haze: ['#dcf3f6', 0.6, 60] }); } },
        { depth: 0.7, top: 330, paint(c) { const R = ['#8a4a3c', '#c07a50', '#eab279', '#ffd9a0']; cliff(c, [[392, 440], [420, 426], [470, 420], [506, 432], [520, 460]], 517, R, { seed: 4, turf: [394, 508] }); cliff(c, [[690, 404], [722, 392], [772, 396], [800, 414], [812, 440]], 517, R, { seed: 6, turf: [692, 802] }); c.save(); c.globalCompositeOperation = 'destination-out'; blob(c, 746, 512, 22, 58, '#000'); c.restore(); cliff(c, [[590, 466], [606, 452], [630, 456], [640, 476]], 517, R, { seed: 8 }); tree(c, 446, 424, 0.42, GREENS, { sun: 1, dabs: 40 }); tree(c, 770, 398, 0.38, GREENS, { sun: 1, dabs: 40 }); house(c, 724, 397, 0.4, { wall: '#ffffff', roof: '#3f7fd0' }); for (const [a, b] of [[386, 526], [684, 818], [584, 646]]) for (let x = a; x < b; x += 6) blob(c, x, 516 + Math.sin(x) * 1.4, 6, 1.8, 'rgba(255,255,255,.7)'); } },
      ],
      front: [
        { depth: 1.3, top: 330, paint(c) { const R = ['#7c4038', '#b86c48', '#e6a468', '#ffd595'];
          cliff(c, [[-60, 452], [60, 436], [170, 446], [246, 462], [262, 500], [252, 548], [286, 590], [300, 640], [330, 700]], 760, R, { seed: 10, turf: [-60, 252] }); cliff(c, [[880, 700], [906, 640], [900, 580], [932, 528], [928, 470], [948, 428], [1040, 408], [1140, 398], [1260, 404]], 760, R, { seed: 12, turf: [936, 1260] });
          for (const [x, y, s, d, t] of [[1000, 420, 0.92, -1, 1], [1060, 412, 1.15, -1, 1.5], [1118, 404, 1.0, -1, 1], [1176, 406, 1.25, -1, 1.5]]) house(c, x, y, s, { wall: '#ffffff', roof: '#3f83d8', lit: 0.25, side: d, tall: t, door: '#2f6fc4' }); c.fillStyle = side(c, 1070, 1106, ['#8fc2ff', '#2f6fd0']); c.beginPath(); c.arc(1062, 412 - 66, 14, Math.PI, 0); c.fill(); line(c, [[1062, 332], [1062, 322]], 2, '#ffd04a');
          for (const [x, y] of [[150, 452], [168, 454]]) { line(c, [[x, y], [x, y - 34]], 3, '#8a5a40'); } c.fillStyle = '#b47a52'; c.fillRect(138, 412, 46, 13); line(c, [[140, 418], [182, 418]], 1, '#7a4c36'); for (let i = 0; i < 9; i++) line(c, [[196 + i * 6, 458 + i * 0.7], [196 + i * 6, 446 + i * 0.7]], 2, '#e8cfa0'); line(c, [[194, 450], [246, 456]], 1.6, '#e8cfa0');
          const fall = (x, y0, y1, w) => { const r = dice(x); c.fillStyle = down(c, y0, y1, ['rgba(235,250,255,.95)', 'rgba(170,225,250,.85)', 'rgba(255,255,255,.95)']); c.beginPath(); c.moveTo(x - w * 0.4, y0); c.quadraticCurveTo(x - w * 0.5, y0 + 30, x - w * 0.6, y1); c.lineTo(x + w * 0.6, y1); c.quadraticCurveTo(x + w * 0.5, y0 + 30, x + w * 0.4, y0); c.fill(); for (let i = 0; i < 26; i++) { const q = x + (r() - 0.5) * w * 0.9, a = y0 + r() * (y1 - y0) * 0.8; line(c, [[q, a], [q + (r() - 0.5) * 2, a + 14 + r() * 40]], 1 + r() * 1.6, fade(r() < 0.6 ? '#ffffff' : '#6fbfe6', 0.55)); } for (let i = 0; i < 34; i++) blob(c, x + (r() - 0.5) * w * 2.3, y1 + (r() - 0.6) * 15, 3 + r() * 8, 2.4 + r() * 5, `rgba(255,255,255,${0.35 + r() * 0.4})`); }; fall(212, 460, 668, 22); fall(962, 432, 664, 17);
          for (let x = 240; x < 344; x += 5) blob(c, x, 688 + Math.sin(x) * 3, 8, 3, 'rgba(255,255,255,.6)'); } },
        { depth: 1.5, top: 300, sway: 1.8, base: 440, paint(c) { tree(c, 78, 444, 1.15, GREENS, { sun: 1 }); tree(c, 14, 448, 0.86, GREENS, { sun: 1 }); tree(c, 1216, 408, 0.9, GREENS, { sun: 1 }); tree(c, 962, 428, 0.45, ['#b8417e', '#e868a4', '#ff9cc6', '#ffd3e6'], { sun: 1, dabs: 60 }); } },
        { depth: 2.4, top: 560, sway: 3, base: 700, paint(c) { hill(c, T.cliffNear, ['#93d455', '#4faa4c', '#1f7a4a'], { seed: 31, depth: 80, strokes: 260, light: '#f2ff9a', dark: '#0b4a40' }); grass(c, T.cliffNear, { n: 2500, h: [12, 34], drop: 60, lean: 0.55, cols: ['#268048', '#55b04c', '#a2dc5c', '#ecf58a'], seed: 12 }); meadow(c, T.cliffNear, 110, [['daisy', '#ffffff'], ['daisy', '#fff3b0'], ['poppy', '#ff6a8a'], ['spike', '#ff8fd0'], ['spike', '#7a8cff']], { s: [0.8, 1.7], drop: 60, seed: 44 }); } },
      ],
    },
    storm: {
      sky: ['#171a52', '#3d3690', '#7d4fae', '#ff8fa0'], grey: ['#2c3154', '#474b74', '#6d6a90', '#9a889c'], glow: '#ffb0c0',
      water: { top: 512, end: 640, deep: '#1d2466', mix: 0.42, chop: 1.9, glint: 0.8 }, mist: { y: 520, h: 80, col: '#b9b4ee', a: 0.36 },
      back: [
        { depth: 0.4, top: 380, paint(c) { peaks(c, [[230, 430, 200], [560, 452, 190], [820, 440, 170]], { light: ['#6f5fae', '#8f74b8'], dark: ['#42408c', '#6a5ca6'], base: 516, seed: 37, haze: ['#c07fb0', 0.5, 70] }); } },
      ],
      front: [
        { depth: 0.9, top: 480, slide: 14, bob: 3, paint(c) { wave(c, swell(17, 46, 0.4, 560), ['#5d62c4', '#3b3f9a', '#242869'], { seed: 6 }); } },
        { depth: 1.2, top: 185, paint(c) { const R = ['#17163e', '#2f2c68', '#5a4f96', '#9a7fc0']; cliff(c, [[850, 720], [874, 640], [900, 600], [908, 556], [946, 524], [958, 486], [1010, 470], [1080, 474], [1120, 452], [1190, 440], [1260, 446]], 760, R, { seed: 14, sun: -1 }); hill(c, (x) => (x < 1100 ? 472 : 446) + Math.sin(x / 13) * 2.5 + (x < 970 ? (970 - x) * 0.5 : 0) + (x > 1070 && x < 1130 ? (1130 - x) * 0.4 - 6 : 0), ['#6f8f9e', '#3f5878'], { x0: 958, x1: 1260, floor: 486, depth: 20, strokes: 40 }); lighthouse(c, 1036, 474, 1.32, '#d8466a', { night: true }); house(c, 1112, 460, 1.1, { wall: '#d8cbe6', roof: '#7a3f68', lit: 1 }); house(c, 1184, 448, 0.9, { wall: '#c5bfe0', roof: '#5a4a86', lit: 1, side: -1 });
          cliff(c, [[-60, 520], [-10, 478], [40, 486], [74, 440], [112, 452], [138, 500], [186, 520], [204, 566], [250, 600], [290, 660], [310, 720]], 760, R, { seed: 18, sun: 1 }); cliff(c, [[330, 640], [350, 602], [378, 590], [404, 612], [424, 650]], 760, R, { seed: 20, sun: 1 }); line(c, [[82, 446], [76, 404], [90, 368]], 6, '#241f4a'); for (const [a, b, w] of [[[79, 420], [44, 384], 3.4], [[80, 398], [122, 372], 3], [[88, 372], [70, 338], 2.6], [[90, 368], [126, 344], 2.4], [[56, 396], [30, 390], 2], [[108, 380], [130, 392], 2]]) line(c, [a, b], w, '#241f4a'); } },
        { depth: 1.6, top: 540, slide: -22, bob: 5, paint(c) { wave(c, swell(27, 66, 1.7, 618), ['#6a70d6', '#3d42a4', '#1f2360'], { seed: 16 }); } },
        { depth: 2.4, top: 590, slide: 30, bob: 7, paint(c) { wave(c, swell(34, 92, 3.1, 676), ['#7d86ea', '#4148b0', '#1a1e58'], { seed: 26, foam: '#f2f5ff' }); } },
      ],
    },
    aurora: {
      sky: ['#050a2e', '#0e1d5c', '#23418f', '#5a6fc0'], grey: ['#141a34', '#232c4c', '#3a4568', '#58628a'], glow: '#dfeaff',
      water: { top: 540, end: 700, deep: '#0a1a52', mix: 0.2, chop: 0.45, glint: 0.7 }, mist: { y: 545, h: 64, col: '#8fe8e0', a: 0.24 },
      back: [
        { depth: 0.4, top: 160, paint(c) { peaks(c, [[90, 300, 220], [370, 222, 250], [690, 200, 260], [980, 246, 230], [1210, 300, 200]], { light: ['#4a66b8', '#5a78c8'], dark: ['#1c2c70', '#334c9a'], snow: '#c9e4ff', snowShade: '#6f8fd8', base: 542, line: 0.5, seed: 41, sun: 1, haze: ['#4f8fc0', 0.5, 180] }); } },
        { depth: 0.8, top: 420, paint(c) { const r = dice(18); hill(c, (x) => 526 + Math.sin(x / 120) * 7, ['#27488a', '#182f6a'], { floor: 545, depth: 24, strokes: 60 }); for (let i = 0; i < 170; i++) { const x = -30 + r() * 1260; fir(c, x, 530 + Math.sin(x / 120) * 7 + r() * 10, 0.22 + r() * 0.26, ['#0d1f52', '#17326c', '#2f5a94'], { sun: 1 }); } for (const x of [330, 352, 700, 846]) { shine(c, x, 531, 14, '#ffc861', 0.8); blob(c, x, 531, 1.7, 1.7, '#fff0b0'); } } },
      ],
      front: [
        { depth: 1.4, top: 470, paint(c) { hill(c, T.nightMid, ['#3a6aa0', '#1d3a78', '#0e1c4c'], { seed: 44, depth: 90, strokes: 300, light: '#9ff0e0', dark: '#050a2a', rim: 'rgba(150,240,220,.55)' });
          const tent = (x, y, s, a) => { shine(c, x, y - 14 * s, 74 * s, '#ffb45a', 0.55); poly(c, [[x - 36 * s, y], [x - 4 * s, y - 50 * s], [x + 12 * s, y]], down(c, y - 50 * s, y, ['#ffe2a0', '#ffac58', '#e8743e'])); poly(c, [[x + 12 * s, y], [x - 4 * s, y - 50 * s], [x + 22 * s, y - 46 * s], [x + 44 * s, y - 3 * s]], down(c, y - 50 * s, y, [mix(a, '#ffd08a', 0.5), a])); poly(c, [[x - 18 * s, y], [x - 5 * s, y - 42 * s], [x + 2 * s, y]], '#fff3c0'); line(c, [[x - 4 * s, y - 50 * s], [x - 46 * s, y + 4 * s]], 1 * s, '#c9d8ff'); line(c, [[x + 22 * s, y - 46 * s], [x + 54 * s, y + 2 * s]], 1 * s, '#c9d8ff'); }; tent(196, T.nightMid(196) + 6, 1.25, '#c44a5a'); tent(1022, T.nightMid(1022) + 6, 1.35, '#3f7fb0'); tent(110, T.nightMid(110) + 2, 0.9, '#5a9a6a');
          const X = 922, Y = T.nightMid(922) + 6; shine(c, X, Y - 6, 120, '#ff9a4a', 0.55); for (const a of [-0.4, 0.35, 0]) { c.save(); c.translate(X, Y); c.rotate(a); c.fillStyle = '#4a2f30'; c.fillRect(-15, -4, 30, 6); c.restore(); } for (const [x, s] of [[888, 1], [958, 1.1]]) { c.fillStyle = '#5a3a34'; c.beginPath(); c.roundRect(x - 13 * s, Y - 4, 26 * s, 9, 4); c.fill(); blob(c, x - 13 * s, Y, 3, 4.6, '#c08a60'); } } },
        { depth: 1.6, top: 290, sway: 0.8, base: 590, paint(c) { for (const [x, s] of [[-16, 1.75], [300, 0.7], [44, 1.3], [262, 1.05], [860, 0.75], [1096, 1.2], [1210, 1.8], [1150, 1.45], [1066, 0.8]]) fir(c, x, T.nightMid(x) + 9, s, ['#081640', '#0f2a5c', '#23568a', '#5fc0b4'], { sun: 1 }); } },
        { depth: 2.4, top: 580, sway: 1.4, base: 700, paint(c) { hill(c, T.nightNear, ['#24508a', '#122a60', '#081238'], { seed: 47, depth: 70, strokes: 220, light: '#7fe8d8', dark: '#020618' }); grass(c, T.nightNear, { n: 2200, h: [12, 28], drop: 56, cols: ['#0b1f4c', '#173f74', '#2c7a94', '#6fd8c0'], seed: 15 }); const r = dice(71); for (let i = 0; i < 46; i++) { const x = r() * 1200, y = T.nightNear(x) + 10 + r() * 46, s = 0.8 + r() * 1.1, col = ['#7ff5e0', '#b79aff', '#7fc4ff'][i % 3]; shine(c, x, y - 12 * s, 26 * s, col, 0.42); if (i % 3 === 1) { c.fillStyle = '#cfe0ff'; c.fillRect(x - 1.7 * s, y - 11 * s, 3.4 * s, 12 * s); c.beginPath(); c.ellipse(x, y - 11 * s, 9 * s, 7 * s, 0, Math.PI, 0); c.fillStyle = down(c, y - 18 * s, y - 11 * s, ['#ffffff', col]); c.fill(); } else { line(c, [[x, y], [x + 1.5 * s, y - 13 * s]], 1.4 * s, '#2c7a94'); for (let k = 0; k < 5; k++) { const a = -Math.PI * (0.1 + k * 0.2); blob(c, x + 1.5 * s + Math.cos(a) * 4 * s, y - 14 * s + Math.sin(a) * 4 * s, 3.6 * s, 1.7 * s, mix(col, '#ffffff', 0.35), a); } } } } },
      ],
    },
  };

  /* Paint one sheet. `x0` and `span` say which part of the 1200 grid is wanted. */
  const FLOOR = 724, topOf = (l) => Math.max(-40, l.top || 0);
  function sheet(layer, x0, span, k, canvas) { const cv = canvas || root.document.createElement('canvas'), top = topOf(layer); cv.width = Math.max(1, Math.round(span * k)); cv.height = Math.max(1, Math.round((FLOOR - top) * k)); const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, -x0 * k, -top * k); layer.paint(c); return cv; }

  const nap = () => new Promise((r) => { if (root.MessageChannel) { const m = new root.MessageChannel(); m.port1.onmessage = () => { m.port1.close(); r(); }; m.port2.postMessage(0); } else setTimeout(r, 0); });

  /* A complete still picture of one place, for the map and the report. */
  async function picture(cv, id) {
    const s = SCENES[id], c = cv.getContext('2d'), k = cv.width / 1200, y0 = 700 - cv.height / k, W = s.water; c.setTransform(k, 0, 0, k, 0, -y0 * k);
    c.fillStyle = down(c, y0, 560, s.sky); c.fillRect(0, y0, 1200, 700); const r = dice(311), night = id === 'aurora' || id === 'storm';
    if (night) for (let i = 0; i < (id === 'aurora' ? 170 : 40); i++) blob(c, r() * 1200, y0 + r() * 330, 0.6 + r() * 1.5, 0.6 + r() * 1.5, `rgba(255,255,255,${0.35 + r() * 0.6})`);
    const [sx, sy, sr] = { dawn: [250, 170, 44], harbour: [930, 150, 28], frost: [840, 130, 34], cliffs: [920, 150, 40], storm: [600, 480, 1], aurora: [880, 130, 26] }[id]; shine(c, sx, sy, 380, s.glow, id === 'aurora' ? 0.35 : 0.8); if (sr > 1) blob(c, sx, sy, sr, sr, '#fffdf0');
    if (id === 'aurora') for (let b = 0; b < 3; b++) { const w = wander(60 + b, 170, 60), col = ['#4df5b0', '#55d8e8', '#b07bff'][b]; for (let x = -10; x < 1210; x += 5) { const y = 330 - b * 42 + w(x), h = 110 + w(x * 3.1) * 0.9; c.fillStyle = down(c, y - h, y, [fade(col, 0), fade(col, 0.34)]); c.fillRect(x, y - h, 5.4, h); } }
    else for (let i = 0; i < 9; i++) { const x = r() * 1200, y = y0 + 40 + r() * 210, w = 60 + r() * 90; for (let j = 0; j < 16; j++) { const q = r() * 2 - 1; blob(c, x + q * w, y - (1 - q * q) * w * 0.3 * r(), w * 0.3, w * 0.17, night ? 'rgba(70,58,130,.2)' : 'rgba(255,255,255,.17)'); } }
    for (const l of s.back) { c.drawImage(sheet(l, 0, 1200, k), 0, topOf(l), 1200, FLOOR - topOf(l)); await nap(); }
    const H = Math.round((W.end - W.top) * k), copy = root.document.createElement('canvas'); copy.width = cv.width; copy.height = Math.max(1, H); const m = copy.getContext('2d'); m.translate(0, H); m.scale(1, -1); m.drawImage(cv, 0, Math.round((W.top - y0) * k) - H, cv.width, H, 0, 0, cv.width, H);
    c.drawImage(copy, 0, W.top, 1200, W.end - W.top); c.fillStyle = down(c, W.top, W.end, [fade(W.deep, 0.1), fade(W.deep, W.mix + 0.3)]); c.fillRect(0, W.top, 1200, 200); for (let i = 0; i < 160; i++) { const q = r() ** 1.6; blob(c, r() * 1200, W.top + 2 + q * (W.end - W.top), 6 + q * 40 * r(), 0.5 + q * 1.4, `rgba(255,255,255,${0.1 + r() * 0.2})`); }
    for (const l of s.front) { c.drawImage(sheet(l, 0, 1200, k), 0, topOf(l), 1200, FLOOR - topOf(l)); await nap(); }
    return cv;
  }

  Object.assign(SCENES.dawn, { look: 940 }); Object.assign(SCENES.harbour, { look: 940 }); Object.assign(SCENES.frost, { look: 960 }); Object.assign(SCENES.cliffs, { look: 1000 }); Object.assign(SCENES.storm, { look: 1000 }); Object.assign(SCENES.aurora, { look: 960 });

  FW.brush = { blob, poly, line, down, shine, fade, mix, dice, along, tree, fir, house, lighthouse, boat, lamp, rock, peaks, flower };
  FW.scenes = SCENES;
  FW.sheetTop = topOf; FW.sheetFloor = FLOOR; FW.nightGround = T.nightMid;
  FW.paintSheet = sheet;
  FW.paintPlace = picture;
  FW.nap = nap;
  if (typeof module !== 'undefined' && module.exports) module.exports = FW;
})(typeof globalThis !== 'undefined' ? globalThis : this);
