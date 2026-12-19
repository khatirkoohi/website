// The dust field, ported from design/motion/field-v3.js: one WebGL2 canvas fixed behind every page. Each page names
// a slot ([data-slot=name]) and the field shows that object there. The GPU does the per-frame work (rotate, project,
// light, morph, swirl). Objects are built in a Web Worker, once per slot name and rounded size. At a page change the
// CPU works out where every dot is shown at that moment, so a morph can be interrupted mid-way. At rest no frames
// are drawn. Without WebGL2 a 2D canvas draws fewer, square dots with the same maths.
import {
  analysePicture, buildObject, DUR, ease, fieldSize, fillMeta, GAIN_DARK, GAIN_LIGHT, isObjName, JITTER, LD, makeRandoms,
  PICTURE_SIZE, PICTURES, shown, SPIN, SPREAD, dotSize, type Obj, type ObjName, type Picture, type Uniforms,
} from "./core";

const TILT = true; // the object leans a little toward the pointer; false keeps it fully still
const CACHE_MAX = 6;

const VS = `#version 300 es
in vec3 aLocal; in vec3 aNormal; in vec4 aFrom; in vec4 aMeta; in vec4 aRnd;
uniform vec2 uRes; uniform float uDpr; uniform vec4 uSlot; uniform vec2 uRot; uniform float uT; uniform float uNow; uniform float uSize; uniform vec3 uMouse; uniform vec3 uLD;
out float vA; out float vAcc;
float ease(float k) { float u = 1.0 - k; return 1.0 - u * u * u; }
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

const hexInto = (s: string, out: Float32Array) => {
  s = s.trim().replace("#", "");
  for (let j = 0; j < 3; j++) out[j] = parseInt(s.slice(j * 2, j * 2 + 2), 16) / 255;
};
const keyOf = (name: string, w: number, h: number) => `${name}:${Math.round(w)}x${Math.round(h)}`;
const deg = (a: number) => ((a * 180) / Math.PI).toFixed(1).padStart(5, " ");

export function startDust(cv: HTMLCanvasElement) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 759px)").matches;
  const gl = cv.getContext("webgl2", { antialias: false, premultipliedAlpha: true, alpha: true });
  const ctx2d = gl ? null : cv.getContext("2d");
  if (!gl && !ctx2d) return;
  const N = fieldSize(!!gl, small), R = makeRandoms(N), size = dotSize(small);

  const from = new Float32Array(N * 4); // where each dot starts its morph: x, y, size, alpha
  const snap = new Float32Array(N * 4); // scratch for the snapshot at a page change
  const meta = new Float32Array(N * 4); // alpha, accent, size factor, delay
  const S = new Float32Array(4); // shown() scratch
  const U: Uniforms = { cx: 0, cy: 0, w: 1, h: 1, yaw: 0, pitch: 0, t: 99, now: 0 }; // last drawn uniforms
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 }, mouse = { x: -9999, y: -9999, on: 0 };
  const ink = new Float32Array(3), accent = new Float32Array(3);
  let inkCss = "", accentCss = "", dark = false;
  let obj: Obj | null = null, objKey = "", slot: HTMLElement | null = null, pending: string | null = null;
  let t0 = -1e3, raf = 0, dpr = 1, first = true, faded = false;
  const boot = performance.now() / 1000;

  // ---- building objects: in the worker when it works, else on the main thread; cached by name and rounded size ----
  const cache = new Map<string, Obj>(), building = new Map<string, Promise<Obj>>();
  const waiting = new Map<number, (o: Obj | null) => void>();
  let worker: Worker | null = null, jobId = 0;
  try {
    worker = new Worker(new URL("./build.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; P: Float32Array; Nm: Float32Array; M: Float32Array; spin?: number }>) => {
      const m = e.data;
      waiting.get(m.id)?.({ P: m.P, Nm: m.Nm, M: m.M, spin: m.spin });
      waiting.delete(m.id);
    };
    worker.onerror = () => {
      worker = null;
      for (const done of waiting.values()) done(null);
      waiting.clear();
    };
  } catch {
    worker = null;
  }
  const pictures = new Map<string, Promise<Picture | null>>();
  function loadPictureHere(name: keyof typeof PICTURES): Promise<Picture | null> {
    let p = pictures.get(name);
    if (!p) {
      p = new Promise((res) => {
        const im = new Image();
        im.onload = () => {
          const c = document.createElement("canvas");
          c.width = c.height = PICTURE_SIZE;
          const x = c.getContext("2d", { willReadFrequently: true });
          if (!x) return res(null);
          x.drawImage(im, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
          res(analysePicture(x.getImageData(0, 0, PICTURE_SIZE, PICTURE_SIZE).data));
        };
        im.onerror = () => res(null);
        im.src = PICTURES[name];
      });
      pictures.set(name, p);
    }
    return p;
  }
  async function buildHere(name: ObjName, w: number, h: number) {
    const pic = name in PICTURES ? await loadPictureHere(name as keyof typeof PICTURES) : null;
    return buildObject(name, w, h, N, pic);
  }
  function buildInWorker(name: ObjName, w: number, h: number): Promise<Obj> {
    if (!worker) return buildHere(name, w, h);
    const id = ++jobId;
    return new Promise<Obj | null>((res) => {
      waiting.set(id, res);
      worker!.postMessage({ id, name, w, h, N });
    }).then((o) => o ?? buildHere(name, w, h));
  }
  // Returns the cached object, or a promise of it.
  function getObj(name: ObjName, w: number, h: number): Obj | Promise<Obj> {
    const key = keyOf(name, w, h);
    const hit = cache.get(key);
    if (hit) return hit;
    let p = building.get(key);
    if (!p) {
      p = buildInWorker(name, Math.round(w), Math.round(h)).then((o) => {
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
        cache.set(key, o);
        building.delete(key);
        return o;
      });
      building.set(key, p);
    }
    return p;
  }

  // ---- background builds: once the first page has settled, build the other pages' objects one at a time ----
  type Box = "home" | "fig" | "band";
  const isBox = (b: string): b is Box => b === "home" || b === "fig" || b === "band";
  const ahead: [ObjName, Box][] = [];
  for (const item of (cv.dataset.prebuild ?? "").split(" ")) {
    const [n, b] = item.split(":");
    if (isObjName(n) && b && isBox(b)) ahead.push([n, b]);
  }
  const boxOf = (el: HTMLElement): Box => (el.closest(".band-wrap") ? "band" : el.closest(".hero-home") ? "home" : "fig");
  // Size of a box on the page that has it: measured if the current page has the same kind of box, else from the layout.
  // shortcut: the layout rule copies the CSS (hero grid 7fr/5fr with a 48 px gap, 4:3 boxes, Home square on desktop,
  // band 72 px tall, 48 on phone); if the CSS changes, a missed size is simply built on demand.
  function boxSize(box: Box): [number, number] {
    if (slot && boxOf(slot) === box) {
      const r = slot.getBoundingClientRect();
      return [r.width, r.height];
    }
    const phone = innerWidth < 760, wrap = document.querySelector("main")?.getBoundingClientRect().width ?? innerWidth;
    if (box === "band") return [wrap, phone ? 48 : 72];
    const w = phone ? wrap : ((wrap - 48) * 5) / 12;
    return [w, box === "home" && !phone ? w : w * 0.75];
  }
  let builtAhead = false;
  function buildAhead() {
    if (builtAhead || !worker) return; // only off the main thread
    builtAhead = true;
    const run = async () => {
      for (const [name, box] of ahead) {
        const [w, h] = boxSize(box);
        const got = getObj(name, w, h);
        if (got instanceof Promise) await got;
      }
    };
    if ("requestIdleCallback" in window) requestIdleCallback(() => void run());
    else setTimeout(() => void run(), 200);
  }

  // ---- GPU ----
  const B: Record<string, WebGLBuffer> = {}, L: Record<string, WebGLUniformLocation | null> = {};
  function initGL(gl: WebGL2RenderingContext) {
    const sh = (t: number, s: string) => {
      const x = gl.createShader(t)!;
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? "shader");
      return x;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    gl.useProgram(p);
    gl.bindVertexArray(gl.createVertexArray());
    const attrs: [string, number, Float32Array | null][] = [["aLocal", 3, null], ["aNormal", 3, null], ["aFrom", 4, null], ["aMeta", 4, null], ["aRnd", 4, R]];
    for (const [n, sz, data] of attrs) {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data || new Float32Array(N * sz), gl.DYNAMIC_DRAW);
      const l = gl.getAttribLocation(p, n);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 0, 0);
      B[n] = b;
    }
    for (const n of ["uRes", "uDpr", "uSlot", "uRot", "uT", "uNow", "uSize", "uMouse", "uLD", "uInk", "uAccent", "uGain"]) L[n] = gl.getUniformLocation(p, n);
    gl.enable(gl.BLEND);
  }
  const upload = (n: string, data: Float32Array) => {
    if (!gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, B[n]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  };
  const ldv = new Float32Array(LD);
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
      if (dark) gl.blendFunc(gl.ONE, gl.ONE);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(L.uRes, innerWidth, innerHeight);
      gl.uniform1f(L.uDpr, dpr);
      gl.uniform4f(L.uSlot, U.cx, U.cy, U.w, U.h);
      gl.uniform2f(L.uRot, U.yaw, U.pitch);
      gl.uniform1f(L.uT, U.t);
      gl.uniform1f(L.uNow, U.now);
      gl.uniform1f(L.uSize, size);
      gl.uniform3f(L.uMouse, mouse.x, mouse.y, reduce.matches ? 0 : mouse.on);
      gl.uniform3fv(L.uLD, ldv);
      gl.uniform3fv(L.uInk, ink);
      gl.uniform3fv(L.uAccent, accent);
      gl.uniform1f(L.uGain, dark ? GAIN_DARK : GAIN_LIGHT);
      gl.drawArrays(gl.POINTS, 0, N);
    } else if (ctx2d && obj) {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = 0; i < N; i++) {
        const s = shown(i, U, obj, meta, from, R, size, S);
        ctx2d.globalAlpha = Math.min(1, s[3]);
        ctx2d.fillStyle = meta[i * 4 + 1] && U.t - meta[i * 4 + 3] > DUR * 0.6 ? accentCss : inkCss;
        ctx2d.fillRect(s[0] - 1, s[1] - 1, 2, 2);
      }
      ctx2d.globalAlpha = 1;
    }
  }

  // ---- navigation ----
  // After each page swap: fill the dot count, then morph into the new page's object once it is built.
  // Until then the dots stay where they are. A page without a slot fades the dots out in place.
  function show() {
    document.querySelectorAll("[data-read=n]").forEach((el) => (el.textContent = `N ${N.toLocaleString("en-US")}`));
    slot = document.querySelector<HTMLElement>("[data-slot]");
    if (!slot) {
      pending = null;
      faded = true;
      cv.style.opacity = "0";
      return;
    }
    const r = slot.getBoundingClientRect(), name: ObjName = isObjName(slot.dataset.slot) ? slot.dataset.slot : "sphere";
    const key = keyOf(name, r.width, r.height);
    pending = key;
    const got = getObj(name, r.width, r.height);
    if (got instanceof Promise) got.then((o) => pending === key && start(o, key));
    else start(got, key);
  }

  function start(o: Obj, key: string) {
    if (!slot) return;
    pending = null;
    const r = slot.getBoundingClientRect();
    // snapshot: where every dot is shown right now (last drawn uniforms), before the object changes
    if (first || !obj) {
      for (let i = 0; i < N; i++) {
        snap[i * 4] = r.left + R[i * 4 + 1] * r.width;
        snap[i * 4 + 1] = r.top + r.height / 2 + (R[i * 4 + 2] - 0.5) * 4;
        snap[i * 4 + 2] = 1;
        snap[i * 4 + 3] = 0;
      }
    } else for (let i = 0; i < N; i++) snap.set(shown(i, U, obj, meta, from, R, size, S), i * 4);
    if (faded) {
      // coming back from a page without a slot: the dots fade in from where they were
      for (let i = 0; i < N; i++) snap[i * 4 + 3] = 0;
      faded = false;
      cv.style.opacity = "";
    }
    from.set(snap);
    obj = o;
    objKey = key;
    fillMeta(obj, R, r.width, meta);
    upload("aFrom", from);
    upload("aLocal", obj.P);
    upload("aNormal", obj.Nm);
    upload("aMeta", meta);
    first = false;
    t0 = reduce.matches ? -1e3 : performance.now() / 1000;
    kick();
  }

  function frame() {
    raf = 0;
    if (!slot || !obj || pending) return; // nothing to show yet, or holding until the next object is built
    const now = performance.now() / 1000, r = slot.getBoundingClientRect();
    tilt.x += (tilt.tx - tilt.x) * 0.1;
    tilt.y += (tilt.ty - tilt.y) * 0.1;
    const tilting = Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > 1e-4;
    const g = Math.min(1, Math.max(0, (now - t0) / (DUR + SPREAD + JITTER))); // 1 once the last dot has landed
    U.cx = r.left + r.width / 2;
    U.cy = r.top + r.height / 2;
    U.w = r.width;
    U.h = r.height;
    U.yaw = (obj.spin ?? SPIN) * (1 - ease(g)) + tilt.x;
    U.pitch = tilt.y;
    U.t = now - t0;
    U.now = now - boot;
    draw();
    const rot = `YAW ${deg(U.yaw)}° · PITCH ${deg(U.pitch)}°`;
    document.querySelectorAll("[data-read=rot]").forEach((el) => (el.textContent = rot));
    if (!document.hidden && (g < 1 || tilting)) kick(); // at rest: stop
    if (g >= 1) buildAhead();
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    if (slot && obj && !pending) {
      const r = slot.getBoundingClientRect(), name: ObjName = isObjName(slot.dataset.slot) ? slot.dataset.slot : "sphere";
      const key = keyOf(name, r.width, r.height);
      if (key !== objKey) {
        // the slot's rounded size changed: swap in the object built for the new size, without a morph
        const swap = (o: Obj) => {
          if (!slot || keyOf(name, slot.getBoundingClientRect().width, slot.getBoundingClientRect().height) !== key) return;
          obj = o;
          objKey = key;
          upload("aLocal", obj.P);
          upload("aNormal", obj.Nm);
          kick();
        };
        const got = getObj(name, r.width, r.height);
        if (got instanceof Promise) got.then(swap);
        else swap(got);
      }
    }
    kick();
  }

  // ---- pointer: dots move away from the mouse; the object leans toward it ----
  function pointer(e: PointerEvent) {
    if (reduce.matches) return; // no push or tilt under reduced motion, so nothing to draw
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.on = e.pointerType === "mouse" ? 1 : 0;
    if (TILT && slot) {
      const r = slot.getBoundingClientRect(),
        inside = e.clientX > r.left - 80 && e.clientX < r.right + 80 && e.clientY > r.top - 80 && e.clientY < r.bottom + 80;
      tilt.tx = inside ? ((e.clientX - r.left) / r.width - 0.5) * 0.5 : 0;
      tilt.ty = inside ? -((e.clientY - r.top) / r.height - 0.5) * 0.35 : 0;
    }
    kick();
  }
  function pointerGone() {
    mouse.on = 0;
    tilt.tx = tilt.ty = 0;
    kick();
  }

  if (gl) initGL(gl);
  readColors();
  document.addEventListener("astro:after-swap", show);
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  addEventListener("pointermove", pointer, { passive: true });
  addEventListener("pointerout", (e) => !e.relatedTarget && pointerGone(), { passive: true });
  document.addEventListener("visibilitychange", kick);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    readColors();
    kick();
  });
  resize();
  show();
}
