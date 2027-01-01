// Flying through the tree, one-handed (at Joel's request, Dec 31). Tap Fly, then hold the pad: turning the phone looks
// around, sliding the thumb up or down moves, letting go stops. Holding is the clutch, so nothing needs calibrating and the
// view is still while you read. Without motion (refused, switched off, a laptop, or Reduce Motion) sliding sideways turns.
// Keys: arrows or W A S D, Escape to leave.
import { clamp, lerp } from '../jellyfish/viz.js?v=20270101a';

const $ = id => document.getElementById(id), RAD = Math.PI / 180;
const FOV = 62;        // degrees, top to bottom: a wide view, so you feel the tree around you
const GAIN = 1.5, TURN = 1.3, REACH = 64, DEAD = 7;      // turn of the view per turn of the phone; radians a second; px of slide for full speed; px that count as still

// The phone's attitude as a rotation matrix (rows), from the W3C's Z-X'-Y'' angles.
function attitude(e) {
  const a = e.alpha * RAD, b = e.beta * RAD, g = e.gamma * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  return [[ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg], [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg], [-cb * sg, sb, cb * cg]];
}
// How far the phone has turned since attitude A: [right, up] in radians, seen from the screen as it was held at A.
export function turned(A, B, angle = 0) {
  const d = [0, 1, 2].map(j => -(A[0][j] * B[0][2] + A[1][j] * B[1][2] + A[2][j] * B[2][2]));
  const c = Math.cos(angle * RAD), s = Math.sin(angle * RAD), x = d[0] * c + d[1] * s, y = d[1] * c - d[0] * s;
  return [Math.atan2(x, -d[2]), Math.atan2(y, Math.hypot(x, d[2]))];
}

export function flight({ view, manual, nearest, ahead, basis, seen, home, room, pitchMax = 1.35 }) {
  const F = { on: false, motion: false, held: false, speed: 0 }, keys = new Set(), pad = $('pad'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let now = null, from = null, last = [0, 0], start = null, slide = [0, 0], coast = 0, wait = 0, facing = null, checked = 0, used = 0;
  const tan = f => Math.tan(f * RAD / 2);

  const eye = () => { const c = view.cam, cp = Math.cos(view.pitch); return [c.tx + c.dist * cp * Math.sin(view.yaw), c.ty + c.dist * Math.sin(view.pitch), c.tz + c.dist * cp * Math.cos(view.yaw)]; };
  const aim = () => { const cp = Math.cos(view.pitch); return [-cp * Math.sin(view.yaw), -Math.sin(view.pitch), -cp * Math.cos(view.yaw)]; };
  const put = (e, dist) => { const f = aim(); view.cam = { tx: e[0] + f[0] * dist, ty: e[1] + f[1] * dist, tz: e[2] + f[2] * dist, dist }; view.dirty = true; };
  // Look right and up (radians) from where you are: the eye stays, the view turns.
  F.look = (right, up) => { manual(); const e = eye(), d = view.cam.dist; view.yaw -= right; view.pitch = clamp(view.pitch - up, -pitchMax, pitchMax); put(e, d); };

  const read = e => { if (e.beta === null || e.gamma === null) return; now = attitude({ alpha: e.alpha || 0, beta: e.beta, gamma: e.gamma }); if (!F.motion && wait) { clearTimeout(wait); wait = 0; setMotion(true); } };
  function setMotion(on, why) {
    F.motion = on; from = null; $('motion').setAttribute('aria-pressed', String(on)); $('motion').textContent = on ? 'Motion on' : 'Motion off';
    $('flyhint').classList.remove('known'); used = 0;
    $('flyhint').textContent = on ? 'Hold the pad. Turn your phone to look around, slide your thumb up to fly.' : why || (matchMedia('(pointer: fine)').matches ? 'Drag to look around. Fly with the arrow keys, or hold the pad and slide.' : 'Hold the pad. Slide up to fly, sideways to turn.');
    if (!on) removeEventListener('deviceorientation', read);
  }
  // Must run inside a tap: an iPhone only shows its question then.
  async function askMotion() {
    if (!window.DeviceOrientationEvent) return setMotion(false);
    try {
      if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return setMotion(false, 'Motion is off, so slide sideways to turn. To allow it, quit your browser first, then come back.');
    } catch { return setMotion(false); }
    now = null; addEventListener('deviceorientation', read); wait = setTimeout(() => { wait = 0; setMotion(false); }, 700);   // no readings: no sensor here
  }
  // Widen or narrow the view and move in or out by as much, so what you were looking at stays the same size.
  const lens = (fov, closer = 1) => { const c = view.cam, dist = c.dist * tan(view.fov) / tan(fov) * closer; view.fly = { from: { ...c, fov: view.fov }, to: { ...c, dist, fov }, t: 0, dur: still.matches ? 0.01 : 0.9 }; };
  F.enter = () => { manual(); lens(FOV, 0.6); F.on = true; facing = null; document.body.classList.add('flying'); setMotion(false); if (!still.matches) askMotion(); pad.focus({ preventScroll: true }); view.dirty = true; };
  F.exit = () => {
    if (!F.on) return; release(); keys.clear(); clearTimeout(wait); wait = 0; setMotion(false); F.on = false; document.body.classList.remove('flying');
    $('lost').hidden = true; facing = null; coast = 0;
    if (!seen()) { view.fov = 30; view.auto = true; view.fly = null; view.dirty = true; return; }       // lost: back to the whole tree
    put(eye(), clamp(ahead(eye(), aim()), 4, 200)); lens(30);       // orbit what is in front of you
  };
  // Nothing in the picture: an arrow at its edge shows where the tree is, and a tap turns you to it.
  function lost(t) {
    if (t - checked < 120) return; checked = t; const b = $('lost'); b.hidden = seen(); if (b.hidden) return;
    const e = eye(), h = home(), { right, up, fwd } = basis(), d = [h[0] - e[0], clamp(e[1], 2 * h[1], 0) - e[1], h[2] - e[2]], dot = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], a = Math.atan2(-dot(up), dot(right) || 1e-6);
    b.style.left = `${innerWidth / 2 + Math.cos(a) * (innerWidth / 2 - 62)}px`; b.style.top = `${innerHeight * 0.45 + Math.sin(a) * innerHeight * 0.24}px`; b.firstElementChild.style.transform = `rotate(${a}rad)`;
  }
  function face() { const e = eye(), h = home(), d = [h[0] - e[0], clamp(e[1], 2 * h[1], 0) - e[1], h[2] - e[2]]; facing = [Math.atan2(-d[0], -d[2]), clamp(Math.atan2(-d[1], Math.hypot(d[0], d[2])), -pitchMax, pitchMax)]; }
  $('lost').addEventListener('click', face);
  function release() { F.held = false; from = null; start = null; slide = [0, 0]; pad.classList.remove('held'); pad.style.removeProperty('--y'); pad.style.removeProperty('--x'); }

  // Each frame: the turn of the phone since the last one, then the move.
  F.step = dt => {
    if (!F.on) return; lost(performance.now());
    if (view.fly && (view.fly.to.fov || !F.held && !keys.size)) return;
    if (facing) { const y = Math.atan2(Math.sin(facing[0] - view.yaw), Math.cos(facing[0] - view.yaw)), p = facing[1] - view.pitch, k = still.matches ? 1 : 1 - Math.exp(-dt * 5); F.look(-y * k, -p * k); if (Math.abs(y) + Math.abs(p) < 0.01) facing = null; }
    const k = n => keys.has(n) ? 1 : 0, side = k('right') - k('left'), push = k('up') - k('down');
    if (F.held && F.motion && now) {
      if (!from) { from = now; last = [0, 0]; }
      const t = turned(from, now, screen.orientation ? screen.orientation.angle : 0), d = [t[0] - last[0], t[1] - last[1]]; last = t;
      if (Math.abs(d[0]) < 0.6 && Math.abs(d[1]) < 0.6 && (Math.abs(d[0]) > 1e-4 || Math.abs(d[1]) > 1e-4)) F.look(GAIN * d[0], GAIN * d[1]);
    }
    const ease = v => Math.sign(v) * clamp((Math.abs(v) - DEAD) / REACH) ** 1.4;
    if (F.held || keys.size) { used += dt; if (used > 4) $('flyhint').classList.add('known'); }
    const turn = side + (F.held && !F.motion ? ease(slide[0]) : 0); if (turn) F.look(turn * TURN * dt, 0);
    const want = clamp(push + (F.held ? ease(-slide[1]) : 0), -1, 1);
    coast = still.matches ? want : lerp(coast, want, 1 - Math.exp(-dt * 9)); if (Math.abs(coast) < 0.004) coast = 0;
    if (coast) {                                                    // slower near a ball, faster in the open
      const e = eye(), f = aim(), v = coast * clamp(nearest(e), 1.2, 60) * 0.9 * dt; const R = room(), x = e[0] + f[0] * v, z = e[2] + f[2] * v, far = Math.hypot(x, z), s = far > R.r ? Math.max(R.r, Math.min(far, Math.hypot(e[0], e[2]))) / far : 1;      // a soft edge: you can't fly off
      put([x * s, clamp(e[1] + f[1] * v, Math.min(e[1], R.bottom), Math.max(e[1], R.top)), z * s], view.cam.dist);
    }
    if (coast || turn || F.held) { const e = eye(), want2 = clamp(ahead(e, aim()), 4, 200); if (Math.abs(want2 - view.cam.dist) > 0.05) put(e, lerp(view.cam.dist, want2, 1 - Math.exp(-dt * 3))); }
  };

  pad.addEventListener('pointerdown', e => { if (!F.on) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); F.held = true; from = null; facing = null; start = [e.clientX, e.clientY]; slide = [0, 0]; if (view.fly && !view.fly.to.fov) view.fly = null; pad.classList.add('held'); });
  pad.addEventListener('pointermove', e => { if (!start) return; slide = [e.clientX - start[0], e.clientY - start[1]]; const c = v => `${clamp(v, -26, 26).toFixed(0)}px`; pad.style.setProperty('--y', c(slide[1])); pad.style.setProperty('--x', F.motion ? '0px' : c(slide[0])); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, release);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  pad.addEventListener('click', () => { if (!F.on) F.enter(); });
  $('land').addEventListener('click', F.exit);
  $('motion').addEventListener('click', () => F.motion ? setMotion(false) : askMotion());
  $('swap').addEventListener('click', () => { document.body.classList.toggle('lefty'); });
  const KEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  addEventListener('keydown', e => { if (!F.on || e.metaKey || e.ctrlKey || e.altKey || e.target.closest && e.target.closest('.pop')) return; const n = KEY[e.key] || KEY[e.key.toLowerCase()]; if (n) { e.preventDefault(); keys.add(n); if (view.fly && !view.fly.to.fov) view.fly = null; } });
  addEventListener('keyup', e => { const n = KEY[e.key] || KEY[e.key.toLowerCase()]; if (n) keys.delete(n); });
  addEventListener('blur', () => { keys.clear(); release(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); release(); } });
  return F;
}
