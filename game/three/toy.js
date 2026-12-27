/* The toy material and the shapes of every sprite, special and small prop.

   Sprites are the same outlines as in 2D, inflated. One material draws everything: a colour
   ramp whose shadows shift in hue, an inner glow, a drawn studio reflection, a rim in the
   colour of the sky and four effect lights that are always there.

   Shapes are built with `Clay`, which gathers triangles with a colour and three material
   numbers for each corner: gloss (0 to 1), glow (light of its own) and thin (light shines through). */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {}), T3 = (FW.T3 = FW.T3 || {});
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
  const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  /* '#rrggbb' as linear light. */
  const lin = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  T3.detail = 1; // fewer triangles on phones
  /* ---- Values shared by every toy ---- */
  const shared = () => ({
    uTime: { value: 0 }, uKey: { value: null }, uKeyC: { value: null }, uSkyC: { value: null }, uGroundC: { value: null }, uRimC: { value: null },
    uClear: { value: 1 }, uDark: { value: 0 }, uWind: { value: null }, uFog: { value: null }, uFogAt: { value: null }, uLightP: { value: null }, uLightC: { value: null }, uWarm: { value: 0 },
  });

  const LIGHTING = `
uniform vec3 uKey, uKeyC, uSkyC, uGroundC, uRimC, uFog; uniform vec4 uFogAt; uniform float uClear, uDark, uWarm, uTime;
uniform vec4 uLightP[4]; /* place, reach */ uniform vec4 uLightC[4]; /* colour, strength */
float box(vec2 p, vec2 b, float s){ vec2 d=abs(p)-b; return smoothstep(s,-s,max(d.x,d.y)); }
/* A photographer's studio, drawn instead of stored: two soft boxes and a bright horizon. */
vec3 studio(vec3 r, float blur){ float k=.05+blur*.5; vec3 c=mix(uGroundC*.5,uSkyC,smoothstep(-.35-blur,.5+blur,r.y));
  float a=box(vec2(r.x+.42,r.y-.62),vec2(.26,.17),k)*step(-.2,r.z), b=box(vec2(r.x-.72,r.y-.15),vec2(.07,.42),k*1.2)*step(-.3,r.z);
  c+=uKeyC*(a*2.6+b*.8)/(1.+blur*3.); return c; }
vec3 toy(vec3 base, vec3 n, vec3 v, vec3 p, float gloss, float glow, float thin){
  float nl=dot(n,uKey), w=nl*.5+.5, nv=clamp(dot(n,v),0.,1.), f=pow(1.-nv,3.);
  vec3 deep=base*base*vec3(.5,.42,.72)+base*vec3(.13,.11,.26); /* shadows lean to violet */
  vec3 c=mix(deep,base,smoothstep(.10,.74,w))*mix(vec3(.6),uKeyC,smoothstep(.2,.95,w));
  c+=base*mix(uGroundC,uSkyC,n.y*.5+.5)*.26;
  c+=base*thin*(.5*pow(nv,1.4)+1.1*pow(clamp(dot(v,-normalize(uKey+n*.45)),0.,1.),2.)); /* thickness and light from behind */
  vec3 r=reflect(-v,n); c+=studio(r,1.-gloss)*mix(.028,.55,f)*gloss*1.5;
  c+=uRimC*f*(.28+.25*gloss);
  float h=max(dot(r,uKey),0.); c+=uKeyC*gloss*(pow(h,180.)*3.2+pow(h,22.)*.22);
  for(int i=0;i<4;i++){ vec3 d=uLightP[i].xyz-p; float q=dot(d,d)/(uLightP[i].w*uLightP[i].w); vec3 l=normalize(d); float a=uLightC[i].a/(1.+3.*q);
    c+=uLightC[i].rgb*a*(base*(max(dot(n,l),0.)*.9+.25*thin+.12)+vec3(gloss*pow(max(dot(r,l),0.),24.))); }
  c*=1.-uDark*.62; c+=base*glow; return c; }
vec3 finish(vec3 c, float dist, float keep){ float g=dot(c,vec3(.25,.62,.13)); c=mix(mix(g*vec3(.72,.86,1.14),c,.42),c,max(uClear,keep)); float k=smoothstep(uFogAt.x,uFogAt.y,dist)*uFogAt.z*(1.-keep); return mix(c,uFog,k); }`;

  const PIECE_VS = `
attribute vec3 color; attribute vec3 aMat; attribute vec4 iLook; /* white, fade, extra glow, id */
varying vec3 vC, vN, vP, vMat; varying vec4 vLook; varying vec3 vO;
void main(){ vC=color; vMat=aMat; vLook=iLook; vO=position; mat4 m=modelMatrix*instanceMatrix; vec4 p=m*vec4(position,1.); vP=p.xyz;
  mat3 q=mat3(m); vec3 s=vec3(dot(q[0],q[0]),dot(q[1],q[1]),dot(q[2],q[2])); vN=normalize(q*(normal/max(s,vec3(1e-6)))); gl_Position=projectionMatrix*viewMatrix*p; }`;
  const PIECE_FS = `
precision highp float; varying vec3 vC, vN, vP, vMat; varying vec4 vLook; varying vec3 vO; ${LIGHTING}
float dither(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ if(vLook.y<dither(gl_FragCoord.xy)) discard; vec3 n=normalize(vN), v=normalize(cameraPosition-vP); if(!gl_FrontFacing) n=-n;
  vec3 c=toy(vC,n,v,vP,vMat.x,vMat.y+vLook.z*(.35+.65*vMat.y),vMat.z); c=mix(c,vec3(1.35),vLook.x*.85); gl_FragColor=vec4(finish(c,length(cameraPosition-vP),1.),1.); }`;
  const PRISM_FS = PIECE_FS.replace('vec3 c=toy(vC,', `vec3 rr=refract(-v,n,.66); vec3 fan=.55+.45*cos(6.2831*(rr.x*1.3+rr.y*.9+vO.x*.35+uTime*.12+vec3(0.,.33,.67))); vec3 bc=mix(fan,vec3(1.),.18+.5*pow(1.-abs(dot(n,v)),2.)); vec3 c=toy(bc,`);
  /* Frost: a block of ice that lets the sprite show through its middle. */
  const ICE_FS = `
precision highp float; varying vec3 vC, vN, vP, vMat; varying vec4 vLook; varying vec3 vO; ${LIGHTING}
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float f=pow(1.-clamp(dot(n,v),0.,1.),1.6), e=smoothstep(.30,.47,max(abs(vO.x),abs(vO.y)));
  vec2 g=vO.xy*9.; vec2 id=floor(g); float cr=smoothstep(.05,.0,abs(fract(vO.x*2.1+vO.y*1.3+sin(vO.y*7.)*.12)-.5))*.5;
  vec3 c=toy(vec3(.36,.68,.96),n,v,vP,1.,.05,.3)+vec3(.8,.95,1.)*(cr+e*.25); float a=clamp(.05+.55*e+.35*f+cr*.45+vLook.z*.30,0.,.92)*vLook.y; c=mix(c,vec3(1.3),vLook.x*.8); gl_FragColor=vec4(finish(c,0.,1.),a); }`;
  const FACE_VS = `
attribute vec4 iFace; /* column, row, fade, white */ varying vec2 vUv; varying vec2 vF;
void main(){ vUv=(iFace.xy+vec2(uv.x,1.-uv.y))/vec2(8.,8.); vUv.y=1.-vUv.y; vF=iFace.zw; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }`;
  const FACE_FS = `precision mediump float; uniform sampler2D uMap; uniform float uDark; varying vec2 vUv; varying vec2 vF; void main(){ vec4 c=texture2D(uMap,vUv); float a=c.a*vF.x; if(a<.02) discard; gl_FragColor=vec4(mix(c.rgb*(1.-uDark*.4),vec3(1.3),vF.y*.7),a); }`;
  /* Scenery: the same light, plus wind for whatever is marked as bendy. */
  const PROP_VS = `
attribute vec3 color; attribute vec3 aMat; attribute float aBend; uniform float uTime; uniform vec4 uWind; /* x, z, strength, gust */
varying vec3 vC, vN, vP, vMat;
#ifdef USE_INSTANCING_COLOR
varying vec3 vTint;
#endif
void main(){ vC=color; vMat=aMat; vec3 q=position; mat4 m=modelMatrix;
#ifdef USE_INSTANCING
  m=modelMatrix*instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
#endif
  vec4 p=m*vec4(q,1.); float b=aBend; if(b>0.){ float g=sin(p.x*.55+p.z*.4-uTime*1.7)*.5+.5, s=sin(p.x*2.3+p.z*1.9+uTime*3.1); float k=b*(uWind.z*(.25+.75*g)+uWind.w*1.6+.12*s); p.x+=uWind.x*k; p.z+=uWind.y*k; p.y-=k*k*.22; }
  vP=p.xyz; vN=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`;
  const PROP_FS = `
precision highp float; varying vec3 vC, vN, vP, vMat; ${LIGHTING}
void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); if(!gl_FrontFacing) n=-n; vec3 c=toy(vC,n,v,vP,vMat.x,vMat.y,vMat.z); gl_FragColor=vec4(finish(c,length(cameraPosition-vP),0.),1.); }`;

  /* ---- Clay: a small modelling kit ---- */
  class Clay {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.b = []; this.i = []; }
    get count() { return this.p.length / 3; }
    v(x, y, z, nx, ny, nz, c, m, b = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.m.push(m[0], m[1], m[2]); this.b.push(b); return this.count - 1; }
    /* Smooth normals for everything added since `from`. */
    smooth(from) { const { p, n, i } = this; for (let k = from.v * 3; k < n.length; k++) n[k] = 0; for (let k = from.i; k < i.length; k += 3) { const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } } for (let k = from.v * 3; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } return this; }
    get mark() { return { v: this.count, i: this.i.length }; }
    /* Move, turn and stretch everything added since `from`. */
    move(from, f) { for (let k = from.v; k < this.count; k++) { const q = f([this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]], [this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]]); for (let a = 0; a < 3; a++) { this.p[k * 3 + a] = q[0][a]; if (q[1]) this.n[k * 3 + a] = q[1][a]; } } return this; }
    place(from, x, y, z, s = 1, ry = 0, rz = 0) { const c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz), S = Array.isArray(s) ? s : [s, s, s], turn = ([a, b, g]) => { const u = a * e - b * f, v = a * f + b * e; return [u * c + g * d, v, -u * d + g * c]; }; return this.move(from, (p, n) => { const q = turn([p[0] * S[0], p[1] * S[1], p[2] * S[2]]), m = turn([n[0] / S[0], n[1] / S[1], n[2] / S[2]]), l = Math.hypot(...m) || 1; return [[q[0] + x, q[1] + y, q[2] + z], m.map((k) => k / l)]; }); }
    bend(from, f) { for (let k = from.v; k < this.count; k++) this.b[k] = f(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]); return this; }
    paint(from, f) { for (let k = from.v; k < this.count; k++) { const c = f([this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]], [this.c[k * 3], this.c[k * 3 + 1], this.c[k * 3 + 2]], [this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]]); for (let a = 0; a < 3; a++) this.c[k * 3 + a] = c[a]; } return this; }

    /* An outline blown up like a cushion. `r(a)` is its radius in each direction. `round` near 1
       gives a cone, near 3 a cushion with a flat middle. `col(s, a)` colours it from middle to edge. */
    puff(r, depth, col, mat, o = {}) {
      let { seg = 56, rings = 9 } = o; seg = Math.max(12, Math.round(seg * T3.detail)); rings = Math.max(3, Math.round(rings * (0.4 + 0.6 * T3.detail))); const { round = 2.4, back = 0.75, flat = false, x = 0, y = 0, z = 0, dome } = o, M = this.mark, prof = (s) => (dome ? dome(s) : (1 - s ** round) ** (1 / Math.min(2.2, round)));
      const point = (s, a, side) => { const R = r(a) * s; return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + side * depth * prof(s) * (side < 0 ? back : 1)]; };
      if (flat) { for (const side of [1, -1]) for (let q = 0; q < seg; q++) for (let k = 0; k < rings; k++) { const a0 = (q / seg) * TAU, a1 = ((q + 1) / seg) * TAU, s0 = k / rings, s1 = (k + 1) / rings, P = [point(s0, a0, side), point(s1, a0, side), point(s1, a1, side), point(s0, a1, side)], T = side > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]; for (const t of T) { if (!k && t.includes(3)) continue; const ids = t.map((e) => this.v(...P[e], 0, 0, 1, col((s0 + s1) / 2, (a0 + a1) / 2), mat)); this.i.push(...ids); } } return this.smooth(M); }
      const ids = {}; for (const side of [1, -1]) { ids[side] = []; for (let k = 0; k <= rings; k++) { const s = Math.sin(((k / rings) * Math.PI) / 2), row = []; for (let q = 0; q < seg; q++) { const a = (q / seg) * TAU; if (side < 0 && k === rings) { row.push(ids[1][k][q]); continue; } row.push(this.v(...point(s, a, side), 0, 0, 1, col(s, a), mat)); } ids[side].push(row); } }
      for (const side of [1, -1]) for (let k = 0; k < rings; k++) for (let q = 0; q < seg; q++) { const a = ids[side][k][q], b = ids[side][k + 1][q], c = ids[side][k + 1][(q + 1) % seg], d = ids[side][k][(q + 1) % seg]; if (side > 0) this.i.push(a, b, c, a, c, d); else this.i.push(a, c, b, a, d, c); }
      this.smooth(M); /* the middle is many corners at one point: give them one direction */ for (const side of [1, -1]) for (const q of ids[side][0]) { this.n[q * 3] = 0; this.n[q * 3 + 1] = 0; this.n[q * 3 + 2] = side; } return this;
    }
    ball(x, y, z, rx, ry, rz, col, mat, seg = 18, rows = 12) { seg = Math.max(6, Math.round(seg * T3.detail)); rows = Math.max(4, Math.round(rows * T3.detail)); const M = this.mark, C = typeof col === 'function' ? col : () => col; for (let j = 0; j <= rows; j++) { const v = (j / rows) * Math.PI, sy = Math.cos(v), sr = Math.sin(v); for (let i = 0; i <= seg; i++) { const u = (i / seg) * TAU, a = Math.cos(u) * sr, b = Math.sin(u) * sr, nx = a / rx, ny = sy / ry, nz = b / rz, l = Math.hypot(nx, ny, nz) || 1; this.v(x + a * rx, y + sy * ry, z + b * rz, nx / l, ny / l, nz / l, C(sy, a, b), mat); } } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = M.v + j * (seg + 1) + i, b = a + seg + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); } return this; }
    /* A tube along points [x, y, z, radius]. */
    tube(pts, col, mat, seg = 10, squash = 1) { const M = this.mark, n = pts.length, C = typeof col === 'function' ? col : () => col; for (let k = 0; k < n; k++) { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t) || 1; t = t.map((q) => q / l); const up = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]; let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const sl = Math.hypot(...s) || 1; s = s.map((q) => q / sl); const w = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; for (let i = 0; i <= seg; i++) { const u = (i / seg) * TAU, ca = Math.cos(u), sa = Math.sin(u), r = pts[k][3], N = [0, 1, 2].map((q) => s[q] * ca + w[q] * sa); this.v(pts[k][0] + s[0] * ca * r + w[0] * sa * r * squash, pts[k][1] + s[1] * ca * r + w[1] * sa * r * squash, pts[k][2] + s[2] * ca * r + w[2] * sa * r * squash, ...N, C(k / (n - 1), u), mat); } } for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) { const a = M.v + k * (seg + 1) + i, b = a + seg + 1; this.i.push(a, b, a + 1, b, b + 1, a + 1); } this.smooth(M); /* close the seam */ for (let k = 0; k < n; k++) { const a = (M.v + k * (seg + 1)) * 3, b = a + seg * 3, q = [0, 1, 2].map((e) => this.n[a + e] + this.n[b + e]), l = Math.hypot(...q) || 1; for (const e of [0, 1, 2]) this.n[a + e] = this.n[b + e] = q[e] / l; } return this; }
    /* A box with soft edges. */
    block(x, y, z, w, h, d, r, col, mat, seg = 3) { const M = this.mark, g = new THREE.RoundedBoxGeometry(w, h, d, seg, r), P = g.attributes.position, N = g.attributes.normal, C = typeof col === 'function' ? col : () => col; for (let k = 0; k < P.count; k++) this.v(x + P.getX(k), y + P.getY(k), z + P.getZ(k), N.getX(k), N.getY(k), N.getZ(k), C(P.getX(k) / w, P.getY(k) / h, P.getZ(k) / d), mat); if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(M.v + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(M.v + k); return this; }
    /* Flat-sided: a list of corners and faces. */
    facets(points, faces, col, mat) { for (const f of faces) for (let k = 1; k < f.length - 1; k++) { const [a, b, c] = [points[f[0]], points[f[k]], points[f[k + 1]]], u = b.map((q, i) => q - a[i]), v = c.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, C = typeof col === 'function' ? col(n.map((q) => q / l), a) : col; for (const p of [a, b, c]) this.i.push(this.v(...p, n[0] / l, n[1] / l, n[2] / l, C, mat)); } return this; }
    /* Round tower or cone: rows of [height, radius, colour]. */
    lathe(x, y, z, rows, mat, seg = 20) { const M = this.mark; rows.forEach(([h, r, c]) => { for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU; this.v(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), c, mat); } }); for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < seg; i++) { const a = M.v + k * (seg + 1) + i, b = a + seg + 1; this.i.push(a, b, a + 1, b, b + 1, a + 1); } return this.smooth(M); }
    /* Balls that are lit as one soft body. */
    cloud(x, y, z, s, lobes, cols, mat, hug = 0.55, seg = 14) { const M = this.mark; for (const [a, b, c, r] of lobes) this.ball(a, b, c, r, r * 0.94, r, cols[1], mat, seg, Math.round(seg * 0.7)); let lo = 9, hi = -9; for (const l of lobes) { lo = Math.min(lo, l[1] - l[3]); hi = Math.max(hi, l[1] + l[3]); } for (let k = M.v; k < this.count; k++) { const P = [this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]], o = Math.hypot(P[0] * 0.8, P[1] - lo * 0.4, P[2]) || 1, O = [(P[0] * 0.8) / o, (P[1] - lo * 0.4) / o, P[2] / o], q = [0, 1, 2].map((e) => mix(this.n[k * 3 + e], O[e], hug)), l = Math.hypot(...q) || 1, h = clamp((P[1] - lo) / (hi - lo)); for (const e of [0, 1, 2]) this.n[k * 3 + e] = q[e] / l; const col = h < 0.5 ? blend(cols[2], cols[1], h * 2) : blend(cols[1], cols[0], h * 2 - 1); for (const e of [0, 1, 2]) this.c[k * 3 + e] = col[e]; } return this.place(M, x, y, z, s); }

    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 3)); g.setAttribute('aBend', new THREE.Float32BufferAttribute(this.b, 1)); g.setIndex(this.i); return g; }
  }

  /* The radius of an SVG outline in every direction from a point, in cells (100 units = 1 cell). */
  function outline(path, cx, cy, n = 360) { const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('d', path); const L = el.getTotalLength(), R = new Float32Array(n), W = new Float32Array(n); for (let k = 0; k < n * 6; k++) { const p = el.getPointAtLength((k / (n * 6)) * L), x = (p.x - cx) / 100, y = -(p.y - cy) / 100, a = (Math.atan2(y, x) / TAU + 1) % 1, i = Math.floor(a * n) % n, r = Math.hypot(x, y); if (r > R[i]) { R[i] = r; W[i] = 1; } } for (let k = 0; k < n; k++) if (!W[k]) { let a = 1, b = 1; while (!W[(k - a + n) % n]) a++; while (!W[(k + b) % n]) b++; R[k] = (R[(k - a + n) % n] * b + R[(k + b) % n] * a) / (a + b); } return (a) => { const u = ((((a / TAU) % 1) + 1) % 1) * n, i = Math.floor(u), f = u - i; return mix(R[i % n], R[(i + 1) % n], f); }; }

  /* ---- The sprites ---- */
  const COL = { sun: ['#ffe98a', '#ffae0a', '#f07400'], drop: ['#a9e6ff', '#1f8bf5', '#0d4fc0'], leaf: ['#c2f57f', '#3fb845', '#0f7a3c'], moon: ['#e3ccff', '#9560f5', '#5530c4'], kite: ['#ffb09a', '#f5443f', '#b81a36'], cloud: ['#ffffff', '#e6eefd', '#9fb4e6'] };
  const L = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, v.map(lin)]));
  const shade = (c) => (s) => (s < 0.55 ? blend(c[0], c[1], s / 0.55) : blend(c[1], c[2], ((s - 0.55) / 0.45) ** 1.5));
  const starR = (n, out, inn, turn, soft = 0.5) => (a) => { const k = (((a - turn) / TAU) * n % 1 + 1) % 1, t = Math.abs(k - 0.5) * 2; return mix(inn, out, t ** (1 + soft)); };

  const SHAPES = {
    sun() { const g = new Clay(), c = L.sun; g.puff((a) => 0.375 + 0.085 * (0.5 + 0.5 * Math.cos(a * 12)) ** 0.8, 0.15, (s) => (s < 0.72 ? c[1] : blend(c[1], c[2], (s - 0.72) / 0.28)), [0.7, 0.02, 0.06], { seg: 144, round: 3 }); g.puff(() => 0.3, 0.12, (s) => blend(lin('#ffd23c'), c[1], s ** 2), [0.8, 0.03, 0.06], { z: 0.095, round: 2.1, back: 0.2 }); return g; },
    drop() { const g = new Clay(), r = outline('M50 5C56 22 84 40 84 63A34 33 0 0 1 16 63C16 40 44 22 50 5Z', 50, 60), c = L.drop; g.puff(r, 0.25, (s, a) => { const low = clamp(-Math.sin(a) * s * 1.2); return blend(shade(c)(s), lin('#58d6ff'), low * 0.6 * s); }, [1, 0, 0.4], { y: -0.1, round: 2 }); return g; },
    leaf() { const g = new Clay(), r = outline('M20 82C2 48 24 9 92 9C96 64 62 100 20 82Z', 52, 50), c = L.leaf, M = g.mark; g.puff(r, 0.15, (s, a) => { const x = Math.cos(a) * s, y = Math.sin(a) * s, rib = Math.abs(x - y) * 0.7, v = Math.abs(((x + y) * 3.2 + 9 - rib * 2) % 1 - 0.5); let q = shade(c)(s); if (rib < 0.05) q = blend(q, lin('#d9ff9a'), 0.75); else if (v < 0.07) q = blend(q, c[2], 0.45); return q; }, [0.6, 0.04, 0.9], { x: 0.02, seg: 96, rings: 16, round: 2.6 }); g.move(M, ([x, y, z], n) => [[x, y, z + Math.max(0, 0.045 - Math.abs(x - y) * 0.35) + (x * x + y * y) * -0.12], n]); g.smooth(M); g.tube([[-0.28, -0.3, 0.02, 0.05], [-0.36, -0.38, 0.03, 0.045], [-0.43, -0.45, 0.05, 0.05]], lin('#7ad456'), [0.6, 0, 0.4]); return g; },
    moon() { const g = new Clay(), r = outline('M56 7A44 44 0 1 0 93 62A35 35 0 0 1 56 7Z', 35, 63), c = L.moon; g.puff(r, 0.2, (s, a) => { let q = shade(c)(s); const x = -0.15 + Math.cos(a) * r(a) * s, y = -0.13 + Math.sin(a) * r(a) * s; for (const [cx, cy, cr] of [[-0.29, 0.11, 0.055], [0.1, -0.36, 0.05], [-0.13, 0.3, 0.035]]) if (Math.hypot(x - cx, y - cy) < cr) q = blend(q, c[2], 0.45); return q; }, [0.8, 0.06, 0.5], { x: -0.15, y: -0.13, seg: 110, rings: 14, round: 2.1 }); g.puff(starR(4, 0.13, 0.045, 0, 0.7), 0.06, () => lin('#fff0a0'), [0.7, 0.7, 0.3], { x: 0.28, y: 0.24, z: 0.03, seg: 48, rings: 5 }); return g; },
    kite() { const g = new Clay(), c = L.kite, P = [[0, 0.46, 0], [0.37, 0.09, 0], [0, -0.35, 0], [-0.37, 0.09, 0], [0, 0.09, 0.21], [0, 0.09, -0.13]], y = lin('#ff8a4a'); const F = [[4, 0, 3], [4, 3, 2], [4, 2, 1], [4, 1, 0]], C = [blend(c[0], c[1], 0.25), y, blend(y, c[2], 0.55), c[1]]; F.forEach((f, i) => g.facets(P, [f], C[i], [0.85, 0.05, 0.3])); g.facets(P, [[5, 3, 0], [5, 2, 3], [5, 1, 2], [5, 0, 1]], c[2], [0.5, 0, 0]); const w = lin('#fff1dc'); for (const [a, k] of [[0, 0.62], [2, 0.55], [1, 0.45], [3, 0.45]]) { const e = P[a].map((q, i) => q + (P[4][i] - q) * k); g.tube([[...P[a], 0.02], [e[0], e[1], e[2] + 0.003, 0.006]], w, [0.6, 0.05, 0], 6); } for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) g.tube([[...P[a], 0.03], [...P[b], 0.03]], c[2], [0.7, 0, 0], 7); g.tube([[0, -0.35, 0, 0.017], [-0.04, -0.4, 0.02, 0.016], [0.02, -0.45, 0.02, 0.015], [-0.02, -0.5, 0.01, 0.014]], w, [0.3, 0, 0], 6); for (const s of [-1, 1]) g.ball(s * 0.055, -0.42, 0.03, 0.05, 0.03, 0.022, lin('#ffd04a'), [0.6, 0.05, 0.2], 10, 7); return g; },
    cloud() { return new Clay().cloud(0, -0.02, 0, 1, [[0, -0.02, 0.02, 0.25], [-0.24, -0.08, 0, 0.19], [0.25, -0.08, 0, 0.19], [-0.12, 0.13, 0, 0.19], [0.14, 0.12, 0, 0.18], [-0.1, -0.13, 0.06, 0.17], [0.12, -0.13, 0.06, 0.17]], L.cloud, [0.35, 0.03, 0.45], 0.5, 22); },
    gust() { const g = new Clay(), c = ['#c9f7f2', '#3fcfca', '#0f7f9a'].map(lin); g.ball(0, 0, 0, 0.31, 0.31, 0.2, (sy, a, b) => blend(c[1], c[2], clamp(0.5 - sy * 0.6)), [1, 0.18, 0.6], 30, 20); const sp = []; for (let k = 0; k <= 34; k++) { const t = k / 34, a = 0.6 + t * 8.2, r = 0.03 + t * 0.205; sp.push([Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(Math.max(0, 1 - (r / 0.31) ** 2)) * 0.2 + 0.01, 0.018 + 0.016 * Math.sin(t * Math.PI)]); } g.tube(sp, c[0], [0.7, 0.35, 0.2], 8); for (const s of [-1, 1]) g.tube([[s * 0.32, 0.17, 0, 0.03], [s * 0.45, 0, 0.02, 0.05], [s * 0.32, -0.17, 0, 0.03]], c[0], [0.7, 0.25, 0.2], 9); return g; },
    comet() { const g = new Clay(), M = g.mark; g.puff(starR(5, 0.31, 0.165, Math.PI / 2 + 0.2, 0.35), 0.17, (s) => blend(lin('#fff7c0'), lin('#ffab1f'), s ** 1.3), [0.85, 0.12, 0.25], { x: 0.1, y: 0.1, seg: 100, rings: 10, round: 2 }); for (const [dx, dy, w, l, col] of [[-0.02, -0.02, 0.1, 0.52, '#ff6a8f'], [-0.13, 0.05, 0.07, 0.36, '#ffb04a'], [0.05, -0.13, 0.07, 0.36, '#9a62ff']]) { const P = []; for (let k = 0; k <= 9; k++) { const t = k / 9; P.push([0.06 + dx - t * l * 0.71, 0.06 + dy - t * l * 0.71, -0.04, w * (1 - t) ** 0.8 + 0.006]); } g.tube(P, (t) => blend(lin(col), lin('#8a5bff'), t * 0.8), [0.6, 0.35, 0.4], 9); } void M; return g; },
    thunder() { const g = new Clay().cloud(0, 0.1, 0, 1, [[0, 0, 0, 0.23], [-0.24, -0.05, 0, 0.18], [0.25, -0.05, 0, 0.18], [-0.12, 0.13, 0, 0.18], [0.14, 0.12, 0, 0.17], [-0.1, -0.1, 0.07, 0.16], [0.12, -0.1, 0.07, 0.16]], ['#9b90f5', '#5149b0', '#1f1b58'].map(lin), [0.4, 0.05, 0.7], 0.5, 20), P = [[0.06, 0.1], [-0.15, -0.17], [0, -0.17], [-0.09, -0.46], [0.2, -0.08], [0.04, -0.08], [0.13, 0.1]], y = lin('#ffdf45'), F = P.map(([a, b]) => [a, b, 0.31]), B = P.map(([a, b]) => [a, b, 0.2]), all = [...F, ...B], n = P.length; g.facets(all, [[0, 1, 2, 5], [0, 5, 6], [2, 3, 4, 5]], lin('#fff09a'), [0.6, 0.95, 0]); g.facets(all, P.map((_, k) => [k, k + n, ((k + 1) % n) + n, (k + 1) % n]).map((f) => f.reverse()), blend(y, lin('#ff8a10'), 0.5), [0.6, 0.6, 0]); return g; },
    prism() { const g = new Clay(), P = [], F = [], N = 6; P.push([0, 0, 0.24]); for (let k = 0; k < N; k++) { const a = ((k + 0.5) / N) * TAU; P.push([Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.2]); } for (let k = 0; k < N; k++) { const a = (k / N) * TAU + TAU / 12; P.push([Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.02]); } P.push([0, 0, -0.2]); for (let k = 0; k < N; k++) { const q = (k + 1) % N; F.push([0, 1 + k, 1 + q], [1 + k, 7 + k, 7 + q], [1 + k, 7 + q, 1 + q], [13, 7 + q, 7 + k]); } return g.facets(P, F, [1, 1, 1], [1, 0.3, 0.4]); },
    gloom(hp) { const g = new Clay(), t = ['#b9c0d2', '#8d96b0', '#6b7492'][Math.min(2, hp - 1)], d = ['#8c94ad', '#646d8a', '#434b69'][Math.min(2, hp - 1)]; g.block(0, 0, -0.02, 0.93, 0.93, 0.3, 0.12, (x, y) => blend(lin(d), lin(t), y + 0.5), [0.45, 0, 0.1], 4); g.cloud(0, 0.02, 0.15, 0.78, [[0, 0, 0, 0.23], [-0.24, -0.06, 0, 0.18], [0.25, -0.06, 0, 0.18], [-0.12, 0.13, 0, 0.18], [0.14, 0.12, 0, 0.17]], [t, d, '#3a4160'].map(lin).map((c, i) => (i ? c : blend(c, [1, 1, 1], 0.25))), [0.4, 0, 0.3], 0.5, 14); return g; },
    ice() { const g = new Clay(); return g.block(0, 0, 0.1, 0.95, 0.95, 0.52, 0.12, [1, 1, 1], [1, 0, 0], 4); },
    smog() { return new Clay().cloud(0, 0, 0, 1, [[0, 0, 0.02, 0.26], [-0.23, -0.06, 0, 0.2], [0.24, -0.04, 0, 0.2], [-0.1, 0.15, 0, 0.19], [0.15, 0.14, 0, 0.17], [0, -0.16, 0.05, 0.2]], ['#a58a86', '#6d5458', '#3b2c36'].map(lin), [0.55, 0, 0.2], 0.4, 16); },
    seed() { const g = new Clay(), b = ['#ffcf7a', '#c97f35', '#7a4318'].map(lin); g.puff((a) => 0.12 + 0.05 * Math.max(0, -Math.sin(a)) ** 3, 0.13, shade(b), [0.7, 0.05, 0.3], { y: -0.2, round: 2, seg: 40 }); g.tube([[0, -0.08, 0, 0.018], [0, 0.12, 0, 0.012]], lin('#f0dcb0'), [0.3, 0.1, 0], 6); for (let k = 0; k < 9; k++) { const a = mix(0.35, Math.PI - 0.35, k / 8), x = Math.cos(a) * 0.36, y = 0.1 + Math.sin(a) * 0.3, z = 0.05 * Math.sin(k * 2.4); g.tube([[0, 0.1, 0, 0.008], [x * 0.9, y * 0.93 + 0.01, z, 0.007]], lin('#fff4dc'), [0.2, 0.2, 0], 5); g.ball(x, y, z, 0.05, 0.05, 0.05, lin('#ffffff'), [0.2, 0.25, 0.5], 9, 7); } return g; },
    grey() { return new Clay().cloud(0, 0, 0, 2, [[0, 0, 0.02, 0.26], [-0.25, -0.07, 0, 0.19], [0.26, -0.07, 0, 0.19], [-0.13, 0.14, 0, 0.19], [0.14, 0.13, 0, 0.18], [-0.11, -0.13, 0.07, 0.17], [0.13, -0.13, 0.07, 0.17]], ['#b6bdd0', '#7a83a0', '#3f4766'].map(lin), [0.4, 0, 0.35], 0.5, 24); },
    sail() { const g = new Clay(), P = [[0, 0.62, 0], [0.42, 0.14, 0], [0, -0.6, 0], [-0.42, 0.14, 0], [0, 0.14, 0.12]]; g.facets(P, [[4, 0, 3]], [1, 1, 1], [0.4, 0.05, 0.5]); g.facets(P, [[4, 3, 2]], [0.86, 0.82, 0.9], [0.4, 0.05, 0.5]); g.facets(P, [[4, 2, 1]], [0.62, 0.55, 0.7], [0.4, 0.05, 0.5]); g.facets(P, [[4, 1, 0]], [0.86, 0.82, 0.9], [0.4, 0.05, 0.5]); return g; },
    ball() { return new Clay().ball(0, 0, 0, 0.5, 0.5, 0.5, [1, 1, 1], [0.6, 0.1, 0.4], 12, 8); }, chip() { return new Clay().puff((a) => 0.5 * (1 - 0.35 * Math.abs(Math.sin(a))), 0.13, () => [1, 1, 1], [0.6, 0.08, 0.6], { seg: 14, rings: 3 }); }, shard() { return new Clay().facets([[0, 0.55, 0], [0.32, -0.3, 0.12], [-0.3, -0.25, 0.14], [0, -0.1, -0.24]], [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]], [1, 1, 1], [1, 0.12, 0.6]); }, strip() { return new Clay().block(0, 0, 0, 1, 0.55, 0.06, 0.03, [1, 1, 1], [0.5, 0.1, 0.4], 1); }, starlet() { return new Clay().puff(starR(5, 0.5, 0.24, Math.PI / 2, 0.3), 0.18, () => [1, 1, 1], [0.7, 0.3, 0.4], { seg: 40, rings: 3 }); },
  };

  /* Break a finished shape into pieces of itself. Every triangle goes to the nearest of a few
     seeds, and each piece is closed towards its middle so it looks solid from all sides. */
  function shatter(clay, parts, seed = 5) {
    const r = dice(seed), P = clay.p, n = clay.i.length / 3, S = [], mid = (t) => { const [a, b, c] = [0, 1, 2].map((k) => clay.i[t * 3 + k] * 3); return [0, 1, 2].map((k) => (P[a + k] + P[b + k] + P[c + k]) / 3); };
    S.push([0, 0, 0]); for (let k = 1; k < parts; k++) { const a = (k / (parts - 1)) * TAU + r() * 0.5, d = 0.24 + r() * 0.1; S.push([Math.cos(a) * d, Math.sin(a) * d, 0]); }
    const out = S.map(() => []); for (let t = 0; t < n; t++) { const m = mid(t); let best = 0, bd = 9; S.forEach((s, k) => { const d = Math.hypot(m[0] - s[0], m[1] - s[1]) + (k ? 0 : 0.06); if (d < bd) { bd = d; best = k; } }); out[best].push(t); }
    return out.filter((l) => l.length > 3).map((list) => { const c = [0, 0, 0]; for (const t of list) { const m = mid(t); for (const k of [0, 1, 2]) c[k] += m[k] / list.length; } const g = new Clay(), map = new Map(), edges = new Map(), take = (v) => { if (!map.has(v)) map.set(v, g.v(P[v * 3] - c[0], P[v * 3 + 1] - c[1], P[v * 3 + 2] - c[2], clay.n[v * 3], clay.n[v * 3 + 1], clay.n[v * 3 + 2], [clay.c[v * 3], clay.c[v * 3 + 1], clay.c[v * 3 + 2]], [clay.m[v * 3], clay.m[v * 3 + 1], clay.m[v * 3 + 2]])); return map.get(v); };
      for (const t of list) { const v = [0, 1, 2].map((k) => clay.i[t * 3 + k]); g.i.push(...v.map(take)); for (const [a, b] of [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]]) { const k = a < b ? a + '_' + b : b + '_' + a; edges.set(k, edges.has(k) ? null : [a, b]); } }
      for (const e of edges.values()) if (e) { const [a, b] = e.map((v) => [0, 1, 2].map((k) => P[v * 3 + k] - c[k])), col = [0, 1, 2].map((k) => clay.c[e[0] * 3 + k] * 0.8 + 0.12), nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], l = Math.hypot(nx, ny, nz) || 1; g.i.push(...[b, a, [0, 0, 0]].map((q) => g.v(...q, -nx / l, -ny / l, -nz / l, col, [0.8, 0.12, 0.5]))); }
      return { clay: g, at: c }; });
  }

  /* All faces on one picture: a column for each sprite, a row for each mood. */
  const MOODS = ['calm', 'blink', 'joy', 'oh', 'grump', 'worry'], FACES = { sun: [0, 1.06], drop: [1, 1.02], leaf: [2, 1.02], moon: [3, 0.94], kite: [4, 0.96], cloud: [5, 1.05], gloom: [6, 0.9], grey: [7, 0.62] };
  async function faces() { const S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S * 8; const c = cv.getContext('2d'), jobs = []; for (const [k, [col, s]] of Object.entries(FACES)) MOODS.forEach((m, row) => { const blush = { sun: '#ff7a3d', cloud: '#ff8fb0' }[k], svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="20 20 60 60">${FW.art.face(50, 47, s * 1.12, m, { blush, blushA: k === 'gloom' || k === 'grey' ? 0.2 : 0.55, gap: k === 'moon' ? 10 : undefined })}</svg>`; jobs.push(new Promise((ok) => { const i = new Image(); i.onload = () => { c.drawImage(i, col * S, row * S, S, S); ok(); }; i.onerror = ok; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); })); }); await Promise.all(jobs); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }

  Object.assign(T3, { shatter, Clay, SHAPES, MOODS, FACES, faces, shared, LIGHTING, PIECE_VS, PIECE_FS, PRISM_FS, ICE_FS, FACE_VS, FACE_FS, PROP_VS, PROP_FS, lin, blend, dice, clamp, mix, outline });
})(typeof globalThis !== 'undefined' ? globalThis : this);
