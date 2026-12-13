// Evaluates the dot field's 3D shape off the main thread. Each request fills a transferred Float32Array with
// N targets (x, y relative to the slot's top-left, size, alpha, accent) and sends it back.
import { createShapes, project, type ShapeName, type Shapes } from "./shapes3d";

type Init = { type: "init"; N: number; small: boolean };
type Job = { type: "job"; gen: number; name: ShapeName; t: number; w: number; h: number; buf: Float32Array<ArrayBuffer> };

let S: Shapes | null = null;
let small = false;
const T = new Float32Array(5);

self.onmessage = (e: MessageEvent<Init | Job>) => {
  const m = e.data;
  if (m.type === "init") {
    S = createShapes(m.N);
    small = m.small;
    return;
  }
  if (!S) return;
  const fn = S.shapes[m.name], out = m.buf;
  for (let i = 0; i < S.N; i++) {
    project(S, fn, i, m.t, m.w, m.h, small, T);
    out.set(T, i * 5);
  }
  (self as unknown as Worker).postMessage({ gen: m.gen, t: m.t, w: m.w, h: m.h, buf: out }, [out.buffer]);
};
