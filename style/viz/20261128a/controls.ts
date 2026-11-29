// Viz controls · 20261128a
//
// Reference implementation of the gesture and key conventions in README.md,
// lifted from Riemann Proof Viz (riemann/app.js). One function wires a canvas
// to a set of callbacks; the page owns the camera and the drawing.
//
// Pages are plain ES modules (no build step), so either copy this file in as
// .js with the types removed, or compile it: `npx tsc --target es2020 controls.ts`.

export interface ViewCallbacks {
  /** One-finger drag / mouse drag. dx, dy in CSS pixels. */
  orbit?(dx: number, dy: number): void;
  /** Two-finger drag / shift-drag / right-drag. */
  pan(dx: number, dy: number): void;
  /** Zoom by factor k (>1 = closer), centered on (x, y) in CSS pixels. */
  zoomAt(k: number, x: number, y: number): void;
  /** Tap or click at (x, y); return true if something was hit. */
  tap(x: number, y: number, radius: number): boolean;
  /** Double-tap: fly to what's under (x, y); return false if nothing was there. */
  flyTo?(x: number, y: number): boolean;
  reset(): void;
  playPause?(): void;
  step?(dir: 1 | -1): void;
  closePopover?(): void;
  /** Called on any input, so the page can stop idle auto-rotate. */
  touched?(): void;
}

export const TAP_MOVE_PX = 8;      // less movement than this is a tap
export const TAP_MS = 500;         // and shorter than this
export const DOUBLE_TAP_MS = 320;  // two taps within this are a double-tap
export const PICK_RADIUS_PX = 18;  // generous, so fingers can hit thin lines
export const IDLE_ROTATE_AFTER_S = 3;
export const IDLE_ROTATE_RAD_PER_S = 0.1;

export const reducedMotion = (): boolean =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export function attachControls(canvas: HTMLCanvasElement, cb: ViewCallbacks): () => void {
  const pts = new Map<number, [number, number]>();
  let moved = 0, t0 = 0, lastTap = 0, button = 0, shift = false;
  let lastDist = 0, lastMid: [number, number] | null = null;

  const at = (e: PointerEvent | WheelEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const down = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, at(e));
    moved = 0; t0 = performance.now(); button = e.button; shift = e.shiftKey;
    lastDist = 0; lastMid = null;
    cb.touched?.();
  };

  const move = (e: PointerEvent) => {
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const cur = at(e), dx = cur[0] - prev[0], dy = cur[1] - prev[1];
    pts.set(e.pointerId, cur);
    moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) {
      if (button === 2 || shift || !cb.orbit) cb.pan(dx, dy);
      else cb.orbit(dx, dy);
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (lastDist) cb.zoomAt(d / lastDist, mid[0], mid[1]);
      if (lastMid) cb.pan(mid[0] - lastMid[0], mid[1] - lastMid[1]);
      lastDist = d; lastMid = mid;
    }
    cb.touched?.();
  };

  const up = (e: PointerEvent) => {
    const pt = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    lastDist = 0; lastMid = null;
    if (!pt || pts.size || moved >= TAP_MOVE_PX || performance.now() - t0 >= TAP_MS) return;
    const now = performance.now(), dbl = now - lastTap < DOUBLE_TAP_MS;
    lastTap = now;
    const hit = cb.tap(pt[0], pt[1], PICK_RADIUS_PX);
    if (dbl) {
      if (!(hit && cb.flyTo?.(pt[0], pt[1]))) { if (!hit) cb.reset(); }
    } else if (!hit) cb.closePopover?.();
  };

  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const [x, y] = at(e);
    cb.zoomAt(Math.exp(-e.deltaY * 0.0015), x, y);
    cb.touched?.();
  };

  const key = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)) return;
    if (e.key === ' ' && cb.playPause) { e.preventDefault(); cb.playPause(); }
    else if (e.key === 'Escape') cb.closePopover?.();
    else if (e.key === 'ArrowRight') cb.step?.(1);
    else if (e.key === 'ArrowLeft') cb.step?.(-1);
  };

  const noMenu = (e: Event) => e.preventDefault();

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', key);

  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('wheel', wheel);
    canvas.removeEventListener('contextmenu', noMenu);
    window.removeEventListener('keydown', key);
  };
}

/** Device pixel ratio, capped at 2 so big phones don't draw 9x the pixels. */
export const cappedDpr = (): number => Math.min(window.devicePixelRatio || 1, 2);
