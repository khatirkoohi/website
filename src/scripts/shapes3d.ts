// Living 3D shapes for the dot field, ported from design/motion/field3d.js.
// Each shape is a function of (particle index, time, slot width, slot height) that writes one 3D point
// into the shared scratch `o`: centred on the slot, in px, +z away from the viewer.
// No imports and only erasable TypeScript, so scripts/ can load this file directly in Node.

export type ShapeName = "settle" | "fault" | "lines" | "rule" | "ring";
export type ShapeFn = (i: number, t: number, w: number, h: number) => void;
export type Point3 = { x: number; y: number; z: number; a: number; acc: number };

export const F = 900; // perspective focal length in px
const TAU = Math.PI * 2;
const MARKS = [0.08, 0.36, 0.62, 0.86]; // CV: one accent rung per role

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const cube = (n: number) => Math.ceil(Math.cbrt(n));

export function createShapes(N: number) {
  // stable per-particle randoms, four per particle
  const R = new Float32Array(N * 4);
  {
    let s = 20261213;
    for (let i = 0; i < R.length; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      R[i] = s / 4294967296;
    }
  }
  const o: Point3 = { x: 0, y: 0, z: 0, a: 1, acc: 0 };
  const rotY = (a: number) => {
    const c = Math.cos(a), s = Math.sin(a), x = o.x * c + o.z * s;
    o.z = -o.x * s + o.z * c;
    o.x = x;
  };
  const rotX = (a: number) => {
    const c = Math.cos(a), s = Math.sin(a), y = o.y * c - o.z * s;
    o.z = o.y * s + o.z * c;
    o.y = y;
  };
  const rotZ = (a: number) => {
    const c = Math.cos(a), s = Math.sin(a), x = o.x * c - o.y * s;
    o.y = o.x * s + o.y * c;
    o.x = x;
  };

  // Home: a spinning vortex swallows scattered events, a thin stream carries them out,
  // and they settle into a slowly turning block of records with a write-wave running through it.
  function settle(i: number, t: number, w: number, h: number) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2], r4 = R[i * 4 + 3];
    const nV = Math.floor(N * 0.6), nS = Math.floor(N * 0.05);
    if (i < nV) {
      const u = (r1 + t * (0.035 + 0.03 * r2)) % 1;
      const rad = 0.44 * h * Math.pow(1 - u, 1.6) + 2 + r4 * 6 * (1 - u);
      const ang = r3 * TAU + u * 16 + t * 1.2;
      o.x = -0.5 * w + u * 0.5 * w;
      o.y = rad * Math.cos(ang);
      o.z = rad * Math.sin(ang);
      o.a = 0.18 + 0.75 * u * u;
      o.acc = i % 211 === 0 && u > 0.7 ? 1 : 0;
    } else if (i < nV + nS) {
      const u = (r1 + t * 0.3) % 1;
      o.x = 0.0 * w + u * 0.14 * w;
      o.y = (r2 - 0.5) * 3;
      o.z = (r3 - 0.5) * 3;
      o.a = 0.9;
      o.acc = r4 < 0.04 ? 1 : 0;
    } else {
      const j = i - nV - nS, n = N - nV - nS, g = cube(n);
      const ix = j % g, iy = Math.floor(j / g) % g, iz = Math.floor(j / (g * g));
      const L = Math.min(0.26 * w, 0.56 * h), st = L / (g - 1);
      o.x = (ix - (g - 1) / 2) * st;
      o.y = (iy - (g - 1) / 2) * st;
      o.z = (iz - (g - 1) / 2) * st;
      rotY(t * 0.3 + 0.5);
      rotX(0.42);
      o.x += 0.29 * w;
      const wave = 0.5 + 0.5 * Math.sin(iy * 0.55 - t * 2.4);
      o.a = 0.22 + 0.6 * wave;
      o.acc = (r4 + t * 0.08) % 1 > 0.9965 ? 1 : 0;
      return;
    }
    rotY(-0.38 + Math.sin(t * 0.3) * 0.12);
    rotX(0.18);
    rotZ(Math.sin(t * 0.4) * 0.06);
  }

  // Work: a lattice of records. A fault plane sweeps through it and throws events out of place;
  // one worker's layer drops away, fades, then climbs back in. Self-healing on a loop.
  function fault(i: number, t: number, w: number, h: number) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2];
    const g = cube(N), ix = i % g, iy = Math.floor(i / g) % g, iz = Math.floor(i / (g * g));
    const L = 0.68 * Math.min(w, h * 1.15), st = L / (g - 1);
    o.x = (ix - (g - 1) / 2) * st + (r1 - 0.5) * st * 0.15;
    o.y = (iy - (g - 1) / 2) * st + (r2 - 0.5) * st * 0.15;
    o.z = (iz - (g - 1) / 2) * st + (r3 - 0.5) * st * 0.15;
    const ph = (t / 7) % 1, px = (-0.9 + 1.8 * ph) * L, d = (o.x - px) / (0.07 * L);
    const hit = Math.exp((-d * d) / 2);
    o.z += hit * (r1 - 0.5) * L * 0.9;
    o.y += hit * (r2 - 0.5) * L * 0.35;
    o.acc = hit > 0.55 && r3 < 0.12 ? 1 : 0;
    o.a = 0.62 + 0.3 * hit;
    if (ix === Math.floor(g * 0.68)) {
      const drop = sstep(0.12, 0.32, ph) * (1 - sstep(0.62, 0.86, ph));
      o.y += drop * L * 0.42 + drop * (r2 - 0.5) * 20;
      o.a *= 1 - 0.8 * drop;
    }
    rotY(t * 0.22 + 0.7);
    rotX(-0.5);
  }

  // Writing: an open book of dotted lines; a page keeps turning, its far edge lagging like paper.
  function lines(i: number, t: number, w: number, h: number) {
    const r4 = R[i * 4 + 3];
    const W = 0.47 * w, H = 0.86 * h, rows = 13;
    const nL = Math.floor(N * 0.3), nR = Math.floor(N * 0.3);
    let part: number, j: number, n: number;
    if (i < nL) {
      part = 0; j = i; n = nL;
    } else if (i < nL + nR) {
      part = 1; j = i - nL; n = nR;
    } else {
      part = 2; j = i - nL - nR; n = N - nL - nR;
    }
    const per = Math.floor(n / rows), row = Math.min(rows - 1, Math.floor(j / per)), col = j % per;
    const len = row === rows - 1 ? 0.45 : 0.82 + 0.18 * ((((Math.sin(row * 12.99 + part) * 43758.5) % 1) + 1) % 1);
    const u = 0.06 + 0.88 * len * (col / per), v = row / (rows - 1);
    const gap = (u * 10 + row * 0.37 + part * 0.21) % 1 < 0.1;
    const d = u * W, y = (v - 0.5) * H + (j % 2) * 2.2;
    let a: number;
    if (part === 0) a = Math.PI + 0.26;
    else if (part === 1) a = -0.26;
    else {
      const f = (t / 6) % 1, k = sstep(0.12, 0.88, f);
      a = -0.26 + (Math.PI + 0.52) * k - 0.75 * Math.sin(Math.PI * k) * u;
    }
    o.x = d * Math.cos(a);
    o.y = y;
    o.z = -d * Math.sin(a);
    o.a = gap ? 0.04 : 0.62 + 0.3 * r4;
    o.acc = part === 2 && row === 0 && u < 0.3 && !gap ? 1 : 0;
    rotX(-0.42);
    rotY(Math.sin(t * 0.25) * 0.2);
  }

  // CV: a double helix along the page, turning; four rungs in the accent, one per role.
  function rule(i: number, t: number, w: number, h: number) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2];
    const Rr = 0.36 * h, turns = Math.max(3, w / (h * 3)), nr = Math.round(turns * 5);
    if (i < N * 0.78) {
      const s = r1, strand = i % 2, ang = s * TAU * turns + t * 0.9 + strand * Math.PI;
      o.x = (s - 0.5) * w * 0.98;
      o.y = Rr * Math.cos(ang) + (r2 - 0.5) * 2;
      o.z = Rr * Math.sin(ang) + (r3 - 0.5) * 2;
      o.a = 0.75;
      o.acc = 0;
    } else {
      const k = i % nr, s = (k + 0.5) / nr, q = 2 * r3 - 1, ang = s * TAU * turns + t * 0.9;
      o.x = (s - 0.5) * w * 0.98;
      o.y = Rr * Math.cos(ang) * q;
      o.z = Rr * Math.sin(ang) * q;
      let m = false;
      for (let mi = 0; mi < MARKS.length; mi++) if (Math.round(MARKS[mi] * nr - 0.5) === k) m = true;
      o.a = m ? 1 : 0.35;
      o.acc = m ? 1 : 0;
    }
  }

  // Contact: two linked rings (a Hopf link) with dots flowing round them, and one bright message travelling.
  function ring(i: number, t: number, w: number, h: number) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1];
    const m = Math.min(w, h * 1.3), Rr = 0.27 * m, tube = 0.06 * m, nA = Math.floor(N * 0.47), nB = Math.floor(N * 0.47);
    const ph = r2 * TAU;
    if (i < nA) {
      const th = r1 * TAU + t * 0.28, rr = Rr + tube * Math.cos(ph);
      o.x = rr * Math.cos(th) - Rr * 0.5;
      o.y = rr * Math.sin(th);
      o.z = tube * Math.sin(ph);
      o.a = 0.6;
      o.acc = 0;
    } else {
      const msg = i >= nA + nB,
        th = msg ? t * 1.4 - r1 * r1 * 1.6 : r1 * TAU - t * 0.28,
        tb = msg ? tube * 0.5 : tube,
        rr = Rr + tb * Math.cos(ph);
      o.x = rr * Math.cos(th) + Rr * 0.5;
      o.y = tb * Math.sin(ph);
      o.z = rr * Math.sin(th);
      o.a = msg ? 1 - r1 * 0.8 : 0.6;
      o.acc = msg ? 1 : 0;
    }
    rotY(t * 0.2);
    rotX(0.55 + 0.18 * Math.sin(t * 0.3));
    rotZ(-0.2);
  }

  const shapes: Record<ShapeName, ShapeFn> = { settle, fault, lines, rule, ring };
  return { N, R, o, shapes };
}

export type Shapes = ReturnType<typeof createShapes>;

// Evaluates particle i of a shape and projects it into a w x h slot.
// Writes into out: x and y relative to the slot's top-left (px), dot size, alpha (with depth), accent (0 or 1).
export function project(S: Shapes, fn: ShapeFn, i: number, t: number, w: number, h: number, small: boolean, out: Float32Array) {
  fn(i, t, w, h);
  const o = S.o;
  const k = F / (F + o.z), m = Math.min(w, h);
  const depth = Math.min(1, Math.max(0.25, 0.7 - o.z / (m * 0.9)));
  out[0] = w / 2 + o.x * k;
  out[1] = h / 2 + o.y * k;
  out[2] = (small ? 1.9 : 2.1) * k * (0.8 + 0.4 * S.R[i * 4 + 3]);
  out[3] = o.a * depth;
  out[4] = o.acc;
}
