// Still frames of the 3D dot figures, for the no-JavaScript images and the link preview.
// points() evaluates a shape at t = 3 with the engine's projection, dot size and alpha (src/scripts/shapes3d.ts);
// drawDots() runs in the browser page and draws them as round dots the way the engine's shader does.
import { createShapes, project } from "../src/scripts/shapes3d.ts";

export const STILL_T = 3;

// phone: the engine's small-screen field (7,000 particles, smaller dots); otherwise 16,000.
export function points(name, w, h, phone) {
  const N = phone ? 7000 : 16000;
  const S = createShapes(N), out = new Float32Array(5), pts = new Array(N * 5);
  for (let i = 0; i < N; i++) {
    project(S, S.shapes[name], i, STILL_T, w, h, phone, out);
    for (let j = 0; j < 5; j++) pts[i * 5 + j] = out[j];
  }
  return pts;
}

// In the page: draws pts (x, y, size, alpha, accent per dot) onto canvas at dpr. Each dot is a disc of the
// shader's size (larger for accent dots), opaque to 0.28 of its size and fading out by 0.5, like smoothstep(0.5, 0.28, r).
// Light: ink over paper; dark: additive, as the engine blends.
export function drawDots({ canvas, pts, w, h, dpr, ink, accent, dark }) {
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
  const gain = dark ? 0.8 : 0.9;
  const rgb = (hex) => [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16)).join(",");
  const inkRgb = rgb(ink), accRgb = rgb(accent);
  for (let i = 0; i < pts.length; i += 5) {
    const x = pts[i], y = pts[i + 1], acc = pts[i + 4];
    const d = pts[i + 2] * (1 + acc * 0.9), a = Math.min(1, Math.max(0, pts[i + 3] * gain));
    if (a <= 0) continue;
    const c = acc ? accRgb : inkRgb;
    const g = ctx.createRadialGradient(x, y, 0, x, y, d / 2);
    g.addColorStop(0, `rgba(${c},${a})`);
    g.addColorStop(0.56, `rgba(${c},${a})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, d / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
