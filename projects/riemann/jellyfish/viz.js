// viz.js: the renderer and data model behind joelisjoel.org/projects/riemann/jellyfish/
// (the knowledge stack in ../knowtree1/ imports it too; also used to render the
// tour video). WebGL2, no dependencies.
//
// Map (Mirza's method, bosnadev.com/lab/riemann): one dot per Lean file, one
// thread per import, the theorem at the top, height = the longest chain of
// imports from the theorem down to the file. Threads drawn are each file's link
// to the importer on its longest chain (the "tree"); a sample of the other
// imports is a faint haze. Thread width = how many files hang below it.
//
// Entities are drawn at fixed screen sizes, so they stay crisp at any zoom:
// threads 1-6 px wide, file dots 1.5-8 px.

export const STAGES = [
  { id: 'submission', date: 'Nov 20', title: 'The submission', who: 'Levent Alpöge, with Claude', tick: '20' },
  { id: 'prune1', date: 'Nov 21', title: 'Unused files cut', who: 'Lean community · PR #45', tick: '21' },
  { id: 'port', date: 'Nov 22', title: 'Moved to Lean 4.36', who: 'Lean community · PR #66', tick: '22' },
  { id: 'clump', date: 'Nov 23', title: 'Small files merged up', who: 'Lean community · PRs #221, #324', tick: '23',
    // Lines rise by 2M while code falls 1.8%: the added lines are imports from outside the proof (data/linekinds.jsonl in the data tools; Saga, Quality, Dec 18)
    note: 'More lines, but slightly less code: most of the added lines are imports from outside the proof, such as Mathlib.' },
  { id: 'batches', date: 'Nov 25', title: 'Dozens more rounds', who: 'Lean community · 88 more merged PRs', tick: '25' },
  { id: 'readable', date: 'Nov 25', title: 'Readable edition', who: 'Luke Sernau & colleagues at Anthropic, with Claude', tick: 'R' },
  { id: 'compact', date: 'Nov 25', title: 'Compact edition', who: 'Luke Sernau & colleagues at Anthropic, with Claude', tick: 'C' },
];
export const MODES = ['morph', 'morph', 'morph', 'morph', 'collapse', 'soft'];
const COL = { top: [0.86, 0.52, 1.0], bot: [0.58, 0.66, 1.0], haze: [0.55, 0.30, 1.0], amber: [1.0, 0.62, 0.10], cyan: [0.15, 0.95, 1.0], hl: [1.0, 0.78, 0.30], white: [1, 1, 1] };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmt = n => Math.round(n).toLocaleString('en-US');

// ---------------------------------------------------------------- data ----
export async function loadData(base, onProgress = () => {}, onFirst = () => {}) {
  const D = { base, meta: null, st: [], loaded: 0, names: new Map(), lemmas: new Map(), examples: null, nextGid: 0 };
  D.meta = await (await fetch(base + 'stages.json')).json();
  const total = D.meta.reduce((a, m) => a + m.bytes, 0);
  let got = 0;
  for (let i = 0; i < D.meta.length; i++) {
    const m = D.meta[i];
    const res = await fetch(base + m.file);
    let buf;
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader(), parts = []; let n = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; got += value.length; onProgress(got / total); }
      const u8 = new Uint8Array(n); let o = 0; for (const p of parts) { u8.set(p, o); o += p.length; } buf = u8.buffer;
    } else { buf = await res.arrayBuffer(); got += buf.byteLength; onProgress(got / total); }
    D.st[i] = decode(m, buf, i);
    link(D, i);
    D.loaded = i + 1;
    if (i === 0) onFirst(D);
  }
  try { D.examples = await (await fetch(base + 'examples.json')).json(); } catch (e) { D.examples = null; }
  return D;
}

// One stage only (the knowledge stack page needs just the readable edition): D.st[index] is set, earlier slots stay empty.
export async function loadStage(base, id) {
  const D = { base, meta: null, st: [], loaded: 0, names: new Map(), lemmas: new Map(), examples: null, nextGid: 0 };
  D.meta = await (await fetch(base + 'stages.json')).json();
  const i = D.meta.findIndex(m => m.id === id), m = D.meta[i];
  const buf = await (await fetch(base + m.file)).arrayBuffer();
  D.st[i] = decode(m, buf, i); D.loaded = i + 1;
  return D;
}

function decode(m, buf, index) {
  const A = (name, T) => { const a = m.arrays[name]; return a ? new T(buf, a[0], a[2]) : null; };
  const N = m.N, q16 = A('pos', Int16Array), inv = 1 / m.q;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = q16[i] * inv;
  const par = A('par', Int32Array), depth = new Uint16Array(N);
  let dmax = 0;
  for (let i = 0; i < N; i++) { const d = Math.round(-pos[i * 3 + 1]); depth[i] = d; if (d > dmax) dmax = d; }
  const byDepth = Array.from({ length: dmax + 1 }, () => []);
  for (let i = 0; i < N; i++) byDepth[depth[i]].push(i);
  const size = new Float32Array(N).fill(1);
  for (let d = dmax; d > 0; d--) for (const v of byDepth[d]) { const p = par[v]; if (p >= 0) size[p] += size[v]; }
  const col = new Float32Array(N * 3);
  let rmax = 0;
  for (let i = 0; i < N; i++) {
    const f = Math.pow(depth[i] / Math.max(1, dmax), 0.6);
    for (let c = 0; c < 3; c++) col[i * 3 + c] = COL.top[c] * (1 - f) + COL.bot[c] * f;
    const r = Math.hypot(pos[i * 3], pos[i * 3 + 2]); if (r > rmax) rmax = r;
  }
  const S = { ...m, index, info: STAGES[index], pos, par, depth, depthMax: dmax, size, col, rmax, cat: null, catCol: null, cross: null,
    flines: A('lines', Uint16Array), indeg: A('indeg', Uint16Array), thms: A('thms', Uint16Array), outdeg: A('outdeg', Uint16Array),
    defs: A('defs', Uint8Array), typs: A('typs', Uint8Array), insts: A('insts', Uint8Array),
    next: A('next', Int32Array), absorb: A('absorb', Int32Array), haze: A('haze', Int32Array) };
  S.hazeN = S.haze.length / 2;
  S.root = par.indexOf(-1);
  return S;
}

// A colour layer for one stage (data-tools/waterline.py --stage): each file's category
// (what its note on the literature says), the category palette, and the imports that
// cross from the new argument into known theory. Drawn when Viz.colorBy is set.
export function addLayer(D, stage, L) {
  const S = D.st[stage], cat = Uint8Array.from(L.cat), catCol = new Float32Array(S.N * 3);
  for (let i = 0; i < S.N; i++) { const p = L.palette[cat[i]]; catCol[i * 3] = p[0]; catCol[i * 3 + 1] = p[1]; catCol[i * 3 + 2] = p[2]; }
  Object.assign(S, { cat, catCol, cross: Int32Array.from(L.cross), layer: L });
}

// prev links and global file ids (same rule as webpack.py)
function link(D, i) {
  const B = D.st[i];
  B.prev = new Int32Array(B.N).fill(-1);
  B.gid = new Int32Array(B.N);
  if (i === 0) { for (let j = 0; j < B.N; j++) B.gid[j] = j; D.nextGid = B.N; return; }
  const A = D.st[i - 1];
  if (A.next) for (let k = 0; k < A.N; k++) if (A.next[k] >= 0) B.prev[A.next[k]] = k;
  for (let j = 0; j < B.N; j++) B.gid[j] = B.prev[j] >= 0 ? A.gid[B.prev[j]] : D.nextGid++;
}

export async function nameOf(D, gid) {
  const k = Math.floor(gid / D.meta[0].shard);
  if (!D.names.has(k)) {
    D.names.set(k, (async () => {
      const txt = await (await fetch(`${D.base}names/${k}.txt`)).text();
      const out = []; let prev = '';
      for (const line of txt.split('\n')) { const bar = line.indexOf('|'); const n = prev.slice(0, +line.slice(0, bar)) + line.slice(bar + 1); out.push(n); prev = n; }
      return out;
    })());
  }
  return (await D.names.get(k))[gid % D.meta[0].shard];
}

export async function lemmasOf(D, stageIndex, node) {
  const id = STAGES[stageIndex].id;
  if (id !== 'readable' && id !== 'compact') return null;
  if (!D.lemmas.has(id)) D.lemmas.set(id, fetch(`${D.base}lemmas-${id}.json`).then(r => r.json()));
  return (await D.lemmas.get(id))[node];
}

// Every declaration in a file of the two editions, as [kind, name] (kind: thm, def, typ, inst), at most 60.
export async function declsOf(D, stageIndex, node) {
  const id = STAGES[stageIndex].id;
  if (id !== 'readable' && id !== 'compact') return null;
  const key = 'decls-' + id;
  if (!D.lemmas.has(key)) D.lemmas.set(key, fetch(`${D.base}${key}.json`).then(r => r.json()));
  return (await D.lemmas.get(key))[node];
}

// What happens to a file after this stage.
export function fate(D, k, j) {
  let kk = k, jj = j;
  while (kk < D.st.length - 1) {
    const S = D.st[kk], nx = S.next ? S.next[jj] : -1;
    if (nx >= 0) { kk++; jj = nx; continue; }
    if (S.absorb && S.absorb[jj] >= 0) return { kind: 'merged', at: kk + 1, stage: kk + 1, node: S.absorb[jj], from: kk };
    if (kk === 4) return { kind: 'rewrite', last: kk, from: k };
    if (kk === 5) return { kind: 'notcompact' };
    return { kind: 'cut', at: kk + 1, last: kk };
  }
  return { kind: 'final' };
}

// ------------------------------------------------------------ renderer ----
export class Viz {
  constructor(canvas, D, opts = {}) {
    this.canvas = canvas; this.D = D; this.dpr = opts.dpr || 1; this.opts = opts;
    this.v = 0; this.hls = []; this.chain = null; this.sel = null;
    this.colorBy = false;   // colour stages that have a layer (addLayer) by category, the rest neutral
    this.neutral = [0.34, 0.35, 0.38]; // "we don't know": stages with no layer, while colorBy is on
    this.catAlpha = null;   // optional per-category opacity, e.g. [1, 1, 0.1, 1, 1]
    this.pairs = null;      // optional overlay: { stage, list: [i, j, i, j, ...], color, alpha, width }
    this.rings = null;      // optional horizontal rings: [{ y, r, color, alpha }]
    this.alt = null;        // optional second layout for one stage: { stage, pos (N*3), t } — files move to pos as t goes 0 → 1
    this.extra = null;      // optional extra dots: { pos (n*3), col (n*3), rad (n), a (n), key } drawn with the files
    this.balls = null;      // optional lit balls in place of a stage's dots: { stage, rad (N, world units), min, max (CSS px), fog } — the videos' look
    this.threadA = 1;       // opacity of threads and haze (the knowledge stack fades the tree's threads)
    this.look = { glow: 0.16, halo: 0.18, exposure: 1.0 };
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, alpha: false, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this._programs(); this._buffers();
    this.built = null; this.layers = null;
  }

  _programs() {
    const gl = this.gl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
    // Ribbons with a fixed width in pixels (wd.xy), so threads stay crisp at any zoom.
    this.pSeg = prog(`#version 300 es
      layout(location=0) in vec3 p0; layout(location=1) in vec3 p1; layout(location=2) in vec3 wd; layout(location=3) in vec4 col;
      uniform mat4 vp; uniform vec2 res; out vec4 vc; out float vs;
      void main(){
        int id = int(wd.z + 0.5);
        float t = (id==1||id==4||id==5) ? 1.0 : 0.0, side = (id==2||id==3||id==5) ? 1.0 : -1.0;
        vec4 c0 = vp*vec4(p0,1.0), c1 = vp*vec4(p1,1.0);
        if (c0.w < 0.05 || c1.w < 0.05) { gl_Position = vec4(2.,2.,2.,1.); return; }
        vec2 s0 = c0.xy/c0.w*res*0.5, s1 = c1.xy/c1.w*res*0.5, d = s1 - s0; float L = length(d); d = L > 1e-4 ? d/L : vec2(1.,0.);
        vec2 n = vec2(-d.y, d.x); vec4 c = mix(c0, c1, t);
        float w = mix(wd.x, wd.y, t);
        c.xy += (n*side*(w*0.5+0.6) + d*(t*2.0-1.0)*0.4)*2.0/res*c.w;
        gl_Position = c; vc = col; vs = side*(w*0.5+0.6)/max(w*0.5, 0.5);
      }`, `#version 300 es
      precision highp float; in vec4 vc; in float vs; out vec4 o;
      void main(){ float e = abs(vs); float a = vc.a*clamp((1.6 - e)/0.6, 0.0, 1.0); o = vec4(vc.rgb*a, a); }`);
    this.pLine = prog(`#version 300 es
      layout(location=0) in vec3 p; layout(location=1) in vec4 col; uniform mat4 vp; out vec4 vc;
      void main(){ gl_Position = vp*vec4(p,1.0); vc = col; }`, `#version 300 es
      precision highp float; in vec4 vc; out vec4 o; void main(){ o = vec4(vc.rgb*vc.a, vc.a); }`);
    // File dots: hard-edged discs, radius in pixels clamped to [rmin, rmax].
    this.pPt = prog(`#version 300 es
      layout(location=0) in vec4 pr; layout(location=1) in vec4 col; uniform mat4 vp; uniform float focal; uniform vec2 rr; out vec4 vc; out float vr;
      void main(){ gl_Position = vp*vec4(pr.xyz,1.0); float r = clamp(pr.w*focal/max(gl_Position.w,0.05), rr.x, rr.y);
        if (pr.w < 0.0) r = -pr.w; gl_PointSize = 2.0*r + 2.0; vr = r; vc = col; }`, `#version 300 es
      precision highp float; in vec4 vc; in float vr; out vec4 o;
      void main(){ float d = length(gl_PointCoord-0.5)*(2.0*vr+2.0); float a = vc.a*clamp(vr + 0.5 - d, 0.0, 1.0);
        float core = clamp(1.0 - d/max(vr,1.0), 0.0, 1.0); o = vec4((vc.rgb + core*0.35)*a, a); }`);
    // Lit balls (the videos' sprite): a highlight up and left, darker at the rim. Each one hides what is behind it.
    this.pBall = prog(`#version 300 es
      layout(location=0) in vec4 pr; layout(location=1) in vec4 col; uniform mat4 vp; uniform float focal; uniform vec2 rr; out vec4 vc; out float vr;
      void main(){ gl_Position = vp*vec4(pr.xyz,1.0); float r = clamp(pr.w*focal/max(gl_Position.w,0.05), rr.x, rr.y); gl_PointSize = 2.0*r + 2.0; vr = r; vc = col; }`, `#version 300 es
      precision highp float; in vec4 vc; in float vr; out vec4 o;
      void main(){ vec2 q = (gl_PointCoord-0.5)*(2.0*vr+2.0)/vr; float d = length(q), a = clamp((1.0 - d)*vr + 0.5, 0.0, 1.0); if (a <= 0.0) discard;
        float e = length(q - vec2(-0.28,-0.36)*(1.0 - d*0.5))/1.15; vec3 c = vc.rgb;
        vec3 h = e < 0.28 ? mix(c + 0.5, c*1.05 + 0.1, e/0.28) : e < 0.7 ? mix(c*1.05 + 0.1, c*0.72, (e-0.28)/0.42) : mix(c*0.72, c*0.3, clamp((e-0.7)/0.3, 0.0, 1.0));
        o = vec4(min(h, 1.0)*vc.a*a, a*0.96); }`);
    const quadVS = `#version 300 es
      out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv = p; gl_Position = vec4(p*2.0-1.0,0.,1.); }`;
    this.pDown = prog(quadVS, `#version 300 es
      precision highp float; in vec2 uv; uniform sampler2D t; uniform vec2 px; out vec4 o;
      void main(){ o = 0.25*(texture(t,uv+px*vec2(-1,-1))+texture(t,uv+px*vec2(1,-1))+texture(t,uv+px*vec2(-1,1))+texture(t,uv+px*vec2(1,1))); }`);
    this.pBlur = prog(quadVS, `#version 300 es
      precision highp float; in vec2 uv; uniform sampler2D t; uniform vec2 dir; out vec4 o;
      void main(){ float w[5] = float[](0.2270, 0.1946, 0.1216, 0.0541, 0.0162); vec4 s = texture(t,uv)*w[0];
        for(int i=1;i<5;i++){ s += texture(t,uv+dir*float(i))*w[i]; s += texture(t,uv-dir*float(i))*w[i]; } o = s; }`);
    this.pComp = prog(quadVS, `#version 300 es
      precision highp float; in vec2 uv; uniform sampler2D sc; uniform sampler2D b1; uniform sampler2D b2; uniform float glow; uniform float halo; uniform float expo; uniform vec3 bg; out vec4 o;
      void main(){ vec3 c = texture(sc,uv).rgb + glow*(0.9*texture(b1,uv).rgb + halo*texture(b2,uv).rgb);
        c = 1.0 - exp(-c*expo); o = vec4(c + bg*(1.0-max(c.r,max(c.g,c.b))), 1.0); }`);
    this.U = new Map();
  }
  u(p, name) { const key = p; let m = this.U.get(key); if (!m) { m = {}; this.U.set(key, m); } if (!(name in m)) m[name] = this.gl.getUniformLocation(p, name); return m[name]; }

  _buffers() {
    const gl = this.gl;
    const vao = (attrs) => {
      const v = gl.createVertexArray(); gl.bindVertexArray(v); const bufs = [];
      for (const [loc, n, type, norm, stride, off, bi] of attrs) {
        if (!bufs[bi]) bufs[bi] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, bufs[bi]); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, stride, off);
      }
      gl.bindVertexArray(null); return { v, bufs };
    };
    this.seg = vao([[0, 3, gl.FLOAT, false, 36, 0, 0], [1, 3, gl.FLOAT, false, 36, 12, 0], [2, 3, gl.FLOAT, false, 36, 24, 0], [3, 4, gl.UNSIGNED_BYTE, true, 4, 0, 1]]);
    this.pt = vao([[0, 4, gl.FLOAT, false, 16, 0, 0], [1, 4, gl.UNSIGNED_BYTE, true, 4, 0, 1]]);
    this.ln = vao([[0, 3, gl.FLOAT, false, 12, 0, 0], [1, 4, gl.UNSIGNED_BYTE, true, 4, 0, 1]]);
    this.over = vao([[0, 3, gl.FLOAT, false, 36, 0, 0], [1, 3, gl.FLOAT, false, 36, 12, 0], [2, 3, gl.FLOAT, false, 36, 24, 0], [3, 4, gl.UNSIGNED_BYTE, true, 4, 0, 1]]);
    this.overPt = vao([[0, 4, gl.FLOAT, false, 16, 0, 0], [1, 4, gl.UNSIGNED_BYTE, true, 4, 0, 1]]);
    this.ballV = vao([[0, 4, gl.FLOAT, false, 16, 0, 0], [1, 4, gl.UNSIGNED_BYTE, true, 4, 0, 1]]);
    this.quad = gl.createVertexArray();
    const maxN = this.opts.maxN || 2 * 175187 + 4000, maxQ = this.opts.maxQ || 140000;
    this.maxQuad = maxQ;
    this.segF = new Float32Array(maxQ * 54); this.segC = new Uint8Array(maxQ * 24);
    this.lnF = new Float32Array((maxN + 60000) * 6); this.lnC = new Uint8Array((maxN + 60000) * 8);
    this.ptF = new Float32Array(maxN * 4); this.ptC = new Uint8Array(maxN * 4);
    this.st = new Map();
  }

  _targets(w, h) {
    const gl = this.gl;
    if (this.rt && this.rt.w === w && this.rt.h === h) return;
    if (this.rt) for (const t of Object.values(this.rt)) if (t && t.tex) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    const mk = (tw, th) => {
      tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th));
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      const make = f => f ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, tw, th, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      make(this.float);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (this.float && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.float = false; make(false); }
      return { tex, fb, w: tw, h: th };
    };
    this.rt = { w, h, scene: mk(w, h), h2: mk(w / 2, h / 2), q: mk(w / 4, h / 4), q2: mk(w / 4, h / 4), e: mk(w / 8, h / 8), e2: mk(w / 8, h / 8) };
  }

  nodeState(S) {
    let s = this.st.get(S.id);
    if (!s) { s = { px: new Float32Array(S.N * 3), a: new Float32Array(S.N), c: new Float32Array(S.N * 3), hl: new Uint8Array(S.N) }; this.st.set(S.id, s); }
    return s;
  }

  // Which stage index is "current" (for picking and labels).
  current() { const i = Math.min(Math.floor(this.v), this.D.loaded - 1); const u = this.v - i; return (u > 0.5 && i + 1 < this.D.loaded) ? i + 1 : i; }

  greyOf(S) {
    const key = this.neutral.join(',');
    if (S.greyKey !== key) { S.greyCol = new Float32Array(S.N * 3); for (let i = 0; i < S.N * 3; i++) S.greyCol[i] = this.neutral[i % 3]; S.greyKey = key; }
    return S.greyCol;
  }

  // Positions, alpha and colour of every file at slider position v.
  build() {
    const D = this.D, v = this.v;
    const i = Math.min(Math.floor(v), D.loaded - 1);
    const A = D.st[i], B = (v > i && D.st[i + 1] && i + 1 < D.loaded) ? D.st[i + 1] : null;
    const u = B ? v - i : 0, mode = MODES[i], eu = ease(u);
    const altB = B && this.alt && this.alt.stage === i + 1 && this.alt.t > 0 ? this.alt : null;
    const layers = [];
    const sa = this.nodeState(A);
    const hl = this.hls.find(h => h.stage === i) || null;
    sa.hl.fill(0); if (hl) for (const n of hl.nodes) sa.hl[n] = 1;
    const altA = this.alt && this.alt.stage === i && this.alt.t > 0 ? this.alt : null;
    for (let k = 0; k < A.N; k++) {
      let x = A.pos[k * 3], y = A.pos[k * 3 + 1], z = A.pos[k * 3 + 2];
      if (altA) { const t = altA.t, P = altA.pos; x += (P[k * 3] - x) * t; y += (P[k * 3 + 1] - y) * t; z += (P[k * 3 + 2] - z) * t; }
      const CA = this.colorBy ? (A.catCol || this.greyOf(A)) : A.col;
      let a = 1, r = CA[k * 3], g = CA[k * 3 + 1], b = CA[k * 3 + 2];
      if (this.colorBy && this.catAlpha && A.cat) a *= this.catAlpha[A.cat[k]];
      if (hl) {
        if (sa.hl[k]) { const s = hl.strength ?? 1; r += (COL.hl[0] - r) * s; g += (COL.hl[1] - g) * s; b += (COL.hl[2] - b) * s; a *= 1 + 1.5 * s; }
        else a *= 1 - (hl.dim ?? 0.6);
      }
      if (B && mode === 'morph') {
        const j = A.next ? A.next[k] : -1;
        if (j >= 0) { x += (B.pos[j * 3] - x) * eu; y += (B.pos[j * 3 + 1] - y) * eu; z += (B.pos[j * 3 + 2] - z) * eu; }
        else if (A.absorb && A.absorb[k] >= 0) {
          const t = A.absorb[k], lag = 0.25 * ((k * 2654435761 >>> 0) / 4294967296), w = ease(clamp((u - lag) / 0.7));
          x += (B.pos[t * 3] - x) * w; y += (B.pos[t * 3 + 1] - y) * w; z += (B.pos[t * 3 + 2] - z) * w;
          const hot = smooth(0, 0.25, u) * (1 - smooth(0.75, 1, w));
          r += (COL.amber[0] - r) * hot; g += (COL.amber[1] - g) * hot; b += (COL.amber[2] - b) * hot;
          a *= (1 - smooth(0.6, 1, w)) * (1 + 1.2 * hot);
        } else {
          const hot = smooth(0, 0.2, u);
          r += (COL.amber[0] - r) * hot; g += (COL.amber[1] - g) * hot; b += (COL.amber[2] - b) * hot;
          a *= (1 + 1.8 * hot * (1 - smooth(0.2, 0.6, u))) * (1 - smooth(0.35, 0.85, u));
          y -= 14 * u * u;
        }
      } else if (B && mode === 'soft') {
        const j = A.next ? A.next[k] : -1;
        if (j >= 0) { const P = altB ? altB.pos : B.pos, tb = altB ? altB.t : 0;
          const bx = B.pos[j * 3] + (P[j * 3] - B.pos[j * 3]) * tb, by = B.pos[j * 3 + 1] + (P[j * 3 + 1] - B.pos[j * 3 + 1]) * tb, bz = B.pos[j * 3 + 2] + (P[j * 3 + 2] - B.pos[j * 3 + 2]) * tb;
          x += (bx - x) * eu; y += (by - y) * eu; z += (bz - z) * eu; }
        else a *= 1 - smooth(0.2, 0.75, u);
      } else if (B && mode === 'collapse') {
        const w = ease(clamp(u / 0.5)), rx = A.pos[A.root * 3], ry = A.pos[A.root * 3 + 1], rz = A.pos[A.root * 3 + 2];
        x += (rx - x) * w; y += (ry - y) * w; z += (rz - z) * w; a *= 1 - smooth(0.3, 0.5, u);
      }
      sa.px[k * 3] = x; sa.px[k * 3 + 1] = y; sa.px[k * 3 + 2] = z; sa.a[k] = a;
      sa.c[k * 3] = r; sa.c[k * 3 + 1] = g; sa.c[k * 3 + 2] = b;
    }
    layers.push({ S: A, st: sa, w: B ? (mode === 'collapse' ? 1 - smooth(0.3, 0.5, u) : 1 - smooth(0.25, 0.9, u)) : 1 });
    if (B) {
      const sb = this.nodeState(B); sb.hl.fill(0);
      const hlB = this.hls.find(h => h.stage === i + 1) || null;
      if (hlB) for (const n of hlB.nodes) sb.hl[n] = 1;
      const CB = this.colorBy ? (B.catCol || this.greyOf(B)) : B.col;
      for (let j = 0; j < B.N; j++) {
        let x = B.pos[j * 3], y = B.pos[j * 3 + 1], z = B.pos[j * 3 + 2];
        let a = 1, r = CB[j * 3], g = CB[j * 3 + 1], b = CB[j * 3 + 2];
        if (this.colorBy && this.catAlpha && B.cat) a *= this.catAlpha[B.cat[j]];
        if (hlB) { if (sb.hl[j]) { r = COL.hl[0]; g = COL.hl[1]; b = COL.hl[2]; a *= 2.5; } else a *= 1 - (hlB.dim ?? 0.6); }
        if (mode === 'collapse') {
          const gU = clamp((u - 0.5) / 0.5), f = B.depth[j] / B.depthMax, ra = smooth(f - 0.08, f, gU * 1.08), s = ease(ra);
          const rx = B.pos[B.root * 3], ry = B.pos[B.root * 3 + 1], rz = B.pos[B.root * 3 + 2];
          x = rx + (x - rx) * s; y = ry + (y - ry) * s; z = rz + (z - rz) * s; a *= ra;
        } else {
          const i0 = B.prev ? B.prev[j] : -1;
          if (i0 >= 0) { x = sa.px[i0 * 3]; y = sa.px[i0 * 3 + 1]; z = sa.px[i0 * 3 + 2]; }
          else if (mode === 'soft') a *= smooth(0.35, 0.9, u);
          else { const hot = 1 - smooth(0.5, 1, u); r += (COL.cyan[0] - r) * hot; g += (COL.cyan[1] - g) * hot; b += (COL.cyan[2] - b) * hot; a *= smooth(0.3, 0.8, u); }
        }
        sb.px[j * 3] = x; sb.px[j * 3 + 1] = y; sb.px[j * 3 + 2] = z; sb.a[j] = a;
        sb.c[j * 3] = r; sb.c[j * 3 + 1] = g; sb.c[j * 3 + 2] = b;
      }
      layers.push({ S: B, st: sb, w: mode === 'collapse' ? smooth(0.5, 0.6, u) : smooth(0.25, 0.9, u) });
    }
    this.layers = layers;
    return layers;
  }

  // boost: >1 when zoomed in past the stage's fit view (fewer files per pixel)
  fill(boost) {
    const dpr = this.dpr, layers = this.layers;
    let ns = 0, np = 0, nl = 0;
    const { segF, segC, ptF, ptC, lnF, lnC } = this;
    const line = (px, i, j, r, g, b, a) => {
      const o = nl * 6;
      lnF[o] = px[i * 3]; lnF[o + 1] = px[i * 3 + 1]; lnF[o + 2] = px[i * 3 + 2]; lnF[o + 3] = px[j * 3]; lnF[o + 4] = px[j * 3 + 1]; lnF[o + 5] = px[j * 3 + 2];
      const q = nl * 8, A = Math.min(255, 255 * a), R = Math.min(255, 255 * r), G = Math.min(255, 255 * g), B = Math.min(255, 255 * b);
      lnC[q] = R; lnC[q + 1] = G; lnC[q + 2] = B; lnC[q + 3] = A; lnC[q + 4] = R; lnC[q + 5] = G; lnC[q + 6] = B; lnC[q + 7] = A; nl++;
    };
    const quad = (px, i, p, w0, w1, r, g, b, a) => {
      if (ns >= this.maxQuad) return line(px, i, p, r, g, b, a);
      const R = Math.min(255, 255 * r), G = Math.min(255, 255 * g), B = Math.min(255, 255 * b), A = Math.min(255, 255 * a);
      for (let v = 0; v < 6; v++) {
        const o = (ns * 6 + v) * 9;
        segF[o] = px[i * 3]; segF[o + 1] = px[i * 3 + 1]; segF[o + 2] = px[i * 3 + 2]; segF[o + 3] = px[p * 3]; segF[o + 4] = px[p * 3 + 1]; segF[o + 5] = px[p * 3 + 2];
        segF[o + 6] = w0; segF[o + 7] = w1; segF[o + 8] = v;
        const q = (ns * 6 + v) * 4; segC[q] = R; segC[q + 1] = G; segC[q + 2] = B; segC[q + 3] = A;
      }
      ns++;
    };
    const wpx = lw => dpr * Math.min(6, 0.7 + 0.3 * lw);
    for (const L of layers) {
      const { S, st, w } = L;
      if (w <= 0.002) continue;
      const k = Math.min(1, 0.85 * 9 / Math.sqrt(S.N) * boost), kb = 0.85 * 30 / Math.sqrt(S.N) * boost;
      const px = st.px, al = st.a, cc = st.c;
      const hA = 0.033 * Math.min(1, 9 / Math.sqrt(S.N)) * w / boost * this.threadA;
      if (hA > 0.002) for (let e = 0; e < S.hazeN; e++) {
        const i = S.haze[2 * e], j = S.haze[2 * e + 1], a = hA * Math.min(al[i], al[j]);
        if (a >= 0.003) { const hz = this.colorBy ? this.neutral : COL.haze; line(px, i, j, hz[0], hz[1], hz[2], a); }
      }
      for (let i = 0; i < S.N; i++) {
        const p = S.par[i]; if (p < 0) continue;
        const a0 = Math.min(al[i], al[p]) * w * this.threadA; if (a0 < 0.003) continue;
        const lw = Math.log2(1 + S.size[i]);
        const a = Math.min(1, (0.22 + 0.16 * lw) * k) * a0;
        const w0 = wpx(lw);
        if (w0 < 1.5) line(px, i, p, cc[i * 3], cc[i * 3 + 1], cc[i * 3 + 2], a * w0);
        else quad(px, i, p, w0, wpx(Math.log2(1 + S.size[p])), cc[i * 3], cc[i * 3 + 1], cc[i * 3 + 2], a);
      }
      if (!(this.balls && this.balls.stage === S.index)) for (let i = 0; i < S.N; i++) {
        const a = al[i] * w; if (a < 0.003) continue;
        const isRoot = i === S.root;
        let rad, bb;
        if (this.beadLines) { rad = 0.02 * Math.sqrt(S.flines[i]); bb = 0.95; }
        else { const d = S.indeg[i]; rad = 0.05 + 0.045 * Math.pow(d, 0.45); bb = Math.min(1, (0.12 + 0.1 * Math.log2(1 + d)) * Math.min(1, kb)); }
        if (isRoot) { bb = 1; rad = -5 * dpr; }
        if (a * bb < 0.004) continue;
        const o = np * 4;
        ptF[o] = px[i * 3]; ptF[o + 1] = px[i * 3 + 1]; ptF[o + 2] = px[i * 3 + 2]; ptF[o + 3] = rad;
        ptC[o] = Math.min(255, 255 * (isRoot ? 1 : cc[i * 3])); ptC[o + 1] = Math.min(255, 255 * (isRoot ? 1 : cc[i * 3 + 1]));
        ptC[o + 2] = Math.min(255, 255 * (isRoot ? 1 : cc[i * 3 + 2])); ptC[o + 3] = Math.min(255, 255 * Math.min(1, a * bb));
        np++;
      }
    }
    if (this.extra) { const E = this.extra, n = E.rad.length;
      for (let k = 0; k < n && np < this.ptF.length / 4; k++) {
        if (E.a[k] < 0.004) continue;
        const o = np * 4; ptF[o] = E.pos[k * 3]; ptF[o + 1] = E.pos[k * 3 + 1]; ptF[o + 2] = E.pos[k * 3 + 2]; ptF[o + 3] = E.rad[k];
        ptC[o] = Math.min(255, 255 * E.col[k * 3]); ptC[o + 1] = Math.min(255, 255 * E.col[k * 3 + 1]); ptC[o + 2] = Math.min(255, 255 * E.col[k * 3 + 2]); ptC[o + 3] = Math.min(255, 255 * E.a[k]); np++;
      }
    }
    if (this.rings) for (const R of this.rings) {
      const n = 96, A = Math.min(255, 255 * R.alpha), c = R.color.map(x => Math.min(255, 255 * x));
      for (let s = 0; s < n; s++) {
        const t0 = 2 * Math.PI * s / n, t1 = 2 * Math.PI * (s + 1) / n, o = nl * 6, q = nl * 8;
        lnF[o] = R.r * Math.cos(t0); lnF[o + 1] = R.y; lnF[o + 2] = R.r * Math.sin(t0); lnF[o + 3] = R.r * Math.cos(t1); lnF[o + 4] = R.y; lnF[o + 5] = R.r * Math.sin(t1);
        lnC[q] = lnC[q + 4] = c[0]; lnC[q + 1] = lnC[q + 5] = c[1]; lnC[q + 2] = lnC[q + 6] = c[2]; lnC[q + 3] = lnC[q + 7] = A; nl++;
      }
    }
    const gl = this.gl;
    const up = (buf, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); };
    up(this.seg.bufs[0], segF.subarray(0, ns * 54)); up(this.seg.bufs[1], segC.subarray(0, ns * 24));
    up(this.ln.bufs[0], lnF.subarray(0, nl * 6)); up(this.ln.bufs[1], lnC.subarray(0, nl * 8));
    up(this.pt.bufs[0], ptF.subarray(0, np * 4)); up(this.pt.bufs[1], ptC.subarray(0, np * 4));
    this.counts = { ns, np, nl };
  }

  // Overlay: a chain of files (e.g. the selected file's chain up to the theorem) and selected dots.
  fillOverlay() {
    const gl = this.gl, dpr = this.dpr, F = [], C = [], P = [], PC = [];
    const L = this.layers && this.layers[this.layers.length > 1 && this.v - Math.floor(this.v) > 0.5 ? 1 : 0];
    const add = (S, st, nodes, rgb, alpha, width) => {
      for (let k = 0; k + 1 < nodes.length; k++) {
        const i = nodes[k], p = nodes[k + 1];
        for (let v = 0; v < 6; v++) { F.push(st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2], st.px[p * 3], st.px[p * 3 + 1], st.px[p * 3 + 2], width * dpr, width * dpr, v); C.push(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255, alpha * 255); }
      }
    };
    if (L && this.pairs && this.pairs.stage === L.S.index && this.pairs.alpha > 0.003) {
      // cols (optional): one rgb per pair, in place of color
      const P2 = this.pairs, w = (P2.width ?? 1.2) * dpr, al = P2.alpha, st = L.st, cs = P2.cols;
      for (let k = 0; k + 1 < P2.list.length; k += 2) {
        const i = P2.list[k], p = P2.list[k + 1], a = al * Math.min(st.a[i], st.a[p], 1);
        if (a < 0.003) continue;
        const r = cs ? cs[k / 2 * 3] : P2.color[0], g = cs ? cs[k / 2 * 3 + 1] : P2.color[1], b = cs ? cs[k / 2 * 3 + 2] : P2.color[2];
        for (let v = 0; v < 6; v++) { F.push(st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2], st.px[p * 3], st.px[p * 3 + 1], st.px[p * 3 + 2], w, w, v); C.push(r * 255, g * 255, b * 255, a * 255); }
      }
    }
    if (L && this.chain && this.chain.stage === L.S.index) add(L.S, L.st, this.chain.nodes, this.chain.color || COL.hl, this.chain.alpha ?? 0.95, this.chain.width ?? 2.6);
    if (L && this.sel && this.sel.stage === L.S.index) {
      const i = this.sel.node, st = L.st;
      P.push(st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2], -7 * dpr); PC.push(255, 255, 255, 255);
      if (this.sel.parent !== undefined && this.sel.parent >= 0) add(L.S, st, [i, this.sel.parent], COL.cyan, 1, 3.2);
    }
    const up = (buf, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); };
    up(this.over.bufs[0], new Float32Array(F)); up(this.over.bufs[1], new Uint8Array(C));
    up(this.overPt.bufs[0], new Float32Array(P)); up(this.overPt.bufs[1], new Uint8Array(PC));
    this.overCounts = { ns: F.length / 54, np: P.length / 4 };
  }

  camMatrix(c, w, h) {
    const fov = (c.fov || 30) * Math.PI / 180, asp = w / h;
    const ex = c.tx + c.dist * Math.cos(c.pitch) * Math.sin(c.yaw), ey = c.ty + c.dist * Math.sin(c.pitch), ez = c.tz + c.dist * Math.cos(c.pitch) * Math.cos(c.yaw);
    let fx = c.tx - ex, fy = c.ty - ey, fz = c.tz - ez; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    let sx = -fz, sy = 0, sz = fx; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
    const ux = sy * fz - sz * fy, uy = sz * fx - sx * fz, uz = sx * fy - sy * fx;
    const V = [sx, ux, -fx, 0, sy, uy, -fy, 0, sz, uz, -fz, 0, -(sx * ex + sy * ey + sz * ez), -(ux * ex + uy * ey + uz * ez), (fx * ex + fy * ey + fz * ez), 1];
    const f = 1 / Math.tan(fov / 2), n = Math.max(0.05, c.dist * 0.01), fr = 5000;
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0];
    P[8] -= c.shiftX || 0; P[9] -= c.shiftY || 0;
    const M = new Float32Array(16);
    for (let col = 0; col < 4; col++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[col * 4 + k]; M[col * 4 + r] = s; }
    return { M, focal: (h / 2) * f, right: [sx, sy, sz], up: [ux, uy, uz], fwd: [fx, fy, fz] };
  }

  // Default framing for slider position v (fits the stage on screen).
  framing(v, w, h, narrow) {
    const D = this.D, aspect = w / h;
    const fit = S => {
      const tanH = Math.tan(15 * Math.PI / 180);
      const dist = Math.max(S.depthMax * (narrow ? 1.7 : 1.2) / (2 * tanH), 2 * S.rmax * 1.2 / (2 * tanH * aspect));
      return { tx: 0, ty: -S.depthMax / 2, tz: 0, dist };
    };
    const i = Math.min(Math.floor(v), D.loaded - 1), A = D.st[i], B = D.st[i + 1];
    const a = fit(A);
    if (!B || v <= i || i + 1 >= D.loaded) return a;
    const b = fit(B), u = v - i, t = MODES[i] === 'collapse' ? smooth(0.35, 0.95, u) : ease(u);
    return { tx: 0, ty: lerp(a.ty, b.ty, t), tz: 0, dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)) };
  }

  // Draw. cam = {tx,ty,tz,dist,yaw,pitch,shiftX,shiftY}; fitDist = framing distance (for zoom boost).
  render(cam, w, h, fitDist, force = false) {
    const gl = this.gl;
    const boost = clamp(Math.sqrt((fitDist || cam.dist) / cam.dist), 1, 6);
    const key = `${this.v.toFixed(4)}|${this.hls.map(h => h.stage + ':' + h.nodes.length + ':' + (h.dim ?? '')).join(',')}|${this.beadLines}|${Math.round(Math.log(boost) * 8)}|${this.colorBy}|${this.catAlpha ? this.catAlpha.join(',') : ''}|${this.rings ? this.rings.map(r => r.y + ':' + r.alpha).join(',') : ''}|${this.alt ? this.alt.stage + ':' + this.alt.t.toFixed(4) : ''}|${this.extra ? this.extra.key : ''}|${this.threadA}`;
    if (force || key !== this.built) { this.build(); this.fill(boost); this.built = key; }
    this.fillOverlay();
    const { M, focal } = this.camMatrix(cam, w, h);
    this.lastCam = { cam, w, h, M };
    this._targets(w, h);
    const T = this.rt, { ns, np, nl } = this.counts;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.scene.fb); gl.viewport(0, 0, T.scene.w, T.scene.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.pLine); gl.uniformMatrix4fv(this.u(this.pLine, 'vp'), false, M);
    gl.bindVertexArray(this.ln.v); if (nl) gl.drawArrays(gl.LINES, 0, nl * 2);
    gl.useProgram(this.pSeg); gl.uniformMatrix4fv(this.u(this.pSeg, 'vp'), false, M); gl.uniform2f(this.u(this.pSeg, 'res'), w, h);
    gl.bindVertexArray(this.seg.v); if (ns) gl.drawArrays(gl.TRIANGLES, 0, ns * 6);
    const rr = [1.3 * this.dpr, 7 * this.dpr];
    gl.useProgram(this.pPt); gl.uniformMatrix4fv(this.u(this.pPt, 'vp'), false, M); gl.uniform1f(this.u(this.pPt, 'focal'), focal); gl.uniform2f(this.u(this.pPt, 'rr'), rr[0], rr[1]);
    gl.bindVertexArray(this.pt.v); if (np) gl.drawArrays(gl.POINTS, 0, np);
    gl.bindVertexArray(this.quad); gl.disable(gl.BLEND);
    const pass = (p, src, dst, set) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null); gl.viewport(0, 0, dst ? dst.w : w, dst ? dst.h : h);
      gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform1i(this.u(p, 't'), 0); set && set(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(this.pDown, T.scene, T.h2, p => gl.uniform2f(this.u(p, 'px'), 0.5 / w, 0.5 / h));
    pass(this.pDown, T.h2, T.q, p => gl.uniform2f(this.u(p, 'px'), 1 / w, 1 / h));
    for (let k = 0; k < 2; k++) {
      pass(this.pBlur, T.q, T.q2, p => gl.uniform2f(this.u(p, 'dir'), 1.5 / T.q.w, 0));
      pass(this.pBlur, T.q2, T.q, p => gl.uniform2f(this.u(p, 'dir'), 0, 1.5 / T.q.h));
    }
    pass(this.pDown, T.q, T.e, p => gl.uniform2f(this.u(p, 'px'), 2 / w, 2 / h));
    pass(this.pBlur, T.e, T.e2, p => gl.uniform2f(this.u(p, 'dir'), 2 / T.e.w, 0));
    pass(this.pBlur, T.e2, T.e, p => gl.uniform2f(this.u(p, 'dir'), 0, 2 / T.e.h));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    const pc = this.pComp; gl.useProgram(pc);
    const tex = (unit, t, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(this.u(pc, name), unit); };
    tex(0, T.scene, 'sc'); tex(1, T.q, 'b1'); tex(2, T.e, 'b2');
    gl.uniform1f(this.u(pc, 'glow'), this.look.glow / boost); gl.uniform1f(this.u(pc, 'halo'), this.look.halo / boost);
    gl.uniform1f(this.u(pc, 'expo'), this.look.exposure); gl.uniform3f(this.u(pc, 'bg'), 0.0, 0.004, 0.012);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // crisp overlay on top (chain, selection), no bloom
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.overCounts.ns) { gl.useProgram(this.pSeg); gl.bindVertexArray(this.over.v); gl.drawArrays(gl.TRIANGLES, 0, this.overCounts.ns * 6); }
    if (this.balls) this._balls(M, focal, cam);
    if (this.overCounts.np) { gl.useProgram(this.pPt); gl.bindVertexArray(this.overPt.v); gl.drawArrays(gl.POINTS, 0, this.overCounts.np); }
    gl.disable(gl.BLEND);
  }

  // The lit balls, farthest first, so a near one covers a far one; farther is fainter.
  _balls(M, focal, cam) {
    const gl = this.gl, B = this.balls, L = this.layers && this.layers.find(l => l.S.index === B.stage); if (!L || L.w <= 0.002) return;
    const { S, st } = L, N = S.N, Z = this.ballZ && this.ballZ.length === N ? this.ballZ : (this.ballZ = new Float32Array(N)), px = st.px;
    for (let i = 0; i < N; i++) Z[i] = M[3] * px[i * 3] + M[7] * px[i * 3 + 1] + M[11] * px[i * 3 + 2] + M[15];
    const order = Array.from({ length: N }, (_, i) => i).filter(i => Z[i] > 0.05 && st.a[i] > 0.003).sort((a, b) => Z[b] - Z[a]);
    const F = new Float32Array(order.length * 4), C = new Uint8Array(order.length * 4), near = Math.max(0, cam.dist - S.rmax), span = 2.2 * S.rmax;
    order.forEach((i, k) => {
      const v = st.a[i] * (1 - B.fog * clamp((Z[i] - near) / span)) * L.w;
      F[k * 4] = px[i * 3]; F[k * 4 + 1] = px[i * 3 + 1]; F[k * 4 + 2] = px[i * 3 + 2]; F[k * 4 + 3] = B.rad[i];
      for (let j = 0; j < 3; j++) C[k * 4 + j] = Math.min(255, 255 * st.c[i * 3 + j]); C[k * 4 + 3] = 255 * clamp(v);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ballV.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, F, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ballV.bufs[1]); gl.bufferData(gl.ARRAY_BUFFER, C, gl.DYNAMIC_DRAW);
    const p = this.pBall; gl.useProgram(p); gl.uniformMatrix4fv(this.u(p, 'vp'), false, M); gl.uniform1f(this.u(p, 'focal'), focal); gl.uniform2f(this.u(p, 'rr'), B.min * this.dpr, B.max * this.dpr);
    gl.bindVertexArray(this.ballV.v); gl.drawArrays(gl.POINTS, 0, order.length);
  }

  // Screen position (CSS px if scale = 1/dpr) of a world point under the last camera.
  project(x, y, z) {
    const { M, w, h } = this.lastCam;
    const cx = M[0] * x + M[4] * y + M[8] * z + M[12], cy = M[1] * x + M[5] * y + M[9] * z + M[13], cw = M[3] * x + M[7] * y + M[11] * z + M[15];
    if (cw <= 0.01) return null;
    return [(cx / cw * 0.5 + 0.5) * w, (1 - (cy / cw * 0.5 + 0.5)) * h, cw];
  }
  // Current drawn position of a node in the layer for stage s.
  posOf(stage, node) {
    const L = this.layers && this.layers.find(l => l.S.index === stage); if (!L) return null;
    return [L.st.px[node * 3], L.st.px[node * 3 + 1], L.st.px[node * 3 + 2]];
  }

  // Nearest file (or thread) to a screen point (device px).
  pick(sx, sy, radius) {
    if (!this.layers) return null;
    const L = this.layers[this.layers.length > 1 && this.v - Math.floor(this.v) > 0.5 ? 1 : 0];
    const { S, st } = L, { M, w, h } = this.lastCam;
    const X = new Float32Array(S.N), Y = new Float32Array(S.N), ok = new Uint8Array(S.N);
    let best = -1, bd = radius * radius, bz = Infinity;
    for (let i = 0; i < S.N; i++) {
      if (st.a[i] < 0.05) continue;
      const x = st.px[i * 3], y = st.px[i * 3 + 1], z = st.px[i * 3 + 2];
      const cw = M[3] * x + M[7] * y + M[11] * z + M[15]; if (cw <= 0.01) continue;
      const qx = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / cw * 0.5 + 0.5) * w, qy = (1 - ((M[1] * x + M[5] * y + M[9] * z + M[13]) / cw * 0.5 + 0.5)) * h;
      X[i] = qx; Y[i] = qy; ok[i] = 1;
      const d = (qx - sx) ** 2 + (qy - sy) ** 2;
      if (d < bd - 4 || (d <= bd + 4 && cw < bz)) { bd = d; best = i; bz = cw; }
    }
    if (best >= 0) return { type: 'file', stage: S.index, node: best };
    // threads: point-to-segment distance
    let bs = -1, bsd = (radius * 0.6) ** 2;
    for (let i = 0; i < S.N; i++) {
      const p = S.par[i]; if (p < 0 || !ok[i] || !ok[p]) continue;
      const ax = X[i], ay = Y[i], bx = X[p], by = Y[p];
      if (Math.min(ax, bx) - radius > sx || Math.max(ax, bx) + radius < sx || Math.min(ay, by) - radius > sy || Math.max(ay, by) + radius < sy) continue;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = clamp(((sx - ax) * dx + (sy - ay) * dy) / L2);
      const d = (ax + t * dx - sx) ** 2 + (ay + t * dy - sy) ** 2;
      if (d < bsd) { bsd = d; bs = i; }
    }
    if (bs >= 0) return { type: 'import', stage: S.index, node: bs, parent: S.par[bs] };
    return null;
  }
}
