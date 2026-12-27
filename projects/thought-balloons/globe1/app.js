// Thought Balloons V1: a globe of balloons, one for each thing the world read
// about on Wikipedia, sized by views and floating over the average location of
// its readers. Style: viz 20261213a (viz-kit.css, viewlink.js pinned here).
// Three.js r170 is vendored in vendor/ (MIT). No third-party requests.

import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { readView, keepAddress, followAddress, viewsMenu, sharePanel, linkButton } from './viewlink.js';

const PIECE = 'thought-balloons';
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function big(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return Math.round(n / 1e3) + 'K';
  return Math.round(n).toLocaleString('en-US');
}
const full = (n) => Math.round(n).toLocaleString('en-US');
function dayName(iso, withYear = true) {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${MONTHS[m - 1]} ${d}` + (withYear ? `, ${y}` : '');
}
function unit(lat, lon, out = new THREE.Vector3()) {
  const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
  return out.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
}
function latLon(v) {
  const n = v.clone().normalize();
  return [Math.asin(clamp(n.y, -1, 1)) * 180 / Math.PI, Math.atan2(-n.z, n.x) * 180 / Math.PI];
}
function slerpDir(a, b, t, out) {
  const d = clamp(a.dot(b), -1, 1);
  if (d > 0.9995) return out.copy(a).lerp(b, t).normalize();
  const th = Math.acos(d) * t;
  const rel = b.clone().addScaledVector(a, -d).normalize();
  return out.copy(a).multiplyScalar(Math.cos(th)).addScaledVector(rel, Math.sin(th)).normalize();
}

// ------------------------------------------------------------------ colors ----
const C = {
  blue: new THREE.Color('#1a7cff'), cyan: new THREE.Color('#27f2ff'), ice: new THREE.Color('#d6fbff'),
  violet: new THREE.Color('#8f7bff'), lilac: new THREE.Color('#e3dcff'), amber: new THREE.Color('#ffb547'),
};
const LANG_COLOR = {
  en: '#27f2ff', ja: '#ff5fa8', de: '#d4ff5a', fr: '#4d8dff', es: '#ff6a3d', it: '#3dffa8', zh: '#ff3b4e',
  ru: '#7dd3fc', pt: '#9bff4d', pl: '#c77dff', nl: '#ff9f5a', ar: '#34d399', fa: '#2dd4bf', id: '#f472b6',
  ko: '#e879f9', tr: '#fb7185', vi: '#a3e635', uk: '#60a5fa', he: '#a78bfa', sv: '#67e8f9', th: '#fda4af',
  cs: '#93c5fd', hu: '#86efac',
};
function langColor(code) {
  if (LANG_COLOR[code]) return new THREE.Color(LANG_COLOR[code]);
  let h = 0; for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return new THREE.Color().setHSL((h % 360) / 360, 0.85, 0.62);
}
function spreadColor(spread, words, out) {
  const s1 = clamp(spread / 0.22), s2 = clamp((spread - 0.22) / 0.35);
  if (words) return out.copy(C.violet).lerp(C.lilac, s1 * 0.6 + s2 * 0.4);
  return out.copy(C.blue).lerp(C.cyan, s1).lerp(C.ice, s2 * 0.7);
}

// -------------------------------------------------------------------- data ----
const D = { meta: null, table: null, qi: new Map(), views: {}, loop: null, borders: null };

async function getJSON(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  if (!onBytes || !res.body || !res.body.getReader) return res.json();
  const reader = res.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const u8 = new Uint8Array(n); let o = 0; for (const p of parts) { u8.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(u8));
}

const VIEWNAME = { 'topics|merged': 'topics', 'topics|split': 'topics_by_lang', 'words|merged': 'words', 'words|split': 'words_by_lang' };
async function loadView(name, note) {
  if (D.views[name]) return D.views[name];
  showLoading(note || 'Loading…');
  let got = 0;
  const v = await getJSON(`data/${name}.json`, (b) => { got += b; setBar(Math.min(0.97, got / 5.6e6)); });
  v.maps = new Map();
  v.ref = refViews(v);
  D.views[name] = v;
  hideLoading();
  return v;
}
function refViews(v) {
  const maxes = v.days.map((flat) => { let m = 0; for (let i = 0; i < flat.length; i += v.stride) if (!isAdult(v, flat[i])) m = Math.max(m, flat[i + 2]); return m; })
    .filter((m) => m > 0).sort((a, b) => a - b);
  return maxes.length ? maxes[Math.floor(maxes.length * 0.85)] : 1;   // the 85th-percentile day's biggest balloon
}

// Adult content (Joel, Dec 23: hidden by default, with a switch). Each visitor
// chooses: the switch is never in a view link, so a shared link opens hidden
// (Quality, site #17), and the guided examples never land on an adult topic. The flags come
// from data-tools/adult.py: column 6 of the topic table, and a list per words view.
function isAdult(v, key) {
  if (v.words) { if (!v.adultSet) v.adultSet = new Set(v.adult || []); return v.adultSet.has(key); }
  return D.table[key][6] === 1;
}
// One day of one view as a map id -> balloon record.
function dayMap(v, d) {
  const mk = `${d}|${S.adult}`;
  let m = v.maps.get(mk);
  if (m) return m;
  m = new Map();
  const flat = v.days[d] || [], s = v.stride, words = !!v.words;
  for (let i = 0; i + s <= flat.length; i += s) {
    const key = flat[i], li = flat[i + 1];
    if (S.adult !== 'shown' && isAdult(v, key)) continue;
    const lang = li >= 0 ? D.meta.langs[li][0] : null;
    const base = words ? 'w:' + v.words[key] : D.table[key][0];
    const id = lang ? `${base}.${lang}` : base;
    const top = [];
    for (let j = 0; j < 3; j++) { const c = flat[i + 7 + 2 * j]; if (c >= 0) top.push([c, flat[i + 8 + 2 * j]]); }
    m.set(id, { id, key, lang, words, views: flat[i + 2], dir: unit(flat[i + 3] / 10, flat[i + 4] / 10), spread: flat[i + 5] / 1000, nc: flat[i + 6], top });
  }
  v.maps.set(mk, m);
  if (v.maps.size > 24) v.maps.delete(v.maps.keys().next().value);
  return m;
}
function nameOf(b) {
  if (b.loop) return b.name;
  const base = b.words ? b.id.slice(2).replace(/\.[a-z-]+$/, '') : D.table[b.key][1];
  return base;
}

// ------------------------------------------------------------------ scene ----
const canvas = $('globe');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setClearColor('#000306');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false; controls.rotateSpeed = 0.45; controls.zoomSpeed = 0.8;
controls.minDistance = 1.18; controls.maxDistance = 9;
controls.autoRotateSpeed = 0.1 * 60 / (2 * Math.PI);   // 0.1 rad/s (viz style)

const globeMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: new THREE.Vector3(1, 0, 0) }, uNight: { value: 0 } },
  vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV;
    void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vP = position; vN = normalize(mat3(modelMatrix)*normal);
      vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform vec3 uSun; uniform float uNight; varying vec3 vN; varying vec3 vP; varying vec3 vV;
    float grid(float a, float step){ float f = abs(fract(a/step + 0.5) - 0.5) * step; float w = fwidth(a) * 0.9; return 1.0 - smoothstep(0.0, w, f); }
    void main(){
      vec3 p = normalize(vP);
      float lat = degrees(asin(clamp(p.y,-1.0,1.0))); float lon = degrees(atan(-p.z, p.x));
      float g = max(grid(lat, 15.0), grid(lon, 15.0) * smoothstep(88.0, 70.0, abs(lat)));
      float fr = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
      vec3 col = vec3(0.004, 0.022, 0.045) + vec3(0.0, 0.33, 0.55) * g * 0.22 + vec3(0.1, 0.75, 1.0) * fr * 0.55;
      float day = smoothstep(-0.12, 0.12, dot(p, normalize(uSun)));
      col *= mix(1.0, mix(0.18, 1.35, day), uNight);
      float dusk = exp(-pow(dot(p, normalize(uSun)) / 0.06, 2.0));
      col += vec3(1.0, 0.62, 0.2) * uNight * dusk * 0.10;
      gl_FragColor = vec4(col, 1.0); }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), globeMat));
const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.09, 64, 48), new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float i = pow(clamp(0.62 + dot(vN, vV), 0.0, 1.0), 4.0); gl_FragColor = vec4(vec3(0.1,0.75,1.0)*i*0.9, i); }`,
}));
scene.add(atmo);
{ // stars
  const n = 1400, pos = new Float32Array(n * 3), v = new THREE.Vector3();
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(60 + rnd() * 40); v.toArray(pos, i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fdcff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.55 })));
}
function addBorders(lines) {
  const segs = []; const v = new THREE.Vector3();
  for (const l of lines) {
    for (let i = 0; i + 3 < l.length; i += 2) {
      unit(l[i + 1], l[i], v).multiplyScalar(1.0015); segs.push(v.x, v.y, v.z);
      unit(l[i + 3], l[i + 2], v).multiplyScalar(1.0015); segs.push(v.x, v.y, v.z);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  scene.add(new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: globeMat.uniforms,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uSun; uniform float uNight; varying vec3 vP;
      void main(){ float day = smoothstep(-0.1, 0.1, dot(normalize(vP), normalize(uSun))); float k = mix(1.0, mix(0.12, 1.15, day), uNight);
        gl_FragColor = vec4(vec3(0.153, 0.949, 1.0) * 0.42 * k, 0.42 * k); }`,
  })));
}

// Balloons: one instanced sphere, a string each, and a glow where the string lands.
const MAXB = 900;
const bGeo = new THREE.SphereGeometry(1, 28, 20);
const bColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 3), 3);
const bAlpha = new THREE.InstancedBufferAttribute(new Float32Array(MAXB), 1);
bGeo.setAttribute('iColor', bColor); bGeo.setAttribute('iAlpha', bAlpha);
const balloonMesh = new THREE.InstancedMesh(bGeo, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 iColor; attribute float iAlpha; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vA;
    void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
      vV = normalize(cameraPosition - wp.xyz); vC = iColor; vA = iAlpha; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vA;
    void main(){ vec3 n = normalize(vN); float fr = pow(1.0 - abs(dot(n, vV)), 2.2);
      vec3 L = normalize(vV + vec3(-0.4, 0.6, 0.2)); float sp = pow(max(dot(n, L), 0.0), 28.0);
      vec3 col = vC * (0.32 + 1.0 * fr) + vec3(1.0) * sp * 0.55;
      gl_FragColor = vec4(col, vA * (0.38 + 0.62 * fr) + sp * 0.3 * vA); }`,
}), MAXB);
balloonMesh.count = 0; balloonMesh.frustumCulled = false;
scene.add(balloonMesh);
const strPos = new Float32Array(MAXB * 6), strCol = new Float32Array(MAXB * 8);
const strGeo = new THREE.BufferGeometry();
strGeo.setAttribute('position', new THREE.BufferAttribute(strPos, 3));
strGeo.setAttribute('color', new THREE.BufferAttribute(strCol, 4));
const strings = new THREE.LineSegments(strGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
strings.frustumCulled = false; scene.add(strings);
const footPos = new Float32Array(MAXB * 3), footCol = new Float32Array(MAXB * 3), footSize = new Float32Array(MAXB);
const footGeo = new THREE.BufferGeometry();
footGeo.setAttribute('position', new THREE.BufferAttribute(footPos, 3));
footGeo.setAttribute('color', new THREE.BufferAttribute(footCol, 3));
footGeo.setAttribute('size', new THREE.BufferAttribute(footSize, 1));
const feet = new THREE.Points(footGeo, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uDpr: { value: renderer.getPixelRatio() } },
  vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uDpr;
    void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uDpr; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = smoothstep(1.0, 0.0, r); gl_FragColor = vec4(vC * a * 0.9, a); }`,
}));
feet.frustumCulled = false; scene.add(feet);

// ------------------------------------------------------------------ state ----
const S = {
  mode: 'topics', lang: 'merged', time: 'days', adult: 'hidden',
  t: 0, playing: false, sel: null, follow: null,
  view: 'whole', walk: 0, list: [], ready: false,
};
let needs = true;
const touch = () => { needs = true; };
let lastInput = performance.now(), pointerDown = false;

function curView() { return D.views[VIEWNAME[`${S.mode}|${S.lang}`]]; }
function nDays() { return D.meta.dates.length; }
function nHours() { return D.loop ? D.loop.langs[0][6].length : 1; }
function tMax() { return S.time === 'loop' ? nHours() - 1 : nDays() - 1; }

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), mat = new THREE.Matrix4(), col = new THREE.Color();
const RMAX = 0.13;
function radiusFor(views, ref) { return Math.max(0.0035, RMAX * Math.sqrt(views / ref)); }
function heightFor(r, spread) { return 0.012 + r * 1.05 + 0.5 * Math.pow(clamp(spread), 0.75); }

// The balloons on screen right now, interpolated between two days (or hours).
function frameBalloons() {
  const out = [];
  if (S.time === 'loop') {
    if (!D.loop) return out;
    const H = nHours(), a = Math.floor(S.t), b = Math.min(a + 1, H - 1), f = S.t - a;
    for (const L of D.loop.langs) {
      const [code, name, lat, lon, spread, top, , vals] = L;
      const views = vals[a] + (vals[b] - vals[a]) * f;
      out.push({ id: 'L:' + code, loop: true, code, name: name + ' Wikipedia', views, dir: unit(lat, lon), spread, top, ref: D.loop.ref });
    }
    return out;
  }
  const v = curView(); if (!v) return out;
  const a = Math.floor(S.t), b = Math.min(a + 1, nDays() - 1), f = ease(S.t - a);
  const A = dayMap(v, a), B = dayMap(v, b);
  for (const [id, ra] of A) {
    const rb = B.get(id);
    if (rb) {
      out.push({ ...ra, views: ra.views + (rb.views - ra.views) * f, dir: slerpDir(ra.dir, rb.dir, f, new THREE.Vector3()), spread: ra.spread + (rb.spread - ra.spread) * f, ref: v.ref, fade: 1 });
    } else out.push({ ...ra, views: ra.views * (1 - f), ref: v.ref, fade: 1 - f });
  }
  for (const [id, rb] of B) if (!A.has(id)) out.push({ ...rb, views: rb.views * f, ref: v.ref, fade: f });
  return out;
}

// Balloons read almost only in one country would all sit on that country's one
// point and nest like an onion, so each is nudged a little around it: a fixed
// direction and distance from its id, the same every day.
function hash01(str, seed) { let h = 2166136261 ^ seed; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; }
const UPV = new THREE.Vector3(0, 1, 0), east = new THREE.Vector3(), north = new THREE.Vector3();
function scatter(b) {
  const k = 1 - clamp(b.spread / 0.08);
  if (k <= 0 || b.loop) return;
  const ang = hash01(b.id, 1) * Math.PI * 2, deg = (0.7 + 3.3 * Math.sqrt(hash01(b.id, 2))) * k;
  east.crossVectors(UPV, b.dir); if (east.lengthSq() < 1e-6) east.set(1, 0, 0); east.normalize();
  north.crossVectors(b.dir, east);
  b.dir = b.dir.clone().addScaledVector(east, Math.cos(ang) * deg * Math.PI / 180).addScaledVector(north, Math.sin(ang) * deg * Math.PI / 180).normalize();
}

function updateBalloons() {
  const list = frameBalloons();
  list.sort((p, q) => q.views - p.views);
  const n = Math.min(MAXB, list.length);
  for (let i = 0; i < n; i++) {
    const b = list[i];
    scatter(b);
    b.r = b.loop ? Math.max(0.006, RMAX * 1.25 * Math.sqrt(b.views / b.ref)) : radiusFor(b.views, b.ref);
    b.h = heightFor(b.r, b.spread);
    b.pos = b.dir.clone().multiplyScalar(1 + b.h);
    if (b.id === S.sel || b.id === S.follow) col.copy(C.amber);
    else if (b.loop) col.copy(langColor(b.code));
    else if (b.lang) col.copy(langColor(b.lang));
    else spreadColor(b.spread, b.words, col);
    const dim = S.sel && b.id !== S.sel ? 0.55 : 1;
    mat.makeScale(b.r, b.r, b.r).setPosition(b.pos);
    balloonMesh.setMatrixAt(i, mat);
    bColor.setXYZ(i, col.r, col.g, col.b);
    bAlpha.setX(i, clamp((b.fade ?? 1) * 1.4) * dim);
    const g = b.dir.clone().multiplyScalar(1.002), top = b.dir.clone().multiplyScalar(1 + b.h - b.r);
    strPos.set([g.x, g.y, g.z, top.x, top.y, top.z], i * 6);
    const sa = 0.5 * clamp((b.fade ?? 1) * 1.4) * dim;
    strCol.set([col.r, col.g, col.b, sa * 0.9, col.r, col.g, col.b, sa * 0.35], i * 8);
    footPos.set([g.x, g.y, g.z], i * 3);
    footCol.set([col.r * sa, col.g * sa, col.b * sa], i * 3);
    footSize[i] = 3 + 40 * b.r;
  }
  balloonMesh.count = n; balloonMesh.instanceMatrix.needsUpdate = true; bColor.needsUpdate = true; bAlpha.needsUpdate = true;
  strGeo.setDrawRange(0, n * 2); strGeo.attributes.position.needsUpdate = true; strGeo.attributes.color.needsUpdate = true;
  footGeo.setDrawRange(0, n); footGeo.attributes.position.needsUpdate = true; footGeo.attributes.color.needsUpdate = true; footGeo.attributes.size.needsUpdate = true;
  S.list = list.slice(0, n);
}

// ----------------------------------------------------------------- labels ----
const lab = $('labels'); const lctx = lab.getContext('2d');
let W = 1, H = 1, DPR = 1;
function visibleFromCamera(p) {
  const c = camera.position; tmp.copy(p).sub(c); const len = tmp.length(); tmp.divideScalar(len);
  const b = c.dot(tmp), cc = c.lengthSq() - 1, disc = b * b - cc;
  if (disc < 0) return true;
  const t0 = -b - Math.sqrt(disc);
  return t0 < 0 || t0 > len;
}
function project(b) {
  tmp2.copy(b.pos).project(camera);
  const x = (tmp2.x + 1) / 2 * W, y = (1 - tmp2.y) / 2 * H;
  tmp.copy(b.pos).addScaledVector(camera.up, b.r);
  tmp.project(camera);
  const rpx = Math.hypot((tmp.x + 1) / 2 * W - x, (1 - tmp.y) / 2 * H - y);
  return { x, y, rpx, front: tmp2.z < 1 && visibleFromCamera(b.pos) };
}
function drawLabels() {
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lctx.clearRect(0, 0, W, H);
  const placed = [];
  const small = W < 560;
  const maxLabels = small ? 14 : 30;
  let count = 0;
  const order = [...S.list];
  const si = order.findIndex((b) => b.id === S.sel || b.id === S.follow);
  if (si > 0) order.unshift(order.splice(si, 1)[0]);
  for (const b of order) {
    b.scr = project(b);
    if (!b.scr.front) continue;
    const hot = b.id === S.sel || b.id === S.follow;
    if (!hot && (count >= maxLabels || b.scr.rpx < (small ? 7 : 5) || (b.fade ?? 1) < 0.6)) continue;
    const name = nameOf(b) + (b.lang && !b.loop ? ` · ${b.lang}` : '');
    const text = name.length > 34 ? name.slice(0, 32) + '…' : name;
    const sub = big(b.views) + (S.time === 'loop' ? '/h' : '');
    const fs = hot ? 14 : clamp(10 + b.scr.rpx * 0.18, 10.5, 14);
    lctx.font = `600 ${fs}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    const tw = lctx.measureText(text).width;
    lctx.font = `500 ${fs - 1.5}px ui-monospace, Menlo, Consolas, monospace`;
    const sw = lctx.measureText(sub).width;
    const w = Math.max(tw, sw) + 8, h = fs * 2.2 + 4;
    const x = b.scr.x - w / 2, y = b.scr.y - b.scr.rpx - h - 3;
    const box = [x, y, x + w, y + h];
    if (!hot && placed.some((p) => !(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3]))) continue;
    placed.push(box); count++;
    lctx.textAlign = 'center'; lctx.textBaseline = 'top';
    lctx.shadowColor = 'rgba(0,0,0,0.9)'; lctx.shadowBlur = 4;
    lctx.font = `600 ${fs}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    lctx.fillStyle = hot ? '#ffb547' : 'rgba(238,246,255,0.95)';
    lctx.fillText(text, b.scr.x, y + 1);
    lctx.font = `500 ${fs - 1.5}px ui-monospace, Menlo, Consolas, monospace`;
    lctx.fillStyle = hot ? '#ffd08a' : 'rgba(159,220,255,0.8)';
    lctx.fillText(sub, b.scr.x, y + fs * 1.12 + 2);
    lctx.shadowBlur = 0;
  }
  // Screen positions for the rest too (picking).
  for (const b of S.list) if (!b.scr) b.scr = project(b);
}

// ----------------------------------------------------------------- camera ----
let homeDist = 3.4;
const HOME = { lat: 36, lon: 8 };
let flight = null;
function camDir() { return camera.position.clone().normalize(); }
function fitHome() {
  const vf = camera.fov * Math.PI / 180; const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  homeDist = (camera.aspect < 0.8 ? 1.62 : 1.9) / Math.sin(Math.min(vf, hf) / 2);
}
function flyTo(lat, lon, dist, ms = 1300) {
  const to = unit(lat, lon);
  if (reduced || ms === 0) { camera.position.copy(to.multiplyScalar(dist)); controls.update(); touch(); return; }
  flight = { from: camDir(), d0: camera.position.length(), to, d1: dist, t0: performance.now(), ms };
}
function flyHome(ms) { flyTo(HOME.lat, HOME.lon, homeDist, ms); }
function stepFlight(now) {
  if (!flight) return;
  const k = clamp((now - flight.t0) / flight.ms), e = ease(k);
  const dir = slerpDir(flight.from, flight.to, e, new THREE.Vector3());
  const d = Math.exp(Math.log(flight.d0) + (Math.log(flight.d1) - Math.log(flight.d0)) * e);
  camera.position.copy(dir.multiplyScalar(d)); camera.lookAt(0, 0, 0);
  if (k >= 1) { flight = null; addr(); }
  touch();
}
function stepFollow(dt) {
  if (!S.follow) return;
  const b = S.list.find((x) => x.id === S.follow);
  if (!b) return;
  const want = b.dir.clone(); const cur = camDir();
  const k = 1 - Math.exp(-dt * 2.2);
  const d = camera.position.length(); const dd = d + (homeDist * 0.62 - d) * (1 - Math.exp(-dt * 1.2));
  camera.position.copy(slerpDir(cur, want, k, new THREE.Vector3()).multiplyScalar(dd));
  camera.lookAt(0, 0, 0); touch();
}

// --------------------------------------------------------------- HUD etc. ----
function dateLabel() {
  if (S.time === 'loop') {
    const ts = D.loop.langs[0][6][Math.round(S.t)] || '';
    const iso = `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`;
    return `${dayName(iso, false)} · ${ts.slice(8, 10)}:00 UTC`;
  }
  return dayName(D.meta.dates[Math.round(S.t)]);
}
function updateHud() {
  const eb = S.time === 'loop' ? 'Language editions · hour by hour'
    : `${S.mode === 'topics' ? 'Topics' : 'Words'} · ${S.lang === 'merged' ? 'all languages' : 'by language'}`;
  $('eyebrow').textContent = eb;
  $('optsum').textContent = 'Options: ' + [S.mode === 'topics' ? 'Topics' : 'Words', S.lang === 'merged' ? 'All languages' : 'By language',
    { days: 'Day by day', year: 'Year in a minute', loop: 'Hour by hour' }[S.time], ...(S.adult === 'shown' ? ['Adult content shown'] : [])].join(' · ');
  $('date').textContent = dateLabel();
  if (S.time === 'loop') {
    const tot = S.list.reduce((a, b) => a + b.views, 0);
    $('num').textContent = big(tot) + ' views an hour';
    $('sub').textContent = `${S.list.length} Wikipedias, each over the average place its readers are`;
  } else {
    const d = Math.round(S.t);
    $('num').textContent = big(D.meta.day_totals[d]) + ' page views';
    $('sub').textContent = `in ${D.meta.day_countries[d]} countries that day · ${S.list.filter((b) => (b.fade ?? 1) > 0.5).length} balloons shown`;
  }
  for (const btn of document.querySelectorAll('.tb-seg button')) {
    btn.setAttribute('aria-pressed', String(S[btn.dataset.k] === btn.dataset.v));
    if (btn.dataset.k !== 'time' && btn.dataset.k !== 'adult') btn.disabled = S.time === 'loop';
  }
  const top = S.list.slice(0, 3).map((b) => `${nameOf(b)} (${big(b.views)})`).join(', ');
  canvas.setAttribute('aria-label', `Globe of thought balloons, ${dateLabel()}. Biggest: ${top}.`);
}
function setupScrub() {
  const sc = $('scrub'); sc.max = String(tMax()); sc.value = String(Math.round(S.t));
  sc.setAttribute('aria-label', S.time === 'loop' ? 'Hour' : 'Day');
  const ticks = $('ticks'); ticks.replaceChildren();
  const add = (i, txt) => { const s = document.createElement('span'); s.style.left = (100 * i / Math.max(1, tMax())) + '%'; s.textContent = txt; ticks.append(s); };
  if (S.time === 'loop') {
    D.loop.langs[0][6].forEach((ts, i) => { if (ts.slice(8, 10) === '00') { const iso = `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`; add(i, dayName(iso, false).split(' ')[0]); } });
  } else {
    const every = W < 560 ? 3 : 1; let k = 0;
    D.meta.dates.forEach((iso, i) => { if (iso.endsWith('-01') || (i === 0 && +iso.slice(8) <= 10)) { if (k++ % every === 0 && i < nDays() - 8) add(i, MONTHS[+iso.slice(5, 7) - 1]); } });
  }
}
function setPlay(on) {
  S.playing = on; $('play').textContent = on ? '❚❚' : '▶'; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); touch();
}

// --------------------------------------------------------------- popover ----
const pop = $('pop');
function openPop(b) {
  S.sel = b.id; S.selInfo = b;
  fillPop(b);
  pop.hidden = false; placePop(b); touch(); addr();
}
function fillPop(b) {
  if (b.loop) {
    $('popkind').textContent = 'A language edition of Wikipedia';
    $('poptitle').textContent = b.name; $('popnative').textContent = ''; $('popdesc').textContent = '';
    $('popnums').textContent = `${full(b.views)} views an hour`;
    $('popwho').textContent = 'Most read from: ' + b.top.map((c) => ccName(c)).join(', ');
    $('popwhere').textContent = 'It grows when its readers are awake and shrinks while they sleep. Watch the night side of the globe.';
    $('popfollow').hidden = true;
    return;
  }
  $('popfollow').hidden = false;
  const t = !b.words ? D.table[b.key] : null;
  $('popkind').textContent = b.words
    ? (b.lang ? `A word in the titles read, in ${langName(b.lang)}` : 'A word in the titles of the pages read')
    : (b.lang ? `A topic, read in ${langName(b.lang)}` : 'A topic: one article, all its languages');
  $('poptitle').textContent = nameOf(b);
  $('popnative').textContent = t && t[2] ? t[2] : '';
  $('popdesc').textContent = t && t[4] ? t[4] : '';
  $('popnums').textContent = `${full(b.views)} views · ${dayName(D.meta.dates[Math.round(S.t)], false)}`;
  const who = b.top.map(([c, v]) => `${D.meta.countries[c][1]} ${big(v)}`).join(' · ');
  $('popwho').textContent = `Read in ${b.nc} ${b.nc === 1 ? 'country' : 'countries'}. Most: ${who}`;
  $('popwhere').textContent = b.spread < 0.03 ? 'Almost all its readers are in one place, so it hangs low.'
    : b.spread < 0.2 ? 'Its readers are mostly in one region, so it floats a little higher.'
      : 'Read on several continents, it floats high, over the average of where its readers are.';
}
function ccName(cc) { const c = D.meta.countries.find((x) => x[0] === cc); return c ? c[1] : cc; }
function langName(code) { const l = D.meta.langs.find((x) => x[0] === code); return l ? l[1] : code; }
function placePop(b) {
  const sc = b.scr || project(b);
  const pw = pop.offsetWidth || 320, ph = pop.offsetHeight || 260;
  let x = sc.x + 18, y = sc.y - ph / 2;
  if (x + pw > W - 12) x = sc.x - pw - 18;
  if (W < 560) { x = (W - pw) / 2; y = H - ph - 150; }
  pop.style.left = clamp(x, 12, W - pw - 12) + 'px';
  pop.style.top = clamp(y, 12, H - ph - 140) + 'px';
}
function closePop() { pop.hidden = true; S.sel = null; touch(); addr(); }
$('popx').addEventListener('click', closePop);
$('popfly').addEventListener('click', () => { const b = S.list.find((x) => x.id === S.sel); if (b) { const [la, lo] = latLon(b.dir); flyTo(la, lo, homeDist * 0.55); } });
$('popfollow').addEventListener('click', () => {
  S.follow = S.sel; if (S.time === 'days' && S.t >= tMax() - 0.5) S.t = Math.max(0, tMax() - 14);
  closePop(); S.follow = S.follow || null; setPlay(true);
});

// ------------------------------------------------------------- the walk ----
let WALK = [];
function buildWalk() {
  const v = D.views.topics; const last = nDays() - 1; const m = [...dayMap(v, last).values()].sort((a, b) => b.views - a.views);
  const date = dayName(D.meta.dates[last], false);
  const nm = (b) => D.table[b.key][1];
  const first = m[0], tenth = m[Math.min(9, m.length - 1)];
  const local = m.find((b) => b.spread < 0.02 && b !== first) || m[1];
  const wide = m.find((b) => b.spread > 0.3) || m[2];
  const ratio = Math.round(first.views / Math.max(1, tenth.views));
  WALK = [
    { name: 'walk-1', title: 'A balloon is a topic', b: first,
      text: `Each balloon is one thing people read about on Wikipedia that day. The biggest on ${date} is ${nm(first)}: ${full(first.views)} views, from ${first.nc} countries.` },
    { name: 'walk-2', title: 'Bigger means more readers', b: tenth,
      text: `Size is views. ${nm(tenth)}, the 10th biggest, had ${full(tenth.views)}, about ${ratio} times fewer than ${nm(first)}. A balloon's area grows with its views.` },
    { name: 'walk-3', title: 'Low means local', b: local,
      text: `${nm(local)} was read almost only in ${D.meta.countries[local.top[0][0]][1]} (${full(local.top[0][1])} of ${full(local.views)} views), so it hangs just above it.` },
    { name: 'walk-4', title: 'High means everywhere', b: wide,
      text: `${nm(wide)} was read in ${wide.nc} countries. It floats high, and its string drops to the average of where its readers are, which can land between continents.` },
    { name: 'walk-5', title: 'Some places are missing', b: null, at: [36, 62, 0.95],
      text: `To protect readers, Wikimedia leaves some countries out: China and Iran all year, Russia after Jan 25, 2026, and 12 others (the full list is under About). A quiet spot is not a quiet country. Persian, read mostly in Iran, floats over its other readers. Nov 8 and Dec 20, 2026 are missing or partial in Wikimedia's data.` },
    { name: 'walk-6', title: 'Watch the world think', b: null,
      text: `This is ${nDays()} days of reading in ${D.meta.countries.length} countries. Press ▶ to watch the balloons drift day by day, or try Words, By language, or Hour by hour.` },
  ];
}
function showWalk(i) {
  const s = WALK[i - 1]; if (!s) return;
  S.walk = i; S.view = s.name;
  $('walkstep').textContent = `How to read this map · ${i} of ${WALK.length}`;
  $('walktitle').textContent = s.title; $('walktext').textContent = s.text;
  $('walkback').disabled = i === 1; $('walknext').textContent = i === WALK.length ? 'Done' : 'Next ›';
  $('walk').hidden = false;
  S.mode = 'topics'; S.lang = 'merged'; S.time = 'days'; S.t = nDays() - 1; setPlay(false); setupScrub();
  pop.hidden = true; S.follow = null;
  if (s.b) { S.sel = s.b.id; const [la, lo] = latLon(s.b.dir); flyTo(la, lo, homeDist * (i === 4 ? 0.9 : 0.75)); }
  else if (s.at) { S.sel = null; flyTo(s.at[0], s.at[1], homeDist * s.at[2]); }
  else { S.sel = null; flyHome(); }
  touch(); addr();
}
function closeWalk() { $('walk').hidden = true; S.walk = 0; if (S.view.startsWith('walk')) S.view = 'whole'; addr(); }
$('walkback').addEventListener('click', () => showWalk(S.walk - 1));
$('walknext').addEventListener('click', () => (S.walk >= WALK.length ? closeWalk() : showWalk(S.walk + 1)));
$('walkclose').addEventListener('click', closeWalk);
$('newto').addEventListener('click', () => { location.hash = '#view=walk-1'; });

// ------------------------------------------------------- guided examples ----
const EXAMPLES = {};
function buildExamples() {
  const v = D.views.topics; let best = null;
  v.days.forEach((flat, d) => { for (let i = 0; i < flat.length; i += v.stride) if (!isAdult(v, flat[i]) && (!best || flat[i + 2] > best.views)) best = { d, key: flat[i], views: flat[i + 2] }; });
  EXAMPLES['biggest-day'] = { title: 'The biggest balloon of the year', line: `${D.table[best.key][1]}, ${dayName(D.meta.dates[best.d], false)}: ${big(best.views)} views`,
    run: () => { setTime('days'); S.mode = 'topics'; S.lang = 'merged'; S.t = best.d; selectWhenReady(D.table[best.key][0], homeDist * 0.95); } };
  // The biggest balloon of the last 30 days, followed from a few days before its peak.
  let pk = null; for (let d = Math.max(0, nDays() - 30); d < nDays(); d++) { const flat = v.days[d]; for (let i = 0; i < flat.length; i += v.stride) if (!isAdult(v, flat[i]) && (!pk || flat[i + 2] > pk.views)) pk = { d, key: flat[i], views: flat[i + 2] }; }
  EXAMPLES['follow-biggest'] = { title: 'Follow a balloon', line: `${D.table[pk.key][1]} rising and drifting, from ${dayName(D.meta.dates[Math.max(0, pk.d - 4)], false)}`,
    run: () => { setTime('days'); S.mode = 'topics'; S.lang = 'merged'; S.t = Math.max(0, pk.d - 4); S.follow = D.table[pk.key][0]; setPlay(true); } };
  EXAMPLES['many-languages'] = { title: 'One topic, many languages', line: 'The topic read in the most languages in one day, each language its own color',
    run: async () => {
      setTime('days'); S.mode = 'topics'; S.lang = 'split'; const tv = await loadView('topics_by_lang', 'Loading topics by language…');
      let win = null;
      for (let d = Math.max(0, nDays() - 30); d < nDays(); d++) {
        const cnt = new Map(); const flat = tv.days[d];
        for (let i = 0; i < flat.length; i += tv.stride) if (!isAdult(tv, flat[i])) cnt.set(flat[i], (cnt.get(flat[i]) || 0) + 1);
        for (const [k, c] of cnt) if (!win || c > win.c) win = { d, k, c };
      }
      S.t = win.d; const q = D.table[win.k][0]; const m = dayMap(tv, win.d);
      const parts = [...m.values()].filter((b) => b.id.startsWith(q + '.')).sort((a, b) => b.views - a.views);
      if (parts[0]) selectWhenReady(parts[0].id, homeDist * 0.8);
    } };
  EXAMPLES.year = { title: 'A year in a minute', line: 'Every day of the last year, one after another', run: () => { setTime('year'); S.t = 0; setPlay(true); flyHome(); } };
  EXAMPLES.loop = { title: 'Hour by hour', line: 'Each Wikipedia language swells while its readers are awake', run: async () => { await setTime('loop'); setPlay(true); flyHome(); } };
  EXAMPLES.words = { title: 'Words instead of topics', line: 'Every title split into words; the same word in many titles adds up', run: async () => { setTime('days'); S.mode = 'words'; S.lang = 'merged'; await ensureView(); flyHome(); } };
}
function selectWhenReady(id, dist) {
  updateBalloons(); const b = S.list.find((x) => x.id === id);
  if (!b) return;
  const [la, lo] = latLon(b.dir); flyTo(la, lo, dist);
  setTimeout(() => { updateBalloons(); render(true); const b2 = S.list.find((x) => x.id === id); if (b2) openPop(b2); }, reduced ? 50 : 1350);
}

// ------------------------------------------------------------ switches ----
async function loadLoop() {
  if (D.loop) return;
  showLoading('Loading hourly views…');
  const L = await getJSON('data/loop.json');
  L.ref = Math.max(...L.langs.map((l) => Math.max(...l[7])));
  D.loop = L;
  hideLoading();
}
async function ensureView() {
  if (S.time === 'loop') await loadLoop();
  else await loadView(VIEWNAME[`${S.mode}|${S.lang}`], S.mode === 'words' ? 'Loading words (about 6 MB)…' : 'Loading topics (about 5 MB)…');
  setupScrub(); touch();
}
async function setTime(t) {
  if (t === 'loop') await loadLoop();
  else await loadView(VIEWNAME[`${S.mode}|${S.lang}`], 'Loading…');
  const was = S.time; S.time = t;
  if (t === 'loop' && was !== 'loop') { S.t = 0; }
  if (t !== 'loop' && was === 'loop') { S.t = nDays() - 1; }
  await ensureView();
}
for (const btn of document.querySelectorAll('.tb-seg button')) {
  btn.addEventListener('click', async () => {
    const k = btn.dataset.k, v = btn.dataset.v;
    if (S[k] === v) return;
    pop.hidden = true; S.sel = null; S.follow = null; S.view = 'whole';
    if (k === 'time') { await setTime(v); if (v !== 'days') setPlay(true); }
    else { S[k] = v; await ensureView(); }
    addr();
  });
}
$('play').addEventListener('click', () => {
  if (!S.playing && S.time === 'days' && S.t >= tMax() - 0.01) S.t = Math.max(0, tMax() - 30);
  setPlay(!S.playing);
});
$('scrub').addEventListener('input', (e) => { S.t = +e.target.value; setPlay(false); touch(); addr(); });
$('reset').addEventListener('click', () => { S.follow = null; closePop(); flyHome(); });
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return;
  if (e.key === ' ') { e.preventDefault(); $('play').click(); }
  else if (e.key === 'ArrowRight') { S.t = Math.min(tMax(), Math.round(S.t) + 1); setPlay(false); touch(); addr(); }
  else if (e.key === 'ArrowLeft') { S.t = Math.max(0, Math.round(S.t) - 1); setPlay(false); touch(); addr(); }
  else if (e.key === 'Escape') { if (!pop.hidden) closePop(); else if (!$('walk').hidden) closeWalk(); }
});

// --------------------------------------------------------------- picking ----
function pick(x, y) {
  let best = null, bd = Infinity;
  for (const b of S.list) {
    const s = b.scr; if (!s || !s.front || (b.fade ?? 1) < 0.3) continue;
    const d = Math.hypot(s.x - x, s.y - y) - s.rpx;
    if (d < 18 && d < bd) { bd = d; best = b; }
  }
  return best;
}
let down = null, lastTap = 0;
canvas.addEventListener('pointerdown', (e) => { pointerDown = true; lastInput = performance.now(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; controls.autoRotate = false; });
addEventListener('pointerup', (e) => {
  pointerDown = false; lastInput = performance.now();
  if (!down || e.target !== canvas) { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) * (devicePixelRatio || 1), dt = performance.now() - down.t;
  down = null;
  if (moved > 8 || dt > 500) return;
  const now = performance.now(), dbl = now - lastTap < 320; lastTap = now;
  const b = pick(e.clientX, e.clientY);
  if (dbl) { if (b) { const [la, lo] = latLon(b.dir); flyTo(la, lo, homeDist * 0.55); openPop(b); } else { closePop(); S.follow = null; flyHome(); } return; }
  if (b) openPop(b); else if (!pop.hidden) closePop();
});
controls.addEventListener('start', () => { lastInput = performance.now(); flight = null; if (S.follow) { S.follow = null; touch(); } });
controls.addEventListener('change', touch);
controls.addEventListener('end', () => addr());
canvas.addEventListener('wheel', () => { lastInput = performance.now(); }, { passive: true });

// ------------------------------------------------------------- addresses ----
const VIEW_NAMES = ['whole', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'biggest-day', 'follow-biggest', 'many-languages', 'year', 'loop', 'words'];
const SPEC = {
  views: VIEW_NAMES,
  at: [[-90, 90], [-180, 180], [0.2, 4]],
  sel: (id) => /^(Q\d{1,11}|w:[^\s.]{1,60}|L:[a-z-]{2,12})(\.[a-z-]{2,12})?$/.test(id),
  keys: { mode: ['topics', 'words'], lang: ['merged', 'split'], time: ['days', 'year', 'loop'], d: { min: 20000101, max: 20991231 }, h: { min: 0, max: 9999 } },
};
function getState() {
  const [la, lo] = latLon(camera.position);
  const s = { view: S.view, at: [+la.toFixed(1), +lo.toFixed(1), +(homeDist / camera.position.length()).toFixed(2)], keys: { mode: S.mode, lang: S.lang, time: S.time } };
  if (S.time === 'loop') s.keys.h = Math.round(S.t); else s.keys.d = +D.meta.dates[Math.round(S.t)].replace(/-/g, '');
  if (S.sel) s.sel = S.sel;
  return s;
}
const addr = (() => { let k = null; return () => { if (!S.ready) return; if (!k) k = keepAddress(getState); k(); }; })();
async function go(st) {
  closeWalk(); pop.hidden = true; S.sel = null; S.follow = null; setPlay(false);
  S.view = st.view;
  if (st.view.startsWith('walk-')) { showWalk(+st.view.slice(5)); return; }
  if (EXAMPLES[st.view]) { await EXAMPLES[st.view].run(); addr(); return; }
  const k = { ...(st.keys || {}) };
  if (st.view === 'whole' && !Object.keys(k).length) { S.mode = 'topics'; S.lang = 'merged'; k.time = 'days'; S.t = nDays() - 1; }
  if (k.mode) S.mode = k.mode; if (k.lang) S.lang = k.lang;
  if (k.time) await setTime(k.time); else await ensureView();
  if (S.time === 'loop' && Number.isFinite(k.h)) S.t = clamp(k.h, 0, tMax());
  if (S.time !== 'loop' && Number.isFinite(k.d)) {
    const iso = String(k.d).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'); const i = D.meta.dates.indexOf(iso);
    if (i >= 0) S.t = i;
  }
  setupScrub();
  if (st.at) flyTo(st.at[0], st.at[1], homeDist / st.at[2], 900); else flyHome(900);
  if (st.sel) { updateBalloons(); render(true); const b = S.list.find((x) => x.id === st.sel); if (b) setTimeout(() => { updateBalloons(); render(true); const b2 = S.list.find((x) => x.id === st.sel); if (b2) openPop(b2); }, reduced ? 50 : 950); }
  touch();
}
function describe(st) {
  const parts = [];
  const vn = { whole: 'The whole globe', year: 'A year in a minute', loop: 'Hour by hour', words: 'Words' };
  if (st.view.startsWith('walk-')) parts.push(`How to read this map, step ${st.view.slice(5)}`);
  else if (EXAMPLES[st.view] && !vn[st.view]) parts.push(EXAMPLES[st.view].title);
  else parts.push(vn[st.view] || 'The whole globe');
  parts.push(dateLabel());
  if (S.sel) { const b = S.list.find((x) => x.id === S.sel); if (b) parts.push(nameOf(b) + ' selected'); }
  return parts.join(' · ');
}

// ----------------------------------------------------------------- loading ----
function showLoading(msg) { $('loadmsg').textContent = msg; $('loading').hidden = false; setBar(0.05); }
function hideLoading() { $('loading').hidden = true; }
function setBar(f) { $('loadbar').style.width = (f * 100).toFixed(1) + '%'; }

function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  lab.width = Math.round(W * DPR); lab.height = Math.round(H * DPR);
  fitHome(); if (S.ready) setupScrub(); touch();
}
addEventListener('resize', resize);

// ------------------------------------------------------------------- loop ----
let last = performance.now();
const SPEED = { days: 0.75, year: 365 / 60, loop: 3 };
let offY = 0;
function render(force) {
  if (!S.ready) return;
  // On a phone the globe moves up while a card is open, and otherwise sits a little
  // low, so the panel doesn't cover the tallest balloons (Quality, site #17).
  const wantOff = W < 560 ? (!$('walk').hidden || !pop.hidden ? 0.17 * H : -0.08 * H) : 0;
  if (Math.abs(wantOff - offY) > 0.5) { offY += (wantOff - offY) * 0.18; needs = true; } else offY = wantOff;
  if (Math.abs(offY) > 0.5) camera.setViewOffset(W, H, 0, offY, W, H); else camera.clearViewOffset();
  updateBalloons();
  renderer.render(scene, camera);
  drawLabels();
  updateHud();
  if (!pop.hidden && S.sel) {
    const b = S.list.find((x) => x.id === S.sel);
    if (b && b.scr && b.scr.front && W >= 560) placePop(b);
  }
  if (force) needs = false;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!S.ready) return;
  if (S.playing) {
    S.t += dt * SPEED[S.time];
    if (S.t >= tMax()) { if (S.time === 'days') { S.t = tMax(); setPlay(false); } else S.t = 0; }
    $('scrub').value = String(Math.round(S.t));
    needs = true;
    if (Math.round(S.t) !== frame.lastDay) { frame.lastDay = Math.round(S.t); addr(); }
  }
  const idle = now - lastInput > 3000 && pop.hidden && $('walk').hidden && !pointerDown && !S.follow && !flight && !reduced;
  controls.autoRotate = idle;
  stepFlight(now); stepFollow(dt);
  if (S.time === 'loop' && D.loop) {
    const ts = D.loop.langs[0][6][Math.floor(S.t)] || '2026121700';
    const hr = +ts.slice(8, 10) + (S.t % 1);
    const doy = (Date.UTC(+ts.slice(0, 4), +ts.slice(4, 6) - 1, +ts.slice(6, 8)) - Date.UTC(+ts.slice(0, 4), 0, 0)) / 864e5;
    const decl = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365);
    globeMat.uniforms.uSun.value.copy(unit(decl, (12 - hr) * 15)); globeMat.uniforms.uNight.value = 1;
  } else globeMat.uniforms.uNight.value = 0;
  if (controls.update(dt) || idle) needs = true;
  if (needs) { needs = false; render(); }
}

// ------------------------------------------------------------------ start ----
async function start() {
  resize();
  showLoading('Loading a year of page views (7.7 MB)…');
  let got = 0; const total = 7.75e6;
  const bump = (b) => { got += b; setBar(Math.min(0.98, got / total)); };
  const [meta, table, borders] = await Promise.all([getJSON('data/meta.json', bump), getJSON('data/topics-table.json', bump), getJSON('data/borders.json', bump)]);
  D.meta = meta; D.table = table.topics; D.table.forEach((t, i) => D.qi.set(t[0], i));
  addBorders(borders.lines);
  const tv = await getJSON('data/topics.json', bump);
  tv.maps = new Map(); tv.ref = refViews(tv); D.views.topics = tv;
  hideLoading();
  S.t = nDays() - 1;
  buildWalk(); buildExamples();
  camera.position.copy(unit(HOME.lat, HOME.lon).multiplyScalar(homeDist * 1.6)); camera.lookAt(0, 0, 0);
  S.ready = true; setupScrub();
  if (W < 560) $('opts').open = false;
  for (const id of ['play', 'scrub', 'views', 'share', 'reset']) $(id).disabled = false;
  viewsMenu($('views'), {
    getState,
    groups: [
      { label: 'How to read this map', views: WALK.map((w, i) => ({ name: w.name, title: `${i + 1}. ${w.title}` })) },
      { label: 'Guided examples', views: ['biggest-day', 'follow-biggest', 'many-languages'].map((n) => ({ name: n, title: EXAMPLES[n].title, line: EXAMPLES[n].line })) },
      { label: 'Ways to watch', views: [{ name: 'whole', title: 'The whole globe', line: 'Today\'s balloons, all languages merged' }, ...['year', 'loop', 'words'].map((n) => ({ name: n, title: EXAMPLES[n].title, line: EXAMPLES[n].line }))] },
    ],
  });
  sharePanel($('share'), { piece: PIECE, title: 'Thought Balloons: what the world is reading about, day by day', getState, describe });
  linkButton($('poplink'), getState, PIECE);
  followAddress(SPEC, go);
  const st = readView(location.hash, SPEC);
  if (location.hash) await go(st); else flyHome(reduced ? 0 : 2200);
  touch();
}
requestAnimationFrame(frame);
start().catch((e) => { $('loadmsg').textContent = 'Could not load the data. ' + e.message; $('loading').hidden = false; });
