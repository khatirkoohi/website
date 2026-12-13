// One persistent particle field, ported from design/motion/morph.js. Each page names a slot ([data-slot=shape]);
// after each navigation every particle flies from where it is now to its index-matched target in the new slot.
// Targets are stored relative to the slot and offset by its screen position every frame, so the dots scroll with the page.
import { N, shape, colors, type ShapeName } from "./dots";

type Particle = {
  x: number; y: number; // current position (viewport px)
  sx: number; sy: number; sa: number; // flight start
  tx: number; ty: number; ta: number; // target, relative to the slot
  a: number; acc: boolean;
  d: number; // start delay (s)
  w: number; // sideways swing (px)
  ph: number; // idle drift phase
};

const DUR = 1.1; // seconds per dot
const SPREAD = 0.45; // max delay by target x (s)
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function startMorph(cv: HTMLCanvasElement) {
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const P: Particle[] = [];
  let first = true,
    slot: HTMLElement | null = null,
    t0 = 0,
    dpr = 1,
    raf = 0,
    col = colors(document.documentElement);

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    if (slot) retarget(false);
    kick();
  }

  // morph: true = animate from the current positions; false = only refit the shape (resize)
  function retarget(morph: boolean) {
    if (!slot) return;
    const r = slot.getBoundingClientRect();
    const T = shape(slot.dataset.slot as ShapeName, r.width, r.height);
    for (let i = 0; i < N; i++) {
      const p = P[i],
        g = T[i];
      if (morph) {
        p.sx = p.x;
        p.sy = p.y;
        p.sa = p.a;
        p.d = (g.x / r.width) * SPREAD + Math.random() * 0.12;
      }
      p.tx = g.x;
      p.ty = g.y;
      p.ta = g.a;
      p.acc = g.acc;
    }
    if (morph) t0 = performance.now() / 1000;
  }

  function show() {
    slot = document.querySelector<HTMLElement>("[data-slot]");
    if (!slot) {
      ctx!.clearRect(0, 0, cv.width, cv.height);
      return;
    }
    if (first) {
      // first load: the dots start as one thin line through the figure's box, then open into the figure
      const r = slot.getBoundingClientRect();
      P.forEach((p, i) => {
        p.x = r.left + (i / N) * r.width;
        p.y = r.top + r.height / 2 + (Math.random() - 0.5) * 4;
      });
      first = false;
    }
    retarget(!reduce.matches);
    if (reduce.matches) t0 = -99;
    kick();
  }

  function frame() {
    raf = 0;
    if (!slot) return;
    const now = performance.now() / 1000,
      r = slot.getBoundingClientRect(),
      size = r.width < 420 ? 2 : 2.4;
    let busy = false;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, innerWidth, innerHeight);
    const visible = r.bottom > -40 && r.top < innerHeight + 40;
    for (let i = 0; i < N; i++) {
      const p = P[i];
      let k = (now - t0 - p.d) / DUR;
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      if (k < 1) busy = true;
      const e = ease(k),
        bx = r.left + p.tx,
        by = r.top + p.ty;
      // a small sideways swing mid-flight, so paths curve instead of crossing in straight lines
      const sw = Math.sin(k * Math.PI) * p.w;
      p.x = p.sx + (bx - p.sx) * e + sw;
      p.y = p.sy + (by - p.sy) * e - sw * 0.6;
      p.a = p.sa + (p.ta - p.sa) * e;
      if (!visible && k === 1) continue;
      // idle: each dot drifts by under a pixel once it has landed
      const jx = reduce.matches ? 0 : Math.sin(now * 0.9 + p.ph) * 0.5 * e;
      const acc = p.acc && k > 0.6;
      ctx!.globalAlpha = acc ? 1 : p.a;
      ctx!.fillStyle = acc ? col.accent : col.ink;
      const s = acc ? size * 2 : size;
      ctx!.fillRect(p.x + jx - s / 2, p.y - s / 2, s, s);
    }
    ctx!.globalAlpha = 1;
    // keep running while morphing or while the figure is on screen (idle drift); stop otherwise
    if (!document.hidden && (busy || (visible && !reduce.matches))) kick();
  }

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  for (let i = 0; i < N; i++) {
    const x = (i / N) * innerWidth,
      y = innerHeight * 0.5 + (Math.random() - 0.5) * 6;
    P.push({ x, y, sx: x, sy: y, a: 0, sa: 0, ta: 0, tx: 0, ty: 0, d: 0, acc: false, w: (Math.random() - 0.5) * 60, ph: Math.random() * 6.3 });
  }

  document.addEventListener("astro:after-swap", show);
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  document.addEventListener("visibilitychange", kick);
  dark.addEventListener("change", () => {
    col = colors(document.documentElement);
    kick();
  });
  resize();
  show();
}
