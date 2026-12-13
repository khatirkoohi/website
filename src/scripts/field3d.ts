// 3D particle field, ported from design/motion/field3d.js: one canvas fixed behind every page.
// Each page names a slot ([data-slot=shape]). A Web Worker evaluates the slot's living 3D shape and projects
// it into the slot (src/scripts/field3d.worker.ts); every frame the main thread morphs each particle from
// where it was last shown (so a morph can be interrupted mid-way) to its target, offset by the slot's screen
// position. WebGL2 draws round, depth-sized dots and pushes them away from the pointer; without WebGL2 a
// 2D canvas draws square dots.
import { createShapes, project, type ShapeName } from "./shapes3d";

const DUR = 1.5; // seconds per dot
const SPREAD = 0.55; // max start delay by target x (s)
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const VS = `#version 300 es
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
const FS = `#version 300 es
precision mediump float;
in float vA; in float vAcc; uniform vec3 uInk; uniform vec3 uAccent; uniform float uGain; out vec4 outColor;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.28, r) * clamp(vA * uGain, 0.0, 1.0);
  vec3 c = mix(uInk, uAccent, vAcc);
  outColor = vec4(c * a, a);
}`;

const hexInto = (s: string, out: Float32Array) => {
  s = s.trim().replace("#", "");
  for (let j = 0; j < 3; j++) out[j] = parseInt(s.slice(j * 2, j * 2 + 2), 16) / 255;
};

export function startField(cv: HTMLCanvasElement) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 759px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  const gl = cv.getContext("webgl2", { antialias: false, premultipliedAlpha: true, alpha: true });
  const ctx2d = gl ? null : cv.getContext("2d");
  if (!gl && !ctx2d) return;
  const N = gl ? (small ? 7000 : 16000) : 2500;
  const S = createShapes(N), R = S.R;

  const cur = new Float32Array(N * 4); // shown x, y, size, alpha
  const snap = new Float32Array(N * 4); // where each dot was shown when the current morph started
  const delay = new Float32Array(N);
  const buf = new Float32Array(N * 5); // x, y, size, alpha, accent: the vertex buffer
  const T = new Float32Array(5); // target scratch
  // Targets relative to the slot (x, y, size, alpha, accent per particle), for shape generation `tgen` in a tw x th slot.
  // `spare` goes to the worker and comes back filled; null while a job is in flight.
  let targets = new Float32Array(N * 5),
    spare: Float32Array | null = new Float32Array(N * 5),
    tgen = -1,
    tw = 0,
    th = 0,
    gen = 0; // bumped on every retarget
  let slot: HTMLElement | null = null,
    shapeName: ShapeName = "settle",
    t0 = -99,
    first = true,
    raf = 0,
    dpr = 1;
  const mouse = { x: -9999, y: -9999, on: 0, tx: -9999, ty: -9999 };
  const ink = new Float32Array(3), accent = new Float32Array(3);
  let inkCss = "", accentCss = "", dark = false;
  const clock = () => (reduce.matches ? 3.0 : performance.now() / 1000);

  // Fills `targets` on the main thread: at a retarget, and whenever the worker's last result is for another shape or size.
  function fillTargets(t: number, w: number, h: number) {
    const fn = S.shapes[shapeName];
    for (let i = 0; i < N; i++) {
      project(S, fn, i, t, w, h, small, T);
      targets.set(T, i * 5);
    }
    tgen = gen;
    tw = w;
    th = h;
  }

  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL("./field3d.worker.ts", import.meta.url), { type: "module" });
    worker.postMessage({ type: "init", N, small });
    worker.onmessage = (e: MessageEvent<{ gen: number; w: number; h: number; buf: Float32Array<ArrayBuffer> }>) => {
      const m = e.data;
      if (m.gen === gen) {
        spare = targets;
        targets = m.buf;
        tgen = m.gen;
        tw = m.w;
        th = m.h;
      } else spare = m.buf; // result for a page that is already gone
    };
    worker.onerror = () => {
      worker = null;
      spare = new Float32Array(N * 5);
    };
  } catch {
    worker = null;
  }

  // Asks the worker for the targets of the current shape at time t, if it is free.
  function request(t: number, w: number, h: number) {
    if (!worker || !spare) return;
    worker.postMessage({ type: "job", gen, name: shapeName, t, w, h, buf: spare }, [spare.buffer]);
    spare = null;
  }

  // After each navigation: snapshot where every dot is shown now, then retarget to the new page's slot.
  // A page without a slot fades the dots out where they are.
  function show() {
    slot = document.querySelector<HTMLElement>("[data-slot]");
    const r = slot ? slot.getBoundingClientRect() : null;
    gen++;
    if (slot) shapeName = slot.dataset.slot && slot.dataset.slot in S.shapes ? (slot.dataset.slot as ShapeName) : "settle";
    if (first && r) {
      // first load: the dots start as one thin, invisible line through the box, then open into the object
      for (let i = 0; i < N; i++) {
        cur[i * 4] = r.left + R[i * 4 + 1] * r.width;
        cur[i * 4 + 1] = r.top + r.height / 2 + (R[i * 4 + 2] - 0.5) * 4;
        cur[i * 4 + 2] = 1.5;
        cur[i * 4 + 3] = 0;
      }
      first = false;
    }
    snap.set(cur); // the shown position, mid-flight or not
    if (r) fillTargets(clock(), r.width, r.height);
    for (let i = 0; i < N; i++) {
      delay[i] = r ? Math.min(1, Math.max(0, targets[i * 5] / r.width)) * SPREAD + R[i * 4] * 0.25 : 0;
    }
    t0 = reduce.matches ? -99 : performance.now() / 1000;
    kick();
  }

  function frame() {
    raf = 0;
    const now = performance.now() / 1000,
      t = clock(),
      r = slot ? slot.getBoundingClientRect() : null;
    const visible = r !== null && r.bottom > -60 && r.top < innerHeight + 60;
    let busy = false;
    mouse.x += (mouse.tx - mouse.x) * 0.18;
    mouse.y += (mouse.ty - mouse.y) * 0.18;
    if (r && (tgen !== gen || tw !== r.width || th !== r.height)) fillTargets(t, r.width, r.height);
    const left = r ? r.left : 0, top = r ? r.top : 0;
    for (let i = 0; i < N; i++) {
      let k = (now - t0 - delay[i]) / DUR;
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      if (k < 1) busy = true;
      const b = i * 4, q = i * 5;
      if (r) {
        T[0] = targets[q] + left; T[1] = targets[q + 1] + top; T[2] = targets[q + 2]; T[3] = targets[q + 3]; T[4] = targets[q + 4];
      } else {
        T[0] = snap[b]; T[1] = snap[b + 1]; T[2] = snap[b + 2]; T[3] = 0; T[4] = 0;
      }
      if (k === 1) {
        // landed: on the target (ease 1, no swirl)
        cur[b] = T[0]; cur[b + 1] = T[1]; cur[b + 2] = T[2]; cur[b + 3] = T[3];
      } else if (k === 0) {
        // not started: where it was shown (ease 0, no swirl)
        cur[b] = snap[b]; cur[b + 1] = snap[b + 1]; cur[b + 2] = snap[b + 2]; cur[b + 3] = snap[b + 3];
      } else {
        const e = ease(k), fl = Math.sin(k * Math.PI);
        // mid-flight the dots swirl like dust before they land (part of the shown position, so an interrupted morph starts from here)
        const amp = r ? fl * (50 + 140 * R[b + 2]) : 0;
        let sx = 0, sy = 0;
        if (amp !== 0) {
          const r1 = R[b], r2 = R[b + 1], r4 = R[b + 3];
          sx = Math.sin(now * 1.3 + r1 * 20) * Math.cos(now * 0.7 + r2 * 9) * amp;
          sy = Math.cos(now * 1.1 + r2 * 17) * Math.sin(now * 0.9 + r4 * 7) * amp;
        }
        cur[b] = snap[b] + (T[0] - snap[b]) * e + sx;
        cur[b + 1] = snap[b + 1] + (T[1] - snap[b + 1]) * e + sy;
        cur[b + 2] = snap[b + 2] + (T[2] - snap[b + 2]) * e;
        cur[b + 3] = snap[b + 3] + (T[3] - snap[b + 3]) * e;
      }
      buf[q] = cur[b];
      buf[q + 1] = cur[b + 1];
      buf[q + 2] = cur[b + 2];
      buf[q + 3] = cur[b + 3];
      buf[q + 4] = T[4] && k > 0.6 ? 1 : 0;
    }
    draw();
    // keep running while morphing, or while the slot is on screen (the shapes are alive); stop otherwise
    if (!document.hidden && (busy || (visible && !reduce.matches))) {
      if (r && !reduce.matches) request(t, r.width, r.height);
      kick();
    }
  }

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // ---- drawing ----
  let vbo: WebGLBuffer | null = null;
  const U: Record<string, WebGLUniformLocation | null> = {};
  function initGL(gl: WebGL2RenderingContext) {
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    const attr = (name: string, size: number, off: number) => {
      const l = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, 20, off);
    };
    attr("aPos", 2, 0);
    attr("aSize", 1, 8);
    attr("aAlpha", 1, 12);
    attr("aAcc", 1, 16);
    for (const n of ["uRes", "uDpr", "uMouse", "uInk", "uAccent", "uGain"]) U[n] = gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND);
  }

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    inkCss = cs.getPropertyValue("--ink").trim();
    accentCss = cs.getPropertyValue("--accent").trim();
    hexInto(inkCss, ink);
    hexInto(accentCss, accent);
    const paper = new Float32Array(3);
    hexInto(cs.getPropertyValue("--paper"), paper);
    dark = paper[0] < 0.5;
  }

  function draw() {
    if (gl) {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // dark: additive glow; light: ordinary ink on paper
      if (dark) gl.blendFunc(gl.ONE, gl.ONE);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(U.uRes, innerWidth, innerHeight);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform3f(U.uMouse, mouse.x, mouse.y, reduce.matches ? 0 : mouse.on);
      gl.uniform3fv(U.uInk, ink);
      gl.uniform3fv(U.uAccent, accent);
      gl.uniform1f(U.uGain, dark ? 0.8 : 0.9);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf);
      gl.drawArrays(gl.POINTS, 0, N);
    } else if (ctx2d) {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = 0; i < N; i++) {
        const q = i * 5, s = buf[q + 2];
        ctx2d.globalAlpha = Math.min(1, buf[q + 3]);
        ctx2d.fillStyle = buf[q + 4] ? accentCss : inkCss;
        ctx2d.fillRect(buf[q] - s / 2, buf[q + 1] - s / 2, s, s);
      }
      ctx2d.globalAlpha = 1;
    }
  }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    kick();
  }

  // ---- pointer: dots near it move away (mouse and pen on hover, touch only while a finger moves) ----
  function pointerMove(e: PointerEvent) {
    if (reduce.matches) return;
    mouse.tx = e.clientX;
    mouse.ty = e.clientY;
    if (mouse.on === 0) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    }
    mouse.on = 1;
    kick();
  }
  function pointerOff() {
    mouse.on = 0;
    kick();
  }

  if (gl) initGL(gl);
  readColors();
  document.addEventListener("astro:after-swap", show);
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  addEventListener("pointermove", pointerMove, { passive: true });
  addEventListener("pointerup", (e) => e.pointerType === "touch" && pointerOff(), { passive: true });
  addEventListener("pointercancel", pointerOff, { passive: true });
  addEventListener("pointerout", (e) => !e.relatedTarget && pointerOff(), { passive: true });
  document.addEventListener("visibilitychange", kick);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    readColors();
    kick();
  });
  (window as unknown as { __field: object }).__field = { N, gl: !!gl };
  resize();
  show();
}
