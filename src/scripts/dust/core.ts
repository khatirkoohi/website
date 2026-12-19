// Dust objects, ported from design/motion/field-v3.js: still 3D objects made of fine dust, rim-lit (bright at the
// silhouette, faint in the middle) with a soft scatter of loose dust around them.
// This module has no DOM access, no imports and only erasable TypeScript, so the page, the build worker and
// scripts/ (in Node) all load the same maths.

export const F = 900; // perspective focal length in px
export const DUR = 1.6; // seconds per dot in a morph
export const SPREAD = 0.25; // max start delay by target x (s)
export const JITTER = 0.1; // max extra random start delay (s)
export const SPIN = 1.1; // yaw (rad) an object turns through while it settles
export const PICTURE_SPIN = 0.35; // the same for objects built from pictures
export const GAIN_LIGHT = 0.62;
export const GAIN_DARK = 0.42;
export const LD = (() => {
  const l = Math.hypot(0.45, 0.62, 0.64);
  return [-0.45 / l, -0.62 / l, -0.64 / l];
})(); // light direction
export const dotSize = (small: boolean) => (small ? 1.45 : 1.35);
export const fieldSize = (webgl2: boolean, small: boolean) => (webgl2 ? (small ? 26000 : 60000) : 3000);
// cubic ease-out: a dot leaves at full speed and lands softly
export const ease = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k);

const TAU = Math.PI * 2;
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
type Rng = () => number;
const gauss = (r: Rng) => {
  let u = 0, v = 0;
  while (!u) u = r();
  while (!v) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
};
const noise = (x: number, y: number, z: number) =>
  (Math.sin(x * 1.7 + Math.sin(y * 1.3)) + Math.sin(y * 2.1 + Math.sin(z * 1.1)) + Math.sin(z * 1.9 + Math.sin(x * 0.9))) / 3;

// Stable per-particle randoms, four per particle (swirl phases, size factor, delay jitter).
export function makeRandoms(N: number) {
  const R = new Float32Array(N * 4), r = rng(20261218);
  for (let i = 0; i < R.length; i++) R[i] = r();
  return R;
}

// An object: P (x, y, z), Nm (unit normal, or 0 for loose dust), M (alpha, accent), centred on the slot, in px.
export type Obj = { P: Float32Array; Nm: Float32Array; M: Float32Array; spin?: number };

// Pixel data of a picture object: luminance, its cumulative distribution and the object's bounding box.
export type Picture = { s: number; lum: Float32Array; cdf: Float64Array; total: number; cx: number; cy: number; ext: number };

export const MATHS = ["silk", "torus", "sphere", "strip", "halo"] as const;
export const PICTURES = { bloom: "/obj/silk-a.webp", ribbons: "/obj/ribbons.webp", shell: "/obj/shell-a.webp", petals: "/obj/petals.webp" } as const;
export type ObjName = (typeof MATHS)[number] | keyof typeof PICTURES;
export const isObjName = (s: string | undefined): s is ObjName => !!s && ((MATHS as readonly string[]).includes(s) || s in PICTURES);
export const PICTURE_SIZE = 400; // pictures are sampled at 400 x 400

// Turns RGBA pixels (PICTURE_SIZE square) into a Picture: brightness drives where dots land.
export function analysePicture(d: Uint8ClampedArray): Picture {
  const s = PICTURE_SIZE, lum = new Float32Array(s * s), cdf = new Float64Array(s * s);
  let acc = 0;
  let x0 = s, y0 = s, x1 = 0, y1 = 0; // bounding box of the object, so it fills the slot
  for (let i = 0; i < s * s; i++) {
    const l = d[i * 4] / 255;
    lum[i] = l;
    acc += l > 0.06 ? Math.pow(l, 1.5) : 0;
    cdf[i] = acc;
    if (l > 0.12) {
      const px = i % s, py = (i / s) | 0;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
  }
  return { s, lum, cdf, total: acc, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ext: Math.max(x1 - x0, y1 - y0, 1) };
}

// Builds object `name` for a w x h slot with N dots. Picture objects need their Picture; without it they fall back
// to the dust sphere.
export function buildObject(name: ObjName, w: number, h: number, N: number, pic?: Picture | null): Obj {
  const makeObj = (): Obj => ({ P: new Float32Array(N * 3), Nm: new Float32Array(N * 3), M: new Float32Array(N * 2) });
  function put(o: Obj, i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, a: number, acc: number) {
    const l = Math.hypot(nx, ny, nz);
    const s = l > 0 ? 1 / l : 0;
    o.P[i * 3] = x; o.P[i * 3 + 1] = y; o.P[i * 3 + 2] = z;
    o.Nm[i * 3] = nx * s; o.Nm[i * 3 + 1] = ny * s; o.Nm[i * 3 + 2] = nz * s;
    o.M[i * 2] = a; o.M[i * 2 + 1] = acc;
  }
  // bakes a resting rotation into every point and normal
  function pose(o: Obj, ry: number, rx: number, rz: number) {
    const m: [number, number, number][] = [[ry, 0, 2], [rx, 1, 2], [rz, 0, 1]];
    for (const arr of [o.P, o.Nm])
      for (let i = 0; i < N; i++)
        for (const [a, p, q] of m) {
          if (!a) continue;
          const c = Math.cos(a), s = Math.sin(a), u = arr[i * 3 + p], v = arr[i * 3 + q];
          arr[i * 3 + p] = u * c + v * s * (p === 0 && q === 2 ? 1 : -1);
          arr[i * 3 + q] = (p === 0 && q === 2 ? -u * s : u * s) + v * c;
        }
  }
  // loose dust around the surface: copies of surface points pushed outwards
  function dust(o: Obj, from: number, spread: number, a: number, r: Rng) {
    for (let i = from; i < N; i++) {
      const j = Math.floor(r() * from), d = Math.abs(gauss(r)) * spread;
      const nx = o.Nm[j * 3], ny = o.Nm[j * 3 + 1], nz = o.Nm[j * 3 + 2];
      put(o, i, o.P[j * 3] + nx * d + gauss(r) * 3, o.P[j * 3 + 1] + ny * d + gauss(r) * 3, o.P[j * 3 + 2] + nz * d + gauss(r) * 3, 0, 0, 0, a * r(), 0);
    }
  }
  type Surf = (u: number, v: number) => number[];
  // point on a parametric surface f(u, v) -> [x, y, z], normal from its derivatives
  function surface(o: Obj, i: number, f: Surf, u: number, v: number, a: number, acc: number) {
    const e = 1e-3, p = f(u, v), pu = f(u + e, v), pv = f(u, v + e);
    const ax = pu[0] - p[0], ay = pu[1] - p[1], az = pu[2] - p[2], bx = pv[0] - p[0], by = pv[1] - p[1], bz = pv[2] - p[2];
    put(o, i, p[0], p[1], p[2], ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx, a, acc);
  }

  // Home: silk. Two sheets of cloth folding through each other, drawn partly as fine lines along their length.
  function silk() {
    const o = makeObj(), r = rng(11), W = Math.min(w, h), H = W, nd = Math.floor(N * 0.05);
    const f = (u: number, v: number, L: number) => {
      const th = 2.2 * v + 1.2 * Math.sin(2.3 * v + L), wid = W * 0.6 * (0.28 + 0.72 * Math.pow(Math.sin(Math.PI * v), 0.6));
      const s = (u - 0.5) * wid;
      const fold = 0.1 * W * Math.sin(u * 8 + v * 5 + L * 2) * Math.sin(Math.PI * u) + 0.035 * W * Math.sin(u * 23 + v * 3 + L);
      return [
        0.17 * W * Math.sin(2.1 * v + 0.5 + L * 0.7) + s * Math.cos(th) - fold * Math.sin(th),
        (v - 0.5) * H * 0.8 + 0.07 * H * Math.sin(u * 4 + v * 6 + L),
        0.2 * W * Math.cos(1.7 * v + L) + s * Math.sin(th) + fold * Math.cos(th),
      ];
    };
    for (let i = 0; i < N - nd; i++) {
      const L = r() < 0.65 ? 0 : 1.9;
      const onLine = r() < 0.65, li = Math.floor(r() * 90), u = onLine ? (li + 0.5) / 90 : r(), v = r();
      surface(o, i, (uu, vv) => f(uu, vv, L), u, v, L === 0 ? 0.95 : 0.7, onLine && L === 0 && li === 52 && v > 0.5 && v < 0.66 ? 1 : 0);
    }
    pose(o, 0.5, 0.25, -0.6);
    dust(o, N - nd, 0.05 * W, 0.5, r);
    return o;
  }

  // Work: a torus whose surface is pushed in and out by noise, seen steeply, grainy like a scan.
  function torus() {
    const o = makeObj(), r = rng(12), m = Math.min(w, h * 1.25), Rr = 0.27 * m, tube = 0.11 * m, nd = Math.floor(N * 0.04), kq = 6 / m;
    for (let i = 0; i < N - nd; i++) {
      const th = r() * TAU, ph = r() * TAU, cp = Math.cos(ph), sp = Math.sin(ph), ct = Math.cos(th), st = Math.sin(th);
      const cx = (Rr + tube * cp) * ct, cy = (Rr + tube * cp) * st, cz = tube * sp, nx = cp * ct, ny = cp * st, nz = sp;
      const d = tube * 0.2 * noise(cx * kq * 3, cy * kq * 3, cz * kq * 3) + gauss(r) * 1.2;
      put(o, i, cx + nx * d, cy + ny * d, cz + nz * d, nx, ny, nz, 0.95, r() < 0.0015 ? 1 : 0);
    }
    pose(o, 0.3, 0.5, 0.35);
    dust(o, N - nd, 0.05 * m, 0.45, r);
    return o;
  }

  // Writing: a sphere of dust, lit from behind its edge, with a faint haze inside.
  function sphere() {
    const o = makeObj(), r = rng(13), Rs = 0.42 * Math.min(w, h * 1.1), nd = Math.floor(N * 0.06), nh = Math.floor(N * 0.12);
    for (let i = 0; i < N - nd; i++) {
      const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z), x = s * Math.cos(a), y = s * Math.sin(a);
      if (i < nh) {
        const rr = Rs * Math.cbrt(r()) * 0.95;
        put(o, i, x * rr, y * rr, z * rr, 0, 0, 0, 0.12, 0);
        continue;
      }
      const rad = Rs * (1 + 0.035 * noise(x * 3, y * 3, z * 3)) + gauss(r) * Rs * 0.012;
      put(o, i, x * rad, y * rad, z * rad, x, y, z, 0.95, r() < 0.001 ? 1 : 0);
    }
    dust(o, N - nd, 0.08 * Rs, 0.4, r);
    return o;
  }

  // CV: a long strip of cloth twisting along the page, with four marks across it.
  function strip() {
    const o = makeObj(), r = rng(14), bw = 0.8 * h, turns = Math.max(1.5, w / (h * 5.5)), nd = Math.floor(N * 0.03), marks = [0.08, 0.36, 0.62, 0.86];
    const f = (u: number, v: number) => {
      const a = u * turns * TAU + 0.6 * Math.sin(u * 7), s = (v * bw) / 2;
      return [(u - 0.5) * w * 0.98, 0.1 * h * Math.sin(u * 9) + s * Math.cos(a), s * Math.sin(a) + 0.08 * h * Math.sin(v * 3 + u * 20)];
    };
    for (let i = 0; i < N - nd; i++) {
      const onLine = r() < 0.5, u = r(), v = onLine ? (Math.floor(r() * 9) / 8) * 2 - 1 : r() * 2 - 1;
      surface(o, i, f, u, v, 0.95, marks.some((m) => Math.abs(u - m) < 0.0035) ? 1 : 0);
    }
    dust(o, N - nd, 0.12 * h, 0.4, r);
    return o;
  }

  // Contact: a halo. A ring of dust seen at a steep angle, a fainter ring outside it, haze across the disc.
  function halo() {
    const o = makeObj(), r = rng(15), m = Math.min(w, h * 1.3), R1 = 0.36 * m, R2 = 0.45 * m;
    const n1 = Math.floor(N * 0.62), n2 = Math.floor(N * 0.86);
    for (let i = 0; i < N; i++) {
      const th = r() * TAU, ring = i < n1 ? 1 : i < n2 ? 2 : 0;
      const rad = ring === 1 ? R1 + gauss(r) * 0.022 * m : ring === 2 ? R2 + gauss(r) * 0.012 * m : R1 * Math.sqrt(r()) * 0.98;
      const y = ring === 1 ? gauss(r) * 0.012 * m : ring === 2 ? gauss(r) * 0.004 * m : gauss(r) * 0.006 * m;
      put(o, i, rad * Math.cos(th), y, rad * Math.sin(th), 0, 0, 0, ring === 1 ? 0.7 : ring === 2 ? 0.45 : 0.09, ring === 1 && th > 0.35 && th < 0.42 && r() < 0.5 ? 1 : 0);
    }
    pose(o, 0, 0.36, -0.14);
    return o;
  }

  // Objects from pictures: a render of dust on black becomes a cloud of dots. Each dot lands on a pixel chosen in
  // proportion to its brightness, takes its alpha from that brightness, and gets a depth from it too (brighter is
  // nearer, plus a gentle dome), so the object has some volume when it turns or tilts.
  function picture(p: Picture) {
    const o = makeObj(), r = rng(21), S = 0.94 * Math.min(w, h);
    o.spin = PICTURE_SPIN;
    for (let i = 0; i < N; i++) {
      const t = r() * p.total;
      let lo = 0, hi = p.cdf.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (p.cdf[mid] < t) lo = mid + 1;
        else hi = mid;
      }
      const px = (lo % p.s) + r(), py = Math.floor(lo / p.s) + r(), l = p.lum[lo];
      const x = ((px - p.cx) / p.ext) * S, y = ((py - p.cy) / p.ext) * S, rr = (x * x + y * y) / (S * S * 0.25);
      const z = -l * 0.2 * S - Math.sqrt(Math.max(0, 1 - rr)) * 0.16 * S + gauss(r) * 2;
      put(o, i, x, y, z, 0, 0, 0, 0.3 + 0.7 * Math.pow(l, 1.1), l > 0.8 && r() < 0.004 ? 1 : 0);
    }
    return o;
  }

  switch (name) {
    case "silk": return silk();
    case "torus": return torus();
    case "sphere": return sphere();
    case "strip": return strip();
    case "halo": return halo();
    default: return pic ? picture(pic) : sphere(); // picture missing: the dust sphere
  }
}

// Per-dot morph data for a new object in a slot of width w: alpha, accent, size factor, start delay.
export function fillMeta(obj: Obj, R: Float32Array, w: number, meta: Float32Array) {
  const N = meta.length / 4;
  for (let i = 0; i < N; i++) {
    meta[i * 4] = obj.M[i * 2];
    meta[i * 4 + 1] = obj.M[i * 2 + 1];
    meta[i * 4 + 2] = 0.75 + 0.5 * R[i * 4 + 3];
    meta[i * 4 + 3] = Math.min(1, Math.max(0, (obj.P[i * 3] + w / 2) / w)) * SPREAD + R[i * 4] * JITTER;
  }
}

// Uniforms of a drawn frame: slot centre and size, rotation, morph time and swirl clock.
export type Uniforms = { cx: number; cy: number; w: number; h: number; yaw: number; pitch: number; t: number; now: number };

// Where dot i is shown for uniforms u, written into out (x, y, size, alpha). The same maths as the vertex shader in
// field.ts, used for the snapshot at a page change, the 2D fallback and the no-JavaScript stills.
export function shown(i: number, u: Uniforms, obj: Obj, meta: Float32Array, from: Float32Array, R: Float32Array, size: number, out: Float32Array) {
  const cyw = Math.cos(u.yaw), syw = Math.sin(u.yaw), cp = Math.cos(u.pitch), sp = Math.sin(u.pitch);
  let x = obj.P[i * 3], y = obj.P[i * 3 + 1], z = obj.P[i * 3 + 2];
  let t = x * cyw + z * syw;
  z = -x * syw + z * cyw; x = t;
  t = y * cp - z * sp;
  z = y * sp + z * cp; y = t;
  let nx = obj.Nm[i * 3], ny = obj.Nm[i * 3 + 1], nz = obj.Nm[i * 3 + 2];
  t = nx * cyw + nz * syw;
  nz = -nx * syw + nz * cyw; nx = t;
  t = ny * cp - nz * sp;
  nz = ny * sp + nz * cp; ny = t;
  const k = F / (F + z), m = Math.min(u.w, u.h), depth = Math.min(1, Math.max(0.3, 0.75 - z / (m * 0.9)));
  const hasN = nx * nx + ny * ny + nz * nz > 0.25 ? 1 : 0, rim = Math.pow(1 - Math.abs(nz), 2), lam = Math.abs(nx * LD[0] + ny * LD[1] + nz * LD[2]);
  const light = hasN ? 0.08 + 0.92 * Math.max(rim, 0.45 * lam) : 1;
  const ta = meta[i * 4] * light * depth, ts = size * k * meta[i * 4 + 2];
  const kk = Math.min(1, Math.max(0, (u.t - meta[i * 4 + 3]) / DUR)), e = ease(kk), fl = Math.sin(kk * Math.PI);
  const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2], r4 = R[i * 4 + 3], amp = fl * (40 + 120 * r3);
  out[0] = from[i * 4] + (u.cx + x * k - from[i * 4]) * e + Math.sin(u.now * 1.3 + r1 * 20) * Math.cos(u.now * 0.7 + r2 * 9) * amp;
  out[1] = from[i * 4 + 1] + (u.cy + y * k - from[i * 4 + 1]) * e + Math.cos(u.now * 1.1 + r2 * 17) * Math.sin(u.now * 0.9 + r4 * 7) * amp;
  out[2] = from[i * 4 + 2] + (ts - from[i * 4 + 2]) * e;
  out[3] = from[i * 4 + 3] + (ta - from[i * 4 + 3]) * e;
  return out;
}
