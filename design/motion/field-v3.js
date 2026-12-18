// Still 3D objects of fine dust, lit like SYNRA's figures: bright at the silhouette (rim light), faint in the
// middle, with a soft scatter of dust around them. One WebGL2 canvas sits behind the page; each page names a slot
// ([data-slot=name]). The GPU does the per-frame work (rotate, project, light, morph, swirl), so the field can
// hold 60,000 dots. The CPU only builds an object once per slot size and, at a page change, works out where every
// dot is shown at that moment, so a morph can be interrupted mid-way. At rest nothing runs.
{
  const cv = document.getElementById("dots");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 759px)").matches;
  const gl = cv.getContext("webgl2", { antialias: false, premultipliedAlpha: true, alpha: true });
  const ctx2d = gl ? null : cv.getContext("2d");
  const N = gl ? (small ? 26000 : 60000) : 3000;
  const TILT = true; // the object leans a little toward the pointer; false keeps it fully still

  const TAU = Math.PI * 2, F = 900, DUR = 1.6, SPREAD = 0.6, SPIN = 1.1;
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const R = new Float32Array(N * 4); { const r = rng(20261218); for (let i = 0; i < R.length; i++) R[i] = r(); }
  const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  const noise = (x, y, z) => (Math.sin(x * 1.7 + Math.sin(y * 1.3)) + Math.sin(y * 2.1 + Math.sin(z * 1.1)) + Math.sin(z * 1.9 + Math.sin(x * 0.9))) / 3;

  // ---------------- objects ----------------
  // An object is P (x, y, z), Nm (unit normal, or 0 for loose dust), M (alpha, accent), centred on the slot, in px.
  function makeObj() { return { P: new Float32Array(N * 3), Nm: new Float32Array(N * 3), M: new Float32Array(N * 2) }; }
  function put(o, i, x, y, z, nx, ny, nz, a, acc) {
    const l = Math.hypot(nx, ny, nz); const s = l > 0 ? 1 / l : 0;
    o.P[i * 3] = x; o.P[i * 3 + 1] = y; o.P[i * 3 + 2] = z;
    o.Nm[i * 3] = nx * s; o.Nm[i * 3 + 1] = ny * s; o.Nm[i * 3 + 2] = nz * s;
    o.M[i * 2] = a; o.M[i * 2 + 1] = acc;
  }
  function pose(o, ry, rx, rz) { // bake a resting rotation into every point and normal
    const m = [[ry, 0, 2], [rx, 1, 2], [rz, 0, 1]];
    for (const arr of [o.P, o.Nm]) for (let i = 0; i < N; i++) for (const [a, p, q] of m) {
      if (!a) continue; const c = Math.cos(a), s = Math.sin(a), u = arr[i * 3 + p], v = arr[i * 3 + q];
      arr[i * 3 + p] = u * c + v * s * (p === 0 && q === 2 ? 1 : -1); arr[i * 3 + q] = (p === 0 && q === 2 ? -u * s : u * s) + v * c;
    }
  }
  function dust(o, from, spread, a, r) { // loose dust around the surface: copies of surface points pushed outwards
    for (let i = from; i < N; i++) {
      const j = Math.floor(r() * from), d = Math.abs(gauss(r)) * spread;
      const nx = o.Nm[j * 3], ny = o.Nm[j * 3 + 1], nz = o.Nm[j * 3 + 2];
      put(o, i, o.P[j * 3] + nx * d + gauss(r) * 3, o.P[j * 3 + 1] + ny * d + gauss(r) * 3, o.P[j * 3 + 2] + nz * d + gauss(r) * 3, 0, 0, 0, a * r(), 0);
    }
  }
  function surface(o, i, f, u, v, a, acc) { // point on a parametric surface f(u, v) -> [x, y, z], normal from its derivatives
    const e = 1e-3, p = f(u, v), pu = f(u + e, v), pv = f(u, v + e);
    const ax = pu[0] - p[0], ay = pu[1] - p[1], az = pu[2] - p[2], bx = pv[0] - p[0], by = pv[1] - p[1], bz = pv[2] - p[2];
    put(o, i, p[0], p[1], p[2], ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx, a, acc);
  }

  // Home: silk. Two sheets of cloth folding through each other, drawn partly as fine lines along their length.
  function silk(w, h) {
    const o = makeObj(), r = rng(11), W = Math.min(w, h), H = W, nd = Math.floor(N * 0.05);
    const f = (u, v, L) => {
      const th = 2.2 * v + 1.2 * Math.sin(2.3 * v + L), wid = W * 0.6 * (0.28 + 0.72 * Math.pow(Math.sin(Math.PI * v), 0.6));
      const s = (u - 0.5) * wid;
      const fold = 0.1 * W * Math.sin(u * 8 + v * 5 + L * 2) * Math.sin(Math.PI * u) + 0.035 * W * Math.sin(u * 23 + v * 3 + L);
      return [0.17 * W * Math.sin(2.1 * v + 0.5 + L * 0.7) + s * Math.cos(th) - fold * Math.sin(th),
              (v - 0.5) * H * 0.8 + 0.07 * H * Math.sin(u * 4 + v * 6 + L),
              0.2 * W * Math.cos(1.7 * v + L) + s * Math.sin(th) + fold * Math.cos(th)];
    };
    for (let i = 0; i < N - nd; i++) {
      const L = r() < 0.65 ? 0 : 1.9;
      const onLine = r() < 0.65, li = Math.floor(r() * 90), u = onLine ? (li + 0.5) / 90 : r(), v = r();
      surface(o, i, (uu, vv) => f(uu, vv, L), u, v, L === 0 ? 0.95 : 0.7, onLine && L === 0 && li === 52 && v > 0.5 && v < 0.66 ? 1 : 0);
    }
    pose(o, 0.5, 0.25, -0.6); dust(o, N - nd, 0.05 * W, 0.5, r); return o;
  }

  // Work: a torus whose surface is pushed in and out by noise, seen steeply, grainy like a scan.
  function torus(w, h) {
    const o = makeObj(), r = rng(12), m = Math.min(w, h * 1.25), Rr = 0.27 * m, tube = 0.11 * m, nd = Math.floor(N * 0.04), kq = 6 / m;
    for (let i = 0; i < N - nd; i++) {
      const th = r() * TAU, ph = r() * TAU, cp = Math.cos(ph), sp = Math.sin(ph), ct = Math.cos(th), st = Math.sin(th);
      const cx = (Rr + tube * cp) * ct, cy = (Rr + tube * cp) * st, cz = tube * sp, nx = cp * ct, ny = cp * st, nz = sp;
      const d = tube * 0.2 * noise(cx * kq * 3, cy * kq * 3, cz * kq * 3) + gauss(r) * 1.2;
      put(o, i, cx + nx * d, cy + ny * d, cz + nz * d, nx, ny, nz, 0.95, r() < 0.0015 ? 1 : 0);
    }
    pose(o, 0.3, 0.5, 0.35); dust(o, N - nd, 0.05 * m, 0.45, r); return o;
  }

  // Writing: a sphere of dust, lit from behind its edge, with a faint haze inside.
  function sphere(w, h) {
    const o = makeObj(), r = rng(13), Rs = 0.42 * Math.min(w, h * 1.1), nd = Math.floor(N * 0.06), nh = Math.floor(N * 0.12);
    for (let i = 0; i < N - nd; i++) {
      const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z), x = s * Math.cos(a), y = s * Math.sin(a);
      if (i < nh) { const rr = Rs * Math.cbrt(r()) * 0.95; put(o, i, x * rr, y * rr, z * rr, 0, 0, 0, 0.12, 0); continue; }
      const rad = Rs * (1 + 0.035 * noise(x * 3, y * 3, z * 3)) + gauss(r) * Rs * 0.012;
      put(o, i, x * rad, y * rad, z * rad, x, y, z, 0.95, r() < 0.001 ? 1 : 0);
    }
    dust(o, N - nd, 0.08 * Rs, 0.4, r); return o;
  }

  // CV: a long strip of cloth twisting along the page, with four marks across it.
  function strip(w, h) {
    const o = makeObj(), r = rng(14), bw = 0.8 * h, turns = Math.max(1.5, w / (h * 5.5)), nd = Math.floor(N * 0.03), marks = [0.08, 0.36, 0.62, 0.86];
    const f = (u, v) => {
      const a = u * turns * TAU + 0.6 * Math.sin(u * 7), s = (v * bw) / 2;
      return [(u - 0.5) * w * 0.98, 0.1 * h * Math.sin(u * 9) + s * Math.cos(a), s * Math.sin(a) + 0.08 * h * Math.sin(v * 3 + u * 20)];
    };
    for (let i = 0; i < N - nd; i++) {
      const onLine = r() < 0.5, u = r(), v = onLine ? (Math.floor(r() * 9) / 8) * 2 - 1 : r() * 2 - 1;
      surface(o, i, f, u, v, 0.95, marks.some(m => Math.abs(u - m) < 0.0035) ? 1 : 0);
    }
    dust(o, N - nd, 0.12 * h, 0.4, r); return o;
  }

  // Contact: a halo. A ring of dust seen at a steep angle, a fainter ring outside it, haze across the disc.
  function halo(w, h) {
    const o = makeObj(), r = rng(15), m = Math.min(w, h * 1.3), R1 = 0.36 * m, R2 = 0.45 * m;
    const n1 = Math.floor(N * 0.62), n2 = Math.floor(N * 0.86);
    for (let i = 0; i < N; i++) {
      const th = r() * TAU, ring = i < n1 ? 1 : i < n2 ? 2 : 0;
      const rad = ring === 1 ? R1 + gauss(r) * 0.022 * m : ring === 2 ? R2 + gauss(r) * 0.012 * m : R1 * Math.sqrt(r()) * 0.98;
      const y = ring === 1 ? gauss(r) * 0.012 * m : ring === 2 ? gauss(r) * 0.004 * m : gauss(r) * 0.006 * m;
      put(o, i, rad * Math.cos(th), y, rad * Math.sin(th), 0, 0, 0, ring === 1 ? 0.7 : ring === 2 ? 0.45 : 0.09, ring === 1 && th > 0.35 && th < 0.42 && r() < 0.5 ? 1 : 0);
    }
    pose(o, 0, 0.36, -0.14); return o;
  }

  // Objects from pictures: a render of dust on black (made with Recraft) becomes a cloud of dots. Each dot lands on a
  // pixel chosen in proportion to its brightness, takes its alpha from that brightness, and gets a depth from it too
  // (brighter is nearer, plus a gentle dome), so the object has some volume when it turns or tilts.
  const PICTURES = { bloom: "obj/silk-a.webp", ribbons: "obj/ribbons.webp", shell: "obj/shell-a.webp", petals: "obj/petals.webp" };
  const pics = {};
  const ready = Promise.all(Object.entries(PICTURES).map(([name, src]) => new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const s = 400, c = document.createElement("canvas"); c.width = c.height = s;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, s, s);
      const d = x.getImageData(0, 0, s, s).data, lum = new Float32Array(s * s), cdf = new Float64Array(s * s);
      let acc = 0;
      let x0 = s, y0 = s, x1 = 0, y1 = 0; // bounding box of the object, so it fills the slot
      for (let i = 0; i < s * s; i++) {
        const l = d[i * 4] / 255; lum[i] = l; acc += l > 0.06 ? Math.pow(l, 1.5) : 0; cdf[i] = acc;
        if (l > 0.12) { const px = i % s, py = (i / s) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      }
      pics[name] = { s, lum, cdf, total: acc, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ext: Math.max(x1 - x0, y1 - y0, 1) }; res();
    };
    im.onerror = () => res(); im.src = src;
  })));
  function picture(name) {
    return (w, h) => {
      const o = makeObj(), pic = pics[name], r = rng(21), S = 0.94 * Math.min(w, h);
      o.spin = 0.35;
      if (!pic) return sphere(w, h); // picture failed to load: fall back to the dust sphere
      for (let i = 0; i < N; i++) {
        const t = r() * pic.total; let lo = 0, hi = pic.cdf.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (pic.cdf[mid] < t) lo = mid + 1; else hi = mid; }
        const px = (lo % pic.s) + r(), py = Math.floor(lo / pic.s) + r(), l = pic.lum[lo];
        const x = ((px - pic.cx) / pic.ext) * S, y = ((py - pic.cy) / pic.ext) * S, rr = (x * x + y * y) / (S * S * 0.25);
        const z = -l * 0.2 * S - Math.sqrt(Math.max(0, 1 - rr)) * 0.16 * S + gauss(r) * 2;
        put(o, i, x, y, z, 0, 0, 0, 0.3 + 0.7 * Math.pow(l, 1.1), l > 0.8 && r() < 0.004 ? 1 : 0);
      }
      return o;
    };
  }

  const OBJECTS = { silk, torus, sphere, strip, halo, bloom: picture("bloom"), ribbons: picture("ribbons"), shell: picture("shell"), petals: picture("petals") };
  const cache = new Map();
  function getObj(name, w, h) {
    const key = `${name}:${Math.round(w)}x${Math.round(h)}`;
    if (!cache.has(key)) { if (cache.size > 6) cache.delete(cache.keys().next().value); cache.set(key, OBJECTS[name](w, h)); }
    return cache.get(key);
  }

  // ---------------- state ----------------
  let obj = null, slot = null, t0 = -1e3, raf = 0, dpr = 1, col = {}, first = true, boot = performance.now() / 1000;
  const from = new Float32Array(N * 4), meta = new Float32Array(N * 4); // from: x, y, size, alpha; meta: alpha, accent, size factor, delay
  const U = { cx: 0, cy: 0, w: 1, h: 1, yaw: 0, pitch: 0, t: 99, now: 0 }; // last drawn uniforms
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 }, mouse = { x: -9999, y: -9999, on: 0 };
  const LD = (() => { const l = Math.hypot(0.45, 0.62, 0.64); return [-0.45 / l, -0.62 / l, -0.64 / l]; })();
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const dotSize = small ? 1.45 : 1.35;

  // Where dot i is shown for uniforms u. The same maths as the vertex shader, used for the snapshot and the 2D fallback.
  const S = new Float32Array(4);
  function shown(i, u) {
    const cyw = Math.cos(u.yaw), syw = Math.sin(u.yaw), cp = Math.cos(u.pitch), sp = Math.sin(u.pitch);
    let x = obj.P[i * 3], y = obj.P[i * 3 + 1], z = obj.P[i * 3 + 2];
    let t = x * cyw + z * syw; z = -x * syw + z * cyw; x = t; t = y * cp - z * sp; z = y * sp + z * cp; y = t;
    let nx = obj.Nm[i * 3], ny = obj.Nm[i * 3 + 1], nz = obj.Nm[i * 3 + 2];
    t = nx * cyw + nz * syw; nz = -nx * syw + nz * cyw; nx = t; t = ny * cp - nz * sp; nz = ny * sp + nz * cp; ny = t;
    const k = F / (F + z), m = Math.min(u.w, u.h), depth = Math.min(1, Math.max(0.3, 0.75 - z / (m * 0.9)));
    const hasN = nx * nx + ny * ny + nz * nz > 0.25 ? 1 : 0, rim = Math.pow(1 - Math.abs(nz), 2), lam = Math.abs(nx * LD[0] + ny * LD[1] + nz * LD[2]);
    const light = hasN ? 0.08 + 0.92 * Math.max(rim, 0.45 * lam) : 1;
    const ta = meta[i * 4] * light * depth, ts = dotSize * k * meta[i * 4 + 2];
    const kk = Math.min(1, Math.max(0, (u.t - meta[i * 4 + 3]) / DUR)), e = ease(kk), fl = Math.sin(kk * Math.PI);
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2], r4 = R[i * 4 + 3], amp = fl * (40 + 120 * r3);
    S[0] = from[i * 4] + (u.cx + x * k - from[i * 4]) * e + Math.sin(u.now * 1.3 + r1 * 20) * Math.cos(u.now * 0.7 + r2 * 9) * amp;
    S[1] = from[i * 4 + 1] + (u.cy + y * k - from[i * 4 + 1]) * e + Math.cos(u.now * 1.1 + r2 * 17) * Math.sin(u.now * 0.9 + r4 * 7) * amp;
    S[2] = from[i * 4 + 2] + (ts - from[i * 4 + 2]) * e;
    S[3] = from[i * 4 + 3] + (ta - from[i * 4 + 3]) * e;
    return S;
  }

  // ---------------- GPU ----------------
  const VS = `#version 300 es
  in vec3 aLocal; in vec3 aNormal; in vec4 aFrom; in vec4 aMeta; in vec4 aRnd;
  uniform vec2 uRes; uniform float uDpr; uniform vec4 uSlot; uniform vec2 uRot; uniform float uT; uniform float uNow; uniform float uSize; uniform vec3 uMouse; uniform vec3 uLD;
  out float vA; out float vAcc;
  float ease(float k) { return k < 0.5 ? 4.0 * k * k * k : 1.0 - pow(-2.0 * k + 2.0, 3.0) / 2.0; }
  vec3 rot(vec3 v, float cy, float sy, float cp, float sp) { v = vec3(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy); return vec3(v.x, v.y * cp - v.z * sp, v.y * sp + v.z * cp); }
  void main() {
    float cy = cos(uRot.x), sy = sin(uRot.x), cp = cos(uRot.y), sp = sin(uRot.y);
    vec3 p = rot(aLocal, cy, sy, cp, sp), n = rot(aNormal, cy, sy, cp, sp);
    float k = 900.0 / (900.0 + p.z), m = min(uSlot.z, uSlot.w), depth = clamp(0.75 - p.z / (m * 0.9), 0.3, 1.0);
    float hasN = step(0.25, dot(n, n)), rim = pow(1.0 - abs(n.z), 2.0), lam = abs(dot(n, uLD));
    float light = mix(1.0, 0.08 + 0.92 * max(rim, 0.45 * lam), hasN);
    float kk = clamp((uT - aMeta.w) / 1.6, 0.0, 1.0), e = ease(kk), fl = sin(kk * 3.14159265);
    vec2 sw = vec2(sin(uNow * 1.3 + aRnd.x * 20.0) * cos(uNow * 0.7 + aRnd.y * 9.0), cos(uNow * 1.1 + aRnd.y * 17.0) * sin(uNow * 0.9 + aRnd.w * 7.0)) * fl * (40.0 + 120.0 * aRnd.z);
    vec2 pos = mix(aFrom.xy, uSlot.xy + p.xy * k, e) + sw;
    float size = mix(aFrom.z, uSize * k * aMeta.z, e), alpha = mix(aFrom.w, aMeta.x * light * depth, e);
    vec2 d = pos - uMouse.xy; float push = uMouse.z * exp(-dot(d, d) / (2.0 * 70.0 * 70.0));
    pos += normalize(d + 1e-4) * push * 22.0;
    vec2 c = pos / uRes * 2.0 - 1.0;
    gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
    gl_PointSize = max(1.0, size * uDpr * (1.0 + aMeta.y * 0.8));
    vA = alpha; vAcc = aMeta.y * step(0.6, kk);
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in float vA; in float vAcc; uniform vec3 uInk; uniform vec3 uAccent; uniform float uGain; out vec4 o;
  void main() { float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.2, r) * clamp(vA * uGain, 0.0, 1.0); o = vec4(mix(uInk, uAccent, vAcc) * a, a); }`;
  let B = {}, L = {};
  function initGL() {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(x); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    for (const [n, size, data] of [["aLocal", 3, null], ["aNormal", 3, null], ["aFrom", 4, null], ["aMeta", 4, null], ["aRnd", 4, R]]) {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data || new Float32Array(N * size), gl.DYNAMIC_DRAW);
      const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); B[n] = b;
    }
    for (const n of ["uRes", "uDpr", "uSlot", "uRot", "uT", "uNow", "uSize", "uMouse", "uLD", "uInk", "uAccent", "uGain"]) L[n] = gl.getUniformLocation(p, n);
    gl.enable(gl.BLEND);
  }
  const upload = (n, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, B[n]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
  const hex = s => { s = s.trim().replace("#", ""); return [0, 2, 4].map(j => parseInt(s.slice(j, j + 2), 16) / 255); };
  function readColors() { const cs = getComputedStyle(document.documentElement); col = { ink: hex(cs.getPropertyValue("--ink")), accent: hex(cs.getPropertyValue("--accent")), inkCss: cs.getPropertyValue("--ink").trim(), accCss: cs.getPropertyValue("--accent").trim(), dark: hex(cs.getPropertyValue("--paper"))[0] < 0.5 }; }

  function draw() {
    if (gl) {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (col.dark) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(L.uRes, innerWidth, innerHeight); gl.uniform1f(L.uDpr, dpr);
      gl.uniform4f(L.uSlot, U.cx, U.cy, U.w, U.h); gl.uniform2f(L.uRot, U.yaw, U.pitch);
      gl.uniform1f(L.uT, U.t); gl.uniform1f(L.uNow, U.now); gl.uniform1f(L.uSize, dotSize);
      gl.uniform3f(L.uMouse, mouse.x, mouse.y, reduce.matches ? 0 : mouse.on); gl.uniform3fv(L.uLD, LD);
      gl.uniform3fv(L.uInk, col.ink); gl.uniform3fv(L.uAccent, col.accent); gl.uniform1f(L.uGain, col.dark ? 0.42 : 0.62);
      gl.drawArrays(gl.POINTS, 0, N);
    } else {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0); ctx2d.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = 0; i < N; i++) { const s = shown(i, U); ctx2d.globalAlpha = Math.min(1, s[3]); ctx2d.fillStyle = meta[i * 4 + 1] && U.t - meta[i * 4 + 3] > DUR * 0.6 ? col.accCss : col.inkCss; ctx2d.fillRect(s[0] - 1, s[1] - 1, 2, 2); }
      ctx2d.globalAlpha = 1;
    }
  }

  // ---------------- navigation ----------------
  function show(name) {
    document.querySelectorAll(".view").forEach(v => (v.hidden = v.dataset.view !== name));
    document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.dataset.go === name));
    scrollTo(0, 0);
    slot = document.querySelector(`.view[data-view="${name}"] [data-slot]`);
    const r = slot.getBoundingClientRect();
    // snapshot: where every dot is shown right now (last drawn uniforms), before the object changes
    const snap = new Float32Array(N * 4);
    if (first) for (let i = 0; i < N; i++) { snap[i * 4] = r.left + R[i * 4 + 1] * r.width; snap[i * 4 + 1] = r.top + r.height / 2 + (R[i * 4 + 2] - 0.5) * 4; snap[i * 4 + 2] = 1; snap[i * 4 + 3] = 0; }
    else for (let i = 0; i < N; i++) snap.set(shown(i, U), i * 4);
    from.set(snap);
    obj = getObj(slot.dataset.slot, r.width, r.height);
    for (let i = 0; i < N; i++) {
      meta[i * 4] = obj.M[i * 2]; meta[i * 4 + 1] = obj.M[i * 2 + 1]; meta[i * 4 + 2] = 0.75 + 0.5 * R[i * 4 + 3];
      meta[i * 4 + 3] = Math.min(1, Math.max(0, (obj.P[i * 3] + r.width / 2) / r.width)) * SPREAD + R[i * 4] * 0.25;
    }
    if (gl) { upload("aFrom", from); upload("aLocal", obj.P); upload("aNormal", obj.Nm); upload("aMeta", meta); }
    first = false;
    t0 = reduce.matches ? -1e3 : performance.now() / 1000;
    document.querySelectorAll("[data-read=n]").forEach(el => (el.textContent = `N ${N.toLocaleString("en-US")}`));
    kick();
  }

  function frame() {
    raf = 0;
    if (!slot) return;
    const now = performance.now() / 1000, r = slot.getBoundingClientRect();
    tilt.x += (tilt.tx - tilt.x) * 0.1; tilt.y += (tilt.ty - tilt.y) * 0.1;
    const tilting = Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > 1e-4;
    const g = Math.min(1, Math.max(0, (now - t0) / (DUR + SPREAD + 0.25)));
    Object.assign(U, { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height, yaw: (obj.spin ?? SPIN) * (1 - ease(g)) + tilt.x, pitch: tilt.y, t: now - t0, now: now - boot });
    draw();
    const deg = a => (a * 180 / Math.PI).toFixed(1).padStart(5, " ");
    document.querySelectorAll("[data-read=rot]").forEach(el => (el.textContent = `YAW ${deg(U.yaw)}° · PITCH ${deg(U.pitch)}°`));
    if (!document.hidden && (g < 1 || tilting)) kick(); // at rest: stop
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    if (slot && obj) { const r = slot.getBoundingClientRect(); const o2 = getObj(slot.dataset.slot, r.width, r.height); if (o2 !== obj) { obj = o2; if (gl) { upload("aLocal", obj.P); upload("aNormal", obj.Nm); } } }
    kick();
  }
  function pointer(e) {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType === "mouse" ? 1 : 0;
    if (TILT && slot && !reduce.matches) {
      const r = slot.getBoundingClientRect(), inside = e.clientX > r.left - 80 && e.clientX < r.right + 80 && e.clientY > r.top - 80 && e.clientY < r.bottom + 80;
      tilt.tx = inside ? ((e.clientX - r.left) / r.width - 0.5) * 0.5 : 0; tilt.ty = inside ? -((e.clientY - r.top) / r.height - 0.5) * 0.35 : 0;
    }
    kick();
  }

  if (gl) initGL();
  readColors();
  const route = async () => { await ready; const hsh = location.hash.slice(1); show(["work", "writing", "cv", "contact"].includes(hsh) ? hsh : "index"); };
  addEventListener("hashchange", route);
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.on = 0; tilt.tx = tilt.ty = 0; kick(); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColors(); kick(); });
  const tb = document.getElementById("theme");
  if (tb) tb.addEventListener("click", () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === "dark" ? "light" : "dark"; readColors(); kick(); });
  // header clock in UTC, like SYNRA's (no city: the site shows no location)
  const clk = document.querySelector("[data-read=utc]");
  if (clk) { const tick = () => (clk.textContent = `UTC ${new Date().toISOString().slice(11, 19)}`); tick(); setInterval(tick, 1000); }
  window.__field = { N, gl: !!gl, idle: () => raf === 0 };
  resize(); route();
}
