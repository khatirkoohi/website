// Dot figures, ported from design/motion/dots.js. Every shape returns exactly N points inside a w x h box,
// so any shape can morph into any other (same particle count, index-matched).
export const N = 1800;

export type Point = { x: number; y: number; a: number; acc: boolean };
export type ShapeName = "settle" | "fault" | "lines" | "rule" | "ring";
type Rng = () => number;

function rng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function gauss(r: Rng): number {
  let u = 0,
    v = 0;
  while (!u) u = r();
  while (!v) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Home: scattered events on the left funnel through a gate and leave as an ordered grid of settled records.
function settle(w: number, h: number, r: Rng): Point[] {
  const pts: Point[] = [],
    gx = w * 0.47,
    cy = h * 0.5;
  const nGrid = 840,
    nQueue = 36,
    nScatter = N - nGrid - nQueue;
  for (let i = 0; i < nScatter; i++) {
    const u = Math.pow(r(), 0.75),
      x = gx - u * (gx - w * 0.02);
    const spread = h * 0.4 * (0.08 + u);
    const y = cy + gauss(r) * spread * 0.45;
    pts.push({ x, y, a: 0.35 + 0.6 * (1 - u), acc: false });
  }
  for (let i = 0; i < nQueue; i++) {
    const x = gx + (i / nQueue) * w * 0.07;
    pts.push({ x, y: cy + gauss(r) * 1.2, a: 0.9, acc: i % 12 === 5 });
  }
  const cols = 28,
    rows = 30,
    x0 = w * 0.58,
    x1 = w * 0.98,
    y0 = cy - h * 0.34,
    y1 = cy + h * 0.34;
  for (let i = 0; i < nGrid; i++) {
    const c = i % cols,
      rr = Math.floor(i / cols);
    pts.push({ x: x0 + (c / (cols - 1)) * (x1 - x0), y: y0 + (rr / (rows - 1)) * (y1 - y0), a: 0.85, acc: false });
  }
  return pts;
}

// Work: a grid of records with faults injected: a few displaced events and one killed worker column.
function fault(w: number, h: number, r: Rng): Point[] {
  const pts: Point[] = [],
    m = 0.04;
  const cols = Math.round(Math.sqrt((N * w) / h)),
    rows = Math.ceil(N / cols);
  const killed = Math.floor(cols * 0.62);
  for (let i = 0; i < N; i++) {
    const c = i % cols,
      rr = Math.floor(i / cols);
    let x = w * m + (c / (cols - 1)) * w * (1 - 2 * m),
      y = h * m + (rr / (rows - 1)) * h * (1 - 2 * m),
      a = 0.8,
      acc = false;
    if (c === killed) {
      y += h * 0.06 + r() * h * 0.04;
      a = 0.18;
    } else if (r() < 0.012) {
      x += gauss(r) * 14;
      y += gauss(r) * 14;
      acc = true;
      a = 1;
    }
    pts.push({ x, y, a, acc });
  }
  return pts;
}

// Writing: dots set as lines of a paragraph, with word gaps and a short last line.
function lines(w: number, h: number, r: Rng): Point[] {
  const L = 11,
    step = 5.2,
    lens: number[] = [];
  for (let l = 0; l < L; l++) lens.push(l === L - 1 ? 0.38 : 0.74 + r() * 0.26);
  const slots: { x: number; y: number; first: boolean }[] = [];
  for (let l = 0; l < L; l++) {
    const y = h * 0.08 + (l / (L - 1)) * h * 0.84,
      cells = Math.floor((lens[l] * w * 0.96) / step);
    let next = 3 + Math.floor(r() * 8);
    for (let c = 0; c < cells; c++) {
      if (c === next) {
        next = c + 4 + Math.floor(r() * 9);
        continue;
      }
      slots.push({ x: w * 0.02 + c * step, y, first: l === 0 && c < 14 });
    }
  }
  const pts: Point[] = [];
  for (let i = 0; i < N; i++) {
    const s = slots[Math.floor((i * slots.length) / N)],
      dup = i > 0 && slots[Math.floor(((i - 1) * slots.length) / N)] === s;
    pts.push({ x: s.x, y: s.y + (dup ? 5 : 0), a: dup ? 0.35 : 0.85, acc: s.first && !dup });
  }
  return pts;
}

// CV: the dots become a dotted rule across the page, with four markers.
function rule(w: number, h: number, r: Rng): Point[] {
  const pts: Point[] = [],
    marks = [0.08, 0.36, 0.62, 0.86];
  for (let i = 0; i < N; i++) {
    const t = i / N,
      x = w * t;
    const near = marks.some((m) => Math.abs(t - m) < 0.006);
    const y = h / 2 + gauss(r) * (near ? h * 0.22 : h * 0.06);
    pts.push({ x, y, a: near ? 1 : 0.35 + r() * 0.5, acc: near });
  }
  return pts;
}

// Contact: an open ring seen at an angle.
function ring(w: number, h: number, r: Rng): Point[] {
  const pts: Point[] = [],
    cx = w / 2,
    cy = h / 2,
    R = Math.min(w, h * 1.6) * 0.36,
    tube = R * 0.16,
    tilt = 1.1;
  for (let i = 0; i < N; i++) {
    const th = r() * Math.PI * 2,
      ph = r() * Math.PI * 2;
    const X = (R + tube * Math.cos(ph)) * Math.cos(th),
      Y = (R + tube * Math.cos(ph)) * Math.sin(th),
      Z = tube * Math.sin(ph);
    const y2 = Y * Math.cos(tilt) - Z * Math.sin(tilt),
      z2 = Y * Math.sin(tilt) + Z * Math.cos(tilt);
    pts.push({ x: cx + X, y: cy + y2, a: 0.25 + 0.65 * (0.5 + z2 / (2 * (R + tube))), acc: false });
  }
  for (const p of pts.slice(0, 14)) {
    p.acc = true;
    p.a = 1;
  }
  return pts;
}

const SHAPES: Record<ShapeName, (w: number, h: number, r: Rng) => Point[]> = { settle, fault, lines, rule, ring };

export function shape(name: ShapeName, w: number, h: number, seed = 7): Point[] {
  return SHAPES[name](w, h, rng(seed));
}

export function colors(el: Element): { ink: string; accent: string } {
  const cs = getComputedStyle(el);
  return { ink: cs.getPropertyValue("--ink").trim(), accent: cs.getPropertyValue("--accent").trim() };
}
