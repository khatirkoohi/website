// Still frames of the dust objects at rest, for the no-JavaScript images and the link preview.
// points() builds an object with src/scripts/dust/core.ts and places every dot with its shown() at rest
// (no spin, no tilt, morph finished), so position, size and rim-lit alpha match the engine. Picture objects need
// their Picture from loadPicture(), which decodes the image in the browser page the same way the site does.
// drawDots() runs in the browser page and draws them as round dots the way the engine's shader does.
import { readFile } from "node:fs/promises";
import { analysePicture, buildObject, dotSize, fieldSize, fillMeta, makeRandoms, PICTURE_SIZE, PICTURES, shown } from "../src/scripts/dust/core.ts";

// Picture of a picture object (from public/), decoded at PICTURE_SIZE in `page`; null for maths objects.
export async function loadPicture(page, name) {
  if (!(name in PICTURES)) return null;
  const file = new URL(`../public${PICTURES[name]}`, import.meta.url);
  const dataUrl = `data:image/webp;base64,${(await readFile(file)).toString("base64")}`;
  const rgba = await page.evaluate(
    async ([src, s]) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      const c = document.createElement("canvas");
      c.width = c.height = s;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(im, 0, 0, s, s);
      return Array.from(x.getImageData(0, 0, s, s).data);
    },
    [dataUrl, PICTURE_SIZE],
  );
  return analysePicture(new Uint8ClampedArray(rgba));
}

// phone: the engine's small-screen field (26,000 dots, larger dots); otherwise 60,000.
export function points(name, w, h, phone, pic = null) {
  const N = fieldSize(true, phone), R = makeRandoms(N), size = dotSize(phone);
  const obj = buildObject(name, w, h, N, pic), meta = new Float32Array(N * 4), from = new Float32Array(N * 4), S = new Float32Array(4);
  fillMeta(obj, R, w, meta);
  const U = { cx: w / 2, cy: h / 2, w, h, yaw: 0, pitch: 0, t: 1e3, now: 0 };
  const pts = new Array(N * 5);
  for (let i = 0; i < N; i++) {
    shown(i, U, obj, meta, from, R, size, S);
    pts[i * 5] = S[0];
    pts[i * 5 + 1] = S[1];
    pts[i * 5 + 2] = S[2];
    pts[i * 5 + 3] = S[3];
    pts[i * 5 + 4] = meta[i * 4 + 1]; // accent, shown once a dot has landed
  }
  return pts;
}

// In the page: draws pts (x, y, size, alpha, accent per dot) onto canvas at dpr. Like the shader, each dot is a disc
// of max(1 device px, size x (1 + 0.8 for accent dots)), opaque to 0.2 of its size and fading out by 0.5
// (smoothstep(0.5, 0.2, r)), with alpha x gain (0.62 light, 0.42 dark). Light: ink over paper; dark: additive.
export function drawDots({ canvas, pts, w, h, dpr, ink, accent, dark }) {
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
  const gain = dark ? 0.42 : 0.62;
  const rgb = (hex) => [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16)).join(",");
  const inkRgb = rgb(ink), accRgb = rgb(accent);
  for (let i = 0; i < pts.length; i += 5) {
    const x = pts[i], y = pts[i + 1], acc = pts[i + 4];
    const d = Math.max(1 / dpr, pts[i + 2] * (1 + acc * 0.8)), a = Math.min(1, Math.max(0, pts[i + 3] * gain));
    if (!(a > 0) || !Number.isFinite(x + y + d)) continue; // non-finite dots are dropped, as the GPU drops them
    const c = acc ? accRgb : inkRgb;
    const g = ctx.createRadialGradient(x, y, 0, x, y, d / 2);
    g.addColorStop(0, `rgba(${c},${a})`);
    g.addColorStop(0.4, `rgba(${c},${a})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, d / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
