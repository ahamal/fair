/* Fast drawing with the graphics chip.

   Everything that moves is a textured rectangle taken from one sheet of artwork, so a
   whole frame is a handful of draw calls. The order is: sky, landscape, board and
   sprites, glow, then a final pass that adds bent-air rings and colour.

   Positions are in page pixels. Colours are 0 to 1. `add` makes a picture add light
   instead of covering what is behind it; `glow` also lets it bleed into its surroundings. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});

  const SHEET = 2048, PAD = 6;

  const QUAD_VS = `#version 300 es
in vec2 aPos; in vec2 aUv; in vec4 aCol; uniform vec4 uView; out vec2 vUv; out vec4 vCol;
void main(){ gl_Position=vec4(aPos*uView.xy+uView.zw,0.,1.); vUv=aUv; vCol=aCol; }`;
  const QUAD_FS = `#version 300 es
precision mediump float; in vec2 vUv; in vec4 vCol; uniform sampler2D uTex; out vec4 o;
void main(){ o=texture(uTex,vUv)*vCol; }`;
  const FULL_VS = `#version 300 es
out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

  /* The sky: a gradient, a sun, drifting clouds, and whatever weather the place has.
     uClear runs from 0 (grey and heavy) to 1 (fully restored). */
  const SKY_FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform vec3 uSky[4]; uniform vec3 uGrey[4]; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uGlowC;
uniform vec4 uA; /* time, aspect, clear, wind */
uniform vec4 uB; /* sun x, sun y, sun size, sun strength */
uniform vec4 uC; /* rain, snow, stars, aurora */
uniform vec4 uD; /* flash, flash x, warmth, open sky */
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
vec3 ramp(vec3 c[4],float y){ y=clamp(y,0.,.999)*3.; return y<1.?mix(c[0],c[1],y):y<2.?mix(c[1],c[2],y-1.):mix(c[2],c[3],y-2.); }
void main(){
  float t=uA.x, asp=uA.y, clr=uA.z, y=1.-vUv.y;
  vec2 p=vec2((vUv.x-.5)*asp,vUv.y);
  vec3 col=mix(ramp(uGrey,y*1.2),ramp(uSky,y*1.2),clr);
  if(uC.z>0.){ vec2 g=p*34.; vec2 id=floor(g); float h=hash(id); vec2 f=fract(g)-.5-(vec2(hash(id+3.),hash(id+7.))-.5)*.7;
    float tw=.65+.35*sin(t*(.5+h*1.4)+h*40.); col+=vec3(.9,.95,1.)*smoothstep(.1,.0,length(f))*step(.8,h)*tw*uC.z*clr*smoothstep(.15,.5,vUv.y); }
  if(uC.w>0.){ for(int i=0;i<3;i++){ float fi=float(i); float w=fbm(vec2(p.x*1.25+fi*1.7+t*.03,t*.05+fi*3.1)); float d=p.y-(.52+.11*fi+(w-.5)*.42);
      float ray=.55+.45*noise(vec2(p.x*20.+fi*9.+w*6.,t*.35)); float a=smoothstep(-.015,.04,d)*exp(-max(d,0.)*6.5)*ray;
      col+=a*mix(vec3(.16,.95,.6),vec3(.62,.32,1.),clamp(d*3.6+fi*.22,0.,1.))*uC.w*(.15+.6*clr); } }
  float ds=length(p-vec2(uB.x*asp,uB.y));
  float sunny=uB.w*mix(.18,1.,clr);
  vec3 gl=uGlowC*(exp(-ds*ds*10.)*.34+exp(-ds*3.4)*.2)*sunny*(1.+uD.w*1.4); col=1.-(1.-col)*(1.-min(gl,vec3(.92)));
  col=mix(col,vec3(1.,.985,.9),smoothstep(uB.z,uB.z*.86,ds)*sunny*.95);
  vec2 q=vec2(p.x*1.35+t*uA.w,p.y*2.9-.6);
  float n=fbm(q+.42*fbm(q*1.8-vec2(t*uA.w*.7,0.)));
  float cover=mix(.36,.485,clr)+uD.w*.22;
  float cl=smoothstep(cover,cover+.3,n)*smoothstep(.12,.55,vUv.y);
  float under=fbm(q+vec2(.0,.16));
  vec3 cc=mix(uShade,uLit,clamp((n-under)*3.2+.55,0.,1.));
  cc=mix(vec3(dot(cc,vec3(.3,.59,.11)))*.78,cc,mix(.25,1.,clr));
  col=mix(col,cc,cl*mix(.92,.82,clr));
  float fl=uD.x*exp(-pow((vUv.x-uD.y)*2.4,2.))*(.35+cl);
  col+=vec3(.78,.76,1.)*fl;
  if(uC.x>0.){ float r=0.; for(int i=0;i<3;i++){ float fi=float(i); vec2 g=p*vec2(26.+fi*13.,2.1+fi*.6); g.x+=g.y*(1.1+fi*.3); g.y+=t*(4.6+fi*1.5);
      vec2 id=floor(g); float h=hash(id+fi*7.3); vec2 f=fract(g); r+=smoothstep(.07,0.,abs(f.x-.5-(h-.5)*.6))*smoothstep(0.,.12,f.y)*smoothstep(.62,.2,f.y)*step(.5,h)*(.55-fi*.13); }
    col+=vec3(.72,.86,1.)*r*.42*uC.x; }
  if(uC.y>0.){ float s=0.; for(int i=0;i<4;i++){ float fi=float(i),z=7.+fi*4.5; vec2 g=p*z; g.y+=t*(.55+fi*.16); g.x+=sin(t*.35+fi*2.+g.y*.35)*.5;
      vec2 id=floor(g); float h=hash(id+fi*11.); vec2 f=fract(g)-.5-(vec2(h,hash(id+5.))-.5)*.62; s+=smoothstep(.13-fi*.012,.02,length(f))*step(.45,h)*(.9-fi*.16); }
    col=mix(col,vec3(1.),clamp(s*uC.y*.85,0.,.95)); }
  col=mix(col,col*vec3(1.16,.98,.74)+vec3(.13,.055,0.),uD.z);
  o=vec4(col,1.);
}`;

  const LAND_VS = `#version 300 es
uniform vec4 uBox; out vec2 vUv; void main(){ vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vUv=vec2(p.x,p.y); gl_Position=vec4(uBox.xy+p*uBox.zw,0.,1.); }`;
  /* One painted sheet. Trees and grass lean further the higher they stand. */
  const LAND_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec4 uA; /* clear, flash, warm, fade */ uniform vec4 uS; /* time, sway, base, height in units */ uniform vec4 uM; /* span */ out vec4 o;
void main(){ vec2 uv=vUv; if(uS.y>0.){ float X=uv.x*uM.x+uM.y, up=abs(uS.z-vUv.y*uS.w)/100.; float gust=.55+.45*sin(uS.x*.31+X*.004); uv.x+=uS.y*up*(sin(uS.x*1.25+X*.017)*gust+.35*sin(uS.x*2.9+X*.06+vUv.y*9.))/uM.x; }
  vec4 c=texture(uTex,uv); float g=dot(c.rgb,vec3(.3,.59,.11)); c.rgb=mix(g*vec3(.76,.84,1.),c.rgb,uA.x); c.rgb+=c.a*vec3(.5,.48,.7)*uA.y*.3; c.rgb=mix(c.rgb,c.rgb*vec3(1.16,.97,.72)+c.a*vec3(.07,.03,0.),uA.z); o=c*uA.w; }`;

  /* Water: the picture above the shore, turned over and broken up by ripples. */
  const WATER_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec4 uR; /* width, height, shore, end (from the bottom, 0 to 1) */ uniform vec4 uW; /* time, chop, glint, ice */ uniform vec4 uD; /* deep colour, amount */ uniform vec4 uL; /* light x, clear, unit, warm */ uniform vec3 uG; out vec4 o;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 s=gl_FragCoord.xy/uR.xy; float d=max(0.,uR.z-s.y), k=clamp(d/(uR.z-uR.w),0.,1.), far=1./(k+.09), t=uW.x; float X=(s.x-.5)*uR.x/uL.z;
  vec2 q=vec2(X*.018*far*.55,far*3.6); float n=noise(q*vec2(1.,1.4)+vec2(t*.12,t*.75))-.5, m=noise(q*vec2(2.3,3.1)+vec2(-t*.2,t*1.15)+7.)-.5; float rip=n*.65+m*.45;
  vec2 off=vec2(rip*.020,rip*.030)*uW.y*(.25+k*1.3); vec2 uv=vec2(s.x+off.x*uR.y/uR.x,uR.z+d*.96+off.y+.004); uv.y=min(uv.y,.995); vec3 c=texture(uTex,uv).rgb;
  vec3 deep=mix(vec3(dot(uD.rgb,vec3(.3,.59,.11)))*vec3(.76,.84,1.),uD.rgb,uL.y); c=mix(c,deep,clamp(uD.a*(.45+.95*k)-rip*.35*uW.y,0.,.92));
  c+=(.055+.06*k)*smoothstep(.12,.42,rip)*uW.y; float lane=exp(-pow((s.x-uL.x)*uR.x/uR.y*(3.6-1.6*k),2.)); float sp=smoothstep(.2,.42,rip+.10*lane)*lane; c+=uG*sp*uW.z*.75*mix(.25,1.,uL.y);
  if(uW.w>.5){ float cr=abs(noise(vec2(X*.035*far*.4,far*2.2))-.5); c=mix(c,vec3(.93,.97,1.),.34*smoothstep(.022,.0,cr)+.12*smoothstep(.4,.8,noise(vec2(X*.02*far*.4+4.,far*1.3)))); }
  c+=vec3(1.)*.20*smoothstep(.006,.0,d); c=mix(c,c*vec3(1.16,.97,.72)+vec3(.07,.03,0.),uL.w); o=vec4(c,1.); }`;

  /* Low mist that slides along the shore. */
  const MIST_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform vec4 uC; /* colour, amount */ uniform vec4 uT; /* time, aspect */ out vec4 o;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=vec2(vUv.x*uT.y,vUv.y); float n=.55*noise(p*vec2(1.1,2.2)+vec2(uT.x*.035,0.))+.3*noise(p*vec2(2.6,4.4)-vec2(uT.x*.05,3.))+.15*noise(p*vec2(6.,9.)+vec2(uT.x*.08,1.)); float y=vUv.y*2.-1.; float a=uC.a*exp(-y*y*4.2)*smoothstep(1.,.75,abs(y))*smoothstep(.22,.78,n)*1.35; o=vec4(uC.rgb*a,a); }`;

  const DOWN_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main(){ vec3 s=texture(uTex,vUv).rgb*4.; s+=texture(uTex,vUv-uPx).rgb; s+=texture(uTex,vUv+uPx).rgb; s+=texture(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb; s+=texture(uTex,vUv-vec2(uPx.x,-uPx.y)).rgb; o=vec4(s/8.,1.); }`;
  const UP_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main(){ vec2 h=uPx; vec3 s=texture(uTex,vUv+vec2(-h.x*2.,0.)).rgb+texture(uTex,vUv+vec2(h.x*2.,0.)).rgb+texture(uTex,vUv+vec2(0.,h.y*2.)).rgb+texture(uTex,vUv+vec2(0.,-h.y*2.)).rgb;
  s+=2.*(texture(uTex,vUv+vec2(-h.x,h.y)).rgb+texture(uTex,vUv+h).rgb+texture(uTex,vUv+vec2(h.x,-h.y)).rgb+texture(uTex,vUv-h).rgb); o=vec4(s/12.,1.); }`;

  const LAST_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uScene; uniform sampler2D uGlow; uniform vec4 uRes; /* w, h, glow, vignette */
uniform vec4 uWave[2]; /* x, y, radius, strength in pixels */ uniform vec4 uTone; /* flash rgb, amount */ out vec4 o;
void main(){ vec2 px=vUv*uRes.xy, off=vec2(0.); float band=0.;
  for(int i=0;i<2;i++){ if(uWave[i].w>0.){ vec2 d=px-uWave[i].xy; float r=length(d)+.001, w=uRes.y*.055; float x=(r-uWave[i].z)/w; float b=exp(-x*x); off-=d/r*b*uWave[i].w; band+=b*uWave[i].w; } }
  vec2 a=(px+off)/uRes.xy; vec3 c=texture(uScene,a).rgb;
  if(band>.5){ c.r=texture(uScene,(px+off*1.22)/uRes.xy).r; c.b=texture(uScene,(px+off*.78)/uRes.xy).b; c+=vec3(.05,.05,.08)*min(band/uRes.y*26.,1.); }
  c+=texture(uGlow,vUv).rgb*uRes.z;
  vec2 v=vUv-.5; c*=1.-dot(v,v)*uRes.w; c=mix(c,1.-(1.-c)*(1.-uTone.rgb),uTone.a); o=vec4(c,1.); }`;

  /* How the sky behaves in each place. */
  const WEATHER = {
    dawn: { lit: [1, 0.93, 0.86], shade: [0.93, 0.66, 0.68], wind: 0.01, sun: [-0.385, 0.8, 0.06, 1], rain: 0, snow: 0, stars: 0, aurora: 0 },
    harbour: { lit: [0.8, 0.9, 0.94], shade: [0.4, 0.55, 0.65], wind: 0.016, sun: [0.36, 0.84, 0.045, 0.45], rain: 0.32, snow: 0, stars: 0, aurora: 0 },
    frost: { lit: [1, 1, 1], shade: [0.7, 0.82, 0.95], wind: 0.008, sun: [0.38, 0.84, 0.05, 0.8], rain: 0, snow: 0.85, stars: 0, aurora: 0 },
    cliffs: { lit: [1, 1, 1], shade: [0.74, 0.88, 0.97], wind: 0.03, sun: [0.37, 0.85, 0.058, 1], rain: 0, snow: 0, stars: 0, aurora: 0 },
    storm: { lit: [0.55, 0.45, 0.75], shade: [0.15, 0.12, 0.3], wind: 0.036, sun: [0, 0.3, 0.001, 0.25], rain: 0.22, snow: 0, stars: 0.3, aurora: 0 },
    aurora: { lit: [0.22, 0.29, 0.52], shade: [0.07, 0.1, 0.24], wind: 0.006, sun: [0.385, 0.85, 0.045, 0.6], rain: 0, snow: 0, stars: 1, aurora: 1 },
  };

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  function picture(svg, w, h) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Artwork failed to load'));
      const sized = /<svg[^>]*\swidth=/.test(svg) ? svg : svg.replace('<svg ', `<svg width="${w}" height="${h}" `);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized);
    });
  }

  class Batch {
    constructor(gl, program, index, max) {
      this.gl = gl; this.max = max; this.n = 0;
      this.f = new Float32Array(max * 20); this.u = new Uint32Array(this.f.buffer);
      this.vao = gl.createVertexArray(); this.buf = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW);
      const at = (name, size, type, norm, off) => { const l = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, 20, off); };
      at('aPos', 2, gl.FLOAT, false, 0); at('aUv', 2, gl.FLOAT, false, 8); at('aCol', 4, gl.UNSIGNED_BYTE, true, 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bindVertexArray(null);
    }
    /* Corners run clockwise from the top left. */
    quad(x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1, ca, cb) {
      if (this.n >= this.max) return;
      const { f, u } = this; let i = this.n++ * 20;
      f[i] = x0; f[i + 1] = y0; f[i + 2] = u0; f[i + 3] = v0; u[i + 4] = ca; i += 5;
      f[i] = x1; f[i + 1] = y1; f[i + 2] = u1; f[i + 3] = v0; u[i + 4] = cb; i += 5;
      f[i] = x2; f[i + 1] = y2; f[i + 2] = u1; f[i + 3] = v1; u[i + 4] = cb; i += 5;
      f[i] = x3; f[i + 1] = y3; f[i + 2] = u0; f[i + 3] = v1; u[i + 4] = ca;
    }
    upload() { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * 20); }
  }

  const byte = (x) => (x <= 0 ? 0 : x >= 1 ? 255 : (x * 255 + 0.5) | 0);
  const pack = (r, g, b, a, add) => (byte(r * a) | (byte(g * a) << 8) | (byte(b * a) << 16) | ((add ? 0 : byte(a)) << 24)) >>> 0;

  class Gfx {
    constructor(canvas) {
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('This browser cannot draw the game (WebGL 2 is missing).');
      this.gl = gl; this.canvas = canvas;
      this.w = 1; this.h = 1; this.dpr = 1;
      this.maxDpr = 2; this.glowOn = true; this.wavesOn = true;
      this.regions = {};
      this.place = null; this.land = null; this.landFade = 1;
      this.clear = 1; this.flash = 0; this.flashX = 0.5; this.warm = 0; this.open = 0; this.tone = [1, 1, 1, 0];
      this.waves = []; this.shake = { x: 0, y: 0, r: 0, z: 1 }; this.lean = [0, 0]; this.leanTo = [0, 0]; this.view = null;
      this.clock = 0; this.drift = 0; this.calls = 0;
      this._setup();
    }

    _setup() {
      const gl = this.gl;
      const make = (vs, fs) => {
        const p = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p['s' + type] = s; }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader: ' + (gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) || gl.getProgramInfoLog(p)));
        p.at = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); p.at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name); }
        return p;
      };
      this.P = { quad: make(QUAD_VS, QUAD_FS), sky: make(FULL_VS, SKY_FS), land: make(LAND_VS, LAND_FS), water: make(LAND_VS, WATER_FS), mist: make(LAND_VS, MIST_FS), down: make(FULL_VS, DOWN_FS), up: make(FULL_VS, UP_FS), last: make(FULL_VS, LAST_FS), copy: make(FULL_VS, `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; out vec4 o; void main(){ o=texture(uTex,vUv); }`) };
      const MAX = 9000, idx = new Uint16Array(MAX * 6);
      for (let i = 0; i < MAX; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      this.main = new Batch(gl, this.P.quad, ib, MAX);
      this.halo = new Batch(gl, this.P.quad, ib, 5000);
      this.blank = gl.createVertexArray();
      this.targets = {};
    }

    _target(name, w, h) {
      const gl = this.gl; let t = this.targets[name];
      w = Math.max(1, w | 0); h = Math.max(1, h | 0);
      if (t && t.w === w && t.h === h) return t;
      if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      t = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() };
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      return (this.targets[name] = t);
    }

    texture(source, mip) {
      const gl = this.gl, tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      if (mip) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    /* ---- The sheet of artwork ---- */

    async load() {
      const art = FW.art, jobs = [], cv = document.createElement('canvas');
      cv.width = cv.height = SHEET;
      const c = cv.getContext('2d');
      let x = 0, y = 0, row = 0;
      const room = (name, w, h) => {
        if (x + w + PAD * 2 > SHEET) { x = 0; y += row; row = 0; }
        if (y + h + PAD * 2 > SHEET) throw new Error('The artwork sheet is full');
        const r = { x: x + PAD, y: y + PAD, w, h, u0: (x + PAD) / SHEET, v0: (y + PAD) / SHEET, u1: (x + PAD + w) / SHEET, v1: (y + PAD + h) / SHEET };
        x += w + PAD * 2; row = Math.max(row, h + PAD * 2);
        return (this.regions[name] = r);
      };
      const svg = (name, s, key, mood) => { const r = room(name, s, s); jobs.push(picture(art.svg(key || name, mood, `width="${s}" height="${s}"`), s, s).then((img) => c.drawImage(img, r.x, r.y, s, s))); };
      for (const m of ['grump', 'worry', 'joy']) svg('grey-' + m, 300, 'grey', m);
      for (const k of FW.KINDS) for (const m of ['calm', 'blink', 'joy', 'oh']) svg(`${k}-${m}`, 170, k, m);
      for (const k of ['gust', 'comet', 'thunder', 'prism', 'gloom1', 'gloom2', 'gloom3', 'smog', 'seed', 'frost1', 'frost2', 'mist1', 'mist2']) svg(k, 170);
      const draw = (name, w, h, run) => { const r = room(name, w, h); c.save(); c.beginPath(); c.rect(r.x - 1, r.y - 1, w + 2, h + 2); c.clip(); c.translate(r.x, r.y); run(c, w, h); c.restore(); };
      const radial = (stops) => (g, w, h) => { const d = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); stops.forEach(([p, a]) => d.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = d; g.fillRect(0, 0, w, h); };
      draw('dot', 64, 64, radial([[0, 1], [0.35, 0.95], [0.62, 0.35], [1, 0]]));
      draw('glow', 128, 128, radial([[0, 1], [0.12, 0.72], [0.3, 0.34], [0.55, 0.11], [0.8, 0.025], [1, 0]]));
      draw('disc', 96, 96, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 3, 0, 7); g.fill(); });
      draw('ring', 256, 256, (g, w) => { const d = g.createRadialGradient(w / 2, w / 2, w * 0.36, w / 2, w / 2, w * 0.5); [[0, 0], [0.45, 0.25], [0.72, 1], [0.86, 0.5], [1, 0]].forEach(([p, a]) => d.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = d; g.fillRect(0, 0, w, w); });
      draw('spark', 96, 96, (g, w) => { g.translate(w / 2, w / 2); const d = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.2); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(-w / 2, -w / 2, w, w); g.fillStyle = '#fff'; const r = w / 2 - 2; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(0, 0); } g.moveTo(0, -r); g.quadraticCurveTo(2.5, -2.5, r, 0); g.quadraticCurveTo(2.5, 2.5, 0, r); g.quadraticCurveTo(-2.5, 2.5, -r, 0); g.quadraticCurveTo(-2.5, -2.5, 0, -r); g.fill(); });
      const across = (stops) => (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, a]) => d.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = d; g.fillRect(0, 0, w, h); };
      draw('soft', 16, 64, across([[0, 0], [0.2, 0.1], [0.38, 0.45], [0.5, 1], [0.62, 0.45], [0.8, 0.1], [1, 0]]));
      draw('beam', 16, 64, across([[0, 0], [0.22, 0.14], [0.38, 0.5], [0.44, 1], [0.56, 1], [0.62, 0.5], [0.78, 0.14], [1, 0]]));
      draw('flat', 16, 16, across([[0, 1], [1, 1]]));
      const shape = (name, path, s = 64) => draw(name, s, s, (g) => { g.scale(s / 100, s / 100); g.fillStyle = '#fff'; g.fill(new Path2D(path)); });
      shape('petal', 'M50 6C82 28 86 66 50 95C14 66 18 28 50 6Z'); shape('leaf', 'M8 92C2 40 34 8 94 6C96 62 62 98 8 92ZM12 88L78 22'); shape('drip', 'M50 4C58 28 84 48 84 66A34 32 0 0 1 16 66C16 48 42 28 50 4Z');
      shape('shard', 'M20 8L88 34L60 94L10 62Z'); shape('puff', 'M27 80C6 82 2 56 19 51C14 31 39 21 50 34C59 15 88 25 82 47C100 51 98 81 77 80Z', 96); shape('strip', 'M8 30H92V70H8Z', 48); shape('starlet', 'M50 4L63 36L97 39L71 61L79 95L50 77L21 95L29 61L3 39L37 36Z'); shape('flake', 'M46 4H54V36L80 18L85 25L58 43L92 50L58 57L85 75L80 82L54 64V96H46V64L20 82L15 75L42 57L8 50L42 43L15 25L20 18L46 36Z'); shape('wing', 'M100 78C78 40 44 22 2 30C30 36 52 52 66 80C78 70 90 70 100 78Z'); draw('sail', 80, 112, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(40, 2); g.lineTo(78, 40); g.lineTo(40, 110); g.lineTo(2, 40); g.closePath(); g.fill(); g.fillStyle = 'rgba(20,20,70,.2)'; g.beginPath(); g.moveTo(40, 2); g.lineTo(78, 40); g.lineTo(40, 110); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill(new Path2D('M40 2L2 40H40Z')); g.strokeStyle = 'rgba(60,30,60,.55)'; g.lineWidth = 2; g.stroke(new Path2D('M40 2V110M2 40H78')); }); draw('balloon', 140, 182, (g) => { const cols = ['#ff5f5a', '#ffd04a', '#ff8f4a', '#fff3dc', '#4fb3e8', '#fff3dc', '#7d6bf0']; g.save(); g.beginPath(); g.moveTo(54, 134); g.bezierCurveTo(-22, 82, 4, 4, 70, 4); g.bezierCurveTo(136, 4, 162, 82, 86, 134); g.closePath(); g.clip(); for (let i = 0; i < 7; i++) { g.fillStyle = cols[i]; const e = 66 * (1 - i / 7); g.beginPath(); g.ellipse(70 + (i % 2 ? 0 : 0), 68, e, 78, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 60, 140, 7); g.fillRect(0, 74, 140, 3); const d = g.createLinearGradient(0, 0, 140, 60); d.addColorStop(0, 'rgba(255,255,255,.4)'); d.addColorStop(0.45, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(40,20,90,.42)'); g.fillStyle = d; g.fillRect(0, 0, 140, 140); g.restore(); g.strokeStyle = '#6b4a3a'; g.lineWidth = 1.6; g.stroke(new Path2D('M56 134L59 156M84 134L81 156M70 137V156')); g.fillStyle = '#a8704a'; g.beginPath(); g.roundRect(56, 155, 28, 21, 5); g.fill(); g.fillStyle = '#d29a68'; g.fillRect(55, 154, 30, 5); }); shape('chevron', 'M26 12L72 50L26 88L14 76L46 50L14 24Z');
      const font = FW.FONT || '"Arial Rounded MT Bold","Nunito","Varela Round",system-ui,sans-serif';
      for (const ch of '0123456789+') draw('n' + ch, ch === '1' ? 44 : 60, 84, (g, w, h) => { g.font = `900 70px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#22306f'; g.strokeText(ch, w / 2, h / 2 + 3); g.fillStyle = '#fff'; g.fillText(ch, w / 2, h / 2 + 3); });
      await Promise.all(jobs);
      this.sheetCanvas = cv;
      this.sheet = this.texture(cv, true);
    }

    /* Change the scenery. The new place fades in over the old one. */
    async setPlace(id) { if (this.place === id) return; this.place = id; await this._paint(id); }

    /* How the 1200 by 700 picture sits in this window. Narrow screens see part of it. */
    _frame(id) { const w = this.w, h = this.h, s = Math.max(w / 1200, (h * 0.9) / 700), seen = w / s, mid = seen > 1190 ? 600 : Math.max(seen / 2, Math.min(1200 - seen / 2, 600 + (FW.scenes[id].look - 600) * Math.min(1, (1200 - seen) / 500))), x0 = Math.max(-60, mid - seen / 2 - 44), span = Math.min(1260, mid + seen / 2 + 44) - x0; return { s, mid, x0, span, seen, k: Math.min(this.dpr * s, Math.sqrt(3e6 / (span * 700))) }; }

    /* Paint every sheet for the present size of the window, with pauses so nothing freezes. */
    async _paint(id) {
      const s = FW.scenes[id], view = this._frame(id), ticket = (this.ticket = (this.ticket || 0) + 1), done = [], cv = document.createElement('canvas');
      for (const l of [...s.back, ...s.front]) {
        const x0 = l.pin ? (l.pin > 0 ? 1200 - view.seen - 44 : -44) : view.x0, span = l.pin ? view.seen + 88 : view.span;
        FW.paintSheet(l, x0, span, view.k, cv); await FW.nap(); if (ticket !== this.ticket) { done.forEach((q) => this.gl.deleteTexture(q.tex)); return; }
        done.push({ l, x0, span, top: FW.sheetTop(l), tex: this.texture(cv, true) }); await FW.nap();
      }
      cv.width = cv.height = 1; if (ticket !== this.ticket) { done.forEach((q) => this.gl.deleteTexture(q.tex)); return; }
      const old = this.land; if (old && old.id !== id) { this._keepOld(); this.landFade = 0; } else this.landFade = 1;
      if (old) old.sheets.forEach((q) => this.gl.deleteTexture(q.tex));
      const n = s.back.length; this.view = view; this.land = { id, sheets: done, back: done.slice(0, n), front: done.slice(n), s, sky: s.sky.flatMap(hex), grey: s.grey.flatMap(hex), glow: hex(s.glow), deep: hex(s.water.deep), haze: hex(s.mist.col), w: WEATHER[id] };
    }
    /* A still of the old place, to fade out from. */
    _keepOld() { const t = this._target('old', this.canvas.width / 2, this.canvas.height / 2), gl = this.gl; this._scenery(t); void gl; }

    /* Where a point of the painted picture is on the page. */
    landAt(x, y, depth = 1) { const v = this.view, [ox, oy] = this._shift(depth, 0); return [this.w / 2 + (x - v.mid) * v.s + ox, this.h - (700 - y) * v.s + oy]; }
    _shift(depth) { return [-this.lean[0] * depth * 7 + Math.sin(this.drift / 9000 + depth) * depth * 2.4, -this.lean[1] * depth * 3]; }

    /* While the 3D view is on, give the scenery's memory back. */
    rest() { this.ticket = (this.ticket || 0) + 1; if (this.land) this.land.sheets.forEach((q) => this.gl.deleteTexture(q.tex)); this.land = null; this.place = null; for (const k in this.targets) { this.gl.deleteTexture(this.targets[k].tex); this.gl.deleteFramebuffer(this.targets[k].fb); } this.targets = {}; }
    async wake(id) { this.resize(root.innerWidth, root.innerHeight); this.place = null; await this.setPlace(id); }

    setBoard(canvas) { if (this.board) this.gl.deleteTexture(this.board); this.board = canvas ? this.texture(canvas, false) : null; }

    resize(w, h) {
      // Very large windows are drawn a little softer, so the cost stays about the same.
      const d = Math.min(root.devicePixelRatio || 1, this.maxDpr, Math.max(1, Math.sqrt(5e6 / (w * h))));
      if (w === this.w && h === this.h && d === this.dpr) return;
      this.w = w; this.h = h; this.dpr = d; if (this.land) { this.view = { ...this._frame(this.land.id) }; clearTimeout(this.again); this.again = setTimeout(() => { if (this.place) this._paint(this.place); }, 180); }
      this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d);
    }

    /* ---- Queueing pictures for this frame ---- */

    begin() { this.main.n = 0; this.halo.n = 0; this.split = -1; }

    put(name, x, y, w, h, rot = 0, r = 1, g = 1, b = 1, a = 1, add = false, glow = 0) {
      const t = this.regions[name];
      if (!t || a <= 0.003) return;
      const hw = w / 2, hh = h / 2; let ax, ay, bx, by;
      if (rot) { const c = Math.cos(rot), s = Math.sin(rot); ax = c * hw; ay = s * hw; bx = -s * hh; by = c * hh; } else { ax = hw; ay = 0; bx = 0; by = hh; }
      const col = pack(r, g, b, a, add);
      this.main.quad(x - ax - bx, y - ay - by, x + ax - bx, y + ay - by, x + ax + bx, y + ay + by, x - ax + bx, y - ay + by, t.u0, t.v0, t.u1, t.v1, col, col);
      if (glow > 0) { const k = pack(r, g, b, Math.min(1, a * glow), true); this.halo.quad(x - ax - bx, y - ay - by, x + ax - bx, y + ay - by, x + ax + bx, y + ay + by, x - ax + bx, y - ay + by, t.u0, t.v0, t.u1, t.v1, k, k); }
    }

    /* A ribbon through a list of points [x, y, width, r, g, b, a]. */
    ribbon(name, pts, add = true, glow = 0) {
      const t = this.regions[name], n = pts.length;
      if (!t || n < 2) return;
      const u = (t.u0 + t.u1) / 2; let px, py, qx, qy, pc, pk;
      for (let i = 0; i < n; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const w = p[2] / 2, x0 = p[0] + dy * w, y0 = p[1] - dx * w, x1 = p[0] - dy * w, y1 = p[1] + dx * w;
        const col = pack(p[3], p[4], p[5], p[6], add), k = glow > 0 ? pack(p[3], p[4], p[5], Math.min(1, p[6] * glow), true) : 0;
        if (i) { this.main.quad(px, py, x0, y0, x1, y1, qx, qy, u, t.v0, u, t.v1, pc, col); if (glow > 0) this.halo.quad(px, py, x0, y0, x1, y1, qx, qy, u, t.v0, u, t.v1, pk, k); }
        px = x0; py = y0; qx = x1; qy = y1; pc = col; pk = k;
      }
    }

    /* Everything queued so far is drawn before the board's own background. */
    boardHere(x, y, w, h, alpha = 1) { this.split = this.main.n; this.boardBox = [x, y, w, h, alpha]; }

    number(text, x, y, size, r, g, b, a) {
      let w = 0; for (const ch of text) { const t = this.regions['n' + ch]; w += t ? (t.w / t.h) * size * 0.74 : 0; }
      let cx = x - w / 2;
      for (const ch of text) { const t = this.regions['n' + ch]; if (!t) continue; const cw = (t.w / t.h) * size, step = cw * 0.74; this.put('n' + ch, cx + step / 2, y, cw, size, 0, r, g, b, a); cx += step; }
    }

    /* A ring of bent air. One at a time: a new one waits until the last has mostly gone. */
    wave(x, y, reach, strength, time = 620) { const w = this.waves[0]; if (this.wavesOn && !(w && w.age < w.time * 0.8)) this.waves = [{ x, y, reach, strength, time, age: 0 }]; }

    /* ---- Drawing the frame ---- */

    end(dt) {
      const gl = this.gl, W = this.canvas.width, H = this.canvas.height, d = this.dpr;
      this.clock += dt; if (this.still !== true) this.drift += dt; const ease = 1 - Math.exp(-dt / 420); for (const i of [0, 1]) this.lean[i] += ((this.still ? 0 : this.leanTo[i]) - this.lean[i]) * ease;
      this.calls = 0;
      for (const w of this.waves) w.age += dt;
      this.waves = this.waves.filter((w) => w.age < w.time);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

      const sc = this._target('scene', W, H);
      if (this.land) {
        this._scenery(sc);
        if (this.landFade < 1) { this.landFade = Math.min(1, this.landFade + dt / 900); const old = this.targets.old; if (old && this.landFade < 1) { gl.bindFramebuffer(gl.FRAMEBUFFER, sc.fb); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 - this.landFade); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); this._full(this.P.copy, old.tex); } }
      } else { gl.bindFramebuffer(gl.FRAMEBUFFER, sc.fb); gl.clearColor(0.2, 0.27, 0.55, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, sc.fb); gl.viewport(0, 0, W, H);

      // Board, sprites and effects.
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.main.upload();
      const s = this.shake, view = [(2 / this.w) * s.z, (-2 / this.h) * s.z, -1 * s.z + (2 * s.x) / this.w, 1 * s.z - (2 * s.y) / this.h];
      this._quads(this.main, 0, this.split < 0 ? this.main.n : this.split, view);
      if (this.split >= 0) {
        if (this.board) {
          const [bx, by, bw, bh, ba] = this.boardBox, n = this.main.n, col = pack(ba, ba, ba, 1, false);
          this.main.quad(bx, by, bx + bw, by, bx + bw, by + bh, bx, by + bh, 0, 0, 1, 1, pack(1, 1, 1, ba, false), pack(1, 1, 1, ba, false)); void col;
          this.main.n = n + 1; gl.bindBuffer(gl.ARRAY_BUFFER, this.main.buf); gl.bufferSubData(gl.ARRAY_BUFFER, n * 80, this.main.f, n * 20, 20);
          this._quads(this.main, n, 1, view, this.board); this.main.n = n;
        }
        this._quads(this.main, this.split, this.main.n - this.split, view);
      }

      // Glow: only the light sources, small, blurred, added back on top.
      let glow = null;
      if (this.glowOn && this.halo.n) {
        const q = this._target('g0', W / 4, H / 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb); gl.viewport(0, 0, q.w, q.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendFunc(gl.ONE, gl.ONE); this.halo.upload(); this._quads(this.halo, 0, this.halo.n, view); gl.disable(gl.BLEND);
        const chain = [q]; for (let i = 1; i < 4; i++) { const t = this._target('g' + i, W / 4 / (1 << i), H / 4 / (1 << i)); this._blur(this.P.down, chain[i - 1], t); chain.push(t); }
        for (let i = 3; i > 1; i--) this._blur(this.P.up, chain[i], chain[i - 1]);
        const out = this._target('gout', W / 4, H / 4); this._blur(this.P.up, chain[1], out); glow = out;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      const p = this.P.last; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glow ? glow.tex : this._black());
      gl.uniform1i(p.at.uGlow, 1); gl.uniform1i(p.at.uScene, 0);
      gl.uniform4f(p.at.uRes, W, H, glow ? 0.95 : 0, 0.34);
      const wv = new Float32Array(8);
      this.waves.forEach((w, i) => { if (i > 1) return; const k = w.age / w.time, e = 1 - (1 - k) * (1 - k); wv.set([w.x * d, H - w.y * d, w.reach * e * d, w.strength * d * (1 - k) * Math.min(1, k * 8)], i * 4); });
      gl.uniform4fv(p.at.uWave, wv); gl.uniform4fv(p.at.uTone, this.tone);
      this._full(p, sc.tex, true);
    }

    /* The true cost of drawing the last frame again, in milliseconds. */
    cost() { const gl = this.gl, px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), list = []; for (let i = 0; i < 4; i++) { wait(); const t = performance.now(); this.end(0); wait(); list.push(performance.now() - t); } return list.sort((a, b) => a - b)[1]; }

    _black() { if (!this.blackTex) { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillRect(0, 0, 1, 1); this.blackTex = this.texture(c, false); } return this.blackTex; }

    _full(p, tex, keep) {
      const gl = this.gl; if (!keep) { gl.useProgram(p); gl.uniform1i(p.at.uTex, 0); }
      if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); }
      gl.bindVertexArray(this.blank); gl.drawArrays(gl.TRIANGLES, 0, 3); this.calls++;
    }
    _blur(p, from, to) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h); gl.useProgram(p); gl.uniform1i(p.at.uTex, 0); gl.uniform2f(p.at.uPx, 0.5 / from.w * (p === this.P.down ? 1.6 : 1.4), 0.5 / from.h * (p === this.P.down ? 1.6 : 1.4)); this._full(p, from.tex, true); }
    _quads(b, first, count, view, tex) {
      if (count <= 0) return; const gl = this.gl, p = this.P.quad;
      gl.useProgram(p); gl.uniform4fv(p.at.uView, view); gl.uniform1i(p.at.uTex, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex || this.sheet);
      gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, first * 12); this.calls++;
    }

    /* The whole landscape: sky (soft, so drawn at half size), far sheets, water, mist, near sheets. */
    _scenery(out) {
      const gl = this.gl, L = this.land, p = this.P.sky, w = L.w, asp = this.w / this.h, W = out.w, H = out.h, v = this.view, t = this.drift / 1000;
      // The sky and its reflection move slowly, so they are redrawn every other frame.
      const had = this.targets.sky, sky = this._target('sky', this.canvas.width / 2, this.canvas.height / 2), sunX = w.sun[0] * (asp < 1 ? 0.75 : 1), fresh = had !== sky || this.skyOf !== L || !(this.turn = !this.turn); this.skyOf = L;
      if (fresh) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sky.fb); gl.viewport(0, 0, sky.w, sky.h); gl.disable(gl.BLEND);
      gl.useProgram(p); gl.uniform3fv(p.at.uSky, L.sky); gl.uniform3fv(p.at.uGrey, L.grey); gl.uniform3fv(p.at.uLit, w.lit); gl.uniform3fv(p.at.uShade, w.shade); gl.uniform3fv(p.at.uGlowC, L.glow);
      gl.uniform4f(p.at.uA, t, asp, this.clear, w.wind); gl.uniform4f(p.at.uB, sunX, w.sun[1], w.sun[2], w.sun[3]);
      gl.uniform4f(p.at.uC, w.rain * (this.still ? 0 : 1), w.snow, w.stars, w.aurora); gl.uniform4f(p.at.uD, this.flash, this.flashX, this.warm, this.open);
      gl.bindVertexArray(this.blank); gl.drawArrays(gl.TRIANGLES, 0, 3); this.calls++;
      }
      const y = (u) => 1 - (this.h - (700 - u) * v.s) / this.h, water = L.s.water, shore = y(water.top), end = y(water.end), strip = (q, y0, y1) => gl.uniform4f(q.at.uBox, -1, y1 * 2 - 1, 2, (y0 - y1) * 2);
      // A small copy of everything behind the shore, for the reflection.
      const mir = this._target('mirror', this.canvas.width / 2, this.canvas.height / 2); if (fresh) { gl.bindFramebuffer(gl.FRAMEBUFFER, mir.fb); gl.viewport(0, 0, mir.w, mir.h); gl.disable(gl.BLEND); this._full(this.P.copy, sky.tex); this._sheets(L.back); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); this._full(this.P.copy, sky.tex); this._sheets(L.back);
      gl.disable(gl.BLEND); const q = this.P.water; gl.useProgram(q); gl.uniform1i(q.at.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mir.tex); strip(q, shore, Math.max(0, end));
      gl.uniform4f(q.at.uR, W, H, shore, end); gl.uniform4f(q.at.uW, t, water.chop, water.glint, water.ice || 0); gl.uniform4f(q.at.uD, ...L.deep, water.mix); gl.uniform4f(q.at.uL, 0.5 + sunX, this.clear, v.s * (W / this.w), this.warm); gl.uniform3fv(q.at.uG, L.glow); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.calls++;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const fog = L.s.mist, f = this.P.mist, k = this.clear, g = L.haze[0] * 0.3 + L.haze[1] * 0.59 + L.haze[2] * 0.11, half = L.front.length >> 1;
      const mist = (at, a) => { gl.useProgram(f); gl.bindVertexArray(this.blank); strip(f, y(at - fog.h), y(at + fog.h)); gl.uniform4f(f.at.uC, ...L.haze.map((c) => g * 0.9 + (c - g * 0.9) * k), a * (1.35 - 0.35 * k)); gl.uniform4f(f.at.uT, t + at, (asp * 700) / (fog.h * 2) * 0.32, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.calls++; };
      mist(fog.y, fog.a); this._sheets(L.front.slice(0, half), L.back.length); mist(fog.y + 62, fog.a * 0.5); this._sheets(L.front.slice(half), L.back.length + half);
      gl.disable(gl.BLEND);
    }

    _sheets(list, first = 0) {
      const gl = this.gl, q = this.P.land, v = this.view, t = this.drift / 1000; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(q); gl.bindVertexArray(this.blank); gl.uniform1i(q.at.uTex, 0); gl.uniform4f(q.at.uA, this.clear, this.flash, this.warm, 1); gl.activeTexture(gl.TEXTURE0);
      list.forEach((d, i) => { const l = d.l, n = first + i, [ox, oy] = this._shift(l.depth), dx = ox + (l.slide ? Math.sin(t * 0.42 + n) * l.slide * v.s : 0), dy = oy + (l.bob ? Math.sin(t * 0.95 + n * 1.7) * l.bob * v.s : 0);
        const x = l.pin ? (l.pin > 0 ? this.w - (1200 - d.x0) * v.s : -44 * v.s) + dx : this.w / 2 + (d.x0 - v.mid) * v.s + dx, y = this.h - (700 - d.top) * v.s + dy, w = d.span * v.s, tall = FW.sheetFloor - d.top, h = tall * v.s;
        gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.uniform4f(q.at.uBox, (2 * x) / this.w - 1, 1 - (2 * y) / this.h, (2 * w) / this.w, (-2 * h) / this.h); gl.uniform4f(q.at.uS, t, l.sway || 0, (l.base || 0) - d.top, tall); gl.uniform4f(q.at.uM, d.span, d.x0, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.calls++; });
    }
  }

  FW.Gfx = Gfx; FW.SKY_FS = SKY_FS; FW.WEATHER = WEATHER;
})(typeof globalThis !== 'undefined' ? globalThis : this);
