// 3D particle field: one WebGL2 canvas fixed behind the page. Each page names a slot ([data-slot=shape]).
// Every shape is a living 3D object: a function of (particle index, time) that returns a 3D point.
// The CPU evaluates the shape, rotates and projects it into the slot, and morphs every particle from
// wherever it is on screen right now (so a morph can be interrupted mid-way) to its new target.
// The GPU draws round, depth-sized dots and pushes them away from the pointer.
{
  const cv = document.getElementById("dots");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 759px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  const gl = cv.getContext("webgl2", { antialias: false, premultipliedAlpha: true, alpha: true });
  const ctx2d = gl ? null : cv.getContext("2d");
  const N = gl ? (small ? 7000 : 16000) : 2500;

  // stable per-particle randoms
  const R = new Float32Array(N * 4);
  { let s = 20261213; for (let i = 0; i < R.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; R[i] = s / 4294967296; } }

  const TAU = Math.PI * 2, F = 900; // F: perspective focal length in px
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const o = { x: 0, y: 0, z: 0, a: 1, acc: 0 }; // shape output scratch
  function rotY(a) { const c = Math.cos(a), s = Math.sin(a), x = o.x * c + o.z * s; o.z = -o.x * s + o.z * c; o.x = x; }
  function rotX(a) { const c = Math.cos(a), s = Math.sin(a), y = o.y * c - o.z * s; o.z = o.y * s + o.z * c; o.y = y; }
  function rotZ(a) { const c = Math.cos(a), s = Math.sin(a), x = o.x * c - o.y * s; o.y = o.x * s + o.y * c; o.x = x; }

  // ---------------- shapes: (i, t, w, h) -> o (centred on the slot, px; +z is away from the viewer) ----------------
  const cube = n => Math.ceil(Math.cbrt(n));

  // Home: a spinning vortex swallows scattered events, a thin stream carries them out,
  // and they settle into a slowly turning block of records with a write-wave running through it.
  function settle(i, t, w, h) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2], r4 = R[i * 4 + 3];
    const nV = Math.floor(N * 0.6), nS = Math.floor(N * 0.05);
    if (i < nV) {
      const u = (r1 + t * (0.035 + 0.03 * r2)) % 1;
      const rad = 0.44 * h * Math.pow(1 - u, 1.6) + 2 + r4 * 6 * (1 - u);
      const ang = r3 * TAU + u * 16 + t * 1.2;
      o.x = -0.5 * w + u * 0.5 * w; o.y = rad * Math.cos(ang); o.z = rad * Math.sin(ang);
      o.a = 0.18 + 0.75 * u * u; o.acc = (i % 211 === 0 && u > 0.7) ? 1 : 0;
    } else if (i < nV + nS) {
      const u = (r1 + t * 0.3) % 1;
      o.x = 0.0 * w + u * 0.14 * w; o.y = (r2 - 0.5) * 3; o.z = (r3 - 0.5) * 3; o.a = 0.9; o.acc = r4 < 0.04 ? 1 : 0;
    } else {
      const j = i - nV - nS, n = N - nV - nS, g = cube(n);
      const ix = j % g, iy = Math.floor(j / g) % g, iz = Math.floor(j / (g * g));
      const L = Math.min(0.26 * w, 0.56 * h), st = L / (g - 1);
      o.x = (ix - (g - 1) / 2) * st; o.y = (iy - (g - 1) / 2) * st; o.z = (iz - (g - 1) / 2) * st;
      rotY(t * 0.3 + 0.5); rotX(0.42);
      o.x += 0.29 * w;
      const wave = 0.5 + 0.5 * Math.sin(iy * 0.55 - t * 2.4);
      o.a = 0.22 + 0.6 * wave; o.acc = ((r4 + t * 0.08) % 1) > 0.9965 ? 1 : 0;
      return;
    }
    rotY(-0.38 + Math.sin(t * 0.3) * 0.12); rotX(0.18); rotZ(Math.sin(t * 0.4) * 0.06);
  }

  // Work: a lattice of records. A fault plane sweeps through it and throws events out of place;
  // one worker's layer drops away, fades, then climbs back in. Self-healing on a loop.
  function fault(i, t, w, h) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2];
    const g = cube(N), ix = i % g, iy = Math.floor(i / g) % g, iz = Math.floor(i / (g * g));
    const L = 0.68 * Math.min(w, h * 1.15), st = L / (g - 1);
    o.x = (ix - (g - 1) / 2) * st + (r1 - 0.5) * st * 0.15; o.y = (iy - (g - 1) / 2) * st + (r2 - 0.5) * st * 0.15; o.z = (iz - (g - 1) / 2) * st + (r3 - 0.5) * st * 0.15;
    const ph = (t / 7) % 1, px = (-0.9 + 1.8 * ph) * L, d = (o.x - px) / (0.07 * L);
    const hit = Math.exp(-d * d / 2);
    o.z += hit * (r1 - 0.5) * L * 0.9; o.y += hit * (r2 - 0.5) * L * 0.35;
    o.acc = hit > 0.55 && r3 < 0.12 ? 1 : 0;
    o.a = 0.62 + 0.3 * hit;
    if (ix === Math.floor(g * 0.68)) {
      const drop = sstep(0.12, 0.32, ph) * (1 - sstep(0.62, 0.86, ph));
      o.y += drop * L * 0.42 + drop * (r2 - 0.5) * 20; o.a *= 1 - 0.8 * drop;
    }
    rotY(t * 0.22 + 0.7); rotX(-0.5);
  }

  // Writing: an open book of dotted lines; a page keeps turning, its far edge lagging like paper.
  function lines(i, t, w, h) {
    const r4 = R[i * 4 + 3];
    const W = 0.47 * w, H = 0.86 * h, rows = 13;
    const nL = Math.floor(N * 0.3), nR = Math.floor(N * 0.3);
    let part, j, n;
    if (i < nL) { part = 0; j = i; n = nL; } else if (i < nL + nR) { part = 1; j = i - nL; n = nR; } else { part = 2; j = i - nL - nR; n = N - nL - nR; }
    const per = Math.floor(n / rows), row = Math.min(rows - 1, Math.floor(j / per)), col = j % per;
    const len = row === rows - 1 ? 0.45 : 0.82 + 0.18 * ((Math.sin(row * 12.99 + part) * 43758.5) % 1 + 1) % 1;
    const u = 0.06 + 0.88 * len * (col / per), v = row / (rows - 1);
    const gap = ((u * 10 + row * 0.37 + part * 0.21) % 1) < 0.1;
    const d = u * W, y = (v - 0.5) * H + (j % 2) * 2.2;
    let a;
    if (part === 0) a = Math.PI + 0.26;
    else if (part === 1) a = -0.26;
    else {
      const f = (t / 6) % 1, k = sstep(0.12, 0.88, f);
      a = -0.26 + (Math.PI + 0.52) * k - 0.75 * Math.sin(Math.PI * k) * u;
    }
    o.x = d * Math.cos(a); o.y = y; o.z = -d * Math.sin(a);
    o.a = gap ? 0.04 : 0.62 + 0.3 * r4;
    o.acc = part === 2 && row === 0 && u < 0.3 && !gap ? 1 : 0;
    rotX(-0.42); rotY(Math.sin(t * 0.25) * 0.2);
  }

  // CV: a double helix along the page, turning; four rungs in the accent, one per role.
  function rule(i, t, w, h) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2];
    const Rr = 0.36 * h, turns = Math.max(3, w / (h * 3)), nr = Math.round(turns * 5), marks = [0.08, 0.36, 0.62, 0.86];
    if (i < N * 0.78) {
      const s = r1, strand = i % 2, ang = s * TAU * turns + t * 0.9 + strand * Math.PI;
      o.x = (s - 0.5) * w * 0.98; o.y = Rr * Math.cos(ang) + (r2 - 0.5) * 2; o.z = Rr * Math.sin(ang) + (r3 - 0.5) * 2;
      o.a = 0.75; o.acc = 0;
    } else {
      const k = i % nr, s = (k + 0.5) / nr, q = 2 * r3 - 1, ang = s * TAU * turns + t * 0.9;
      o.x = (s - 0.5) * w * 0.98; o.y = Rr * Math.cos(ang) * q; o.z = Rr * Math.sin(ang) * q;
      const m = marks.some(mk => Math.round(mk * nr - 0.5) === k);
      o.a = m ? 1 : 0.35; o.acc = m ? 1 : 0;
    }
  }

  // Contact: two linked rings (a Hopf link) with dots flowing round them, and one bright message travelling.
  function ring(i, t, w, h) {
    const r1 = R[i * 4], r2 = R[i * 4 + 1];
    const m = Math.min(w, h * 1.3), Rr = 0.27 * m, tube = 0.06 * m, nA = Math.floor(N * 0.47), nB = Math.floor(N * 0.47);
    const ph = r2 * TAU;
    if (i < nA) {
      const th = r1 * TAU + t * 0.28, rr = Rr + tube * Math.cos(ph);
      o.x = rr * Math.cos(th) - Rr * 0.5; o.y = rr * Math.sin(th); o.z = tube * Math.sin(ph); o.a = 0.6; o.acc = 0;
    } else {
      const msg = i >= nA + nB, th = msg ? t * 1.4 - r1 * r1 * 1.6 : r1 * TAU - t * 0.28, tb = msg ? tube * 0.5 : tube, rr = Rr + tb * Math.cos(ph);
      o.x = rr * Math.cos(th) + Rr * 0.5; o.y = tb * Math.sin(ph); o.z = rr * Math.sin(th); o.a = msg ? 1 - r1 * 0.8 : 0.6; o.acc = msg ? 1 : 0;
    }
    rotY(t * 0.2); rotX(0.55 + 0.18 * Math.sin(t * 0.3)); rotZ(-0.2);
  }

  const SHAPES = { settle, fault, lines, rule, ring };

  // ---------------- engine ----------------
  const DUR = 1.5, SPREAD = 0.55;
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const cur = new Float32Array(N * 4), snap = new Float32Array(N * 4), delay = new Float32Array(N);
  const buf = new Float32Array(N * 5); // x, y, size, alpha, accent
  let slot = null, shapeFn = settle, t0 = -99, first = true, raf = 0, dpr = 1, col = {};
  let mouse = { x: -9999, y: -9999, on: 0, tx: -9999, ty: -9999 };
  const clock = () => (reduce.matches ? 3.0 : performance.now() / 1000);

  const T = new Float32Array(5); // target scratch: x, y, size, alpha, accent
  function target(i, t, r) {
    shapeFn(i, t, r.width, r.height);
    const k = F / (F + o.z), m = Math.min(r.width, r.height);
    const depth = Math.min(1, Math.max(0.25, 0.7 - o.z / (m * 0.9)));
    T[0] = r.left + r.width / 2 + o.x * k; T[1] = r.top + r.height / 2 + o.y * k;
    T[2] = (small ? 1.9 : 2.1) * k * (0.8 + 0.4 * R[i * 4 + 3]); T[3] = o.a * depth; T[4] = o.acc;
    return T;
  }

  function show(name) {
    document.querySelectorAll(".view").forEach(v => (v.hidden = v.dataset.view !== name));
    document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.dataset.go === name));
    scrollTo(0, 0);
    slot = document.querySelector(`.view[data-view="${name}"] [data-slot]`);
    shapeFn = SHAPES[slot.dataset.slot];
    const r = slot.getBoundingClientRect(), t = clock();
    for (let i = 0; i < N; i++) {
      target(i, t, r);
      if (first) { // first load: dots start as one thin line through the box, invisible, then open into the object
        cur[i * 4] = r.left + R[i * 4 + 1] * r.width; cur[i * 4 + 1] = r.top + r.height / 2 + (R[i * 4 + 2] - 0.5) * 4;
        cur[i * 4 + 2] = 1.5; cur[i * 4 + 3] = 0;
      }
      snap.set(cur.subarray(i * 4, i * 4 + 4), i * 4); // snapshot = wherever the dot is on screen now, mid-flight or not
      delay[i] = Math.min(1, Math.max(0, (T[0] - r.left) / r.width)) * SPREAD + R[i * 4] * 0.25;
    }
    first = false;
    t0 = reduce.matches ? -99 : performance.now() / 1000;
    kick();
  }

  function frame() {
    raf = 0;
    if (!slot) return;
    const now = performance.now() / 1000, t = clock(), r = slot.getBoundingClientRect();
    const visible = r.bottom > -60 && r.top < innerHeight + 60;
    let busy = false;
    mouse.x += (mouse.tx - mouse.x) * 0.18; mouse.y += (mouse.ty - mouse.y) * 0.18;
    for (let i = 0; i < N; i++) {
      let k = (now - t0 - delay[i]) / DUR; k = k < 0 ? 0 : k > 1 ? 1 : k;
      if (k < 1) busy = true;
      target(i, t, r); const e = ease(k), fl = Math.sin(k * Math.PI);
      const r1 = R[i * 4], r2 = R[i * 4 + 1], r3 = R[i * 4 + 2], r4 = R[i * 4 + 3];
      // mid-flight the dots swirl like dust before they land (part of the shown position, so an interrupted morph starts from here)
      const amp = fl * (50 + 140 * r3);
      const sx = Math.sin(now * 1.3 + r1 * 20) * Math.cos(now * 0.7 + r2 * 9) * amp;
      const sy = Math.cos(now * 1.1 + r2 * 17) * Math.sin(now * 0.9 + r4 * 7) * amp;
      const b = i * 4;
      cur[b] = snap[b] + (T[0] - snap[b]) * e + sx;
      cur[b + 1] = snap[b + 1] + (T[1] - snap[b + 1]) * e + sy;
      cur[b + 2] = snap[b + 2] + (T[2] - snap[b + 2]) * e;
      cur[b + 3] = snap[b + 3] + (T[3] - snap[b + 3]) * e;
      const q = i * 5;
      buf[q] = cur[b]; buf[q + 1] = cur[b + 1]; buf[q + 2] = cur[b + 2]; buf[q + 3] = cur[b + 3]; buf[q + 4] = T[4] && k > 0.6 ? 1 : 0;
    }
    draw();
    if (!document.hidden && (busy || (visible && !reduce.matches))) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  // ---------------- drawing ----------------
  let prog, vbo, U = {};
  function initGL() {
    const vs = `#version 300 es
      in vec2 aPos; in float aSize; in float aAlpha; in float aAcc;
      uniform vec2 uRes; uniform float uDpr; uniform vec3 uMouse;
      out float vA; out float vAcc;
      void main() {
        vec2 p = aPos, d = p - uMouse.xy;
        float push = uMouse.z * exp(-dot(d, d) / (2.0 * 85.0 * 85.0));
        p += normalize(d + 1e-4) * push * 34.0;
        vec2 c = p / uRes * 2.0 - 1.0;
        gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
        gl_PointSize = aSize * uDpr * (1.0 + aAcc * 0.9 + push * 0.5);
        vA = aAlpha * (1.0 + push * 0.6); vAcc = aAcc;
      }`;
    const fs = `#version 300 es
      precision mediump float;
      in float vA; in float vAcc; uniform vec3 uInk; uniform vec3 uAccent; uniform float uGain; out vec4 outColor;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.28, r) * clamp(vA * uGain, 0.0, 1.0);
        vec3 c = mix(uInk, uAccent, vAcc);
        outColor = vec4(c * a, a);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
    gl.useProgram(prog);
    vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    const attr = (name, size, off) => { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 20, off); };
    attr("aPos", 2, 0); attr("aSize", 1, 8); attr("aAlpha", 1, 12); attr("aAcc", 1, 16);
    ["uRes", "uDpr", "uMouse", "uInk", "uAccent", "uGain"].forEach(n => (U[n] = gl.getUniformLocation(prog, n)));
    gl.enable(gl.BLEND);
  }
  const hex = s => { s = s.trim().replace("#", ""); return [0, 2, 4].map(j => parseInt(s.slice(j, j + 2), 16) / 255); };
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    col = { ink: cs.getPropertyValue("--ink").trim(), accent: cs.getPropertyValue("--accent").trim(), dark: hex(cs.getPropertyValue("--paper"))[0] < 0.5 };
  }
  function draw() {
    if (gl) {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      // dark: additive glow; light: ordinary ink on paper
      if (col.dark) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(U.uRes, innerWidth, innerHeight); gl.uniform1f(U.uDpr, dpr);
      gl.uniform3f(U.uMouse, mouse.x, mouse.y, reduce.matches ? 0 : mouse.on);
      gl.uniform3fv(U.uInk, hex(col.ink)); gl.uniform3fv(U.uAccent, hex(col.accent)); gl.uniform1f(U.uGain, col.dark ? 0.8 : 0.9);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf);
      gl.drawArrays(gl.POINTS, 0, N);
    } else {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0); ctx2d.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = 0; i < N; i++) {
        const q = i * 5, s = buf[q + 2];
        ctx2d.globalAlpha = Math.min(1, buf[q + 3]); ctx2d.fillStyle = buf[q + 4] ? col.accent : col.ink;
        ctx2d.fillRect(buf[q] - s / 2, buf[q + 1] - s / 2, s, s);
      }
      ctx2d.globalAlpha = 1;
    }
  }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    kick();
  }

  if (gl) initGL();
  readColors();
  const route = () => { const hsh = location.hash.slice(1); show(["work", "writing", "cv", "contact"].includes(hsh) ? hsh : "index"); };
  addEventListener("hashchange", route);
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  addEventListener("pointermove", e => { mouse.tx = e.clientX; mouse.ty = e.clientY; if (mouse.on === 0) { mouse.x = e.clientX; mouse.y = e.clientY; } mouse.on = 1; kick(); }, { passive: true });
  document.addEventListener("pointerleave", () => (mouse.on = 0));
  document.addEventListener("visibilitychange", kick);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColors(); kick(); });
  const tb = document.getElementById("theme");
  if (tb) tb.addEventListener("click", () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === "dark" ? "light" : "dark"; readColors(); kick(); });
  window.__field = { N, gl: !!gl };
  resize(); route();
}
