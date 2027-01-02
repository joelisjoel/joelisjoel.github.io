// Thought Balloons: a globe of balloons, one for each thing the
// world read about on Wikipedia, sized by views and floating over the average
// location of its readers. V2 added colour by kind, the seasons strip, height
// "since its peak" (the noosphere), paths on the ground, and a moving tour.
// V3 added the noosphere sky (every burst of the year as a star), a picture
// legend and a welcome card, a whole year's path for any balloon, readers on
// the move found in the data, and a tour that ends in the sky. V4 adds each
// day's top 5 and hides unusual (probably automated) traffic behind a switch.
// The first version is kept at ../globe1/. Data: ../data-tools/ in the repo.
// Style: viz 20261213a (viz-kit.css, viewlink.js pinned here).
// Three.js r170 is vendored in vendor/ (MIT). No third-party requests.

import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { readView, keepAddress, followAddress, viewsMenu, sharePanel, linkButton } from './viewlink.js';

const PIECE = 'thought-balloons';
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (t) => t * t * (3 - 2 * t);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function big(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return Math.round(n / 1e3) + 'K';
  return Math.round(n).toLocaleString('en-US');
}
const full = (n) => Math.round(n).toLocaleString('en-US');
const pct = (x) => Math.round(100 * x) + '%';
function dayName(iso, withYear = true) {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${MONTHS[m - 1]} ${d}` + (withYear ? `, ${y}` : '');
}
const shortDay = (iso) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;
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
// Kinds, in the order meta.json "kinds" lists them and the strip stacks them.
// Hues checked with the dataviz validator on #000306 (dark): every neighbour in
// the strip passes colour-blind and normal-vision separation; on the globe the
// names in the labels and the chips (tap one to light it up) carry the kind too.
const KIND_HEX = ['#f757a1', '#a284f7', '#f26e38', '#16b0ba', '#7fad0a', '#589aff', '#6b7a8c'];
const KIND_SHORT = ['Film & TV', 'Music', 'News', 'Tech & science', 'Sport', 'Places & ideas', 'Other'];
const KIND_GLOW = KIND_HEX.map((h) => { const c = new THREE.Color(h); const o = {}; c.getHSL(o); return new THREE.Color().setHSL(o.h, o.s, Math.min(0.7, o.l * 1.22)); });
const KIND_LINE = ['pink', 'violet', 'orange', 'cyan', 'green', 'blue', 'grey'];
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
const D = { meta: null, table: null, qi: new Map(), views: {}, loop: null, borders: null, season: null };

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
  const maxes = v.days.map((flat, d) => { let m = 0; for (let i = 0; i < flat.length; i += v.stride) if (!isAdult(v, flat[i]) && !isUnusual(v, d, i / v.stride)) m = Math.max(m, flat[i + 2]); return m; })
    .filter((m) => m > 0).sort((a, b) => a - b);
  return maxes.length ? maxes[Math.floor(maxes.length * 0.85)] : 1;   // the 85th-percentile day's biggest balloon
}

// Adult content (Joel, Dec 23: hidden by default, with a switch). Each visitor
// chooses: the switch is never in a view link, so a shared link opens hidden
// (Quality, site #17), and the guided examples and the tour never land on an
// adult topic. The flags come from data-tools/adult.py: column 6 of the
// topic table, and a list per words view.
function isAdult(v, key) {
  if (v.words) { if (!v.adultSet) v.adultSet = new Set(v.adult || []); return v.adultSet.has(key); }
  return D.table[key][6] === 1;
}
// V4: an unusual pattern of views, probably automated (data-tools/unusual.py):
// per day, the records flagged. Hidden by default behind a switch, like adult
// content, and never in a view link.
function isUnusual(v, d, ri) {
  if (!v.unusualSets) v.unusualSets = (v.unusual || []).map((a) => new Set(a));
  return !!(v.unusualSets[d] && v.unusualSets[d].has(ri));
}
// V4: the day's five picks (Joel, Dec 25): the biggest jumps over each balloon's own usual level
// (data-tools/picks.py). record index -> [rank, ratio x 10 or 0 for new].
function pickMap(v, d) {
  if (!v.pickMaps) v.pickMaps = new Map();
  let m = v.pickMaps.get(d); if (m) return m;
  m = new Map(); ((v.picks || [])[d] || []).forEach(([ri, r10], rank) => m.set(ri, [rank, r10]));
  v.pickMaps.set(d, m); return m;
}
const RANK = ['\u2460', '\u2461', '\u2462', '\u2463', '\u2464'];   // circled 1 to 5
function whyText(r10, short) {
  if (!r10) return short ? 'new' : 'new today';
  const x = r10 / 10, t = x >= 10 ? String(Math.round(x)) : x.toFixed(1).replace(/\.0$/, '');
  return short ? `${t}\u00d7` : `${t}\u00d7 its usual`;
}
function recId(v, key, li) {
  const lang = li >= 0 ? D.meta.langs[li][0] : null;
  const base = v.words ? 'w:' + v.words[key] : D.table[key][0];
  return lang ? `${base}.${lang}` : base;
}
// One day of one view as a map id -> balloon record.
function dayMap(v, d) {
  const mk = `${d}|${S.adult}|${S.unusual}`;
  let m = v.maps.get(mk);
  if (m) return m;
  m = new Map();
  const flat = v.days[d] || [], s = v.stride, words = !!v.words, pm = pickMap(v, d);
  for (let i = 0; i + s <= flat.length; i += s) {
    const key = flat[i], li = flat[i + 1], ri = i / s;
    if (S.adult !== 'shown' && isAdult(v, key)) continue;
    const odd = isUnusual(v, d, ri);
    if (odd && S.unusual !== 'shown') continue;
    const pk = pm.get(ri);
    const lang = li >= 0 ? D.meta.langs[li][0] : null;
    const id = recId(v, key, li);
    const top = [];
    for (let j = 0; j < 3; j++) { const c = flat[i + 7 + 2 * j]; if (c >= 0) top.push([c, flat[i + 8 + 2 * j]]); }
    m.set(id, { id, key, lang, words, kind: words ? -1 : D.table[key][5], views: flat[i + 2], dir: unit(flat[i + 3] / 10, flat[i + 4] / 10), spread: flat[i + 5] / 1000, nc: flat[i + 6], top,
      pick: pk ? pk[0] : -1, why: pk ? pk[1] : 0, odd });
  }
  v.maps.set(mk, m);
  if (v.maps.size > 24) v.maps.delete(v.maps.keys().next().value);
  return m;
}
// Every balloon's year: id -> [day, views, offset into that day's list, ...].
function seriesIndex(v) {
  if (v.series) return v.series;
  const idx = new Map(), s = v.stride;
  v.days.forEach((flat, d) => {
    for (let i = 0; i + s <= flat.length; i += s) {
      const id = recId(v, flat[i], flat[i + 1]);
      let a = idx.get(id); if (!a) idx.set(id, (a = []));
      a.push(d, flat[i + 2], i);
    }
  });
  return (v.series = idx);
}
// Noosphere: for each balloon, how many times its views have halved since its
// highest day in the 21 days up to this one (0 = at its peak today), and that peak.
// In this mode size is the peak and height the halvings, so a burst stays big as
// it drifts away; today's views are its peak halved that many times.
const PEAK_WINDOW = 20;
function halvMap(v, d) {
  if (!v.halv) v.halv = new Map();
  let m = v.halv.get(d); if (m) return m;
  m = new Map(); const idx = seriesIndex(v), flat = v.days[d] || [], s = v.stride;
  for (let i = 0; i + s <= flat.length; i += s) {
    const id = recId(v, flat[i], flat[i + 1]), a = idx.get(id), now = flat[i + 2];
    let pk = now;
    for (let j = 0; j < a.length; j += 3) { const dd = a[j]; if (dd > d) break; if (dd >= d - PEAK_WINDOW && a[j + 1] > pk) pk = a[j + 1]; }
    m.set(id, [Math.log2(pk / Math.max(1, now)), pk]);
  }
  v.halv.set(d, m); if (v.halv.size > 80) v.halv.delete(v.halv.keys().next().value);
  return m;
}
function nameOf(b) {
  if (b.loop) return b.name;
  return b.words ? b.id.slice(2).replace(/\.[a-z-]+$/, '') : D.table[b.key][1];
}
function dayIndex(iso) {   // the index of a date, or of the nearest date the data has
  const ds = D.meta.dates; let i = ds.indexOf(iso); if (i >= 0) return i;
  i = ds.findIndex((x) => x > iso); return i < 0 ? ds.length - 1 : i;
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
      vec3 col = vC * (0.38 + 1.05 * fr) + vec3(1.0) * sp * 0.55;
      gl_FragColor = vec4(col, vA * (0.42 + 0.58 * fr) + sp * 0.3 * vA); }`,
}), MAXB);
balloonMesh.count = 0; balloonMesh.frustumCulled = false;
scene.add(balloonMesh);
const strPos = new Float32Array(MAXB * 6), strCol = new Float32Array(MAXB * 8);
const strGeo = new THREE.BufferGeometry();
strGeo.setAttribute('position', new THREE.BufferAttribute(strPos, 3));
strGeo.setAttribute('color', new THREE.BufferAttribute(strCol, 4));
const strings = new THREE.LineSegments(strGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
strings.frustumCulled = false; scene.add(strings);
const DOT_SHADER = {
  vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uDpr;
    void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uDpr; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = smoothstep(1.0, 0.0, r); gl_FragColor = vec4(vC * a * 0.9, a); }`,
};
function dotCloud(n) {
  const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3), size = new Float32Array(n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uDpr: { value: renderer.getPixelRatio() } }, ...DOT_SHADER }));
  p.frustumCulled = false; scene.add(p);
  return { g, pos, colr, size, p };
}
const feetC = dotCloud(MAXB);
const footPos = feetC.pos, footCol = feetC.colr, footSize = feetC.size, footGeo = feetC.g;

// The noosphere sky (V3). Every burst of the year (season.json "sky": a day a
// topic jumped to 8 or more times its usual views, with 100,000 or more) is a
// star over the average place of its readers that day. A star is a past day:
// it is born the day after its burst, rises from the ground into the sky over
// three days, and stays. More views, a bigger, brighter star. Its colour is
// the topic's kind, paled. Shown in the noosphere ("Noosphere" in the options).
const SKY_R = 2.45, SKY_LOW = 1.3;
const STAR_MAX = 36;   // pixels across for the biggest burst; the rest by area, with nothing added
const SKY = { on: 0, rows: [], order: [], mesh: null, u: null };
function buildSky() {
  const rows = D.season.sky || []; SKY.rows = rows;
  const n = rows.length, pos = new Float32Array(n * 3), colr = new Float32Array(n * 3);
  const size = new Float32Array(n), born = new Float32Array(n), kind = new Float32Array(n);
  const vmax = rows.reduce((m, r) => Math.max(m, r[2]), 1), v = new THREE.Vector3(), c = new THREE.Color();
  rows.forEach((r, i) => {
    // Stars over one country would sit on one point, so each is nudged up to 2.5 degrees
    // around it and given its own height in the sky shell (fixed per star, from its key and day).
    starDir(r, v).multiplyScalar(starShell(r)).toArray(pos, i * 3);
    c.copy(KIND_GLOW[r[5]] || KIND_GLOW[6]).lerp(C.ice, 0.3).toArray(colr, i * 3);
    size[i] = STAR_MAX * Math.sqrt(r[2] / vmax); born[i] = r[1]; kind[i] = r[5];
  });
  SKY.order = rows.map((r, i) => i).sort((a, b) => rows[b][2] - rows[a][2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('born', new THREE.BufferAttribute(born, 1));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  SKY.u = { uDay: { value: 0 }, uOn: { value: 0 }, uKind: { value: -1 }, uDpr: { value: renderer.getPixelRatio() } };
  SKY.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: SKY.u,
    vertexShader: `attribute float size; attribute vec3 color; attribute float born; attribute float kind;
      uniform float uDay; uniform float uOn; uniform float uKind; uniform float uDpr; varying vec3 vC; varying float vA; varying float vBig;
      void main(){
        float age = uDay - born - 1.0;
        float rise = smoothstep(0.0, 3.0, age);
        vec4 mv = modelViewMatrix * vec4(position * mix(${SKY_LOW.toFixed(2)}, ${SKY_R.toFixed(2)}, rise), 1.0);
        float k = (uKind > -0.5 && abs(kind - uKind) > 0.5) ? 0.1 : 1.0;
        vA = uOn * k * smoothstep(0.0, 0.8, age) * (0.62 + 0.38 * exp(-max(age, 0.0) / 45.0));
        vC = color; float q = size / ${STAR_MAX.toFixed(1)}; vBig = clamp((q - 0.29) / 0.57, 0.0, 1.0);
        vA *= 0.4 + 0.6 * clamp(q * 3.0, 0.0, 1.0);   // small stars quieter, so crowds don't pile up white
        gl_PointSize = age < 0.0 ? 0.0 : size * uDpr * mix(0.55, 1.0, rise);
        gl_Position = projectionMatrix * mv; }`,
    // Additive blending multiplies by alpha once; the biggest stars get a four-point glint.
    fragmentShader: `varying vec3 vC; varying float vA; varying float vBig;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
        float core = 1.0 - smoothstep(0.0, 0.3, r);
        float halo = pow(1.0 - smoothstep(0.05, 1.0, r), 2.0) * 0.55;
        float spike = vBig * (max(0.0, 1.0 - abs(d.x) * 18.0) + max(0.0, 1.0 - abs(d.y) * 18.0)) * (1.0 - r) * 0.9;
        float a = clamp(core + halo + spike, 0.0, 1.0) * vA;
        gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.35), a); }`,
  }));
  SKY.mesh.frustumCulled = false; SKY.mesh.visible = false; scene.add(SKY.mesh);
}
// Topics whose peaks look automated or unclear (HTTP cookie, the Dec 23 Tiananmen spike and three more): their stars shine but are never named.
const NOFEATURE = new Set(['Q99717', 'Q104841321', 'Q178995', 'Q692989', 'Q1464036']);
function starAge(i) { return S.t - SKY.rows[i][1] - 1; }
function starDir(r, out = new THREE.Vector3()) {
  unit(r[3] / 10, r[4] / 10, out);
  const id = r[0] + ':' + r[1], ang = hash01(id, 3) * Math.PI * 2, deg = 2.5 * Math.sqrt(hash01(id, 4)) * Math.PI / 180;
  east.crossVectors(UPV, out); if (east.lengthSq() < 1e-6) east.set(1, 0, 0); east.normalize();
  north.crossVectors(out, east);
  return out.addScaledVector(east, Math.cos(ang) * deg).addScaledVector(north, Math.sin(ang) * deg).normalize();
}
const starShell = (r) => 0.92 + 0.12 * hash01(r[0] + ':' + r[1], 5);   // 0.92 to 1.04 of the sky's radius
function starPos(i, out = new THREE.Vector3()) {
  const r = SKY.rows[i];
  return starDir(r, out).multiplyScalar(starShell(r) * (SKY_LOW + (SKY_R - SKY_LOW) * smooth(clamp(starAge(i) / 3))));
}

// Paths and marks drawn on the globe (V2): a selected balloon's last 45 days,
// the tennis readers' months, the centre of all reading. They are drawn on the
// label layer (crisp lines and dots with a glow), hidden where the globe is in the way.

// ------------------------------------------------------------------ state ----
const S = {
  mode: 'topics', lang: 'merged', time: 'days', adult: 'hidden', unusual: 'hidden', labels: 'picks', height: 'spread', kind: -1, ov: null,
  t: 0, playing: false, sel: null, follow: null, path: null,
  view: 'whole', walk: 0, list: [], ready: false,
};
let needs = true;
const touch = () => { needs = true; };
let lastInput = performance.now(), pointerDown = false;

function curView() { return D.views[VIEWNAME[`${S.mode}|${S.lang}`]]; }
function nDays() { return D.meta.dates.length; }
function nHours() { return D.loop ? D.loop.langs[0][6].length : 1; }
function tMax() { return S.time === 'loop' ? nHours() - 1 : nDays() - 1; }
const fadeMode = () => S.height === 'fade' && S.time !== 'loop';
const picksOn = () => S.labels === 'picks' && S.time !== 'loop';
const skyMode = () => fadeMode() && S.mode === 'topics';

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), mat = new THREE.Matrix4(), col = new THREE.Color();
const RMAX = 0.13;
// Area in proportion to reads, with nothing added and no smallest size: a tiny balloon is found by its string.
function radiusFor(views, ref) { return RMAX * Math.sqrt(views / ref); }
// Height is how far apart a balloon's readers are. The curve is flat at the start, so a topic
// read in one country rests on the ground, then steep, so one read around the world stands
// about twice as high as it used to (Jan 1, 2027; it was 0.5 * spread^0.75). It levels off
// just under one Earth radius.
function heightFor(r, spread) { return 0.012 + r * 1.05 + 0.95 * (1 - Math.exp(-Math.pow(clamp(spread) / 0.42, 1.6))); }
// Noosphere: each halving lifts a balloon a step toward space.
const FADE_STEP = 0.14, FADE_BASE = 0.03, FADE_MAX = 8;
function fadeHeight(r, hv) { return FADE_BASE + r + FADE_STEP * Math.min(FADE_MAX, hv); }

// The balloons on screen right now, interpolated between two days (or hours).
function frameBalloons() {
  const out = [];
  if (S.time === 'loop') {
    if (!D.loop) return out;
    const H = nHours(), a = Math.floor(S.t), b = Math.min(a + 1, H - 1), f = S.t - a;
    for (const L of D.loop.langs) {
      const [code, name, lat, lon, spread, top, , vals] = L;
      const views = vals[a] + (vals[b] - vals[a]) * f;
      out.push({ id: 'L:' + code, loop: true, code, name: name + ' Wikipedia', kind: -1, views, dir: unit(lat, lon), spread, top, ref: D.loop.ref });
    }
    return out;
  }
  const v = curView(); if (!v) return out;
  const a = Math.floor(S.t), b = Math.min(a + 1, nDays() - 1), f = ease(S.t - a);
  const A = dayMap(v, a), B = dayMap(v, b);
  const fm = fadeMode(), HA = fm ? halvMap(v, a) : null, HB = fm ? halvMap(v, b) : null;
  for (const [id, ra] of A) {
    const rb = B.get(id);
    if (rb) {
      const ha = fm ? HA.get(id) : null, hb = fm ? HB.get(id) : null;
      const hv = fm ? ha[0] + (hb[0] - ha[0]) * f : 0, pk = fm ? ha[1] + (hb[1] - ha[1]) * f : 0;
      const pr = f < 0.5 ? ra : rb;
      out.push({ ...ra, views: ra.views + (rb.views - ra.views) * f, dir: slerpDir(ra.dir, rb.dir, f, new THREE.Vector3()), spread: ra.spread + (rb.spread - ra.spread) * f, ref: v.ref, fade: 1, hv, pk, pick: pr.pick, why: pr.why });
    } else {
      const ha = fm ? HA.get(id) : null;
      out.push({ ...ra, views: ra.views * (1 - f * 0.7), ref: v.ref, fade: 1 - f, hv: fm ? ha[0] + 3 * f : 0, pk: fm ? ha[1] : 0, leaving: true, pick: f < 0.5 ? ra.pick : -1 });
    }
  }
  for (const [id, rb] of B) if (!A.has(id)) { const hb = fm ? HB.get(id) : null; out.push({ ...rb, views: rb.views * f, ref: v.ref, fade: f, hv: fm ? hb[0] : 0, pk: fm ? hb[1] : 0, pick: f >= 0.5 ? rb.pick : -1 }); }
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
function kindDim(b) {
  const tc = TOUR.on ? TOUR.chapters[TOUR.ch] : null;
  if (tc && tc.dimAll) return tc.dimAll;
  return S.kind >= 0 && b.kind !== S.kind ? (tc ? tc.kindDim || 0.12 : 0.12) : 1;
}

function updateBalloons() {
  const list = frameBalloons();
  list.sort((p, q) => q.views - p.views);
  const n = Math.min(MAXB, list.length), fm = fadeMode();
  for (let i = 0; i < n; i++) {
    const b = list[i];
    scatter(b);
    b.r = b.loop ? RMAX * 1.25 * Math.sqrt(b.views / b.ref) : radiusFor(fm ? Math.max(b.pk * (b.leaving ? b.fade : 1), b.views) : b.views, b.ref);
    b.h = fm ? fadeHeight(b.r, b.hv) : heightFor(b.r, b.spread);
    b.pos = b.dir.clone().multiplyScalar(1 + b.h);
    const hot = b.id === S.sel || b.id === S.follow;
    if (hot) col.copy(C.amber);
    else if (b.loop) col.copy(langColor(b.code));
    else if (b.lang) col.copy(langColor(b.lang));
    else if (b.words) spreadColor(b.spread, true, col);
    else col.copy(KIND_GLOW[b.kind] || KIND_GLOW[6]);
    // In the noosphere a fading thought also pales, toward ice white.
    const pale = fm && !hot ? clamp(b.hv / 7) : 0;
    if (pale > 0) col.lerp(C.ice, pale * 0.4);
    // V4: with "Labels: top 5", the day's five picks are the story and the rest are faint context.
    const faint = picksOn() && !hot && !b.loop && b.pick < 0 ? 0.42 : 1;
    const dim = (S.sel && !hot ? 0.55 : 1) * (hot ? 0.85 : kindDim(b)) * (fm ? 0.3 + 0.7 * Math.pow(2, -b.hv / 2.5) : 1) * faint;
    mat.makeScale(b.r, b.r, b.r).setPosition(b.pos);
    balloonMesh.setMatrixAt(i, mat);
    bColor.setXYZ(i, col.r, col.g, col.b);
    bAlpha.setX(i, clamp((b.fade ?? 1) * 1.4) * dim);
    const g = b.dir.clone().multiplyScalar(1.002), top = b.dir.clone().multiplyScalar(1 + b.h - b.r);
    // In the noosphere a balloon stays tied while it is near its peak and lets go as
    // it fades; a released one trails a short tail back toward the ground as it rises.
    const tie = fm ? clamp(1 - b.hv / 1.3) : 1;
    const sa = 0.5 * clamp((b.fade ?? 1) * 1.4) * dim;
    if (fm && tie < 1) {
      const tail = b.dir.clone().multiplyScalar(1 + b.h - b.r - Math.min(0.22, 0.05 + 0.03 * b.hv));
      strPos.set(tie > 0 ? [g.x, g.y, g.z, top.x, top.y, top.z] : [tail.x, tail.y, tail.z, top.x, top.y, top.z], i * 6);
      const ta = tie > 0 ? sa * tie : sa * 0.55;
      strCol.set([col.r, col.g, col.b, tie > 0 ? ta * 0.9 : 0, col.r, col.g, col.b, ta * 0.5], i * 8);
    } else {
      strPos.set([g.x, g.y, g.z, top.x, top.y, top.z], i * 6);
      strCol.set([col.r, col.g, col.b, sa * 0.9, col.r, col.g, col.b, sa * 0.35], i * 8);
    }
    const sa2 = sa * tie;
    footPos.set([g.x, g.y, g.z], i * 3);
    footCol.set([col.r * sa2, col.g * sa2, col.b * sa2], i * 3);
    footSize[i] = 4.5;   // one size for all: the foot marks a place, not a number
  }
  balloonMesh.count = n; balloonMesh.instanceMatrix.needsUpdate = true; bColor.needsUpdate = true; bAlpha.needsUpdate = true;
  strGeo.setDrawRange(0, n * 2); strGeo.attributes.position.needsUpdate = true; strGeo.attributes.color.needsUpdate = true;
  footGeo.setDrawRange(0, n); footGeo.attributes.position.needsUpdate = true; footGeo.attributes.color.needsUpdate = true; footGeo.attributes.size.needsUpdate = true;
  S.list = list.slice(0, n);
}

// --------------------------------------------------------------- overlays ----
// OV.lines: [{pts, color, alpha, width}]; OV.dots: [{pos, color, r, alpha}];
// OV.labels: [{pos, text, sub, hot, small, dx}], all drawn by drawOverlay().
const OV = { lines: [], dots: [], labels: [], key: '', p: 1, months: null };
function arcPoints(a, b, r, n, out) {   // great-circle points from a to b (unit vectors), lifted to radius r
  for (let i = 0; i <= n; i++) out.push(slerpDir(a, b, i / n, new THREE.Vector3()).multiplyScalar(r));
  return out;
}
const OV_KEYS = { tennis: 'Line: where tennis players\u2019 readers were, month by month', world: 'Dots: the centre of all reading, one a day (amber: weekends)', year: '' };
const SLAMS = new Set(['01', '05', '07', '09']);
function setOverlay(name) {
  S.ov = name in OV_KEYS && (name !== 'year' || S.path) ? name : null; OV.p = 1; OV.key = '';
  if (S.ov !== 'year') S.path = null;
  const txt = S.ov === 'year' ? `Line: where the readers of ${pathName()} were, on average, month by month` : S.ov ? OV_KEYS[S.ov] : '';
  $('ovchip').hidden = !S.ov || TOUR.on; $('ovtext').textContent = txt;
  touch();
}
function pathName() {
  if (!S.path) return '';
  const q = S.path.split('.')[0], i = D.qi.get(q);
  return i !== undefined ? D.table[i][1] : S.path.replace(/^w:/, '');
}
// A balloon's whole year (V3): each month, the average place of its readers
// (its daily places weighted by views), and the country that read it most
// among each day's top three. Only months it was a balloon on 2 days or more.
const PATHS = new Map();
function yearPath(v, id) {
  const ck = VIEWNAME[`${S.mode}|${S.lang}`] + '|' + id;
  if (PATHS.has(ck)) return PATHS.get(ck);
  const a = seriesIndex(v).get(id); if (!a) return null;
  const mon = new Map(), days = [];
  for (let j = 0; j < a.length; j += 3) {
    const d = a[j], flat = v.days[d], i = a[j + 2], w = flat[i + 2];
    const p = unit(flat[i + 3] / 10, flat[i + 4] / 10); days.push(p);
    const ym = D.meta.dates[d].slice(0, 7);
    if (!mon.has(ym)) mon.set(ym, { ym, mo: +ym.slice(5, 7) - 1, sum: new THREE.Vector3(), views: 0, n: 0, cc: new Map(), best: [-1, d] });
    const m = mon.get(ym); m.sum.addScaledVector(p, w); m.views += w; m.n++;
    if (w > m.best[0]) m.best = [w, d];
    for (let k = 0; k < 3; k++) { const c = flat[i + 7 + 2 * k]; if (c >= 0) m.cc.set(c, (m.cc.get(c) || 0) + flat[i + 8 + 2 * k]); }
  }
  const months = [...mon.values()].filter((m) => m.n >= 2).map((m) => {
    const top = [...m.cc.entries()].sort((x, y) => y[1] - x[1])[0];
    return { ...m, dir: m.sum.clone().normalize(), top: top ? D.meta.countries[top[0]][1] : '' };
  });
  const centre = months.reduce((c, m) => c.addScaledVector(m.dir, m.views), new THREE.Vector3()).normalize();
  const out = { months, days, centre, maxViews: Math.max(1, ...months.map((m) => m.views)) };
  PATHS.set(ck, out); return out;
}
const hexCss = (c, a) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
function updateOverlay() {
  const selB = S.sel && S.time !== 'loop' ? S.list.find((x) => x.id === S.sel) : null;
  const key = [S.ov, OV.p.toFixed(3), S.sel, S.path, Math.round(S.t), S.mode, S.lang, S.time, !!selB].join('|');
  if (key === OV.key) return;
  OV.key = key; OV.lines = []; OV.dots = []; OV.labels = [];
  // 1. The selected balloon's path: where its readers' average was on each of the last 45 days.
  if (selB && !(S.ov === 'year' && S.path === S.sel)) {
    const v = curView(), a = seriesIndex(v).get(S.sel), now = Math.round(S.t);
    if (a) {
      const c = selB.words ? C.lilac : C.amber;
      let prev = null, prevD = -9;
      for (let j = 0; j < a.length; j += 3) {
        const d = a[j]; if (d > now) break; if (d < now - 44) continue;
        const flat = v.days[d], i = a[j + 2];
        const p = unit(flat[i + 3] / 10, flat[i + 4] / 10);
        const age = 1 - (now - d) / 45;
        if (prev && d - prevD === 1) OV.lines.push({ pts: arcPoints(prev, p, 1.003, 6, []), color: c, alpha: 0.25 + 0.6 * age, width: 1.5 });
        OV.dots.push({ pos: p.clone().multiplyScalar(1.003), color: c, r: 1.2 + 1.6 * age, alpha: 0.35 + 0.6 * age });
        prev = p; prevD = d;
      }
    }
  }
  // 2. Tennis: the monthly centres of the readers of tennis players' pages.
  if (S.ov === 'tennis' && D.season) {
    const M = D.season.trails.tennis.months, cc = new THREE.Color('#ffd08a');
    const upto = OV.p * (M.length - 1), head = Math.min(M.length - 1, Math.floor(upto + 1e-6));
    for (let m = 0; m < M.length; m++) {
      const p = unit(M[m][1], M[m][2]);
      if (m <= upto + 1e-6) {
        OV.dots.push({ pos: p.clone().multiplyScalar(1.02), color: C.amber, r: m === head ? 5 : 3.2, alpha: 1 });
        const top = M[m][4][0], mm = M[m][0].slice(5, 7);
        if (SLAMS.has(mm) || (m === head && m === M.length - 1)) {
          OV.labels.push({ pos: p.clone().multiplyScalar(1.02), text: MONTHS_LONG[+mm - 1], sub: top ? `${ccName(top[0])} ${pct(top[1])}` : '', hot: m === head, small: m !== head });
        }
      }
      if (m + 1 < M.length) {
        const q = unit(M[m + 1][1], M[m + 1][2]);
        const k = clamp(upto - m); if (k <= 0) continue;
        const pts = arcPoints(p, slerpDir(p, q, k, new THREE.Vector3()), 1.02, 28, []);
        OV.lines.push({ pts, color: cc, alpha: 0.95, width: 2.5 });
        if (k < 1) OV.dots.push({ pos: pts[pts.length - 1], color: C.ice, r: 6, alpha: 1 });   // the comet's head
      }
    }
  }
  // 3. The centre of all reading, one dot a day; weekends amber. While it is
  // drawn (the tour), a comet runs through the days with a two-week tail.
  if (S.ov === 'world' && D.season) {
    const Wd = D.season.world, cyan = new THREE.Color('#5fe9f2');
    const upto = Math.round(OV.p * (Wd.length - 1));
    const isWe = (d) => { const wd = new Date(D.meta.dates[d] + 'T12:00:00Z').getUTCDay(); return wd === 0 || wd === 6; };
    for (let d = 0; d <= upto; d++) {
      OV.dots.push({ pos: unit(Wd[d][0], Wd[d][1]).multiplyScalar(1.004), color: isWe(d) ? C.amber : cyan, r: 2.1, alpha: OV.p < 1 ? 0.5 : 0.85 });
    }
    if (OV.p < 1) {
      for (let d = Math.max(1, upto - 14); d <= upto; d++) {
        const age = (upto - d) / 14;
        OV.lines.push({ pts: arcPoints(unit(Wd[d - 1][0], Wd[d - 1][1]), unit(Wd[d][0], Wd[d][1]), 1.004, 4, []), color: C.ice, alpha: 0.9 * (1 - age), width: 2 });
      }
      OV.dots.push({ pos: unit(Wd[upto][0], Wd[upto][1]).multiplyScalar(1.004), color: isWe(upto) ? C.amber : C.ice, r: 6, alpha: 1 });
    }
    const yr = D.season.world_year, we = D.season.world_weekend, wk = D.season.world_weekday;
    OV.dots.push({ pos: unit(wk[0], wk[1]).multiplyScalar(1.004), color: cyan, r: 6, alpha: 1, ring: true });
    OV.dots.push({ pos: unit(we[0], we[1]).multiplyScalar(1.004), color: C.amber, r: 6, alpha: 1, ring: true });
    OV.labels.push({ pos: unit(yr[0], yr[1]).multiplyScalar(1.004), text: 'Centre of all reading', sub: `${Math.round(yr[0])}°N ${Math.round(-yr[1])}°W`, hot: true, dy: -18 });
    OV.labels.push({ pos: unit(wk[0], wk[1]).multiplyScalar(1.004), text: 'Weekdays', sub: '', small: true, dx: -64, dy: 22 });
    OV.labels.push({ pos: unit(we[0], we[1]).multiplyScalar(1.004), text: 'Weekends', sub: '', small: true, dx: 64, dy: 22 });
  }
  // 4. A balloon's whole year (V3): a line through its months, drawn like a comet.
  if (S.ov === 'year' && S.path && S.time !== 'loop') {
    const v = curView(), P = v && yearPath(v, S.path);
    if (P && P.months.length) {
      const c = S.mode === 'words' ? C.lilac : C.amber, lc = new THREE.Color(S.mode === 'words' ? '#d9ceff' : '#ffd08a');
      for (const p of P.days) OV.dots.push({ pos: p.clone().multiplyScalar(1.004), color: c, r: 1.3, alpha: 0.3 });
      const M = P.months, upto = OV.p * Math.max(1, M.length - 1), head = Math.min(M.length - 1, Math.floor(upto + 1e-6));
      for (let m = 0; m < M.length; m++) {
        const p = M[m].dir;
        if (m <= upto + 1e-6) {
          // A month's dot: its area is the month's reads. The ring only marks the latest month drawn.
          OV.dots.push({ pos: p.clone().multiplyScalar(1.02), color: C.amber, r: 6 * Math.sqrt(M[m].views / P.maxViews), alpha: 1 });
          if (m === head) OV.dots.push({ pos: p.clone().multiplyScalar(1.02), color: C.amber, r: 9, alpha: 1, ring: true });
          OV.labels.push({ pos: p.clone().multiplyScalar(1.02), text: MONTHS[M[m].mo] + (M[m].ym < D.meta.dates[nDays() - 1].slice(0, 4) ? ' ' + M[m].ym.slice(0, 4) : ''), sub: M[m].top, hot: m === head, small: m !== head });
        }
        if (m + 1 < M.length) {
          const q = M[m + 1].dir, k = clamp(upto - m); if (k <= 0) continue;
          const pts = arcPoints(p, slerpDir(p, q, k, new THREE.Vector3()), 1.02, 28, []);
          OV.lines.push({ pts, color: lc, alpha: 0.95, width: 2.5 });
          if (k < 1) OV.dots.push({ pos: pts[pts.length - 1], color: C.ice, r: 6, alpha: 1 });
        }
      }
    }
  }
}
const ovp = new THREE.Vector3();
function screenOf(p) { ovp.copy(p).project(camera); return { x: (ovp.x + 1) / 2 * W, y: (1 - ovp.y) / 2 * H, ok: ovp.z < 1 && visibleFromCamera(p) }; }
function drawOverlay(placed) {
  if (!OV.lines.length && !OV.dots.length && !OV.labels.length) return;
  lctx.save(); lctx.lineCap = 'round'; lctx.lineJoin = 'round';
  for (const L of OV.lines) {
    lctx.strokeStyle = hexCss(L.color, L.alpha); lctx.lineWidth = L.width; lctx.shadowColor = hexCss(L.color, 0.8); lctx.shadowBlur = 6;
    lctx.beginPath(); let pen = false;
    for (const p of L.pts) { const s = screenOf(p); if (!s.ok) { pen = false; continue; } if (pen) lctx.lineTo(s.x, s.y); else { lctx.moveTo(s.x, s.y); pen = true; } }
    lctx.stroke();
  }
  lctx.shadowBlur = 0;
  for (const d of OV.dots) {
    const s = screenOf(d.pos); if (!s.ok) continue;
    lctx.beginPath(); lctx.arc(s.x, s.y, d.r, 0, Math.PI * 2);
    if (d.ring) { lctx.strokeStyle = hexCss(d.color, d.alpha); lctx.lineWidth = 2; lctx.shadowColor = hexCss(d.color, 0.9); lctx.shadowBlur = 8; lctx.stroke(); lctx.shadowBlur = 0; }
    else { lctx.fillStyle = hexCss(d.color, d.alpha); lctx.fill(); }
  }
  lctx.restore();
  const small = W < 560;
  // Forced labels (the moving head, offset ones) first, so the rest give way to them.
  for (const L of [...OV.labels].sort((a, b) => (b.hot || b.dx ? 1 : 0) - (a.hot || a.dx ? 1 : 0))) {
    const s = screenOf(L.pos); if (!s.ok) continue;
    const x = s.x + (L.dx || 0), y = s.y + (L.dy || 0) - 7;
    if (L.dx || L.dy) { lctx.strokeStyle = 'rgba(238,246,255,0.5)'; lctx.lineWidth = 1; lctx.beginPath(); lctx.moveTo(s.x, s.y); lctx.lineTo(x, y + 2); lctx.stroke(); }
    drawTag(L.text, L.sub, x, y, L.small ? (small ? 10.5 : 11.5) : 13, L.hot, placed, L.hot || L.dx);
  }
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
const SANS = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', MONO = 'ui-monospace, Menlo, Consolas, monospace';
function drawTag(text, sub, x, y, fs, hot, placed, force, star, nudge) {
  lctx.font = `600 ${fs}px ${SANS}`;
  const tw = lctx.measureText(text).width;
  lctx.font = `500 ${fs - 1.5}px ${MONO}`;
  const sw = sub ? lctx.measureText(sub).width : 0;
  const w = Math.max(tw, sw) + 8, h = (sub ? fs * 2.2 : fs * 1.2) + 4;
  const hits = (b) => placed.some((p) => !(b[2] < p[0] || b[0] > p[2] || b[3] < p[1] || b[1] > p[3]));
  // V4: a pick's label that would cover another moves to the nearest free spot above
  // or below, with a thin line back to its balloon.
  const y0 = y; let bx = x - w / 2, by = y - h, box = [bx, by, bx + w, by + h];
  if (nudge && (hits(box) || by < 2)) {
    for (const k of [-1, 1, -2, 2, -3, 3, -4]) {
      const ty = y0 - h + k * (h + 3), tb = [bx, ty, bx + w, ty + h];
      if (ty < 2 || ty + h > H - 2 || hits(tb)) continue;
      by = ty; box = tb; y = ty + h; break;
    }
    // Still over the top edge: take the first free spot down the screen, however narrow.
    for (let ty = 2; by < 2 && ty < H / 2; ty += 4) {
      const tb = [bx, ty, bx + w, ty + h];
      if (!hits(tb)) { by = ty; box = tb; y = ty + h; }
    }
  }
  if (!force && hits(box)) return false;
  placed.push(box);
  if (y !== y0) {
    lctx.strokeStyle = 'rgba(159,220,255,0.55)'; lctx.lineWidth = 1; lctx.beginPath();
    lctx.moveTo(x, y < y0 ? y : by); lctx.lineTo(x, y < y0 ? y0 : y0 - 2); lctx.stroke();
  }
  if (star) { lctx.fillStyle = 'rgba(0,3,6,0.55)'; lctx.beginPath(); lctx.roundRect(bx - 2, by - 1, w + 4, h + 1, 4); lctx.fill(); }
  lctx.textAlign = 'center'; lctx.textBaseline = 'top';
  lctx.shadowColor = 'rgba(0,0,0,0.9)'; lctx.shadowBlur = 4;
  lctx.font = `600 ${fs}px ${SANS}`;
  lctx.fillStyle = hot ? '#ffb547' : star ? 'rgba(214,251,255,0.82)' : 'rgba(238,246,255,0.95)';
  lctx.fillText(text, x, by + 1);
  if (sub) {
    lctx.font = `500 ${fs - 1.5}px ${MONO}`;
    lctx.fillStyle = hot ? '#ffd08a' : star ? 'rgba(159,182,194,0.85)' : 'rgba(159,220,255,0.8)';
    lctx.fillText(sub, x, by + fs * 1.12 + 2);
  }
  lctx.shadowBlur = 0;
  return true;
}
// The noosphere's rings: shells where a balloon has lost 1/2, 7/8 and 63/64 of its readers.
function drawRings() {
  if (!fadeMode()) return;
  tmp2.set(0, 0, 0).project(camera);
  const cx = (tmp2.x + 1) / 2 * W, cy = (1 - tmp2.y) / 2 * H, Dd = camera.position.length();
  const tf = Math.tan(camera.fov * Math.PI / 360);
  const rings = [[1 + FADE_BASE + FADE_STEP, '½ of its peak'], [1 + FADE_BASE + FADE_STEP * 3, '⅛'], [1 + FADE_BASE + FADE_STEP * 6, '1/64']];
  if (skyMode() && SKY.on > 0.5) rings.push([SKY_R, 'the sky: past bursts']);
  lctx.save(); lctx.setLineDash([3, 6]); lctx.lineWidth = 1;
  for (const [R, txt] of rings) {
    if (Dd <= R * 1.02) continue;
    const ang = Math.asin(R / Dd), rp = Math.tan(ang) / tf * (H / 2);
    lctx.strokeStyle = 'rgba(159,220,255,0.28)';
    lctx.beginPath(); lctx.arc(cx, cy, rp, 0, Math.PI * 2); lctx.stroke();
    const a = -Math.PI / 4, tx = cx + rp * Math.cos(a), ty = cy + rp * Math.sin(a);
    if (tx > 10 && tx < W - 60 && ty > 70) {
      lctx.font = `500 10.5px ${MONO}`; lctx.fillStyle = 'rgba(159,220,255,0.75)'; lctx.textAlign = 'left'; lctx.textBaseline = 'bottom';
      lctx.shadowColor = 'rgba(0,0,0,0.9)'; lctx.shadowBlur = 3;
      lctx.fillText(txt, tx + 4, ty - 2); lctx.shadowBlur = 0;
    }
  }
  lctx.restore();
}
function drawLabels() {
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lctx.clearRect(0, 0, W, H);
  drawRings();
  // Open panels are obstacles: a label that would sit under one is skipped (forced ones still draw).
  const placed = [];
  for (const el of [$('hud'), $('walk'), $('tour'), $('welcome'), pop]) {
    if (!el || el.hidden || !el.getClientRects().length) continue;
    const r = el.getBoundingClientRect(); placed.push([r.left, r.top, r.right, r.bottom]);
  }
  const small = W < 560;
  // Overlay first, so a path's months are never hidden behind a balloon's name.
  drawOverlay(placed);
  const quiet = TOUR.on && TOUR.chapters[TOUR.ch]?.quiet;
  const maxLabels = quiet ? 0 : small ? 14 : 30;
  let count = 0;
  const order = [...S.list];
  const si = order.findIndex((b) => b.id === S.sel || b.id === S.follow);
  if (si > 0) order.unshift(order.splice(si, 1)[0]);
  // V4: the day's picks are labelled first, with their rank and why; with "Labels:
  // top 5" (the default) they are the only ones, apart from the one selected.
  const po = picksOn();
  order.sort((p, q) => (q.id === S.sel || q.id === S.follow) - (p.id === S.sel || p.id === S.follow) || (p.pick < 0) - (q.pick < 0) || (p.pick - q.pick) * (p.pick >= 0 && q.pick >= 0));
  for (const b of order) {
    b.scr = project(b);
    if (!b.scr.front) continue;
    const hot = b.id === S.sel || b.id === S.follow, picked = b.pick >= 0 && !b.loop && S.time !== 'loop';
    if (!hot && po && !picked) continue;
    if (!hot && (count >= maxLabels || (!picked && b.scr.rpx < (small ? 7 : 5)) || (b.fade ?? 1) < 0.6 || kindDim(b) < 1)) continue;
    const name = (picked ? RANK[b.pick] + ' ' : '') + nameOf(b) + (b.lang && !b.loop ? ` · ${b.lang}` : '');
    const text = name.length > 34 ? name.slice(0, 32) + '…' : name;
    let sub = fadeMode() && b.pk > b.views * 1.5 ? `${big(b.views)} · peak ${big(b.pk)}` : big(b.views) + (S.time === 'loop' ? '/h' : '');
    if (picked && !(fadeMode() && b.pk > b.views * 1.5)) sub += ' · ' + whyText(b.why, true);
    const fs = hot ? 14 : picked ? clamp(11.5 + b.scr.rpx * 0.18, 12, 14.5) : clamp(10 + b.scr.rpx * 0.18, 10.5, 14);
    if (drawTag(text, sub, b.scr.x, b.scr.y - b.scr.rpx - 3, fs, hot, placed, hot, false, picked)) count++;
  }
  // Screen positions for the rest too (picking).
  for (const b of S.list) if (!b.scr) b.scr = project(b);
  if (!quiet || TOUR.chapters[TOUR.ch]?.starLabels) drawStars(placed);
}
// The brightest stars that have risen and face us get a name and their day.
// Only with the camera pulled back, and never over the globe's disk, where the
// balloons' names are.
function drawStars(placed) {
  if (!SKY.mesh || SKY.on < 0.5 || camera.position.length() < homeDist * 1.12) return;
  tmp2.set(0, 0, 0).project(camera);
  const cx = (tmp2.x + 1) / 2 * W, cy = (1 - tmp2.y) / 2 * H, Dd = camera.position.length();
  const disk = Math.tan(Math.asin(1 / Dd)) / Math.tan(camera.fov * Math.PI / 360) * (H / 2) + 24;
  const small = W < 560, max = small ? 4 : 9, named = new Set(); let n = 0;
  for (const i of SKY.order) {
    if (n >= max) break;
    const r = SKY.rows[i]; if (starAge(i) < 3 || (S.kind >= 0 && r[5] !== S.kind) || named.has(r[0]) || NOFEATURE.has(D.table[r[0]][0])) continue;
    const s = screenOf(starPos(i)); if (!s.ok || s.x < 30 || s.x > W - 30 || s.y < 30 || s.y > H - 30) continue;
    if (Math.hypot(s.x - cx, s.y - cy) < disk) continue;
    const name = D.table[r[0]][1], text = name.length > 28 ? name.slice(0, 26) + '…' : name;
    if (drawTag(text, `${shortDay(D.meta.dates[r[1]])} · ${big(r[2])}`, s.x, s.y - 7, small ? 10 : 11, false, placed, false, true)) { n++; named.add(r[0]); }
  }
}
function pickStar(x, y) {
  if (!SKY.mesh || SKY.on < 0.5) return -1;
  let best = -1, bd = 14;
  for (let i = 0; i < SKY.rows.length; i++) {
    if (starAge(i) < 3 || (S.kind >= 0 && SKY.rows[i][5] !== S.kind)) continue;
    const s = screenOf(starPos(i)); if (!s.ok) continue;
    const d = Math.hypot(s.x - x, s.y - y) - SKY.rows[i][2] / 2e6; if (d < bd) { bd = d; best = i; }
  }
  return best;
}
// A tapped star takes you back to its day, with its balloon at its peak.
async function openStar(i) {
  const r = SKY.rows[i];
  if (TOUR.on) endTour(false);
  setPlay(false); S.follow = null; S.view = 'whole';
  if (S.lang !== 'merged') { S.lang = 'merged'; await ensureView(); }
  S.t = r[1]; $('scrub').value = String(S.t);
  selectWhenReady(D.table[r[0]][0], homeDist * 0.95);
  addr();
}

// ----------------------------------------------------------------- camera ----
let homeDist = 3.4;
const HOME = { lat: 36, lon: 8 };
let flight = null;
function camDir() { return camera.position.clone().normalize(); }
function fitHome() {
  const vf = camera.fov * Math.PI / 180; const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  homeDist = (camera.aspect < 0.8 ? 2.1 : 1.9) / Math.sin(Math.min(vf, hf) / 2);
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
  if (!S.follow || TOUR.on) return;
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
// The legend (V3): one row per encoding, each with a small picture of it.
const SVGNS = 'http://www.w3.org/2000/svg';
function icon(kind) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 34 22'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'tb-ic');
  const add = (tag, at) => { const e = document.createElementNS(SVGNS, tag); for (const k in at) e.setAttribute(k, String(at[k])); s.append(e); return e; };
  const cy = '#27f2ff', mu = 'rgba(159,182,194,0.7)';
  const balloon = (x, y, r, col = cy) => add('circle', { cx: x, cy: y, r, fill: col, 'fill-opacity': 0.25, stroke: col, 'stroke-width': 1.2 });
  if (kind === 'size') { balloon(7, 15, 3); balloon(23, 11, 8); }
  else if (kind === 'height') {
    add('line', { x1: 1, y1: 21, x2: 33, y2: 21, stroke: mu });
    add('line', { x1: 8, y1: 21, x2: 8, y2: 17, stroke: cy }); balloon(8, 14, 3);
    add('line', { x1: 25, y1: 21, x2: 25, y2: 8, stroke: cy }); balloon(25, 5, 3);
  } else if (kind === 'fade') {
    add('line', { x1: 1, y1: 21, x2: 33, y2: 21, stroke: mu });
    for (const y of [15, 9]) add('line', { x1: 1, y1: y, x2: 33, y2: y, stroke: mu, 'stroke-dasharray': '2 3' });
    add('line', { x1: 8, y1: 21, x2: 8, y2: 18, stroke: cy }); balloon(8, 16, 2.4);
    add('line', { x1: 25, y1: 9, x2: 25, y2: 6, stroke: cy, 'stroke-opacity': 0.6 }); balloon(25, 4, 2.4, '#d6fbff');
  } else if (kind === 'colour') { KIND_HEX.slice(0, 6).forEach((h, i) => add('circle', { cx: 3.5 + i * 5.4, cy: 11, r: 2.4, fill: h })); }
  else if (kind === 'words') { ['#8f7bff', '#a99bff', '#c4b9ff', '#e3dcff'].forEach((h, i) => add('circle', { cx: 5 + i * 8, cy: 11, r: 3, fill: h })); }
  else if (kind === 'lang') { ['#27f2ff', '#ff5fa8', '#d4ff5a', '#4d8dff'].forEach((h, i) => add('circle', { cx: 5 + i * 8, cy: 11, r: 3, fill: h })); }
  else if (kind === 'star') {
    const star = (x, y, r) => add('path', { d: `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`, fill: '#d6fbff' });
    star(8, 14, 3.5); star(24, 8, 7);
  }
  return s;
}
function keyLine() {
  const k = $('key'); k.replaceChildren();
  // Each row has a long text and a short one; a phone shows the short ones, two to a line.
  const row = (ic, b, t, short) => {
    const r = document.createElement('p'); r.className = 'tb-lg'; r.append(icon(ic));
    const sp = document.createElement('span'), e = document.createElement('b'); e.textContent = b;
    const lo = document.createElement('span'), sh = document.createElement('span');
    lo.className = 'tb-lglong'; lo.textContent = ' ' + t; sh.className = 'tb-lgshort'; sh.textContent = ' ' + short;
    sp.append(e, lo, sh); r.append(sp); k.append(r);
  };
  if (S.time === 'loop') { row('size', 'Size:', 'views that hour', 'views an hour'); row('lang', 'Colour:', 'language; the night side is dark', 'language'); return; }
  if (fadeMode()) { row('size', 'Size:', 'its peak, the biggest day in its last 3 weeks', 'its peak'); row('fade', 'Height:', 'how far it has faded; each ring up, half its readers gone', 'each ring, half gone'); }
  else { row('size', 'Size:', 'views that day', 'views'); row('height', 'Height:', 'low, read in one place; high, read in many countries', 'low local, high global'); }
  if (S.mode === 'words') row('words', 'Colour:', 'violet, paler when read in more places', 'paler, wider read');
  else if (S.lang === 'split') row('lang', 'Colour:', 'the language it was read in', 'language');
  else row('colour', 'Colour:', 'its kind (chips below)', 'kind');
  if (skyMode()) row('star', 'Stars:', 'past bursts, over where their readers were; brighter, more views. Tap one to go back to its day', 'past bursts; tap one');
}
let hudKey = '';
function updateHud() {
  const eb = S.time === 'loop' ? 'Language editions · hour by hour'
    : `${S.mode === 'topics' ? 'Topics' : 'Words'} · ${S.lang === 'merged' ? 'all languages' : 'by language'}${fadeMode() ? ' · the noosphere' : ''}`;
  $('eyebrow').textContent = eb;
  // On a phone the summary is just "Options" (its list wraps to two lines there).
  const osum = $('optsum'), otxt = ': ' + [S.mode === 'topics' ? 'Topics' : 'Words', S.lang === 'merged' ? 'All languages' : 'By language',
    { days: 'Day by day', year: 'Year in a minute', loop: 'Hour by hour' }[S.time], fadeMode() ? 'Noosphere' : 'Widely read', ...(S.labels === 'all' ? ['All labels'] : []),
    ...(S.adult === 'shown' ? ['Adult content shown'] : []), ...(S.unusual === 'shown' ? ['Unusual traffic shown'] : [])].join(' · ');
  if (osum.dataset.t !== otxt) {
    osum.dataset.t = otxt; osum.replaceChildren('Options');
    const olist = document.createElement('span'); olist.className = 'tb-long'; olist.textContent = otxt; osum.append(olist);
  }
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
  const hk = [S.time, S.mode, S.lang, S.height].join('|');
  if (hk !== hudKey) { hudKey = hk; keyLine(); }
  updatePicks();
  for (const btn of document.querySelectorAll('.tb-seg button')) {
    btn.setAttribute('aria-pressed', String(S[btn.dataset.k] === btn.dataset.v));
    if (btn.dataset.k !== 'time' && btn.dataset.k !== 'adult') btn.disabled = S.time === 'loop';
  }
  updateChips();
  updatePeaks();
  const top = S.list.slice(0, 3).map((b) => `${nameOf(b)} (${big(b.views)})`).join(', ');
  canvas.setAttribute('aria-label', `Globe of thought balloons, ${dateLabel()}. Biggest: ${top}.`);
}
// V4: "Top 5 today", the day's picks as a list in the HUD (a row of chips on a phone).
let picksKey = '';
function updatePicks() {
  const box = $('picks'), v = S.time === 'loop' ? null : curView();
  const d = Math.round(S.t);
  const key = v ? [d, S.mode, S.lang, S.adult, S.unusual, S.sel].join('|') : 'off';
  if (key === picksKey) return; picksKey = key;
  const ol = $('picklist'); ol.replaceChildren();
  if (!v || !v.picks) { box.hidden = true; return; }
  const m = dayMap(v, d), rows = [];
  for (const b of m.values()) if (b.pick >= 0) rows[b.pick] = b;
  const list = rows.filter(Boolean);
  box.hidden = !list.length;
  $('pickst').textContent = S.mode === 'words' ? 'Top 5 words' : 'Top 5';
  for (const b of list) {
    const li = document.createElement('li'), btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'tb-pick' + (b.id === S.sel ? ' tb-on' : '');
    const n = document.createElement('i'); n.textContent = String(b.pick + 1); n.setAttribute('aria-hidden', 'true');
    const nm = document.createElement('span'); nm.className = 'tb-pn'; nm.textContent = nameOf(b) + (b.lang ? ` · ${b.lang}` : '');
    const vw = document.createElement('span'); vw.className = 'tb-pv'; vw.textContent = big(b.views);
    const why = document.createElement('span'); why.className = 'tb-pw';
    why.innerHTML = `<span class="tb-long">${whyText(b.why, false)}</span><span class="tb-short">${whyText(b.why, true)}</span>`;
    btn.append(n, nm, vw, why);
    // No aria-label (Quality, Dec 25: WCAG 2.5.3): the name read out is the visible
    // text (name, views, why); the list is an <ol>, so its place is read too.
    if (b.kind >= 0) n.style.background = KIND_HEX[b.kind];
    btn.addEventListener('click', () => {
      if (TOUR.on) endTour(false);
      setPlay(false); S.follow = null;
      selectWhenReady(b.id, homeDist * 0.8);
    });
    li.append(btn); ol.append(li);
  }
}
function setupScrub() {
  const sc = $('scrub'); sc.max = String(tMax()); sc.value = String(Math.round(S.t));
  sc.setAttribute('aria-label', S.time === 'loop' ? 'Hour' : 'Day');
  const ticks = $('ticks'); ticks.replaceChildren();
  const add = (i, txt) => { const s = document.createElement('span'); s.style.left = `calc(7px + (100% - 14px) * ${i / Math.max(1, tMax())})`; s.textContent = txt; ticks.append(s); };
  if (S.time === 'loop') {
    D.loop.langs[0][6].forEach((ts, i) => { if (ts.slice(8, 10) === '00') { const iso = `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`; add(i, dayName(iso, false).split(' ')[0]); } });
  } else {
    const every = W < 560 ? 3 : 1; let k = 0;
    D.meta.dates.forEach((iso, i) => { if (iso.endsWith('-01') || (i === 0 && +iso.slice(8) <= 10)) { if (k++ % every === 0 && i < nDays() - 8) add(i, MONTHS[+iso.slice(5, 7) - 1]); } });
  }
  buildStrip();
}
function setPlay(on) {
  S.playing = on; $('play').textContent = on ? '❚❚' : '▶'; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); touch();
}

// ---------------------------------------------------------- kinds (chips) ----
function buildChips() {
  const box = $('kinds'); box.replaceChildren();
  D.meta.kinds.forEach(([key, name], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.kind = String(i);
    b.setAttribute('aria-pressed', 'false'); b.title = name;
    const dot = document.createElement('i'); dot.style.background = KIND_HEX[i];
    const n = document.createElement('b');
    b.append(dot, document.createTextNode(KIND_SHORT[i] + ' '), n);
    // V4 (Quality): no aria-label, so the name read out is the visible text with its share ("Film & TV 43%").
    b.addEventListener('click', () => { if (TOUR.on) pauseTour(); setKind(S.kind === i ? -1 : i); });
    box.append(b);
  });
}
function setKind(k) { S.kind = k; buildStrip(); touch(); addr(); }
let chipKey = '';
function updateChips() {
  const off = S.mode === 'words' || S.time === 'loop';
  const sums = new Array(7).fill(0); let tot = 0;
  if (!off) for (const b of S.list) if (b.kind >= 0) { sums[b.kind] += b.views; tot += b.views; }
  const key = off + '|' + S.kind + '|' + sums.map((x) => Math.round(100 * x / (tot || 1))).join(',');
  if (key === chipKey) return; chipKey = key;
  for (const b of $('kinds').children) {
    const i = +b.dataset.kind;
    b.disabled = off; b.setAttribute('aria-pressed', String(S.kind === i));
    b.classList.toggle('tb-dim', S.kind >= 0 && S.kind !== i);
    b.lastChild.textContent = off ? '' : pct(sums[i] / (tot || 1));
  }
}

// ------------------------------------------------------- the seasons strip ----
// Each kind's share of the day's balloon views, summed over 7 days centred on
// the day, stacked in the order of meta.kinds. The scrubber's thumb is the playhead.
const strip = $('strip'), sctx = strip.getContext('2d');
let SMOOTH = null;
function smoothMix() {
  if (SMOOTH) return SMOOTH;
  const mix = D.season.mix, N = mix.length, K = mix[0].length; SMOOTH = [];
  for (let d = 0; d < N; d++) {
    const acc = new Array(K).fill(0);
    for (let e = d - 3; e <= d + 3; e++) if (e >= 0 && e < N) for (let k = 0; k < K; k++) acc[k] += mix[e][k];
    const T = acc.reduce((a, b) => a + b, 0) || 1; SMOOTH.push(acc.map((x) => x / T));
  }
  return SMOOTH;
}
function buildStrip() {
  const w = strip.clientWidth, h = strip.clientHeight; if (!w || !h) return;
  strip.width = Math.round(w * DPR); strip.height = Math.round(h * DPR);
  const c = sctx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(0, 10, 18, 0.7)'; c.fillRect(0, 0, w, h);
  const x0 = 7, x1 = w - 7;
  if (S.time === 'loop' || !D.season) {
    c.strokeStyle = 'rgba(39,242,255,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, h / 2); c.lineTo(x1, h / 2); c.stroke();
    $('peaks').replaceChildren(); return;
  }
  const sm = smoothMix(), N = sm.length, K = sm[0].length, X = (d) => x0 + (x1 - x0) * d / (N - 1);
  const base = new Float64Array(N);
  for (let k = 0; k < K; k++) {
    c.beginPath();
    for (let d = 0; d < N; d++) c.lineTo(X(d), h - (base[d] + sm[d][k]) * h);
    for (let d = N - 1; d >= 0; d--) c.lineTo(X(d), h - base[d] * h);
    c.closePath();
    c.globalAlpha = S.kind >= 0 && S.kind !== k ? 0.22 : 0.92;
    c.fillStyle = KIND_HEX[k]; c.fill();
    c.globalAlpha = 1;
    for (let d = 0; d < N; d++) base[d] += sm[d][k];
    c.strokeStyle = '#000306'; c.lineWidth = 1; c.beginPath();   // a dark line between kinds
    for (let d = 0; d < N; d++) c.lineTo(X(d), h - base[d] * h);
    c.stroke();
  }
  buildPeaks(w);
}
// Short names for some peaks, when the kind's peak falls in these dates and
// the top topics of that week are the event's (checked by hand in the data).
// In this order, when there isn't room for all of them.
const PEAK_ALIAS = [
  [4, '2026-06-11', '2026-07-19', 'World Cup'], [0, '2026-03-15', '2026-03-17', 'Oscars'],
  [1, '2026-05-12', '2026-05-17', 'Eurovision'], [2, '2026-11-03', '2026-11-05', 'US elections'],
  [4, '2026-02-06', '2026-02-23', 'Winter Olympics'], [1, '2026-01-31', '2026-02-03', 'Grammys'],
  [2, '2026-05-01', '2026-05-06', 'West Bengal election'],
];
const SHOW_KINDS = [0, 1, 2, 4];
let PEAKS = [];
function peakList() {
  const out = [];
  for (const p of D.season.peaks) {
    if (!SHOW_KINDS.includes(p.kind)) continue;
    const iso = D.meta.dates[p.day];
    const al = PEAK_ALIAS.find((a) => a[0] === p.kind && iso >= a[1] && iso <= a[2]);
    const label = al ? al[3] : p.top_name.replace(/\s*\(.*\)$/, '');
    const dup = out.find((q) => q.label === label);
    const pri = al ? PEAK_ALIAS.indexOf(al) : 99;
    if (dup) { if (p.share > dup.share) Object.assign(dup, { ...p, label, alias: !!al, pri }); continue; }
    out.push({ ...p, label, alias: !!al, pri });
  }
  return out;
}
function buildPeaks(w) {
  const lane = $('peaks'); lane.replaceChildren(); PEAKS = [];
  const N = nDays(), x0 = 7, x1 = w - 7;
  const cand = peakList().sort((a, b) => (a.pri - b.pri) || (b.share - a.share));
  const placed = [];
  lctx.font = `600 ${W < 560 ? 9.5 : 10.5}px ${SANS}`;
  for (const p of cand) {
    const x = x0 + (x1 - x0) * p.day / (N - 1), tw = lctx.measureText(p.label).width + 8;
    const box = [x - tw / 2, x + tw / 2];
    if (box[0] < -4 || box[1] > w + 4 || placed.some((q) => !(box[1] < q[0] || box[0] > q[1]))) continue;
    placed.push(box);
    const s = document.createElement('span'); s.textContent = p.label; s.style.left = x + 'px'; s.style.borderColor = KIND_HEX[p.kind];
    lane.append(s); PEAKS.push({ ...p, el: s });
  }
  peakHot = '';
}
let peakHot = '';
function updatePeaks() {
  const d = Math.round(S.t), key = S.time + d;
  if (key === peakHot) return; peakHot = key;
  for (const p of PEAKS) p.el.classList.toggle('tb-hot', S.time !== 'loop' && Math.abs(p.day - d) <= 3);
}
// The strip's hover note: the day and its biggest kinds.
const tip = $('striptip');
function stripTip(x) {
  if (!D.season || S.time === 'loop') { tip.hidden = true; return; }
  const wrap = $('scrubwrap'), w = wrap.clientWidth, N = nDays();
  const d = clamp(Math.round((x - 7) / (w - 14) * (N - 1)), 0, N - 1);
  const m = D.season.mix[d], T = m.reduce((a, b) => a + b, 0) || 1;
  const top = m.map((v, k) => [v / T, k]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([s, k]) => `${KIND_SHORT[k]} ${pct(s)}`).join(' · ');
  tip.textContent = `${shortDay(D.meta.dates[d])}: ${top}`;
  tip.hidden = false;
  const tw = tip.offsetWidth; tip.style.left = clamp(x, tw / 2, w - tw / 2) + 'px';
}
$('scrubwrap').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') stripTip(e.clientX - $('scrubwrap').getBoundingClientRect().left); });
$('scrubwrap').addEventListener('pointerleave', () => { tip.hidden = true; });
let tipTimer = 0;

// --------------------------------------------------------------- popover ----
const pop = $('pop');
function openPop(b) {
  S.sel = b.id; S.selInfo = b;
  fillPop(b);
  pop.hidden = false; placePop(b); touch(); addr();
}
function fillPop(b) {
  $('popspark').hidden = !!b.loop; $('popsparkcap').textContent = '';
  if (b.loop) {
    $('popkind').textContent = 'A language edition of Wikipedia';
    $('poptitle').textContent = b.name; $('popnative').textContent = ''; $('popdesc').textContent = '';
    $('popnums').textContent = `${full(b.views)} views an hour`;
    $('popnote').hidden = true;
    $('popwho').textContent = 'Most read from: ' + b.top.map((c) => ccName(c)).join(', ');
    $('popwhere').textContent = 'It grows when its readers are awake and shrinks while they sleep. Watch the night side of the globe.';
    $('popfollow').hidden = true; $('popyear').hidden = true;
    return;
  }
  $('popfollow').hidden = false; $('popyear').hidden = false;
  $('popyear').setAttribute('aria-pressed', String(S.ov === 'year' && S.path === b.id));
  const t = !b.words ? D.table[b.key] : null;
  const kindName = t ? D.meta.kinds[t[5]][1] : '';
  $('popkind').textContent = b.words
    ? (b.lang ? `A word in titles read in ${langName(b.lang)}` : 'A word in the titles read')
    : kindName + (b.lang ? ` · read in ${langName(b.lang)}` : ' · all languages');
  $('poptitle').textContent = nameOf(b);
  $('popnative').textContent = t && t[2] ? t[2] : '';
  $('popdesc').textContent = t && t[4] ? t[4] : '';
  $('popnums').textContent = `${full(b.views)} views · ${dayName(D.meta.dates[Math.round(S.t)], false)}`;
  const note = [b.pick >= 0 ? `No. ${b.pick + 1} of the day's top 5: ${b.why ? whyText(b.why, false) : 'new, not a balloon in the four weeks before'}.` : '',
    b.odd ? 'An unusual pattern of views, probably automated. It is hidden unless you choose to show it.' : ''].filter(Boolean).join(' ');
  $('popnote').textContent = note; $('popnote').hidden = !note;
  const who = b.top.map(([c, v]) => `${D.meta.countries[c][1]} ${big(v)}`).join(' · ');
  $('popwho').textContent = `Read in ${b.nc} ${b.nc === 1 ? 'country' : 'countries'}. Most: ${who}`;
  $('popwhere').textContent = fadeMode()
    ? (b.hv < 0.3 ? 'At or near its peak, so it sits low, still tied to its readers.'
      : `It has faded to ${pct(Math.pow(2, -b.hv))} of its peak in the three weeks before, so it has let go and drifted up.`)
    : b.spread < 0.03 ? 'Almost all its readers are in one place, so it hangs low.'
      : b.spread < 0.2 ? 'Its readers are mostly in one region, so it floats a little higher.'
        : 'Read on several continents, it floats high, over the average of where its readers are.';
  drawSpark(b);
}
// Its year: views each day it was among the balloons, today marked.
function drawSpark(b) {
  const cv = $('popspark'), v = curView(); if (!v) return;
  const a = seriesIndex(v).get(b.id); if (!a) return;
  const w = cv.clientWidth || 300, h = cv.clientHeight || 46;
  cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
  const c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, w, h);
  const N = nDays(), X = (d) => 2 + (w - 4) * d / (N - 1);
  let mx = 0, md = 0; for (let j = 0; j < a.length; j += 3) if (a[j + 1] > mx) { mx = a[j + 1]; md = a[j]; }
  c.strokeStyle = 'rgba(159,220,255,0.18)'; c.beginPath(); c.moveTo(0, h - 0.5); c.lineTo(w, h - 0.5); c.stroke();
  c.fillStyle = b.words ? '#c9b8ff' : (KIND_HEX[b.kind] || '#27f2ff');
  const bw = Math.max(1, (w - 4) / N);
  for (let j = 0; j < a.length; j += 3) { const bh = Math.max(1, (h - 12) * a[j + 1] / mx); c.fillRect(X(a[j]) - bw / 2, h - bh, bw, bh); }
  const now = Math.round(S.t); c.fillStyle = '#ffb547'; c.fillRect(X(now) - 1, 0, 2, h);
  const days = a.length / 3;
  $('popsparkcap').textContent = `Its year: among the balloons on ${days} ${days === 1 ? 'day' : 'days'} · peak ${big(mx)} on ${shortDay(D.meta.dates[md])}`;
}
function ccName(cc) { const c = D.meta.countries.find((x) => x[0] === cc); return c ? c[1] : cc; }
function langName(code) { const l = D.meta.langs.find((x) => x[0] === code); return l ? l[1] : code; }
function placePop(b) {
  const sc = b.scr || project(b);
  const pw = pop.offsetWidth || 320, ph = pop.offsetHeight || 260;
  let x = sc.x + 18, y = sc.y - ph / 2;
  if (x + pw > W - 12) x = sc.x - pw - 18;
  if (W < 560) { document.body.classList.add('tb-card', 'tb-popping'); x = (W - pw) / 2; y = H - ph - 10; }
  pop.style.left = clamp(x, 12, W - pw - 12) + 'px';
  pop.style.top = clamp(y, 12, H - ph - (W < 560 ? 10 : 140)) + 'px';
}
function closePop() { pop.hidden = true; S.sel = null; touch(); addr(); }
$('popx').addEventListener('click', closePop);
$('popfly').addEventListener('click', () => { const b = S.list.find((x) => x.id === S.sel); if (b) { const [la, lo] = latLon(b.dir); flyTo(la, lo, homeDist * 0.55); } });
// Its year (V3): the line through the months, drawn while the camera backs off to see it.
function showPath(id, fly = true) {
  S.path = id; setOverlay('year'); OV.p = reduced ? 1 : 0;
  const v = curView(), P = v && yearPath(v, id);
  if (fly && P && P.months.length) { const [la, lo] = latLon(P.centre); flyTo(clamp(la - 8, -60, 70), lo, homeDist * 0.92, 1500); }
  addr();
}
$('popyear').addEventListener('click', () => {
  if (S.ov === 'year' && S.path === S.sel) { setOverlay(null); $('popyear').setAttribute('aria-pressed', 'false'); addr(); return; }
  showPath(S.sel); pop.hidden = true; touch();
});
$('popfollow').addEventListener('click', () => {
  S.follow = S.sel; if (S.time === 'days' && S.t >= tMax() - 0.5) S.t = Math.max(0, tMax() - 14);
  pop.hidden = true; setPlay(true); touch(); addr();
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
      text: `Each balloon is one thing people read about on Wikipedia that day. The biggest on ${date} is ${nm(first)}: ${full(first.views)} views, from ${first.nc} countries. Size is views: ${nm(tenth)}, the 10th biggest, had ${full(tenth.views)}, about ${ratio} times fewer. Colour is kind: ${nm(first)} is ${KIND_LINE[first.kind]}, ${D.meta.kinds[first.kind][1]}.` },
    { name: 'walk-2', title: 'Low means local', b: local,
      text: `${nm(local)} was read almost only in ${D.meta.countries[local.top[0][0]][1]} (${full(local.top[0][1])} of ${full(local.views)} views), so it hangs just above it.` },
    { name: 'walk-3', title: 'High means everywhere', b: wide,
      text: `${nm(wide)} was read in ${wide.nc} countries. It floats high, and its string drops to the average of where its readers are, which can land between continents.` },
    { name: 'walk-4', title: 'Some places are missing', b: null, at: [36, 62, 0.95],
      text: `To protect readers, Wikimedia leaves some countries out: China and Iran all year, Russia after Jan 25, 2026, and 12 others (the full list is under About). A quiet spot is not a quiet country. Persian, read mostly in Iran, floats over its other readers. Nov 8 and Dec 20, 2026 are missing or partial in Wikimedia's data.` },
    { name: 'walk-5', title: 'Watch the world think', b: null,
      text: `This is ${nDays()} days of reading in ${D.meta.countries.length} countries. Press ▶ to watch the balloons drift day by day, tap a colour to light up one kind, or take the tour.` },
  ];
}
function showWalk(i) {
  i = Math.max(1, Math.min(i, WALK.length)); // a V1 link to walk-6 opens the last step
  const s = WALK[i - 1]; if (!s) return;
  closeWelcome();
  if (TOUR.on) endTour(false);
  S.walk = i; S.view = s.name;
  $('walkstep').textContent = `How to read this map · ${i} of ${WALK.length}`;
  $('walktitle').textContent = s.title; $('walktext').textContent = s.text;
  $('walkback').disabled = i === 1; $('walknext').textContent = i === WALK.length ? 'Done' : 'Next ›';
  $('walk').hidden = false;
  S.mode = 'topics'; S.lang = 'merged'; S.time = 'days'; S.height = 'spread'; S.kind = -1; setOverlay(null);
  S.t = nDays() - 1; setPlay(false); setupScrub();
  pop.hidden = true; S.follow = null;
  if (s.b) { S.sel = s.b.id; const [la, lo] = latLon(s.b.dir); flyTo(la - (i === 3 ? 42 : i === 2 ? 20 : 0), lo, homeDist * (i === 3 ? 1 : 0.75)); }   // low and high, seen from the side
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
  v.days.forEach((flat, d) => { for (let i = 0; i < flat.length; i += v.stride) if (!isAdult(v, flat[i]) && !isUnusual(v, d, i / v.stride) && (!best || flat[i + 2] > best.views)) best = { d, key: flat[i], views: flat[i + 2] }; });
  D.biggest = best;
  EXAMPLES['biggest-day'] = { title: 'The biggest balloon of the year', line: `${D.table[best.key][1]}, ${dayName(D.meta.dates[best.d], false)}: ${big(best.views)} views`,
    run: () => { setTime('days'); S.mode = 'topics'; S.lang = 'merged'; S.t = best.d; selectWhenReady(D.table[best.key][0], homeDist * 0.95); } };
  // The biggest balloon of the last 30 days, followed from a few days before its peak.
  let pk = null; for (let d = Math.max(0, nDays() - 30); d < nDays(); d++) { const flat = v.days[d]; for (let i = 0; i < flat.length; i += v.stride) if (!isAdult(v, flat[i]) && !isUnusual(v, d, i / v.stride) && !NOFEATURE.has(D.table[flat[i]][0]) && (!pk || flat[i + 2] > pk.views)) pk = { d, key: flat[i], views: flat[i + 2] }; }
  EXAMPLES['follow-biggest'] = { title: 'Follow a balloon', line: `${D.table[pk.key][1]} rising and drifting, from ${dayName(D.meta.dates[Math.max(0, pk.d - 4)], false)}`,
    run: () => { setTime('days'); S.mode = 'topics'; S.lang = 'merged'; S.t = Math.max(0, pk.d - 4); S.follow = D.table[pk.key][0]; setPlay(true); } };
  EXAMPLES['many-languages'] = { title: 'One topic, many languages', line: 'The topic read in the most languages in one day, each language its own color',
    run: async () => {
      setTime('days'); S.mode = 'topics'; S.lang = 'split'; const tv = await loadView('topics_by_lang', 'Loading topics by language…');
      let win = null;
      for (let d = Math.max(0, nDays() - 30); d < nDays(); d++) {
        const cnt = new Map(); const flat = tv.days[d];
        for (let i = 0; i < flat.length; i += tv.stride) if (!isAdult(tv, flat[i]) && !isUnusual(tv, d, i / tv.stride)) cnt.set(flat[i], (cnt.get(flat[i]) || 0) + 1);
        for (const [k, c] of cnt) if (!win || c > win.c) win = { d, k, c };
      }
      S.t = win.d; const q = D.table[win.k][0]; const m = dayMap(tv, win.d);
      const parts = [...m.values()].filter((b) => b.id.startsWith(q + '.')).sort((a, b) => b.views - a.views);
      if (parts[0]) selectWhenReady(parts[0].id, homeDist * 0.8);
    } };
  // V2 ways to watch
  const bd = best.d;
  EXAMPLES.noosphere = { title: 'Thoughts fade: the noosphere', line: `Height is time since a balloon's peak. ${D.table[best.key][1]} launches on ${shortDay(D.meta.dates[bd])} and drifts off`,
    run: async () => { await setTime('days'); S.mode = 'topics'; S.lang = 'merged'; await ensureView(); S.height = 'fade'; S.t = Math.max(0, bd - 3); S.follow = null;
      flyTo(30, -45, homeDist * 1.45, 1600); setPlay(true); } };
  EXAMPLES.tennis = { title: 'Tennis readers travel', line: 'Where the readers of tennis players were, month by month: Melbourne, Paris, London, New York',
    run: async () => { await setTime('days'); S.mode = 'topics'; S.lang = 'merged'; await ensureView(); S.height = 'spread'; setOverlay('tennis');
      flyTo(48, 40, homeDist * 1.05, 1600); } };
  EXAMPLES.centre = { title: 'The centre of all reading', line: 'Average where every reader is and you land in the Arctic; weekends move it',
    run: async () => { await setTime('days'); S.mode = 'topics'; S.lang = 'merged'; await ensureView(); S.height = 'spread'; setOverlay('world');
      const yr = D.season.world_year; flyTo(Math.min(78, yr[0] + 6), yr[1], homeDist * 0.62, 1600); } };
  // V3: the sky, and readers on the move (season.json "travellers")
  EXAMPLES.sky = { title: 'The sky of the year', line: `${SE_N()} bursts of attention, each now a star over the place its readers were`,
    run: async () => { await setTime('year'); S.mode = 'topics'; S.lang = 'merged'; await ensureView(); S.height = 'fade'; S.t = 0;
      flyTo(32, -30, homeDist * 1.45, 1600); setPlay(true); } };
  (D.season.travellers || []).slice(0, 5).forEach((t, i) => {
    const q = D.table[t.key][0], seq = [];
    for (const m of t.months) {
      const top = m[5] && m[5][0]; if (!top) continue;
      const cn = ccName(top[0]), mo = MONTHS[+m[0].slice(5, 7) - 1];
      if (!seq.length || seq[seq.length - 1][0] !== cn) seq.push([cn, mo]);
    }
    EXAMPLES[`traveller-${i + 1}`] = { title: `On the move: ${t.name}`, line: 'Its readers, month by month: ' + seq.map(([c, m]) => `${c} (${m})`).join(' → '),
      run: async () => {
        await setTime('days'); S.mode = 'topics'; S.lang = 'merged'; await ensureView(); S.height = 'spread';
        const a = seriesIndex(curView()).get(q); let bd = nDays() - 1, bv = -1;
        if (a) for (let j = 0; j < a.length; j += 3) if (a[j + 1] > bv) { bv = a[j + 1]; bd = a[j]; }
        S.t = bd; setupScrub(); showPath(q);
      } };
  });
  EXAMPLES.year = { title: 'A year in a minute', line: 'Every day of the last year, one after another', run: () => { setTime('year'); S.t = 0; setPlay(true); flyHome(); } };
  EXAMPLES.loop = { title: 'Hour by hour', line: 'Each Wikipedia language swells while its readers are awake', run: async () => { await setTime('loop'); setPlay(true); flyHome(); } };
  EXAMPLES.words = { title: 'Words instead of topics', line: 'Every title split into words; the same word in many titles adds up', run: async () => { setTime('days'); S.mode = 'words'; S.lang = 'merged'; await ensureView(); flyHome(); } };
}
function SE_N() { return full((D.season.sky || []).length); }
function selectWhenReady(id, dist) {
  updateBalloons(); const b = S.list.find((x) => x.id === id);
  if (!b) return;
  const [la, lo] = latLon(b.dir); flyTo(la, lo, dist);
  setTimeout(() => { updateBalloons(); render(true); const b2 = S.list.find((x) => x.id === id); if (b2) openPop(b2); }, reduced ? 50 : 1350);
}

// ---------------------------------------------------------------- the tour ----
// A two-minute fly-around, chapter by chapter. The camera follows one smooth
// path through keyframes (Catmull-Rom on latitude, longitude and log distance),
// so it never stops; the year runs fast and slows at the moments that matter.
// Every number in the cards comes from the data files at load time.
const TOUR = { on: false, T: 0, paused: false, ch: -1, chapters: [], keys: [], total: 0, blend: null, line: '' };
function camAt(t) {
  const K = TOUR.keys; if (!K.length) return null;
  if (t <= K[0].t) return K[0];
  if (t >= K[K.length - 1].t) return K[K.length - 1];
  let i = 0; while (i + 1 < K.length && K[i + 1].t <= t) i++;
  const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)];
  const u = reduced ? (t - p1.t > (p2.t - p1.t) / 2 ? 1 : 0) : smooth((t - p1.t) / (p2.t - p1.t)) * 0.5 + 0.5 * ((t - p1.t) / (p2.t - p1.t));
  const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return { lat: cr(p0.lat, p1.lat, p2.lat, p3.lat), lon: cr(p0.lon, p1.lon, p2.lon, p3.lon), d: Math.exp(cr(Math.log(p0.d), Math.log(p1.d), Math.log(p2.d), Math.log(p3.d))) };
}
function stepFn(list, k) { let v = list[0][1]; for (const [t, x] of list) if (k >= t) v = x; return v; }
function rampFn(list, k) {   // piecewise, eased between points
  if (k <= list[0][0]) return list[0][1];
  for (let i = 0; i + 1 < list.length; i++) {
    const [t0, v0] = list[i], [t1, v1] = list[i + 1];
    if (k <= t1) return v0 + (v1 - v0) * smooth(clamp((k - t0) / Math.max(1e-6, t1 - t0)));
  }
  return list[list.length - 1][1];
}
function buildTour() {
  const tv = D.views.topics, L = nDays() - 1, hd = homeDist, SE = D.season;
  const kinds = D.meta.kinds.map((k) => k[1]);
  const lastMap = [...dayMap(tv, L).values()].sort((a, b) => b.views - a.views);
  const local = WALK.find((w) => w.name === 'walk-2').b, wide = WALK.find((w) => w.name === 'walk-3').b; // low and high
  const ll = (b) => latLon(b.dir);
  const mixL = SE.mix[L], TL = mixL.reduce((a, b) => a + b, 0);
  const share = (k) => pct(mixL[k] / TL);
  const findPeak = (label) => peakList().find((p) => p.label === label);
  const posOf = (p) => { const r = dayMap(tv, p.day).get(D.table[p.top][0]); return r ? latLon(r.dir) : [40, -30]; };
  const usual = (k) => pct(SE.peaks.find((p) => p.kind === k)?.median ?? 0);
  const chapters = [];
  let T = 0;
  const ch = (o) => { o.t0 = T; T += o.dur; chapters.push(o); return o; };
  const key = (t, lat, lon, d) => TOUR.keys.push({ t, lat, lon, d: d * hd });
  TOUR.keys = [];

  // 1. Every balloon is a thought.
  let c = ch({ title: 'Every balloon is a thought', dur: 9, height: 'spread', time: [[0, L]],
    lines: [[0, `Each balloon is one thing people read about on Wikipedia on one day: ${lastMap.length} of them on ${shortDay(D.meta.dates[L])}. The bigger it is, the more it was read.`]] });
  key(c.t0, 12, -55, 3.1); key(c.t0 + 4.5, 28, -25, 1.6); key(c.t0 + 9, 36, 2, 1.0);

  // 1b. V4: the day's top five (Joel, Dec 25).
  const tops = lastMap.filter((b) => b.pick >= 0).sort((a, b) => a.pick - b.pick);
  if (tops.length >= 2) {
    const [p1, p2] = tops, why = (b) => (b.why ? whyText(b.why, false) : 'new: not a balloon in the four weeks before');
    c = ch({ title: 'Five stories a day', dur: 11, height: 'spread', time: [[0, L]], select: [[0, p1.id], [5.5, p2.id]],
      lines: [[0, `The numbered five are the day's biggest jumps, each against its own usual level. No. 1 on ${shortDay(D.meta.dates[L])}: ${nameOf(p1)}, ${big(p1.views)} views, ${why(p1)}.`],
        [5.5, `No. 2, ${nameOf(p2)}: ${why(p2)}. The rest stay faint. Pages read heavily every day don't make the list, and views that look automated are hidden.`]] });
    const [a1, o1] = ll(p1), [a2, o2] = ll(p2);
    key(c.t0 + 2.5, a1 - 6, o1 - 6, 0.7); key(c.t0 + 5, a1 - 2, o1 + 4, 0.68);
    key(c.t0 + 8.5, a2 - 6, o2 - 6, 0.72); key(c.t0 + 11, a2 - 2, o2 + 4, 0.8);
  }

  // 2. Low is local, high is global.
  const [lla, llo] = ll(local), [wla, wlo] = ll(wide);
  const localC = D.meta.countries[local.top[0][0]][1], localShare = pct(local.top[0][1] / local.views);
  c = ch({ title: 'Low is local, high is global', dur: 11, height: 'spread', time: [[0, L]],
    select: [[0, local.id], [5.5, wide.id]],
    lines: [[0, `${D.table[local.key][1]} hangs low over ${localC}: ${localShare} of its readers are there.`],
      [5.5, `${D.table[wide.key][1]} floats high. It was read in ${wide.nc} countries, and its string drops to the average of where they are.`]] });
  key(c.t0 + 2.2, lla - 24, llo - 6, 0.7); key(c.t0 + 5, lla - 20, llo + 4, 0.66);   // from the side, where height shows
  key(c.t0 + 8, wla - 46, wlo - 8, 1.0); key(c.t0 + 11, wla - 42, wlo + 6, 1.02);

  // 3. Colour shows its kind.
  c = ch({ title: 'Colour shows its kind', dur: 10, height: 'spread', time: [[0, L]], kindDim: 0.3,
    kindAt: [[0, 0], [1.2, 1], [2.4, 2], [3.6, 3], [4.8, 4], [6.0, 5], [7.2, -1]],
    lines: [[0, 'Pink is film and TV, violet music, orange news, cyan tech and science, green sport, blue places, history and ideas.'],
      [7.2, `On ${shortDay(D.meta.dates[L])}, film and TV took ${share(0)} of the balloons' views, news ${share(2)} and sport ${share(4)}. The chips below count them live.`]] });
  key(c.t0 + 3, 30, -40, 1.02); key(c.t0 + 6.5, 36, -10, 1.0); key(c.t0 + 10, 40, 20, 1.02);

  // 4. The year has seasons.
  const stops = [
    ['Winter Olympics', 4, (p) => `${shortDay(D.meta.dates[p.day])}: the Winter Olympics in Italy. Sport takes ${pct(p.share)} of the balloons' views, against ${usual(4)} on a usual day.`],
    ['Oscars', 0, (p) => `${shortDay(D.meta.dates[p.day])}, the day after the Oscars: film and TV take ${pct(p.share)}, against ${usual(0)} on a usual day.`],
    ['Eurovision', 1, (p) => `${shortDay(D.meta.dates[p.day])}: Eurovision. Music, usually ${usual(1)}, reaches ${pct(p.share)}.`],
    ['World Cup', 4, (p) => `June and July: the World Cup in North America. On ${shortDay(D.meta.dates[p.day])}, ${pct(p.share)} of the balloons' views are sport.`],
    [null, 0, (p) => `${shortDay(D.meta.dates[p.day])}: the year's biggest balloon, ${p.top_name}, ${big(D.biggest.views)} views. Film and TV take ${pct(p.share)}.`],
    ['US elections', 2, (p) => `${shortDay(D.meta.dates[p.day])}, the day after the US midterm elections: news takes ${pct(p.share)}, against ${usual(2)} on a usual day.`],
  ].map(([label, kind, text]) => {
    const p = label ? findPeak(label) : SE.peaks.find((q) => q.day === D.biggest.d && q.kind === kind) || { day: D.biggest.d, kind, top: D.biggest.key, top_name: D.table[D.biggest.key][1], share: 0 };
    return p ? { p, kind, text: text(p) } : null;
  }).filter(Boolean);
  const start = dayIndex('2026-01-20'), TRAVEL = 2.4, DWELL = 2.6, INTRO = 3;
  const time = [[0, start], [INTRO, start]], lines = [[0, 'Now the year plays, and the colours shift with the calendar. The strip below stacks each kind\u2019s share of every day.']];
  const kindAt = [[0, -1]];
  let k = INTRO;
  c = { title: 'The year has seasons', height: 'spread', time, lines, kindAt, stripGlow: true };
  key(T + 1.5, 40, -20, 1.25);
  for (const s of stops) {
    time.push([k + TRAVEL, s.p.day]); time.push([k + TRAVEL + DWELL, s.p.day + 0.6]);
    // The card and the lit kind change half way there, so the words arrive with the date.
    lines.push([k + TRAVEL * 0.5, s.text]);
    kindAt.push([k + TRAVEL * 0.5, s.kind]); kindAt.push([k + TRAVEL + DWELL - 0.2, -1]);
    const [pla, plo] = posOf(s.p);
    key(T + k + TRAVEL, clamp(pla - 6, -40, 70), plo, 0.92); key(T + k + TRAVEL + DWELL * 0.8, clamp(pla - 2, -40, 72), plo + 8, 0.98);
    k += TRAVEL + DWELL;
  }
  c.dur = k + 0.8; ch(c);

  // 5. Thoughts travel: the tennis readers' months.
  const M = SE.trails.tennis.months;
  const mi = (ym) => Math.max(0, M.findIndex((m) => m[0] === ym));
  const mo = (ym) => M[mi(ym)];
  const topOf = (ym) => { const m = mo(ym); return m && m[4][0] ? `${ccName(m[4][0][0])} ${pct(m[4][0][1])}` : ''; };
  const jan = mo('2026-01'), may = mo('2026-05'), jul = mo('2026-07'), sep = mo('2026-09');
  const frac = (ym) => mi(ym) / (M.length - 1);
  c = ch({ title: 'Readers travel', dur: 15, height: 'spread', overlay: 'tennis', quiet: true, kindAt: [[0, 4]],
    ovp: [[0, 0], [1.5, frac('2026-01')], [5, frac('2026-05')], [8, frac('2026-07')], [11, frac('2026-09')], [14, 1]],
    time: [[0, dayIndex('2026-01-15')], [1.5, dayIndex('2026-01-20')], [5, dayIndex('2026-05-30')], [8, dayIndex('2026-07-08')], [11, dayIndex('2026-09-05')], [14, dayIndex('2026-11-20')]],
    lines: [[0, 'Readers move too. This line is where the readers of tennis players\u2019 pages were, on average, month by month.'],
      [1.5, `January: ${topOf('2026-01').replace(/^\D+/, '')} of them are in Australia, for the year\u2019s first Grand Slam in Melbourne. The average of Australia, Europe and America lands over Siberia.`],
      [5, `May: France leads, ${topOf('2026-05').replace(/^\D+/, '')}. Roland-Garros, in Paris.`],
      [8, `July: the UK, ${topOf('2026-07').replace(/^\D+/, '')}. Wimbledon.`],
      [11, `September: the US, ${topOf('2026-09').replace(/^\D+/, '')}. The US Open in New York. Any balloon can show its year like this: tap it, then \u201cIts year\u201d.`]] });
  key(c.t0 + 1.5, clamp(jan[1] - 12, -40, 60), jan[2], 1.05); key(c.t0 + 5, may[1] - 10, may[2], 0.95);
  key(c.t0 + 8, jul[1] - 10, jul[2] - 6, 0.95); key(c.t0 + 11, sep[1] - 10, sep[2], 0.98); key(c.t0 + 15, 52, -70, 0.9);

  // 6. The weekly swing (V3): the centre of all reading runs through the year as a comet.
  const yr = SE.world_year;
  c = ch({ title: 'The world reads in a weekly rhythm', dur: 16, height: 'spread', overlay: 'world', quiet: true, dimAll: 0.18,
    ovp: [[0, 0], [2, 0], [12, 1]], time: [[0, 0], [2, 0], [12, L]],
    lines: [[0, `Average the place of every reader on Earth and you land in the Arctic: Baffin Island, west of Greenland, at ${Math.round(yr[0])}\u00b0N ${Math.round(-yr[1])}\u00b0W. Watch that centre move, one day at a time.`],
      // 157 km: the same measure on the pages in the files on at least 98% of the days (Dec 30, 2026; the daily video of that date has the method)
      [6, `At weekends it swings toward Europe (amber), about ${SE.world_weekend_km} km in these files. They leave out fewer small pages at weekends; on the pages there nearly every day, it moves 157 km, mostly north.`]] });
  key(c.t0 + 3, yr[0] - 12, yr[1] - 6, 0.52); key(c.t0 + 9, yr[0] - 14, yr[1] + 4, 0.46); key(c.t0 + 16, yr[0] - 10, yr[1] + 16, 0.62);

  // 7. Thoughts fade into the sky.
  const B = SE.bursts, bd = D.biggest.d, bid = D.table[D.biggest.key][0];
  const bpos = latLon(dayMap(tv, bd).get(bid)?.dir || unit(38, -97));
  const topB = B.top.find((x) => x.day === bd) || B.top[0];
  c = ch({ title: 'Thoughts fade into the sky', dur: 17, height: 'fade', select: [[0, bid]],
    time: [[0, bd - 3], [3, bd - 1], [5.5, bd], [7.5, bd + 0.3], [16, bd + 6]],
    lines: [[0, 'Now height is how far a balloon has faded from its peak. At its peak it sits on the ground, tied to its readers. Each ring up, half of them have gone.'],
      [5.5, `${shortDay(D.meta.dates[bd])}: ${topB.name}, ${big(topB.peak)} views, the year\u2019s biggest balloon. Within ${topB.tenth} days it is down to a tenth. Watch it let go and rise.`],
      [11, 'The day after a burst, it becomes a star in the sky above, over the place its readers were. The stars already there are the year\u2019s earlier bursts.']] });
  key(c.t0 + 2, bpos[0] - 12, bpos[1] - 10, 0.8); key(c.t0 + 7, bpos[0] - 8, bpos[1], 0.78);
  key(c.t0 + 12, bpos[0] - 14, bpos[1] + 14, 1.15); key(c.t0 + 17, bpos[0] - 12, bpos[1] + 34, 1.42);

  // 8. The sky of the year: the strongest finding, last.
  const SK = SE.sky_kinds || [], nS = (SE.sky || []).length, KN = (k) => kinds[k];
  const six = [0, 1, 2, 3, 4, 5].filter((k) => SK[k] && SK[k][0] >= 50);
  const most = six.reduce((x, y) => (SK[y][0] > SK[x][0] ? y : x), six[0]);
  const fast = six.reduce((x, y) => (SK[y][1] > SK[x][1] ? y : x), six[0]);
  const slow = six.reduce((x, y) => (SK[y][1] < SK[x][1] ? y : x), six[0]);
  const kline = most === fast
    ? `${KN(most)} bursts most often, ${full(SK[most][0])} times, and fades fastest: ${pct(SK[most][1])} of its bursts halved the next day. ${KN(slow)} fades slowest: ${pct(SK[slow][1])}.`
    : `${KN(most)} bursts most often, ${full(SK[most][0])} times. ${KN(fast)} fades fastest (${pct(SK[fast][1])} halved the next day), ${KN(slow)} slowest (${pct(SK[slow][1])}).`;
  c = ch({ title: 'The sky of the year', dur: 21, height: 'fade', quiet: true, starLabels: true, time: [[0, bd + 6], [13, L]],
    lines: [[0, `Each star is a burst: a day a topic jumped to 8 times its usual views or more. One year makes ${full(nS)} stars; the brightest were read the most.`],
      [7.5, `Attention is a flash: ${Math.round(SE.sky_half_next_day * 10)} in 10 of these bursts lost half their readers by the next day.`],
      [13.5, kline]] });
  key(c.t0 + 4, 22, bpos[1] + 55, 1.5); key(c.t0 + 12, 30, bpos[1] + 130, 1.62); key(c.t0 + 21, 34, bpos[1] + 205, 1.5);

  // 9. Your turn.
  c = ch({ title: 'Your turn', dur: 7, height: 'spread', time: [[0, L]],
    lines: [[0, 'That\u2019s the tour. Tap any balloon to see its year and its path, tap a colour to light up one kind, or choose Noosphere under the options to see the sky.']] });
  key(c.t0 + 6.5, HOME.lat, HOME.lon, 1.0);

  // keep longitudes continuous so the camera takes the short way round
  for (let i = 1; i < TOUR.keys.length; i++) { const a = TOUR.keys[i - 1], b = TOUR.keys[i]; while (b.lon - a.lon > 180) b.lon -= 360; while (b.lon - a.lon < -180) b.lon += 360; }
  TOUR.keys.sort((a, b) => a.t - b.t);
  TOUR.chapters = chapters; TOUR.total = T;
  const half = Math.max(2, Math.round(T / 30)), mins = `${Math.floor(half / 2)}${half % 2 ? '\u00bd' : ''} min`;
  $('tourbtn').textContent = `▶ Take the tour (${mins})`; $('welcometour').textContent = `▶ Take the tour (${mins})`;
}
async function startTour() {
  closeWelcome(); closeWalk(); pop.hidden = true; S.sel = null; S.follow = null; setPlay(false); flight = null;
  S.mode = 'topics'; S.lang = 'merged'; if (S.time !== 'days') await setTime('days'); else await ensureView();
  if (!TOUR.chapters.length) buildTour();
  TOUR.on = true; TOUR.T = 0; TOUR.ch = -1; TOUR.paused = false; TOUR.blend = { from: camera.position.clone(), t0: 0, dur: 1.2 };
  $('tour').hidden = false; $('ovchip').hidden = true; document.body.classList.add('tb-touring');
  TOUR.optsWas = $('opts').open; $('opts').open = false;
  $('tourpause').textContent = '❚❚ Pause';
  S.view = 'tour'; addr(); touch();
}
function endTour(done) {
  if (!TOUR.on) return;
  TOUR.on = false; $('tour').hidden = true; $('kinds').classList.remove('tb-pulse'); $('scrubwrap').classList.remove('tb-glow'); document.body.classList.remove('tb-touring');
  if (TOUR.optsWas && W >= 560) $('opts').open = true;
  S.kind = -1; S.height = 'spread'; S.sel = null; setOverlay(null); buildStrip();
  if (done) { S.t = nDays() - 1; flyHome(1200); }
  S.view = 'whole'; addr(); touch();
}
function pauseTour() { if (!TOUR.on || TOUR.paused) return; TOUR.paused = true; $('tourpause').textContent = '▶ Resume'; }
function resumeTour() { if (!TOUR.on) return; if (!pop.hidden) { pop.hidden = true; S.sel = null; } TOUR.paused = false; TOUR.blend = { from: camera.position.clone(), t0: TOUR.T, dur: 1.2 }; $('tourpause').textContent = '❚❚ Pause'; }
$('tourbtn').addEventListener('click', () => { if (!TOUR.on) startTour(); });
$('tourpause').addEventListener('click', () => (TOUR.paused ? resumeTour() : pauseTour()));
$('tournext').addEventListener('click', () => {
  const nx = TOUR.chapters[TOUR.ch + 1]; if (!nx) { endTour(true); return; }
  TOUR.T = nx.t0 + 0.01; TOUR.blend = { from: camera.position.clone(), t0: TOUR.T, dur: 1.0 }; if (TOUR.paused) resumeTour();
});
$('tourend').addEventListener('click', () => endTour(true));
function stepTour(dt) {
  if (!TOUR.on) return;
  if (!TOUR.paused) TOUR.T += dt;
  if (TOUR.T >= TOUR.total) { endTour(true); return; }
  let ci = 0; while (ci + 1 < TOUR.chapters.length && TOUR.chapters[ci + 1].t0 <= TOUR.T) ci++;
  const c = TOUR.chapters[ci], k = TOUR.T - c.t0;
  if (ci !== TOUR.ch) {
    TOUR.ch = ci; TOUR.line = '';
    $('tourtitle').textContent = c.title;
    if (S.height !== c.height) { S.height = c.height; }
    setOverlay(c.overlay || null); $('ovchip').hidden = true;
    if (!c.select) S.sel = null;
    S.kind = -1; buildStrip();
    $('kinds').classList.toggle('tb-pulse', !!c.kindAt);
    $('scrubwrap').classList.toggle('tb-glow', !!c.stripGlow);
  }
  if (TOUR.paused) { $('tourbar').style.width = (100 * TOUR.T / TOUR.total).toFixed(2) + '%'; return; }
  if (c.time) S.t = clamp(rampFn(c.time, k), 0, tMax());
  const line = stepFn(c.lines, k); if (line !== TOUR.line) { TOUR.line = line; $('tourtext').textContent = line; }
  const stepTxt = `Tour · ${ci + 1} of ${TOUR.chapters.length} · ${shortDay(D.meta.dates[Math.round(S.t)])}`;
  if ($('tourstep').textContent !== stepTxt) $('tourstep').textContent = stepTxt;
  if (c.kindAt) { const kd = stepFn(c.kindAt, k); if (kd !== S.kind) { S.kind = kd; buildStrip(); } }
  if (c.select) S.sel = stepFn(c.select, k);
  if (c.ovp) OV.p = clamp(rampFn(c.ovp, k));
  const cam = camAt(TOUR.T);
  if (cam) {
    const fit = W < 560 ? clamp(Math.pow(H / Math.max(200, freeBand().h), 0.25), 1, 1.25) : 1;
    const want = unit(clamp(cam.lat, -80, 82), cam.lon).multiplyScalar(cam.d * fit);
    if (TOUR.blend) {
      const bk = clamp((TOUR.T - TOUR.blend.t0) / TOUR.blend.dur);
      if (bk >= 1) TOUR.blend = null;
      else { const e = smooth(bk); const dir = slerpDir(TOUR.blend.from.clone().normalize(), want.clone().normalize(), e, new THREE.Vector3());
        want.copy(dir.multiplyScalar(Math.exp(Math.log(TOUR.blend.from.length()) * (1 - e) + Math.log(want.length()) * e))); }
    }
    camera.position.copy(want); camera.lookAt(0, 0, 0);
  }
  $('scrub').value = String(Math.round(S.t));
  $('tourbar').style.width = (100 * TOUR.T / TOUR.total).toFixed(2) + '%';
  touch();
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
    if (TOUR.on) endTour(false);
    pop.hidden = true; S.sel = null; S.follow = null; S.view = 'whole';
    if (k === 'time') { await setTime(v); if (v !== 'days') setPlay(true); }
    else if (k === 'height') {
      S.height = v; touch();
      // The sky is beyond the noosphere's rings: back out to see it.
      if (v === 'fade' && S.mode === 'topics' && camera.position.length() < homeDist * 1.3) { const [la, lo] = latLon(camera.position); flyTo(la, lo, homeDist * (W < 560 ? 1.7 : 1.45), 1200); }
    }
    else { S[k] = v; await ensureView(); }
    addr();
  });
}
$('ovx').addEventListener('click', () => { setOverlay(null); addr(); });
$('play').addEventListener('click', () => {
  if (TOUR.on) endTour(false);
  if (!S.playing && S.time === 'days' && S.t >= tMax() - 0.01) S.t = Math.max(0, tMax() - 30);
  setPlay(!S.playing);
});
$('scrub').addEventListener('input', (e) => {
  if (TOUR.on) pauseTour();
  S.t = +e.target.value; setPlay(false); touch(); addr();
  const w = $('scrubwrap').clientWidth; stripTip(7 + (w - 14) * S.t / Math.max(1, tMax()));
  clearTimeout(tipTimer); tipTimer = setTimeout(() => { tip.hidden = true; }, 1400);
});
$('reset').addEventListener('click', () => { if (TOUR.on) endTour(false); S.follow = null; closePop(); flyHome(); });
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return;
  if (e.key === ' ') { e.preventDefault(); if (TOUR.on) { TOUR.paused ? resumeTour() : pauseTour(); } else $('play').click(); }
  else if (e.key === 'ArrowRight') { if (TOUR.on) { $('tournext').click(); return; } S.t = Math.min(tMax(), Math.round(S.t) + 1); setPlay(false); touch(); addr(); }
  else if (e.key === 'ArrowLeft') { if (TOUR.on) return; S.t = Math.max(0, Math.round(S.t) - 1); setPlay(false); touch(); addr(); }
  else if (e.key === 'Escape') { if (!$('welcome').hidden) closeWelcome(); else if (TOUR.on) endTour(false); else if (!pop.hidden) closePop(); else if (!$('walk').hidden) closeWalk(); }
});

// --------------------------------------------------------------- picking ----
function pick(x, y) {
  let best = null, bd = Infinity;
  for (const b of S.list) {
    const s = b.scr; if (!s || !s.front || (b.fade ?? 1) < 0.3 || kindDim(b) < 1) continue;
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
  if (TOUR.on) { pauseTour(); }
  const now = performance.now(), dbl = now - lastTap < 320; lastTap = now;
  const b = pick(e.clientX, e.clientY);
  if (dbl) { if (b) { const [la, lo] = latLon(b.dir); flyTo(la, lo, homeDist * 0.55); openPop(b); } else { closePop(); S.follow = null; flyHome(); } return; }
  if (b) { openPop(b); return; }
  const si = pickStar(e.clientX, e.clientY);
  if (si >= 0) { openStar(si); return; }
  if (!pop.hidden) closePop();
});
controls.addEventListener('start', () => { lastInput = performance.now(); flight = null; if (TOUR.on) pauseTour(); if (S.follow) { S.follow = null; touch(); } });
controls.addEventListener('change', touch);
controls.addEventListener('end', () => addr());
canvas.addEventListener('wheel', () => { lastInput = performance.now(); }, { passive: true });

// ------------------------------------------------------------- addresses ----
const VIEW_NAMES = ['whole', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'tour', 'biggest-day', 'follow-biggest', 'many-languages',
  'noosphere', 'tennis', 'centre', 'year', 'loop', 'words', 'sky', 'traveller-1', 'traveller-2', 'traveller-3', 'traveller-4', 'traveller-5'];
const SPEC = {
  views: VIEW_NAMES,
  at: [[-90, 90], [-180, 180], [0.2, 4]],
  sel: (id) => /^(Q\d{1,11}|w:[^\s.]{1,60}|L:[a-z-]{2,12})(\.[a-z-]{2,12})?$/.test(id),
  keys: { mode: ['topics', 'words'], lang: ['merged', 'split'], time: ['days', 'year', 'loop'], height: ['spread', 'fade'], path: ['tennis', 'world', 'year'],
    kind: { min: 0, max: 6 }, d: { min: 20000101, max: 20991231 }, h: { min: 0, max: 9999 } },
};
function getState() {
  if (TOUR.on) return { view: 'tour' };
  const [la, lo] = latLon(camera.position);
  const s = { view: S.view, at: [+la.toFixed(1), +lo.toFixed(1), +(homeDist / camera.position.length()).toFixed(2)], keys: { mode: S.mode, lang: S.lang, time: S.time } };
  if (S.height !== 'spread') s.keys.height = S.height;
  if (S.ov) s.keys.path = S.ov;
  if (S.ov === 'year' && S.path && !S.sel) s.sel = S.path;
  if (S.kind >= 0) s.keys.kind = S.kind;
  if (S.time === 'loop') s.keys.h = Math.round(S.t); else s.keys.d = +D.meta.dates[Math.round(S.t)].replace(/-/g, '');
  if (S.sel) s.sel = S.sel;
  return s;
}
const addr = (() => { let k = null; return () => { if (!S.ready) return; if (!k) k = keepAddress(getState); k(); }; })();
async function go(st) {
  if (TOUR.on) endTour(false);
  closeWalk(); pop.hidden = true; S.sel = null; S.follow = null; setPlay(false);
  S.view = st.view; S.kind = -1; S.height = 'spread'; setOverlay(null);
  if (st.view === 'tour') { await startTour(); return; }
  if (st.view.startsWith('walk-')) { showWalk(+st.view.slice(5)); return; }
  if (EXAMPLES[st.view]) { await EXAMPLES[st.view].run(); buildStrip(); addr(); return; }
  const k = { ...(st.keys || {}) };
  if (st.view === 'whole' && !Object.keys(k).length) { S.mode = 'topics'; S.lang = 'merged'; k.time = 'days'; S.t = nDays() - 1; }
  if (k.mode) S.mode = k.mode; if (k.lang) S.lang = k.lang;
  if (k.height) S.height = k.height;
  if (Number.isFinite(k.kind)) S.kind = Math.round(k.kind);
  if (k.path && k.path !== 'year') setOverlay(k.path);
  if (k.time) await setTime(k.time); else await ensureView();
  if (k.path === 'year' && st.sel) { S.path = st.sel; setOverlay('year'); }
  if (S.time === 'loop' && Number.isFinite(k.h)) S.t = clamp(k.h, 0, tMax());
  if (S.time !== 'loop' && Number.isFinite(k.d)) {
    const iso = String(k.d).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'); const i = D.meta.dates.indexOf(iso);
    if (i >= 0) S.t = i;
  }
  setupScrub();
  if (st.at) flyTo(st.at[0], st.at[1], homeDist / st.at[2], 900); else flyHome(900);
  if (st.sel && k.path !== 'year') { updateBalloons(); render(true); const b = S.list.find((x) => x.id === st.sel); if (b) setTimeout(() => { updateBalloons(); render(true); const b2 = S.list.find((x) => x.id === st.sel); if (b2) openPop(b2); }, reduced ? 50 : 950); }
  touch();
}
function describe(st) {
  const parts = [];
  const vn = { whole: 'The whole globe', year: 'A year in a minute', loop: 'Hour by hour', words: 'Words', tour: 'The tour' };
  if (S.ov === 'year' && S.path && !S.sel) parts.push(`The year of ${pathName()}`);
  if (st.view.startsWith('walk-')) parts.push(`How to read this map, step ${st.view.slice(5)}`);
  else if (EXAMPLES[st.view] && !vn[st.view]) parts.push(EXAMPLES[st.view].title);
  else parts.push(vn[st.view] || 'The whole globe');
  if (st.view !== 'tour') parts.push(dateLabel());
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
  fitHome(); if (S.ready) setupScrub(); ctlHeight(); touch();
}
// Cards sit just above the control bar, whatever its height on this screen.
function ctlHeight() { const c = document.querySelector('.vz-controls'); if (c) document.documentElement.style.setProperty('--tb-ctl', c.offsetHeight + 'px'); }
// V4 (Quality): the controls grow when the kind chips fill in, after the first
// measure, and the cards above them must follow, or their lower edge hides behind the chips.
if (window.ResizeObserver) { const c = document.querySelector('.vz-controls'); if (c) new ResizeObserver(() => ctlHeight()).observe(c); }
addEventListener('resize', resize);

// ------------------------------------------------------------------- loop ----
let last = performance.now();
const SPEED = { days: 0.75, year: 365 / 60, loop: 3 };
let offY = 0;
// On a phone the globe sits in the middle of the free band between the HUD
// and whatever is open at the bottom: a card, the popover or the controls.
function freeBand() {
  let top = 8, bot = H;
  const shown = (el) => el && !el.hidden && el.getClientRects().length > 0;
  const hud = $('hud'); if (shown(hud)) top = Math.max(top, hud.getBoundingClientRect().bottom);
  for (const el of [$('walk'), $('tour'), $('welcome'), pop, document.querySelector('.vz-controls')]) {
    if (shown(el)) bot = Math.min(bot, el.getBoundingClientRect().top);
  }
  if (bot - top < 160) top = Math.max(8, bot - 160);
  return { top, bot, mid: (top + bot) / 2, h: bot - top };
}
function render(force) {
  if (!S.ready) return;
  // On a phone the globe moves up while a card is open, and otherwise sits a little
  // low, so the panel doesn't cover the tallest balloons (Quality, site #17).
  // On a phone an open card takes the HUD's place; the popover also covers the controls.
  const card = !$('walk').hidden || !$('tour').hidden || !pop.hidden || !$('welcome').hidden;
  document.body.classList.toggle('tb-card', card);
  document.body.classList.toggle('tb-popping', !pop.hidden);
  // Unless a balloon's own card is open, it sits lower still, to leave the tall, widely read balloons room.
  const wantOff = W < 560 ? H / 2 - freeBand().mid - (pop.hidden ? 54 : 0) : 0;
  if (Math.abs(wantOff - offY) > 0.5) { offY += (wantOff - offY) * 0.18; needs = true; } else offY = wantOff;
  if (Math.abs(offY) > 0.5) camera.setViewOffset(W, H, 0, offY, W, H); else camera.clearViewOffset();
  updateBalloons();
  updateOverlay();
  if (SKY.mesh) { SKY.u.uDay.value = S.t; SKY.u.uOn.value = SKY.on; SKY.u.uKind.value = S.kind; SKY.mesh.visible = SKY.on > 0.01; }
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
  if (S.playing && !TOUR.on) {
    S.t += dt * SPEED[S.time];
    if (S.t >= tMax()) { if (S.time === 'days') { S.t = tMax(); setPlay(false); } else S.t = 0; }
    $('scrub').value = String(Math.round(S.t));
    needs = true;
    if (Math.round(S.t) !== frame.lastDay) { frame.lastDay = Math.round(S.t); addr(); if (!pop.hidden && S.sel) { const b = S.list.find((x) => x.id === S.sel); if (b) fillPop(b); } }
  }
  const idle = now - lastInput > 3000 && pop.hidden && $('walk').hidden && $('welcome').hidden && !pointerDown && !S.follow && !flight && !reduced && !TOUR.on;
  controls.autoRotate = idle;
  stepFlight(now); stepFollow(dt); stepTour(dt);
  const skyWant = skyMode() ? 1 : 0;
  if (SKY.on !== skyWant) { SKY.on = reduced ? skyWant : clamp(SKY.on + Math.sign(skyWant - SKY.on) * dt / 0.8); needs = true; }
  if (S.ov === 'year' && !TOUR.on && OV.p < 1) { OV.p = Math.min(1, OV.p + dt / 3.2); needs = true; }
  if (S.time === 'loop' && D.loop) {
    const ts = D.loop.langs[0][6][Math.floor(S.t)] || '2026121700';
    const hr = +ts.slice(8, 10) + (S.t % 1);
    const doy = (Date.UTC(+ts.slice(0, 4), +ts.slice(4, 6) - 1, +ts.slice(6, 8)) - Date.UTC(+ts.slice(0, 4), 0, 0)) / 864e5;
    const decl = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365);
    globeMat.uniforms.uSun.value.copy(unit(decl, (12 - hr) * 15)); globeMat.uniforms.uNight.value = 1;
  } else globeMat.uniforms.uNight.value = 0;
  if (!(TOUR.on && !TOUR.paused) && (controls.update(dt) || idle)) needs = true;
  if (needs) { needs = false; render(); }
}

// ------------------------------------------------------------------ start ----
async function start() {
  resize();
  showLoading('Loading a year of page views (7.7 MB)…');
  let got = 0; const total = 7.8e6;
  const bump = (b) => { got += b; setBar(Math.min(0.98, got / total)); };
  const [meta, table, borders, season] = await Promise.all([getJSON('data/meta.json', bump), getJSON('data/topics-table.json', bump), getJSON('data/borders.json', bump), getJSON('data/season.json', bump)]);
  D.meta = meta; D.table = table.topics; D.table.forEach((t, i) => D.qi.set(t[0], i)); D.season = season;
  addBorders(borders.lines); buildSky();
  const tv = await getJSON('data/topics.json', bump);
  tv.maps = new Map(); tv.ref = refViews(tv); D.views.topics = tv;
  hideLoading();
  S.t = nDays() - 1;
  buildChips(); buildWalk(); buildExamples();
  camera.position.copy(unit(HOME.lat, HOME.lon).multiplyScalar(homeDist * 1.6)); camera.lookAt(0, 0, 0);
  S.ready = true; setupScrub(); buildTour();
  if (W < 560) $('opts').open = false;
  for (const id of ['play', 'scrub', 'views', 'share', 'reset', 'tourbtn']) $(id).disabled = false;
  viewsMenu($('views'), {
    getState,
    groups: [
      { label: 'Start here', views: [{ name: 'tour', title: 'Take the tour', line: 'A guided flight round the globe: seasons, readers on the move, the weekly swing, and the sky of the year' },
        ...WALK.map((w, i) => ({ name: w.name, title: `${i + 1}. ${w.title}` }))] },
      { label: 'Guided examples', views: ['sky', 'biggest-day', 'follow-biggest', 'many-languages', 'noosphere', 'tennis', 'centre'].map((n) => ({ name: n, title: EXAMPLES[n].title, line: EXAMPLES[n].line })) },
      { label: 'Readers on the move', views: Object.keys(EXAMPLES).filter((n) => n.startsWith('traveller-')).map((n) => ({ name: n, title: EXAMPLES[n].title, line: EXAMPLES[n].line })) },
      { label: 'Ways to watch', views: [{ name: 'whole', title: 'The whole globe', line: 'Today\'s balloons, all languages merged' }, ...['year', 'loop', 'words'].map((n) => ({ name: n, title: EXAMPLES[n].title, line: EXAMPLES[n].line }))] },
    ],
  });
  sharePanel($('share'), { piece: PIECE, title: 'Thought Balloons: what the world is reading about, day by day', getState, describe });
  linkButton($('poplink'), getState, PIECE);
  followAddress(SPEC, go);
  const st = readView(location.hash, SPEC);
  if (location.hash) await go(st); else { flyHome(reduced ? 0 : 2200); welcome(); }
  touch();
}
// The welcome card (V3): what a balloon is, in three lines, for a first visit.
function welcome() {
  let seen = false; try { seen = localStorage.getItem('tb-welcomed') === '3'; } catch (e) { /* storage off */ }
  if (seen) return;
  $('welcome').hidden = false; touch();
}
function closeWelcome() {
  if ($('welcome').hidden) return;
  $('welcome').hidden = true; touch();
  try { localStorage.setItem('tb-welcomed', '3'); } catch (e) { /* storage off */ }
}
$('welcometour').addEventListener('click', () => { closeWelcome(); location.hash = '#view=tour'; });
$('welcomewalk').addEventListener('click', () => { closeWelcome(); location.hash = '#view=walk-1'; });
$('welcomex').addEventListener('click', closeWelcome);
canvas.addEventListener('pointerdown', closeWelcome);
requestAnimationFrame(frame);
start().catch((e) => { $('loadmsg').textContent = 'Could not load the data. ' + e.message; $('loading').hidden = false; console.error(e); });
