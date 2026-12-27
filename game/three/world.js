/* The 3D stage. It stands in for gfx.js: the same calls, drawn with real depth.

   One unit is one tile. The board stands upright at the origin and leans back a little; the
   landscape lies around it. Everything on or near the board is placed in the board's own space:
   x to the right, y up, z towards the player. Calls that come from the 2D code give page
   pixels, which `at` turns into that space. */
(function (root) {
  'use strict';
  const FW = root.FW, T3 = FW.T3, { clamp, mix, lin } = T3, TAU = Math.PI * 2;
  const LENS = 25, LEAN = (9 * Math.PI) / 180, PITCH = (3 * Math.PI) / 180;
  const TINY = 1e-4;

  const FULL_VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

  /* Flat pieces of light and shade: glows, rings, sparks, shadows, puffs. Drawn by formula. */
  const FLAT_VS = `attribute vec3 iPos; attribute vec4 iBox; /* w, h, turn, shape */ attribute vec4 iCol; varying vec2 vQ; varying vec4 vC; varying float vS;
void main(){ vQ=position.xy*2.; vC=iCol; vS=iBox.w; float c=cos(iBox.z), s=sin(iBox.z); vec2 q=position.xy*iBox.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(iPos+vec3(q.x*c-q.y*s,q.x*s+q.y*c,0.),1.); }`;
  const FLAT_FS = `precision mediump float; varying vec2 vQ; varying vec4 vC; varying float vS;
void main(){ float r=length(vQ), a=0.;
  if(vS<.5) a=smoothstep(1.,.25,r);
  else if(vS<1.5) a=exp(-r*r*5.)*smoothstep(1.,.7,r);
  else if(vS<2.5) a=smoothstep(1.,.94,r);
  else if(vS<3.5) { float d=abs(r-.84); a=smoothstep(.15,.0,d)*.55+smoothstep(.05,.0,d); }
  else if(vS<4.5) { vec2 q=abs(vQ); a=clamp(.06/(q.x*q.y*9.+.06)-.12,0.,1.)*smoothstep(1.,.2,r); }
  else if(vS<5.5) a=pow(max(0.,1.-abs(vQ.y)),2.2)*smoothstep(1.,.8,abs(vQ.x));
  else if(vS<6.5) a=smoothstep(.5,.2,abs(vQ.y))*smoothstep(1.,.9,abs(vQ.x));
  else if(vS<7.5) a=1.;
  else { float k=.5+.5*sin(atan(vQ.y,vQ.x)*5.+1.3); a=smoothstep(1.,.35,r*(1.+.22*k)); }
  a*=vC.a; if(a<.003) discard; gl_FragColor=vec4(vC.rgb*a,a*float(OVER)); }`;
  const SHAPE = { dot: 0, glow: 1, disc: 2, ring: 3, spark: 4, soft: 5, beam: 6, flat: 7, puff: 8 };
  const CHUNK = { leaf: 'chip', petal: 'chip', drip: 'ball', shard: 'shard', strip: 'strip', starlet: 'starlet', flake: 'starlet', chevron: 'chip' };

  const LINE_VS = 'attribute vec4 aCol; attribute float aSide; varying vec4 vC; varying float vS; void main(){ vC=aCol; vS=aSide; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  const LINE_FS = 'precision mediump float; varying vec4 vC; varying float vS; void main(){ float k=1.-abs(vS), a=vC.a*(k*k*.75+pow(k,7.)*.9); gl_FragColor=vec4(vC.rgb*a+vec3(pow(k,12.)*vC.a*.7),0.); }';
  const TEXT_VS = 'attribute vec3 iPos; attribute vec4 iBox; attribute vec4 iUv; varying vec2 vUv; varying float vA; void main(){ vUv=mix(iUv.xy,iUv.zw,vec2(uv.x,1.-uv.y)); vA=iBox.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(iPos+vec3(position.xy*iBox.xy,0.),1.); }';
  const TEXT_FS = 'precision mediump float; uniform sampler2D uMap; varying vec2 vUv; varying float vA; void main(){ vec4 c=texture2D(uMap,vUv); if(c.a<.02) discard; gl_FragColor=vec4(c.rgb,c.a*vA); }';

  const DOWN_FS = 'precision highp float; varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx; uniform float uCut; vec3 g(vec2 o){ vec3 c=min(texture2D(uMap,vUv+o*uPx).rgb,vec3(6.)); if(uCut>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut+.55,l); } return c; } void main(){ gl_FragColor=vec4((g(vec2(0.))*4.+g(vec2(-1.))+g(vec2(1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.)))/8.,1.); }';
  const UP_FS = 'precision highp float; varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx; uniform float uGain; vec3 g(float x,float y){ return texture2D(uMap,vUv+vec2(x,y)*uPx).rgb; } void main(){ gl_FragColor=vec4((g(-2.,0.)+g(2.,0.)+g(0.,2.)+g(0.,-2.)+2.*(g(-1.,1.)+g(1.,1.)+g(1.,-1.)+g(-1.,-1.)))/12.*uGain,1.); }';
  /* The final picture: bent air, glow, a gentle film curve that keeps colours rich, vignette. */
  const LAST_FS = `precision highp float; varying vec2 vUv; uniform sampler2D uMap, uGlow; uniform vec4 uRes, uWave, uTone; uniform float uWarm;
vec3 film(vec3 c){ float p=max(c.r,max(c.g,c.b)); const float s=.74; if(p<s) return c; float d=1.-s, q=1.-d*d/(p+d-s); c*=q/p; float g=1.-1./(.18*(p-q)+1.); return mix(c,vec3(q),g); }
vec3 code(vec3 c){ return mix(12.92*c,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); }
float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec2 px=vUv*uRes.xy, off=vec2(0.); float b=0.; if(uWave.w>0.){ vec2 d=px-uWave.xy; float r=length(d)+.001, w=uRes.y*.055, x=(r-uWave.z)/w; b=exp(-x*x)*uWave.w; off=-d/r*b; }
  vec2 a=(px+off)/uRes.xy; vec3 c=texture2D(uMap,a).rgb; if(b>.5){ c.r=texture2D(uMap,(px+off*1.2)/uRes.xy).r; c.b=texture2D(uMap,(px+off*.8)/uRes.xy).b; }
  c+=texture2D(uGlow,vUv).rgb*uRes.z; c=mix(c,c*vec3(1.2,.98,.74)+vec3(.05,.02,0.),uWarm); vec2 v=vUv-.5; c*=1.-dot(v,v)*.42; c=code(film(c)); c=mix(c,1.-(1.-c)*(1.-uTone.rgb),uTone.a); gl_FragColor=vec4(c+(grain(gl_FragCoord.xy)-.5)/255.,1.); }`;

  /* Rain and snow live entirely on the graphics chip: each drop falls, leaves the picture and starts again. */
  const FALL_VS = `attribute vec4 aSeed; uniform float uTime, uFast, uLong, uWide, uSlant, uSway; uniform vec3 uBox, uMid; varying float vK; varying vec2 vQ;
void main(){ float z=.55+aSeed.w*.75; vec3 p=aSeed.xyz*uBox; p.y=mod(p.y-uTime*uFast*z,uBox.y); p.x=mod(p.x+uSlant*(uBox.y-p.y)+uSway*sin(uTime*.8+aSeed.w*40.+p.y*.4),uBox.x); p+=uMid-uBox*.5; vec4 v=viewMatrix*vec4(p,1.);
  vec2 q=position.xy*vec2(uWide,uLong*z); float s=atan(uSlant)*.98; q=vec2(q.x*cos(s)-q.y*sin(s),q.x*sin(s)+q.y*cos(s)); v.xy+=q; vQ=position.xy*2.; vK=(.35+.65*aSeed.w); gl_Position=projectionMatrix*v; }`;
  const FALL_FS = 'precision mediump float; uniform vec4 uCol; uniform float uRound; varying float vK; varying vec2 vQ; void main(){ float a=uRound>.5?smoothstep(1.,.2,length(vQ)):(1.-abs(vQ.x))*smoothstep(-1.,.8,vQ.y)*smoothstep(1.,.85,vQ.y); gl_FragColor=vec4(uCol.rgb,uCol.a*a*vK); }';

  /* A funnel of wind: a twisted tube with hard-edged streaks, thin at the foot and wide at the top. */
  const FUNNEL_VS = `uniform vec3 uFoot; uniform vec4 uF; /* height, width, time, sway */ varying vec2 vQ; varying float vE;
void main(){ float h=uv.y, a=uv.x*6.2831853, r=(.12+h*h*.95+.06*sin(h*14.-uF.z*9.))*uF.y; vec3 axis=vec3(0.,.8,.6); vec3 p=uFoot+axis*h*uF.x; p.x+=sin(h*3.2-uF.z*5.)*.22*h+uF.w*h*2.; vec3 u=vec3(1.,0.,0.), v=vec3(0.,.55,-.75); p+=(u*cos(a)+v*sin(a))*r; vQ=vec2(uv.x,h); vec4 m=modelViewMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*(u*cos(a)+v*sin(a))); vE=abs(n.z); gl_Position=projectionMatrix*m; }`;
  const FUNNEL_FS = `precision highp float; varying vec2 vQ; varying float vE; uniform vec4 uF; uniform float uA, uIn; float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p,float w){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 j=vec2(mod(i.x,w),i.y), k=vec2(mod(i.x+1.,w),i.y); return mix(mix(h2(j),h2(k),f.x),mix(h2(j+vec2(0,1)),h2(k+vec2(0,1)),f.x),f.y); }
void main(){ float t=uF.z; vec2 q=vec2(fract(vQ.x+vQ.y*1.6-t*1.7*uIn),vQ.y); float a=n2(q*vec2(6.,5.)+vec2(0.,-t*3.),6.), b=n2(fract(q+vec2(.37,0.))*vec2(12.,11.)+vec2(0.,-t*5.),12.); float s=smoothstep(.46,.52,a*.62+b*.42+(.5-vE)*.22); float edge=smoothstep(0.,.08,vQ.y)*smoothstep(1.,.72,vQ.y); vec3 c=mix(vec3(.2,.5,.6),vec3(.62,.8,.86),smoothstep(.5,.72,a*.6+b*.45)); gl_FragColor=vec4(c,1.)*(s*edge*uA*(.5+.35*uIn)); }`;

  class World {
    constructor(canvas, flat) {
      this.canvas = canvas; this.flat = flat; // the 2D painter, for its sheet of small pictures
      const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }));
      r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
      this.w = this.h = 1; this.dpr = 1; this.maxDpr = 2; this.glowOn = true; this.wavesOn = true; this.fine = 1;
      this.clear = 1; this.flash = 0; this.flashX = 0.5; this.warm = 0; this.open = 0; this.tone = [1, 1, 1, 0]; this.lit = 0; this.ease = 1; this.calm = 1; this.waves = []; this.shake = { x: 0, y: 0, r: 0, z: 1 }; this.lean = [0, 0]; this.leanTo = [0, 0]; this.drift = 0; this.gale = 0; this.dark = 0; this.darkTo = 0; this.z = 0.7; this.push = 0;
      this.body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; this.swingTo = [0, 0, 0, 0]; this.swung = [0, 0, 0, 0]; this.calmBoard = false; this.place = null; this.map = { ox: 0, oy: 0, u: 60, W: 8, H: 8 }; this.regions = flat.regions; this.sheetCanvas = flat.sheetCanvas;
      this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.camera = new THREE.PerspectiveCamera(LENS, 1, 1, 220); this.board = new THREE.Group(); this.board.rotation.x = -LEAN; this.land = new THREE.Group(); this.scene.add(this.board, this.land);
      this.U = T3.shared(); const v3 = (x, y, z) => new THREE.Vector3(x, y, z); Object.assign(this.U.uKey, { value: v3(-0.42, 0.66, 0.62).normalize() }); this.U.uKeyC.value = v3(1, 0.97, 0.9); this.U.uSkyC.value = v3(0.6, 0.7, 1); this.U.uGroundC.value = v3(0.3, 0.3, 0.4); this.U.uRimC.value = v3(0.8, 0.9, 1); this.U.uFog.value = v3(0.6, 0.7, 0.9); this.U.uFogAt.value = new THREE.Vector4(30, 90, 0.8, 0); this.U.uWind.value = new THREE.Vector4(1, 0, 0.12, 0);
      this.U.uLightP.value = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)); this.U.uLightC.value = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)); this.lamps = [];
      { const V = (x, y, z) => ({ value: v3(x, y, z) }); this.B = { ...this.U, uKeyC: V(0.9, 0.87, 0.83), uSkyC: V(0.36, 0.4, 0.7), uGroundC: V(0.24, 0.22, 0.5), uRimC: V(0.4, 0.48, 0.85) }; } // light for the board and its pieces
      this.meshes = {}; this.tmp = { m: new THREE.Matrix4(), p: v3(), q: new THREE.Quaternion(), e: new THREE.Euler(), s: v3() };
    }

    material(vs, fs, o = {}) { return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...(o.board ? this.B : this.U), ...(o.uniforms || {}) }, transparent: !!o.clear, depthWrite: !o.clear, depthTest: o.test !== false, side: o.both ? THREE.DoubleSide : THREE.FrontSide, defines: o.defines || {}, ...(o.add !== undefined ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: o.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor } : {}) }); }
    get propMat() { return this._prop || (this._prop = this.material(T3.PROP_VS, T3.PROP_FS, { both: true })); }

    /* ---- Getting ready ---- */
    async load() {
      const names = ['sun', 'drop', 'leaf', 'moon', 'kite', 'cloud', 'gust', 'comet', 'thunder', 'prism', 'gloom1', 'gloom2', 'gloom3', 'smog', 'seed', 'grey', 'ice', 'sail', 'ball', 'chip', 'shard', 'strip', 'starlet'], small = new Set(['sail', 'ball', 'chip', 'shard', 'strip', 'starlet']);
      const solid = this.material(T3.PIECE_VS, T3.PIECE_FS, { both: true, board: true }), prism = this.material(T3.PIECE_VS, T3.PRISM_FS, { board: true }), ice = this.material(T3.PIECE_VS, T3.ICE_FS, { clear: true, board: true });
      for (const n of names) { const g = (n.startsWith('gloom') ? T3.SHAPES.gloom(+n[5]) : T3.SHAPES[n]()).build(), max = small.has(n) ? 700 : 90, m = new THREE.InstancedMesh(g, n === 'prism' ? prism : n === 'ice' ? ice : solid, max); g.setAttribute('iLook', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = n === 'ice' ? 6 : small.has(n) ? 7 : 3; m.count = 0; if (small.has(n)) { g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage)); m.material = this.chunkMat || (this.chunkMat = this.material(T3.PIECE_VS.replace('attribute vec4 iLook;', 'attribute vec4 iLook; attribute vec3 iTint;').replace('vC=color;', 'vC=color*iTint;'), T3.PIECE_FS, { both: true, board: true })); } m.max = max; this.meshes[n] = m; this.board.add(m); await FW.nap(); }
      // Sprites that can break, and the tiles of the board, each a block of its own.
      this.frags = {}; const cuts = this.fine > 1 ? 9 : 6; for (const k of ['sun', 'drop', 'leaf', 'moon', 'kite', 'cloud', 'gloom1', 'ice', 'smog']) { const d = T3.detail; T3.detail = d * 0.62; const c = k === 'gloom1' ? T3.SHAPES.gloom(1) : T3.SHAPES[k](); T3.detail = d; this.frags[k] = T3.shatter(c, cuts, k.length * 7 + 3).map((f, i) => { const n = k + '~' + i; this._stock(n, f.clay.build(), 130, k === 'ice' ? ice : solid, 7); return { n, at: f.at }; }); await FW.nap(); }
      { const t = new T3.Clay(); t.block(0, 0, 0, 0.95, 0.95, 0.34, 0.1, (a, b, c) => (c < -0.2 ? [0.55, 0.6, 0.9] : [0.86 + b * 0.24, 0.86 + b * 0.24, 0.9 + b * 0.2]), [0.22, 0.4, 0.05], 3); this._stock('tile', t.build(), 90, this.chunkMat, 2, true); const p = new T3.Clay(); const L = [[0, 0, 0, 0.34]], q = T3.dice(9); for (let i = 0; i < 13; i++) { const z = 1 - (2 * (i + 0.5)) / 13, a = i * 2.4, c = Math.sqrt(1 - z * z), d = 0.26 + q() * 0.07; L.push([Math.cos(a) * c * d, Math.sin(a) * c * d, z * d, 0.17 + q() * 0.09]); } p.cloud(0, 0, 0, 1, L, [[1.12, 1.12, 1.12], [0.86, 0.86, 0.9], [0.5, 0.5, 0.62]], [0, 0.02, 0.5], 0.3, this.fine > 1 ? 11 : 8); this._stock('fluff', p.build(), 420, this.chunkMat, 7, true); }
      const fg = new THREE.PlaneGeometry(0.6, 0.6); this.faceMap = await T3.faces(); const fm = (this.faceMesh = new THREE.InstancedMesh(fg, this.material(T3.FACE_VS, T3.FACE_FS, { clear: true, uniforms: { uMap: { value: this.faceMap } } }), 100)); fg.setAttribute('iFace', new THREE.InstancedBufferAttribute(new Float32Array(400), 4).setUsage(THREE.DynamicDrawUsage)); fm.frustumCulled = false; fm.renderOrder = 5; fm.count = 0; fm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.board.add(fm);
      const quads = (max, attrs, mat, order) => { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv; for (const [n, k] of attrs) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.max = max; m.n = 0; this.board.add(m); return m; };
      const A = [['iPos', 3], ['iBox', 4], ['iCol', 4]]; this.under = quads(260, A, this.material(FLAT_VS, FLAT_FS, { clear: true, add: false, defines: { OVER: 1 } }), 2); this.over = quads(900, A, this.material(FLAT_VS, FLAT_FS, { clear: true, add: false, defines: { OVER: 1 } }), 8); this.light = quads(2200, A, this.material(FLAT_VS, FLAT_FS, { clear: true, add: true, defines: { OVER: 0 } }), 9);
      const sheet = new THREE.CanvasTexture(this.sheetCanvas); sheet.flipY = false; sheet.colorSpace = THREE.SRGBColorSpace; this.text = quads(260, [['iPos', 3], ['iBox', 4], ['iUv', 4]], this.material(TEXT_VS, TEXT_FS, { clear: true, test: false, uniforms: { uMap: { value: sheet } } }), 12);
      const MAX = 5200, lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(MAX * 8), 4).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(MAX * 2).map((_, i) => (i % 2 ? 1 : -1)), 1)); const ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3], i * 6); lg.setIndex(new THREE.BufferAttribute(ix, 1)); this.lines = new THREE.Mesh(lg, this.material(LINE_VS, LINE_FS, { clear: true, add: true, both: true })); this.lines.frustumCulled = false; this.lines.renderOrder = 10; this.lines.n = 0; this.lines.max = MAX; this.board.add(this.lines);
      this._passes();
    }

    /* A shape that can be drawn many times. */
    _stock(n, g, max, mat, order, tint) { const m = new THREE.InstancedMesh(g, mat, max); g.setAttribute('iLook', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); if (tint) g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = order; m.count = 0; m.max = max; this.meshes[n] = m; this.board.add(m); }

    /* Show a tornado this frame. */
    funnel(x, y, h, w, a, t, sway) { if (!this.funnels) { const g = new THREE.CylinderGeometry(1, 1, 1, 40, 26, true); this.funnels = Array.from({ length: 4 }, () => [1, -0.7].map((k) => { const m = new THREE.Mesh(g, this.material(FUNNEL_VS, FUNNEL_FS, { clear: true, add: false, both: true, uniforms: { uFoot: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector4() }, uA: { value: 0 }, uIn: { value: k } } })); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; this.board.add(m); return m; })); } const f = this.funnels[this.funnelN++]; if (!f || a < 0.02) return; f.forEach((m, i) => { const u = m.material.uniforms; u.uFoot.value.set(x, y, 0.05); u.uF.value.set(h, w * (i ? 0.72 : 1), t, sway); u.uA.value = a; m.visible = true; }); }

    /* ---- The board's body ----
       Tiles hang on springs and pull on their neighbours, so a hit runs through the board as a
       wave. The board as a whole hangs on springs too, and tips towards whatever strikes it. */
    tiles(W, H, real, tone) { this.T = { W, H, real, tone, z: new Float32Array(W * H), v: new Float32Array(W * H), f: new Float32Array(W * H), ft: new Float32Array(W * H), g: new Float32Array(W * H), c: new Float32Array(W * H * 3) }; }
    /* Push the board at a point: `power` below zero presses in, above zero lifts. */
    kick(x, y, power, reach = 1.2) { const T = this.T; if (!T || this.calmBoard) return; for (let i = 0; i < T.z.length; i++) { const dx = (i % T.W) + 0.5 - T.W / 2 - x, dy = T.H / 2 - ((i / T.W) | 0) - 0.5 - y, d = Math.hypot(dx, dy) / reach; if (d < 2.4) T.v[i] += power * Math.exp(-d * d); } }
    punch(x, y, power) { if (this.calmBoard) return; const B = this.body, W = this.map.W; B.vx += (-y / W) * power * 2.4; B.vy += (x / W) * power * 2.4; B.vz -= power * 2.2; }
    /* Turn a tile over; it lands the right way up after a full turn. */
    flip(x, y, turns = 1, c) { const T = this.T; if (!T) return; const i = this.tileAt(x, y); if (i < 0) return; if (!this.calmBoard) T.ft[i] += turns * TAU; if (c) this.light1(i, c, 1); }
    tileAt(x, y) { const T = this.T, c = Math.floor(x + T.W / 2), r = Math.floor(T.H / 2 - y); return c < 0 || r < 0 || c >= T.W || r >= T.H || !T.real[r * T.W + c] ? -1 : r * T.W + c; }
    light1(i, c, a) { const T = this.T; if (i < 0 || !T) return; T.g[i] = Math.max(T.g[i], a); T.c[i * 3] = c[0]; T.c[i * 3 + 1] = c[1]; T.c[i * 3 + 2] = c[2]; }
    glowTile(x, y, c, a = 1) { this.light1(this.tileAt(x, y), c, a); }
    /* Height and slope of the board under a point. */
    ground(x, y) { const T = this.T; if (!T) return [0, 0, 0]; const fx = clamp(x + T.W / 2 - 0.5, 0, T.W - 1.001), fy = clamp(T.H / 2 - y - 0.5, 0, T.H - 1.001), c = fx | 0, r = fy | 0, u = fx - c, v = fy - r, Z = T.z, a = Z[r * T.W + c], b = Z[r * T.W + Math.min(c + 1, T.W - 1)], d = Z[Math.min(r + 1, T.H - 1) * T.W + c], e = Z[Math.min(r + 1, T.H - 1) * T.W + Math.min(c + 1, T.W - 1)]; return [(a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v, (b - a) * (1 - v) + (e - d) * v, (a - d) * (1 - u) + (b - e) * u]; }
    _body(dt) {
      const T = this.T, B = this.body, n = Math.max(1, Math.ceil(dt / 7)), h = Math.min(dt, 50) / 1000 / n;
      for (let q = 0; q < n; q++) { for (const k of ['x', 'y', 'z']) { B['v' + k] += (-(k === 'z' ? 170 : 120) * B[k] - (k === 'z' ? 11 : 7.5) * B['v' + k]) * h; B[k] += B['v' + k] * h; }
        if (T) { const { W, H, z, v, real } = T; for (let i = 0; i < z.length; i++) { if (!real[i]) continue; const c = i % W, r = (i / W) | 0; let sum = 0, m = 0; if (c && real[i - 1]) { sum += z[i - 1]; m++; } if (c < W - 1 && real[i + 1]) { sum += z[i + 1]; m++; } if (r && real[i - W]) { sum += z[i - W]; m++; } if (r < H - 1 && real[i + W]) { sum += z[i + W]; m++; } v[i] += ((m ? sum / m - z[i] : 0) * 330 - z[i] * 62 - v[i] * 3.6) * h; } for (let i = 0; i < z.length; i++) z[i] = clamp(z[i] + v[i] * h, -0.62, 1.1); } }
      if (T) for (let i = 0; i < T.f.length; i++) { T.f[i] += (T.ft[i] - T.f[i]) * (1 - Math.exp(-dt / 105)); if (Math.abs(T.ft[i] - T.f[i]) < 0.01 && T.ft[i]) T.f[i] = T.ft[i] = 0; T.g[i] *= Math.exp(-dt / 330); }
      const w = this.swingTo, s = this.swung, e = 1 - Math.exp(-dt / (Math.hypot(...w) > Math.hypot(...s) ? 290 : 620)); for (const k of [0, 1, 2, 3]) { s[k] += (w[k] - s[k]) * e; w[k] = 0; }
      this.board.rotation.set(-LEAN + clamp(B.x, -0.3, 0.3), clamp(B.y, -0.3, 0.3), 0); this.board.position.z = clamp(B.z, -1.2, 0.8);
    }
    _tiles() { const T = this.T; if (!T || !this.tray || !this.tray.visible) return; const { W, H, z, f, g, c, tone, real } = T; for (let i = 0; i < z.length; i++) { if (!real[i]) continue; const x = (i % W) + 0.5 - W / 2, y = H / 2 - ((i / W) | 0) - 0.5, G = this.ground(x + 0.001, y), a = g[i], t = tone[i], q = Math.abs(Math.sin(f[i] / 2)); this.piece('tile', x, y, -0.34 + z[i] + q * 0.75, 1, 1, 1, clamp(-G[2] * 0.7, -0.5, 0.5) + f[i], clamp(-G[1] * 0.7, -0.5, 0.5), 0, 0, 1, a * 0.42, [mix(t[0], c[i * 3], a), mix(t[1], c[i * 3 + 1], a), mix(t[2], c[i * 3 + 2], a)]); } }
    /* The camera walks round the board: sideways, up and closer. `wide` opens the lens while
       keeping the board the same size, so whatever comes towards the player grows enormous. */
    swing(yaw, pitch = 0, closer = 0, wide = 0) { if (this.calmBoard) return; const w = this.swingTo; /* once the camera has set off to one side, it stays on that side */ if (Math.abs(this.swung[0]) > 0.05) yaw = Math.abs(yaw) * Math.sign(this.swung[0]); else if (w[0]) yaw = Math.abs(yaw) * Math.sign(w[0]); if (Math.abs(yaw) > Math.abs(w[0])) w[0] = yaw; if (Math.abs(pitch) > Math.abs(w[1])) w[1] = pitch; if (Math.abs(closer) > Math.abs(w[2])) w[2] = closer; w[3] = Math.max(w[3], wide); }

    _passes() {
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.tri = tri;
      const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }), T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() }), V4 = () => ({ value: new THREE.Vector4() });
      const colours = () => ({ value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }), sky = FW.SKY_FS.replace('#version 300 es', '').replace('uniform vec4 uD;', 'uniform float uHz; uniform vec4 uD;').split('y*1.2').join('y*uHz').replace('o=vec4(col,1.);', 'col=pow(max(col,0.),vec3(2.2)); o=vec4(col*(1.+2.4*smoothstep(uB.z,uB.z*.8,ds)*sunny),1.);');
      this.P = { down: pass(DOWN_FS, { uMap: T(), uPx: V2(), uCut: { value: 0 } }), up: pass(UP_FS, { uMap: T(), uPx: V2(), uGain: { value: 1 } }), last: pass(LAST_FS, { uMap: T(), uGlow: T(), uRes: V4(), uWave: V4(), uTone: V4(), uWarm: { value: 0 } }),
        sky: new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: sky, depthTest: false, depthWrite: false, uniforms: { uSky: colours(), uGrey: colours(), uLit: { value: new THREE.Vector3() }, uShade: { value: new THREE.Vector3() }, uGlowC: { value: new THREE.Vector3() }, uA: V4(), uB: V4(), uC: V4(), uD: V4(), uHz: { value: 2.4 } } }) };
      this.back = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,.99999,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D uMap; uniform float uDark; void main(){ gl_FragColor=vec4(texture2D(uMap,vUv).rgb*(1.-uDark*.78),1.); }', uniforms: { uMap: T(), uDark: this.U.uDark }, depthWrite: false })); this.back.frustumCulled = false; this.back.renderOrder = 5; this.scene.add(this.back);
      this.quad = new THREE.Mesh(tri, this.P.last); this.quad.frustumCulled = false; this.flatScene = new THREE.Scene(); this.flatScene.add(this.quad); this.eye = new THREE.Camera(); this.targets = {};
      const one = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); one.needsUpdate = true; this.none = one;
    }
    _target(name, w, h, o = {}) { w = Math.max(1, w | 0); h = Math.max(1, h | 0); let t = this.targets[name]; const s = o.samples || 0; if (t && t.width === w && t.height === h && t.samples === s) return t; if (t) t.dispose(); t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: !!o.depth, samples: s, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false }); return (this.targets[name] = t); }
    _run(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.flatScene, this.eye); }

    /* ---- Places ---- */
    async setPlace(id) { if (this.place === id) return; this.place = id; const old = this.scenery; const next = await T3.places.build(this, id); if (this.place !== id) { next.dispose(); return; } if (old) { this.land.remove(old.group); old.dispose(); } this.scenery = next; this.land.add(next.group); this._mood(id); this._seat(); }
    _mood(id) { const m = T3.places.MOOD[id], U = this.U, s = FW.scenes[id], set = (u, h, k = 1) => { const c = typeof h === 'string' ? lin(h) : h; u.value.set(c[0] * k, c[1] * k, c[2] * k); }; set(U.uKeyC, m.key, m.keyK); set(U.uSkyC, m.sky, m.skyK || 0.8); set(U.uGroundC, m.ground, 0.7); set(U.uRimC, m.rim, m.rimK || 0.8); set(U.uFog, m.fog, m.fogK || 1); this.haze = m.fogAt; U.uWind.value.set(...m.wind, 0); const k = this.P.sky.uniforms, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), w = FW.WEATHER[id]; s.sky.forEach((h, i) => k.uSky.value[i].set(...hex(h))); s.grey.forEach((h, i) => k.uGrey.value[i].set(...hex(h))); k.uLit.value.set(...w.lit); k.uShade.value.set(...w.shade); k.uGlowC.value.set(...hex(s.glow)); this.weather = w; }

    /* ---- The camera ---- */
    resize(w, h) { const d = Math.min(root.devicePixelRatio || 1, this.maxDpr, Math.max(1, Math.sqrt(3.4e6 / (w * h)))); if (w === this.w && h === this.h && d === this.dpr) return; this.w = w; this.h = h; this.dpr = d; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * d), Math.round(h * d), false); this._aim(); }
    /* Put the board exactly where the page has room for it. */
    fit(ox, oy, u, W, H) { this.map = { ox, oy, u, W, H }; this._aim(); }
    _aim() { const { ox, oy, u, W, H } = this.map, c = this.camera, w = this.w, h = this.h, D = h / (2 * Math.tan((LENS * Math.PI) / 360) * u); this.far = D; const px = ox + (W * u) / 2, py = oy + (H * u) / 2; c.aspect = w / h; c.setViewOffset(w, h, w / 2 - px, h / 2 - py, w, h); c.near = Math.max(1, D - 16); c.far = D + 170; this._camera(); c.updateProjectionMatrix(); this.horizon = clamp(1 - (py - (Math.tan(PITCH) / Math.tan((LENS * Math.PI) / 360)) * (h / 2)) / h, 0.2, 0.98); this._seat(); }
    _camera() { const c = this.camera, u = this.map.u, w = this.swung, lens = LENS + 34 * w[3], D = (this.h / (2 * Math.tan((lens * Math.PI) / 360) * u)) * (1 - this.push * 0.05 - w[2]), s = this.shake, a = w[0], p = PITCH + w[1], cp = Math.cos(p); c.position.set(Math.sin(a) * cp * D - s.x / u, Math.sin(p) * D + s.y / u, Math.cos(a) * cp * D); c.rotation.order = 'YXZ'; c.rotation.set(-p, a, 0); this.near = D; if (Math.abs(c.fov - lens) > 0.02) { c.fov = lens; c.near = Math.max(0.6, D - 17); c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
    /* The ground meets the foot of the board, whatever its size. */
    _seat() { const { H, W } = this.map; this.land.position.set(-this.lean[0] * 0.5, -H / 2 - 0.62, 0); if (this.scenery && this.scenery.fit) this.scenery.fit(W, H, this.w / this.h, this.w / this.map.u); }

    at(x, y) { const m = this.map; return [(x - m.ox) / m.u - m.W / 2, m.H / 2 - (y - m.oy) / m.u]; }
    toScreen(x, y, z = 0) { const p = this.tmp.p.set(x, y, z); this.board.updateMatrixWorld(); p.applyMatrix4(this.board.matrixWorld).project(this.camera); return [((p.x + 1) / 2) * this.w, ((1 - p.y) / 2) * this.h]; }
    /* From a finger on the glass to a point on the board. */
    toBoard(px, py) { if (!this.ray) this.ray = new THREE.Raycaster(); this.ray.setFromCamera({ x: (px / this.w) * 2 - 1, y: 1 - (py / this.h) * 2 }, this.camera); const o = this.ray.ray.origin, d = this.ray.ray.direction, n = [0, Math.sin(LEAN), Math.cos(LEAN)], t = -(o.y * n[1] + o.z * n[2]) / (d.y * n[1] + d.z * n[2]), X = o.x + d.x * t, Y = o.y + d.y * t, Z = o.z + d.z * t; return [X, Y * Math.cos(LEAN) - Z * Math.sin(LEAN)]; }

    /* ---- Queueing for this frame ---- */
    begin() { for (const n in this.meshes) this.meshes[n].count = 0; this.faceMesh.count = 0; for (const q of [this.under, this.over, this.light, this.text]) q.n = 0; this.lines.n = 0; this.lamps.length = 0; this.funnelN = 0; if (this.funnels) for (const f of this.funnels) for (const m of f) m.visible = false; if (this.tray) this.tray.visible = false; this.darkTo = 0; this.push = 0; }
    piece(name, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, white = 0, a = 1, glow = 0, tint) { const m = this.meshes[name], i = m.count; if (i >= m.max || a <= 0.01) return; const t = this.tmp; t.m.compose(t.p.set(x, y, z), t.q.setFromEuler(t.e.set(rx, ry, rz)), t.s.set(sx || TINY, sy || TINY, sz || TINY)); t.m.toArray(m.instanceMatrix.array, i * 16); const l = m.geometry.attributes.iLook.array; l[i * 4] = white; l[i * 4 + 1] = a; l[i * 4 + 2] = glow * this.calm; l[i * 4 + 3] = i; if (tint && m.geometry.attributes.iTint) m.geometry.attributes.iTint.array.set(tint, i * 3); m.count = i + 1; }
    face(key, mood, x, y, z, sx, sy, rx, ry, rz, a, white) { const m = this.faceMesh, i = m.count; if (i >= 100 || a <= 0.05) return; const t = this.tmp, f = T3.FACES[key]; if (!f) return; t.m.compose(t.p.set(x, y, z), t.q.setFromEuler(t.e.set(rx, ry, rz)), t.s.set(sx, sy, 1)); t.m.toArray(m.instanceMatrix.array, i * 16); m.geometry.attributes.iFace.array.set([f[0], Math.max(0, T3.MOODS.indexOf(mood)), a, white], i * 4); m.count = i + 1; }
    quad3(q, shape, x, y, z, w, h, rot, r, g, b, a) { if (q.n >= q.max || a <= 0.003) return; const i = q.n++, A = q.geometry.attributes, p = A.iPos.array, s = A.iBox.array, c = A.iCol.array; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; s[i * 4] = w; s[i * 4 + 1] = h; s[i * 4 + 2] = rot; s[i * 4 + 3] = shape; c[i * 4] = r; c[i * 4 + 1] = g; c[i * 4 + 2] = b; c[i * 4 + 3] = a; }
    /* Like an eye getting used to brightness: the more light there is, the gentler each new
       glow becomes, and it recovers slowly. This keeps big combinations from strobing. */
    glow(x, y, z, size, c, a, shape = 1, rot = 0, h = size) { this.lit += Math.min(30, size * h) * a * (shape === 3 ? 0.3 : 1); this.quad3(this.light, shape, x, y, z, size, h, rot, c[0], c[1], c[2], a * this.ease * this.calm); }
    lamp(x, y, z, c, strength, reach = 3) { strength *= this.calm ** 1.6; if (strength > 0.01) this.lamps.push([x, y, z, c, strength, reach]); }
    /* The surroundings darken; asked for each frame it is wanted. */
    dim(k) { this.darkTo = Math.max(this.darkTo, k); }
    /* A band of light through points [x, y, z, width, r, g, b, a]. */
    band(pts) { const n = pts.length, L = this.lines; if (n < 2 || L.n + n + 2 > L.max) return; const P = L.geometry.attributes.position.array, C = L.geometry.attributes.aCol.array, D = this.far, put = (i, p, sx, sy, sz, a) => { const w = p[3] / 2, o = i * 6, q = i * 8; P[o] = p[0] + sx * w; P[o + 1] = p[1] + sy * w; P[o + 2] = p[2] + sz * w; P[o + 3] = p[0] - sx * w; P[o + 4] = p[1] - sy * w; P[o + 5] = p[2] - sz * w; for (const k of [0, 4]) { C[q + k] = p[4]; C[q + k + 1] = p[5]; C[q + k + 2] = p[6]; C[q + k + 3] = a * (0.35 + 0.65 * this.ease); } };
      let i = L.n, sx = 0, sy = 1, sz = 0; for (let k = 0; k < n; k++) { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], vx = -pts[k][0], vy = -pts[k][1], vz = D - pts[k][2]; let ux = dy * vz - dz * vy, uy = dz * vx - dx * vz, uz = dx * vy - dy * vx; const l = Math.hypot(ux, uy, uz); if (l > 1e-5) { sx = ux / l; sy = uy / l; sz = uz / l; } if (!k) put(i++, pts[k], sx, sy, sz, 0); put(i++, pts[k], sx, sy, sz, pts[k][7]); if (k === n - 1) put(i++, pts[k], sx, sy, sz, 0); } L.n = i; }

    /* The 2D code draws by name and page pixels. Here that lands just in front of the board. */
    put(name, x, y, w, h, rot = 0, r = 1, g = 1, b = 1, a = 1, add = false) {
      const [X, Y] = this.at(x, y), u = this.map.u, W = w / u, H = h / u, z = this.z; if (a <= 0.003) return;
      if (SHAPE[name] !== undefined) { if (add) this.quad3(this.light, SHAPE[name], X, Y, z, W, H, -rot, r, g, b, a * 0.8); else this.quad3(this.over, SHAPE[name], X, Y, z, W, H, -rot, r, g, b, a); return; }
      if (CHUNK[name]) { const s = Math.max(W, 0.02); this.piece(CHUNK[name], X, Y, z, s, H, s, rot * 0.7, rot * 0.9, -rot, 0, a, 0.25, [r * r, g * g, b * b]); return; }
      const k = name.split('-')[0]; if (this.meshes[k]) { this.piece(k, X, Y, z, W, H, W, 0, 0, -rot, 0, a, 0.2); if (T3.FACES[k]) this.face(k, name.split('-')[1] || 'calm', X, Y, z + 0.26 * W, W, H, 0, 0, -rot, a, 0); }
    }
    ribbon(name, pts) { this.band(pts.map((p) => { const [x, y] = this.at(p[0], p[1]); return [x, y, this.z, (p[2] / this.map.u) * (name === 'beam' ? 1.4 : 1), p[3], p[4], p[5], p[6]]; })); }
    number(text, x, y, size, r, g, b, a) { const [X, Y] = this.at(x, y), s = size / this.map.u, T = this.text; let w = 0; for (const ch of text) { const t = this.regions['n' + ch]; w += t ? (t.w / t.h) * s * 0.74 : 0; } let cx = X - w / 2; for (const ch of text) { const t = this.regions['n' + ch]; if (!t || T.n >= T.max) continue; const cw = (t.w / t.h) * s, i = T.n++, A = T.geometry.attributes; A.iPos.array.set([cx + cw * 0.37, Y, 1.5], i * 3); A.iBox.array.set([cw, s, a, 0], i * 4); A.iUv.array.set([t.u0, t.v0, t.u1, t.v1], i * 4); cx += cw * 0.74; } }
    boardHere() {} setBoard() {}
    wave(x, y, reach, strength, time = 620) { const w = this.waves[0]; if (this.wavesOn && this.calm > 0.9 && !(w && w.age < w.time * 0.8)) this.waves = [{ x, y, reach, strength: strength * 0.5, time, age: 0 }]; }

    /* ---- Drawing the frame ---- */
    end(dt) {
      const R = this.r, U = this.U, W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr), still = this.still; if (!still) this.drift += dt; const t = this.drift / 1000, ease = 1 - Math.exp(-dt / 420); for (const i of [0, 1]) this.lean[i] += ((still ? 0 : this.leanTo[i]) - this.lean[i]) * ease;
      this.gale *= Math.exp(-dt / 700); this.dark += (this.darkTo - this.dark) * (1 - Math.exp(-dt / (this.darkTo > this.dark ? 190 : 900))); this.pushed = mix(this.pushed || 0, this.push, 1 - Math.exp(-dt / 160)); this.push = this.pushed; for (const w of this.waves) w.age += dt; this.waves = this.waves.filter((w) => w.age < w.time);
      { const want = 1 / (1 + Math.max(0, this.lit - 4) * 0.055); this.ease += (want - this.ease) * (1 - Math.exp(-dt / (want < this.ease ? 70 : 1100))); this.lit = 0; } if (this.haze) { const [a, b, k] = this.haze, d = this.far - 22; U.uFogAt.value.set(a + d, b + d, k, 0); } U.uTime.value = t; U.uClear.value = this.clear; U.uDark.value = this.dark; U.uWarm.value = this.warm; U.uWind.value.w = this.gale; this._body(dt); this._tiles(); this._camera(); this.land.position.x = -this.lean[0] * 0.5; this.board.updateMatrixWorld();
      // The storm answers: a flash in the sky is also a light over the board.
      if (this.flash > 0.02) this.lamp((this.flashX - 0.5) * 9, this.map.H / 2 + 3, 3, [0.75, 0.72, 1], this.flash * 0.7, 7);
      this.lamps.sort((a, b) => b[4] - a[4]); for (let i = 0; i < 4; i++) { const l = this.lamps[i], P = U.uLightP.value[i], C = U.uLightC.value[i]; if (!l) { C.w = 0; continue; } const p = this.tmp.p.set(l[0], l[1], l[2]).applyMatrix4(this.board.matrixWorld); P.set(p.x, p.y, p.z, l[5]); C.set(l[3][0], l[3][1], l[3][2], l[4]); }
      if (this.scenery) this.scenery.update(t, this);
      const send = (a, n) => { if (!n) return; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
      for (const n in this.meshes) { const m = this.meshes[n]; m.visible = m.count > 0; send(m.instanceMatrix, m.count); send(m.geometry.attributes.iLook, m.count); if (m.geometry.attributes.iTint) send(m.geometry.attributes.iTint, m.count); } { const m = this.faceMesh; m.visible = m.count > 0; send(m.instanceMatrix, m.count); send(m.geometry.attributes.iFace, m.count); }
      for (const q of [this.under, this.over, this.light, this.text]) { q.visible = q.n > 0; q.geometry.instanceCount = q.n; for (const k of ['iPos', 'iBox', 'iCol', 'iUv']) if (q.geometry.attributes[k]) send(q.geometry.attributes[k], q.n); } { const L = this.lines; L.visible = L.n > 1; send(L.geometry.attributes.position, L.n * 2); send(L.geometry.attributes.aCol, L.n * 2); L.geometry.setDrawRange(0, Math.max(0, L.n - 1) * 6); }
      R.info.reset();
      if (this.weather) { const k = this.P.sky.uniforms, w = this.weather, asp = this.w / this.h, hz = this.horizon; k.uA.value.set(t, asp, this.clear, w.wind); k.uB.value.set(w.sun[0] * (asp < 1 ? 0.7 : 1), mix(hz, 1, w.sun[1] > 0.5 ? 0.62 : 0.05), w.sun[2] * 0.9, w.sun[3]); k.uC.value.set(0, 0, w.stars, w.aurora * 0.6); k.uD.value.set(this.flash * (0.35 + 0.65 * this.calm), this.flashX, this.warm, this.open); k.uHz.value = 1 / Math.max(0.12, 1.02 - hz); const s = this._target('sky', W / 2, H / 2); this._run(this.P.sky, s); this.back.material.uniforms.uMap.value = s.texture; }
      const main = this._target('main', W, H, { depth: true, samples: this.fine > 0 ? (this.dpr >= 1.4 ? 2 : 4) : 0 }); R.setRenderTarget(main); R.clear(true, true, false); R.render(this.scene, this.camera); this.calls = R.info.render.calls; this.tris = R.info.render.triangles;
      let glow = null; if (this.glowOn) { const n = this.fine > 1 ? 5 : 4, D = this.P.down, V = this.P.up, chain = []; let from = main; for (let i = 0; i < n; i++) { const o = this._target('b' + i, W >> (i + 1), H >> (i + 1)); D.uniforms.uMap.value = from.texture; D.uniforms.uPx.value.set(0.9 / from.width, 0.9 / from.height); D.uniforms.uCut.value = i ? 0 : 1.02; this._run(D, o); chain.push(o); from = o; } V.blending = THREE.CustomBlending; V.blendSrc = V.blendDst = THREE.OneFactor; for (let i = n - 1; i > 0; i--) { V.uniforms.uMap.value = chain[i].texture; V.uniforms.uPx.value.set(0.7 / chain[i].width, 0.7 / chain[i].height); V.uniforms.uGain.value = 0.85; this._run(V, chain[i - 1]); } glow = chain[0]; }
      const L = this.P.last.uniforms, wv = this.waves[0]; L.uMap.value = main.texture; L.uGlow.value = glow ? glow.texture : this.none; L.uRes.value.set(W, H, glow ? 0.24 : 0, 0); if (wv) { const k = wv.age / wv.time, e = 1 - (1 - k) * (1 - k), d = this.dpr; L.uWave.value.set(wv.x * d, H - wv.y * d, wv.reach * e * d, wv.strength * d * (1 - k) * Math.min(1, k * 8)); } else L.uWave.value.w = 0; L.uTone.value.set(...this.tone); L.uWarm.value = this.warm * 0.8; this._run(this.P.last, null);
    }
    /* Draw one of everything while nobody can see it, so the first bolt of lightning does not stutter. */
    warm3() { this.begin(); for (const n in this.meshes) this.piece(n, 0, 0, -30, 1, 1, 1, 0, 0, 0, 0, 1, 1, [1, 1, 1]); this.face('sun', 'calm', 0, 0, -30, 1, 1, 0, 0, 0, 1, 0); for (const q of [this.under, this.over, this.light]) this.quad3(q, 1, 0, 0, -30, 1, 1, 0, 1, 1, 1, 1); this.funnel(0, 0, 1, 1, 0.1, 0, 0); this.band([[0, 0, -30, 1, 1, 1, 1, 1], [1, 0, -30, 1, 1, 1, 1, 1]]); this.regions.n0 && this.number('0', 0, 0, 20, 1, 1, 1, 0.1); this.end(0); }
    cost() { const gl = this.r.getContext(), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), list = []; for (let i = 0; i < 4; i++) { wait(); const t = performance.now(); this.end(0); wait(); list.push(performance.now() - t); } return list.sort((a, b) => a - b)[1]; }
    dispose() { if (this.scenery) this.scenery.dispose(); for (const k in this.targets) this.targets[k].dispose(); this.r.dispose(); this.r.forceContextLoss(); }

    /* Rain or snow around the board. */
    falling(o) { const n = o.n, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), S = new Float32Array(n * 4), R = T3.dice(91); for (let i = 0; i < S.length; i++) S[i] = R(); g.index = b.index; g.attributes.position = b.attributes.position; g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FALL_VS, fragmentShader: FALL_FS, transparent: true, depthWrite: false, uniforms: { uTime: this.U.uTime, uFast: { value: o.fast }, uLong: { value: o.long }, uWide: { value: o.wide }, uSlant: { value: o.slant || 0 }, uSway: { value: o.sway || 0 }, uRound: { value: o.round ? 1 : 0 }, uBox: { value: new THREE.Vector3(...o.box) }, uMid: { value: new THREE.Vector3(...o.mid) }, uCol: { value: new THREE.Vector4(...o.col) } } })); m.frustumCulled = false; m.renderOrder = 11; return m; }
  }

  T3.World = World; T3.SHAPE = SHAPE;
})(typeof globalThis !== 'undefined' ? globalThis : this);
