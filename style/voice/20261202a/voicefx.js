// voicefx.js: voice styling for narration, in plain JavaScript.
// The same file runs in the Voice Lab page (browser) and in node for the
// videos, so a preset sounds the same in both places.
//
//   const an = analyze(samples, 24000);       // once per clip: pitch, pulses, phrase ends, LPC
//   const y  = render(an, params);             // every time a knob moves
//   const m  = measure(y, 24000);              // median pitch, fry share, tension band
//
// Pitch, depth (formant), pace, fry, gravel and growl are all done with
// TD-PSOLA: the voice is cut into one-pulse grains at each glottal pulse and
// laid back down at new spacings. That keeps the vocal tract (formants) of the
// original voice when the pitch moves, and lets fry and roughness be made the
// way a throat makes them: sparse, irregular pulses.

export const DEFAULTS = Object.freeze({
  pitch: 0,     // semitones, formants kept
  depth: 0,     // formant shift in semitones; negative sounds larger and darker
  pace: 1.0,    // speaking rate (1 = as synthesized)
  fry: 0,       // 0..1 creak on the last stretch of each phrase
  fryLen: 0.35, // seconds of creak at each phrase end
  gravel: 0,    // 0..1 cycle-to-cycle jitter and shimmer
  growl: 0,     // 0..1 period doubling (a subharmonic rasp)
  breath: 0,    // 0..1 breathy aspiration shaped by the voice's own resonances
  warmth: 0,    // dB, low shelf at 180 Hz
  tension: 0,   // dB, peak at 3 kHz (the band that reads as strain)
  air: 0,       // dB, high shelf at 8 kHz
  compress: 0,  // 0..1
  chorus: 0,    // 0..1
  echo: 0,      // 0..1 short metallic echo (19 ms and 41 ms taps)
  crush: 0,     // 0..1 bit-crush
  room: 0,      // 0..1 small room reverb
  seed: 7,
});

export const TARGET_LUFS = -16;

// ---------------------------------------------------------------- utilities

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gaussFrom(rand) {
  return function () {
    let u = 0, v = 0;
    while (u === 0) u = rand();
    v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

// Catmull-Rom read at a fractional index.
function readAt(x, p) {
  const i = Math.floor(p), f = p - i;
  if (i < 1 || i + 2 >= x.length) {
    if (i < 0 || i >= x.length) return 0;
    const a = x[i], b = i + 1 < x.length ? x[i + 1] : 0;
    return a + (b - a) * f;
  }
  const y0 = x[i - 1], y1 = x[i], y2 = x[i + 1], y3 = x[i + 2];
  return y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)));
}

// RBJ cookbook biquads. Returns {b0,b1,b2,a1,a2}.
export function biquad(type, f0, sr, q = 0.7071, gainDb = 0) {
  const A = Math.pow(10, gainDb / 40), w = 2 * Math.PI * Math.min(f0, sr * 0.49) / sr;
  const cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
    case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
    case 'peak': b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; break;
    case 'lowshelf': {
      const s = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) - (A - 1) * cw + s); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - s);
      a0 = (A + 1) + (A - 1) * cw + s; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - s; break;
    }
    case 'highshelf': {
      const s = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + (A - 1) * cw + s); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - s);
      a0 = (A + 1) - (A - 1) * cw + s; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - s; break;
    }
    default: throw new Error('biquad type ' + type);
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}
export function filt(x, c, out = new Float32Array(x.length)) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const { b0, b1, b2, a1, a2 } = c;
  for (let n = 0; n < x.length; n++) {
    const xn = x[n], yn = b0 * xn + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xn; y2 = y1; y1 = yn; out[n] = yn;
  }
  return out;
}

// In-place radix-2 complex FFT (re, im of length 2^k).
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
const nextPow2 = (n) => 1 << Math.ceil(Math.log2(Math.max(2, n)));

// ---------------------------------------------------------------- analysis

// YIN pitch track on a ~12 kHz copy. Returns per-frame f0 (0 = unvoiced) and rms.
function trackPitch(x, sr, hopS = 0.005) {
  const D = Math.max(1, Math.round(sr / 12000)), r = sr / D;
  let lp = x;
  if (D > 1) { const c = biquad('lp', 0.42 * r, sr); lp = filt(filt(x, c), c); }
  const n = Math.floor(lp.length / D), d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = lp[i * D];
  const W = Math.round(0.03 * r), tmin = Math.floor(r / 420), tmax = Math.ceil(r / 58);
  const hop = Math.max(1, Math.round(hopS * r));
  const frames = Math.max(1, Math.floor((n - W - tmax) / hop) + 1);
  const f0 = new Float32Array(frames), rms = new Float32Array(frames), conf = new Float32Array(frames);
  const df = new Float32Array(tmax + 2);
  for (let k = 0; k < frames; k++) {
    const s = k * hop;
    let e = 0;
    for (let j = 0; j < W; j++) e += d[s + j] * d[s + j];
    rms[k] = Math.sqrt(e / W);
    df[0] = 0;
    let run = 0;
    for (let tau = 1; tau <= tmax; tau++) {
      let acc = 0;
      for (let j = 0; j < W; j++) { const q = d[s + j] - d[s + j + tau]; acc += q * q; }
      run += acc;
      df[tau] = run > 0 ? acc * tau / run : 1;
    }
    let best = -1;
    for (let tau = tmin; tau < tmax; tau++) {
      if (df[tau] < 0.18 && df[tau] <= df[tau + 1]) { best = tau; break; }
    }
    if (best < 0) {
      let mv = 1e9;
      for (let tau = tmin; tau < tmax; tau++) if (df[tau] < mv) { mv = df[tau]; best = tau; }
      if (mv > 0.38) best = -1;
    }
    if (best > 0) {
      const a = df[best - 1], b = df[best], c = df[best + 1];
      const den = a - 2 * b + c, off = den > 1e-9 ? 0.5 * (a - c) / den : 0;
      f0[k] = r / (best + Math.max(-0.5, Math.min(0.5, off)));
      conf[k] = 1 - b;
    }
  }
  // energy gate, then a 5-frame median over voiced frames to kill octave slips
  let mx = 0;
  for (let k = 0; k < frames; k++) mx = Math.max(mx, rms[k]);
  for (let k = 0; k < frames; k++) if (rms[k] < 0.04 * mx) f0[k] = 0;
  const sm = new Float32Array(frames), buf = [];
  for (let k = 0; k < frames; k++) {
    if (!f0[k]) continue;
    buf.length = 0;
    for (let j = k - 2; j <= k + 2; j++) if (j >= 0 && j < frames && f0[j]) buf.push(f0[j]);
    buf.sort((a, b) => a - b);
    sm[k] = buf[buf.length >> 1];
  }
  // drop voiced islands shorter than 25 ms
  const minRun = Math.ceil(0.025 / hopS);
  for (let k = 0; k < frames;) {
    if (!sm[k]) { k++; continue; }
    let j = k; while (j < frames && sm[j]) j++;
    if (j - k < minRun) for (let q = k; q < j; q++) sm[q] = 0;
    k = j;
  }
  return { f0: sm, rms, hop: hopS * sr, frames, mx };
}

// Glottal pulse marks inside voiced runs: one per period, on the dominant
// peak of a low-passed copy, searched near the expected spacing.
function pulseMarks(x, sr, tr) {
  const xl = filt(filt(x, biquad('lp', 900, sr)), biquad('lp', 900, sr));
  const hop = tr.hop, F = tr.frames;
  const f0At = (n) => { const k = Math.min(F - 1, Math.max(0, Math.round(n / hop))); return tr.f0[k]; };
  // polarity from skew over voiced samples
  let s3 = 0;
  for (let k = 0; k < F; k++) if (tr.f0[k]) {
    const a = Math.round(k * hop), b = Math.min(x.length, Math.round((k + 1) * hop));
    for (let n = a; n < b; n++) s3 += xl[n] * xl[n] * xl[n];
  }
  const pol = s3 >= 0 ? 1 : -1;
  const marks = [], runOf = [];
  let run = 0;
  for (let k = 0; k < F;) {
    if (!tr.f0[k]) { k++; continue; }
    let j = k; while (j < F && tr.f0[j]) j++;
    const a = Math.round(k * hop), b = Math.min(x.length - 1, Math.round(j * hop));
    let P = sr / tr.f0[k];
    let m = a, best = -1e9;
    for (let n = a; n < Math.min(b, a + P); n++) if (pol * xl[n] > best) { best = pol * xl[n]; m = n; }
    while (m < b) {
      marks.push(m); runOf.push(run);
      const f = f0At(m) || tr.f0[Math.min(j - 1, Math.round(m / hop))];
      P = sr / f;
      const g = m + P, lo = Math.round(g - 0.22 * P), hi = Math.round(g + 0.22 * P);
      let nm = -1; best = -1e9;
      for (let n = Math.max(m + 1, lo); n <= Math.min(hi, x.length - 1); n++) {
        const v = pol * xl[n] - 0.15 * Math.abs(n - g) / P * Math.abs(xl[Math.round(g)] || 0);
        if (v > best) { best = v; nm = n; }
      }
      if (nm < 0) break;
      m = nm;
    }
    run++;
    k = j;
  }
  return { marks: Int32Array.from(marks), runOf: Int32Array.from(runOf), pol };
}

// LPC (autocorrelation + Levinson) per 10 ms frame, kept as reflection
// coefficients so the breath filter can be a stable lattice.
function lpcFrames(x, sr, order = 16) {
  const hop = Math.round(0.01 * sr), W = Math.round(0.025 * sr);
  const frames = Math.max(1, Math.floor((x.length - W) / hop) + 1);
  const K = new Float32Array(frames * order), G = new Float32Array(frames);
  const w = new Float32Array(W), seg = new Float32Array(W), R = new Float64Array(order + 1);
  for (let i = 0; i < W; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (W - 1));
  const a = new Float64Array(order + 1), tmp = new Float64Array(order + 1);
  for (let f = 0; f < frames; f++) {
    const s = f * hop;
    let prev = s > 0 ? x[s - 1] : 0;
    for (let i = 0; i < W; i++) { const v = x[s + i]; seg[i] = (v - 0.9 * prev) * w[i]; prev = v; }
    for (let l = 0; l <= order; l++) {
      let acc = 0;
      for (let i = l; i < W; i++) acc += seg[i] * seg[i - l];
      R[l] = acc;
    }
    R[0] *= 1.0001; R[0] += 1e-10;
    a.fill(0); a[0] = 1;
    let E = R[0];
    for (let i = 1; i <= order; i++) {
      let acc = R[i];
      for (let j = 1; j < i; j++) acc += a[j] * R[i - j];
      const k = -acc / E;
      tmp.set(a);
      for (let j = 1; j < i; j++) a[j] = tmp[j] + k * tmp[i - j];
      a[i] = k;
      K[f * order + i - 1] = k;
      E *= (1 - k * k);
    }
    G[f] = Math.sqrt(Math.max(E, 0) / W);
  }
  return { K, G, hop, order, frames };
}

export function analyze(input, sr) {
  const x = input instanceof Float32Array ? input : Float32Array.from(input);
  const tr = trackPitch(x, sr);
  const pm = pulseMarks(x, sr, tr);
  const lpc = lpcFrames(x, sr);
  // phrase ends: the end of a voiced run when the next voiced sound is at
  // least 200 ms away (consonant tails like the t in "import" don't count)
  const gap = Math.ceil(0.2 * sr / tr.hop), phraseEnds = [];
  for (let k = 0; k < tr.frames; k++) {
    if (!tr.f0[k] || (k + 1 < tr.frames && tr.f0[k + 1])) continue;
    let q = k + 1;
    while (q < tr.frames && q <= k + gap && !tr.f0[q]) q++;
    if (q > k + gap || q >= tr.frames) phraseEnds.push(Math.round((k + 1) * tr.hop));
  }
  // frame-rate envelope (for breath)
  const env = new Float32Array(tr.frames);
  for (let k = 0; k < tr.frames; k++) env[k] = tr.rms[k];
  return { x, sr, tr, marks: pm.marks, runOf: pm.runOf, lpc, phraseEnds, env, duration: x.length / sr };
}

// ---------------------------------------------------------------- synthesis

function nearestMark(an, t) {
  const m = an.marks;
  if (!m.length) return -1;
  let lo = 0, hi = m.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (m[mid] <= t) lo = mid; else hi = mid; }
  return Math.abs(m[lo] - t) <= Math.abs(m[hi] - t) ? lo : hi;
}

// Returns the voiced grain to use at analysis position t, or null.
function voicedGrain(an, t) {
  const tr = an.tr, k = Math.round(t / tr.hop);
  if (k < 0 || k >= tr.frames || !tr.f0[k]) return null;
  const i = nearestMark(an, t);
  if (i < 0) return null;
  const P0 = an.sr / tr.f0[k], m = an.marks[i];
  if (Math.abs(m - t) > 1.2 * P0) return null;
  const same = (j) => j >= 0 && j < an.marks.length && an.runOf[j] === an.runOf[i];
  const L = same(i - 1) ? m - an.marks[i - 1] : P0;
  const R = same(i + 1) ? an.marks[i + 1] - m : P0;
  return { i, m, run: an.runOf[i], L: Math.min(L, 1.6 * P0), R: Math.min(R, 1.6 * P0), P0 };
}

function smooth01(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }

function psola(an, p) {
  const sr = an.sr, x = an.x;
  const beta = Math.pow(2, p.pitch / 12), f = Math.pow(2, p.depth / 12), alpha = p.pace;
  const rand = mulberry32((p.seed | 0) + 1), gauss = gaussFrom(rand);
  const H = Math.round(0.004 * sr);
  const outLen = Math.ceil(x.length / alpha) + Math.round(0.05 * sr);
  const zone = Math.max(0.05, p.fryLen) * sr;
  const fryAt = (t) => {
    if (p.fry <= 0) return 0;
    let v = 0;
    for (const e of an.phraseEnds) {
      if (t > e + 0.03 * sr || t < e - zone) continue;
      v = Math.max(v, smooth01((t - (e - zone)) / (0.55 * zone)));
    }
    return v * p.fry;
  };
  // pass 1: synthesis marks
  const g = [];
  let tau = 0, parity = 0;
  let prevRun = -1;
  while (tau < outLen) {
    const t = tau * alpha;
    let vg = voicedGrain(an, t);
    if (vg && vg.run !== prevRun) {
      // entering a voiced run: start exactly on a pulse, so with every knob
      // at zero the output lines up with the input sample for sample
      let j = vg.i;
      while (j > 0 && an.runOf[j - 1] === vg.run && an.marks[j - 1] >= t) j--;
      while (j < an.marks.length && an.runOf[j] === vg.run && an.marks[j] < t) j++;
      if (j < an.marks.length && an.runOf[j] === vg.run) {
        tau = an.marks[j] / alpha;
        vg = voicedGrain(an, an.marks[j]) || vg;
      }
    }
    if (vg) {
      prevRun = vg.run;
      const P = vg.R;
      let S = P / beta;
      const r = fryAt(t);
      if (r > 0) {
        const Sfry = sr / (42 + 34 * rand());
        S = S + (Sfry - S) * r;
      }
      S *= 1 + (0.03 * p.gravel + 0.06 * r) * Math.max(-2.5, Math.min(2.5, gauss()));
      let amp = 1 + (0.2 * p.gravel + 0.25 * r) * Math.max(-2.5, Math.min(2.5, gauss()));
      if (p.growl > 0) {
        const alt = parity ? 1 : -1;
        S *= 1 + 0.09 * p.growl * alt;
        amp *= 1 + 0.45 * p.growl * alt;
      }
      amp *= 1 + 0.5 * r;
      parity ^= 1;
      g.push({ tau: Math.round(tau), c: vg.m, v: true, L: vg.L, R: vg.R, amp: Math.max(0.05, amp) });
      tau += Math.max(S, 0.3 * P);
    } else {
      prevRun = -1;
      const ti = Math.round(tau);
      g.push({ tau: ti, c: ti * alpha, v: false, amp: 1 });
      tau += H;
      parity = 0;
    }
  }
  // pass 2: overlap-add with windows that meet their neighbours
  const y = new Float32Array(outLen + 4 * H);
  const be = new Float32Array(y.length); // breath envelope (pulse-shaped)
  const tr = an.tr;
  for (let k = 0; k < g.length; k++) {
    const G = g[k];
    const left = k > 0 ? G.tau - g[k - 1].tau : H;
    const right = k + 1 < g.length ? g[k + 1].tau - G.tau : H;
    let wl = left, wr = right;
    if (G.v) { wl = Math.min(left, G.L / f); wr = Math.min(right, G.R / f); }
    wl = Math.max(1, Math.floor(wl)); wr = Math.max(1, Math.floor(wr));
    for (let u = -wl; u < wr; u++) {
      const n = G.tau + u;
      if (n < 0 || n >= y.length) continue;
      const w = u < 0 ? 0.5 + 0.5 * Math.cos(Math.PI * u / wl) : 0.5 + 0.5 * Math.cos(Math.PI * u / wr);
      y[n] += readAt(x, G.c + f * u) * w * G.amp;
    }
    // breath envelope, one burst per glottal cycle: aspiration is strongest
    // while the folds are open, i.e. in the later part of the cycle before the
    // next closure (the pulse marks sit at closures). A small floor keeps a
    // thread of air between bursts. Hermes (1991): noise pulsed with the voice
    // fuses into breathiness; steady noise is heard as a separate hiss.
    if (G.v) {
      const fr = Math.min(tr.frames - 1, Math.max(0, Math.round(G.c / tr.hop)));
      const e = an.env[fr], T = Math.min(right, Math.round(0.03 * sr));
      for (let u = 0; u < T; u++) {
        const n = G.tau + u;
        if (n < 0 || n >= be.length) continue;
        const d = (u / T - 0.62) / 0.3;
        const burst = Math.abs(d) < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0;
        be[n] = e * (0.18 + 0.82 * burst);
      }
    }
  }
  return { y, be, alpha };
}

// Breath (v2): white noise through the voice's own LPC resonances (lattice,
// per frame), pulsed once per glottal cycle (see psola), at the voice's own
// spectral colour. The voiced part gets the breathy source change in render().
const BREATH_GAIN = 0.9;
function breathNoise(an, be, alpha, amount, seed) {
  const { K, G, hop, order, frames } = an.lpc;
  const rand = mulberry32(seed * 7919 + 3), n = be.length;
  const out = new Float32Array(n), b = new Float64Array(order + 1), fv = new Float64Array(order + 1);
  for (let i = 0; i < n; i++) {
    if (be[i] <= 0) { out[i] = 0; continue; }
    const fr = Math.min(frames - 1, Math.floor(i * alpha / hop));
    const base = fr * order;
    let fcur = (rand() * 2 - 1) * G[fr] * 1.7;
    for (let j = order; j >= 1; j--) {
      const k = K[base + j - 1];
      fcur = fcur - k * b[j - 1];
      fv[j] = k * fcur + b[j - 1];
    }
    for (let j = order; j >= 1; j--) b[j] = fv[j];
    b[0] = fcur;
    out[i] = fcur;
  }
  // The lattice uses resonances fitted on a pre-emphasized (treble-boosted)
  // copy, so mostly undo that tilt here: the noise then has close to the
  // voice's own colour, a whispered copy of the vowel, not a bright hiss.
  // Above 600 Hz only: below that the harmonics mask it and it reads as rumble.
  const sr = an.sr;
  { let prev = 0; for (let i = 0; i < n; i++) { prev = out[i] + 0.75 * prev; out[i] = prev; } }
  filt(out, biquad('hp', 600, sr, 0.6), out);
  filt(out, biquad('lp', 10500, sr), out);
  // level: unit-rms noise times the voice's local rms and the burst shape
  let s2 = 0, c = 0;
  for (let i = 0; i < n; i++) if (be[i] > 0) { s2 += out[i] * out[i]; c++; }
  const gain = amount * BREATH_GAIN / (Math.sqrt(s2 / Math.max(1, c)) + 1e-9);
  for (let i = 0; i < n; i++) out[i] *= gain * be[i];
  return out;
}

function compressor(x, sr, amount) {
  if (amount <= 0) return x;
  const thr = Math.pow(10, (-14 - 10 * amount) / 20), ratio = 1 + 4 * amount;
  const at = Math.exp(-1 / (0.006 * sr)), rl = Math.exp(-1 / (0.12 * sr));
  let env = 0;
  const y = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++) {
    const a = Math.abs(x[n]);
    env = a > env ? at * env + (1 - at) * a : rl * env + (1 - rl) * a;
    let g = 1;
    if (env > thr) g = Math.pow(env / thr, 1 / ratio - 1);
    y[n] = x[n] * g;
  }
  return y;
}

function chorus(x, sr, amount) {
  if (amount <= 0) return x;
  const y = new Float32Array(x.length);
  const vs = [[0.021, 0.0011, 0.30, 0.42], [0.033, 0.0008, 0.40, 0.34]];
  for (let n = 0; n < x.length; n++) {
    let wet = 0;
    for (const [d, dep, sp, gn] of vs) {
      const del = (d + dep * Math.sin(2 * Math.PI * sp * n / sr)) * sr;
      wet += gn * readAt(x, n - del);
    }
    y[n] = x[n] * (1 - 0.25 * amount) + wet * amount;
  }
  return y;
}

function echo(x, sr, amount) {
  if (amount <= 0) return x;
  const taps = [[0.019, 0.32], [0.041, 0.16], [0.071, 0.07]];
  const y = Float32Array.from(x);
  for (const [d, gn] of taps) {
    const D = Math.round(d * sr), gg = gn * amount;
    for (let n = D; n < x.length; n++) y[n] += gg * x[n - D];
  }
  return y;
}

function crusher(x, amount) {
  if (amount <= 0) return x;
  const bits = 12 - 6 * amount, q = Math.pow(2, bits - 1), mix = 0.3 * amount;
  const mu = 255, lmu = Math.log1p(mu);
  const y = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++) {
    const v = Math.max(-1, Math.min(1, x[n]));
    const c = Math.sign(v) * Math.log1p(mu * Math.abs(v)) / lmu;
    const cq = Math.round(c * q) / q;
    const e = Math.sign(cq) * (Math.pow(1 + mu, Math.abs(cq)) - 1) / mu;
    y[n] = x[n] * (1 - mix) + e * mix;
  }
  return y;
}

function room(x, sr, amount) {
  if (amount <= 0) return x;
  const s = sr / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => Math.round(d * s * 0.7));
  const aps = [556, 441, 341].map((d) => Math.round(d * s));
  const fb = 0.74, damp = 0.35, n = x.length + Math.round(0.4 * sr);
  const wet = new Float32Array(n);
  for (const D of combs) {
    const buf = new Float32Array(D); let i = 0, lp = 0;
    for (let t = 0; t < n; t++) {
      const o = buf[i];
      lp = o * (1 - damp) + lp * damp;
      buf[i] = (t < x.length ? x[t] : 0) * 0.15 + lp * fb;
      i = (i + 1) % D;
      wet[t] += o;
    }
  }
  for (const D of aps) {
    const buf = new Float32Array(D); let i = 0;
    for (let t = 0; t < n; t++) {
      const bo = buf[i], v = wet[t];
      wet[t] = -v + bo; buf[i] = v + bo * 0.5; i = (i + 1) % D;
    }
  }
  const y = new Float32Array(n), mix = 0.55 * amount;
  for (let t = 0; t < n; t++) y[t] = (t < x.length ? x[t] : 0) + mix * wet[t];
  return y;
}

// BS.1770 integrated loudness (K-weighting via RBJ approximations).
export function loudness(x, sr) {
  const a = filt(filt(x, biquad('highshelf', 1681.97, sr, 0.7072, 4.0)), biquad('hp', 38.13, sr, 0.5003));
  const B = Math.round(0.4 * sr), st = Math.round(0.1 * sr), blocks = [];
  for (let s = 0; s + B <= a.length; s += st) {
    let e = 0;
    for (let i = s; i < s + B; i++) e += a[i] * a[i];
    blocks.push(e / B);
  }
  if (!blocks.length) return -70;
  const lk = (z) => -0.691 + 10 * Math.log10(z + 1e-12);
  let g = blocks.filter((z) => lk(z) > -70);
  if (!g.length) return -70;
  const rel = lk(g.reduce((s, z) => s + z, 0) / g.length) - 10;
  g = g.filter((z) => lk(z) > rel);
  return lk(g.reduce((s, z) => s + z, 0) / g.length);
}

function limit(x, sr, ceil = 0.89) {
  const look = Math.round(0.002 * sr), rl = Math.exp(-1 / (0.06 * sr));
  const y = new Float32Array(x.length);
  let g = 1;
  for (let n = 0; n < x.length; n++) {
    let pk = 0;
    for (let j = n; j < Math.min(x.length, n + look); j++) pk = Math.max(pk, Math.abs(x[j]));
    const want = pk > ceil ? ceil / pk : 1;
    g = want < g ? want : rl * g + (1 - rl) * want;
    y[n] = x[n] * g;
  }
  return y;
}

// Full chain. `p` may be partial; missing keys take DEFAULTS.
export function render(an, params = {}, opts = {}) {
  const p = Object.assign({}, DEFAULTS, params);
  const sr = an.sr;
  const { y: v, be, alpha } = psola(an, p);
  let y = v;
  if (p.breath > 0) {
    // Breathy phonation changes the source as well as adding air: the folds
    // never close fully, so each pulse is softer. The fundamental grows
    // against the 2nd harmonic (H1-H2 rises) and the upper harmonics fade,
    // leaving room for the noise (Klatt & Klatt 1990). Voiced parts only.
    const b = p.breath, beta = Math.pow(2, p.pitch / 12);
    const vf = Array.from(an.tr.f0).filter((q) => q > 0).sort((q, r) => q - r);
    const f0 = (vf.length ? vf[vf.length >> 1] : 200) * beta;
    let t = filt(y, biquad('lowshelf', 1.3 * f0, sr, 0.7, 3 * b));
    t = filt(t, biquad('peak', 2 * f0, sr, 0.9, -4 * b));
    t = filt(t, biquad('highshelf', 1600, sr, 0.5, -7 * b));
    const mask = new Float32Array(y.length), a = Math.exp(-1 / (0.008 * sr));
    let m = 0;
    for (let i = 0; i < y.length; i++) { m = a * m + (1 - a) * (be[i] > 0 ? 1 : 0); mask[i] = m; }
    for (let i = y.length - 1, m2 = 0; i >= 0; i--) { m2 = a * m2 + (1 - a) * mask[i]; mask[i] = Math.min(1, 2 * m2); }
    for (let i = 0; i < y.length; i++) y[i] = mask[i] * t[i] + (1 - mask[i]) * y[i];
    const nz = breathNoise(an, be, alpha, b, p.seed | 0);
    for (let i = 0; i < y.length; i++) y[i] += nz[i];
  }
  y = filt(y, biquad('hp', 65, sr, 0.7));
  if (p.warmth) y = filt(y, biquad('lowshelf', 180, sr, 0.8, p.warmth));
  if (p.tension) y = filt(y, biquad('peak', 3000, sr, 1.1, p.tension));
  if (p.air) y = filt(y, biquad('highshelf', 8000, sr, 0.7, p.air));
  // pre-level so the compressor threshold means the same thing for every voice
  let pk = 0; for (let i = 0; i < y.length; i++) pk = Math.max(pk, Math.abs(y[i]));
  if (pk > 0) { const s = 0.7 / pk; for (let i = 0; i < y.length; i++) y[i] *= s; }
  y = compressor(y, sr, p.compress);
  y = chorus(y, sr, p.chorus);
  y = echo(y, sr, p.echo);
  y = crusher(y, p.crush);
  y = room(y, sr, p.room);
  if (opts.normalize !== false) {
    const L = loudness(y, sr), gdb = (opts.lufs ?? TARGET_LUFS) - L, gg = Math.pow(10, gdb / 20);
    for (let i = 0; i < y.length; i++) y[i] *= gg;
    y = limit(y, sr);
  }
  return y;
}

// The analysis that round 2 used (voices2.py measure()), ported: median
// modal pitch, share of voiced frames below 95 Hz, and the 2-4 kHz vs
// 0.2-1 kHz "tension" band ratio. Expects audio near -16 LUFS.
export function measure(y, sr) {
  const w = Math.round(0.04 * sr), hop = Math.round(0.01 * sr), N = nextPow2(2 * w);
  const lo = Math.floor(sr / 400), hi = Math.floor(sr / 40);
  const re = new Float64Array(N), im = new Float64Array(N);
  const f0s = [], track = [];
  let fry = 0;
  for (let i = 0; i + w < y.length; i += hop) {
    let mean = 0, e = 0;
    for (let j = 0; j < w; j++) { mean += y[i + j]; e += y[i + j] * y[i + j]; }
    if (Math.sqrt(e / w) < 0.02) { track.push(0); continue; }
    mean /= w;
    re.fill(0); im.fill(0);
    for (let j = 0; j < w; j++) re[j] = y[i + j] - mean;
    fft(re, im);
    for (let j = 0; j < N; j++) { re[j] = re[j] * re[j] + im[j] * im[j]; im[j] = 0; }
    fft(re, im); // real part ∝ autocorrelation (conjugate-symmetric input)
    const ac0 = re[0];
    let jb = lo, mv = -Infinity;
    for (let j = lo; j < hi; j++) if (re[j] > mv) { mv = re[j]; jb = j; }
    const r = mv / (ac0 || 1);
    if (r > 0.3) {
      const f0 = sr / jb; f0s.push(f0); track.push(f0);
      if (f0 < 95) fry++;
    } else track.push(0);
  }
  const modal = f0s.filter((v) => v >= 95).sort((a, b) => a - b);
  const median = modal.length ? modal[modal.length >> 1] : 0;
  const L = nextPow2(y.length), R2 = new Float64Array(L), I2 = new Float64Array(L);
  R2.set(y);
  fft(R2, I2);
  let b1 = 0, b2 = 0;
  for (let k = 1; k < L / 2; k++) {
    const fr = k * sr / L, pw = R2[k] * R2[k] + I2[k] * I2[k];
    if (fr >= 2000 && fr < 4000) b1 += pw; else if (fr >= 200 && fr < 1000) b2 += pw;
  }
  return {
    f0: Math.round(median),
    fryPct: f0s.length ? Math.round(1000 * fry / f0s.length) / 10 : 0,
    tensionDb: Math.round(100 * 10 * Math.log10((b1 + 1e-12) / (b2 + 1e-12))) / 100,
    seconds: Math.round(10 * y.length / sr) / 10,
    track, hop: hop / sr,
  };
}

// The raw clip at the same loudness as a render, for A/B against "dry".
export function normalizeDry(x, sr) {
  const y = Float32Array.from(x), L = loudness(y, sr), g = Math.pow(10, (TARGET_LUFS - L) / 20);
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return limit(y, sr);
}
