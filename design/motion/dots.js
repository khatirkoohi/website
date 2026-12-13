// Dot figures. Every shape returns exactly N points inside a w x h box,
// so any shape can morph into any other (same particle count, index-matched).
(function (root) {
  const N = 1800;

  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  // Home: scattered events on the left funnel through a gate and leave as an ordered grid of settled records.
  function settle(w, h, r) {
    const pts = [], gx = w * 0.47, cy = h * 0.5;
    const nGrid = 840, nQueue = 36, nScatter = N - nGrid - nQueue;
    for (let i = 0; i < nScatter; i++) {
      const u = Math.pow(r(), 0.75), x = gx - u * (gx - w * 0.02);
      const spread = h * 0.40 * (0.08 + u);
      const y = cy + gauss(r) * spread * 0.45;
      pts.push({ x, y, a: 0.35 + 0.6 * (1 - u), acc: false });
    }
    for (let i = 0; i < nQueue; i++) {
      const x = gx + (i / nQueue) * w * 0.07; pts.push({ x, y: cy + gauss(r) * 1.2, a: 0.9, acc: i % 12 === 5 });
    }
    const cols = 28, rows = 30, x0 = w * 0.58, x1 = w * 0.98, y0 = cy - h * 0.34, y1 = cy + h * 0.34;
    for (let i = 0; i < nGrid; i++) {
      const c = i % cols, rr = Math.floor(i / cols);
      pts.push({ x: x0 + (c / (cols - 1)) * (x1 - x0), y: y0 + (rr / (rows - 1)) * (y1 - y0), a: 0.85, acc: false });
    }
    return pts;
  }

  // Work: a grid of records with faults injected: a few displaced events and one killed worker column.
  function fault(w, h, r) {
    const pts = [], m = 0.04;
    const cols = Math.round(Math.sqrt(N * w / h)), rows = Math.ceil(N / cols);
    const killed = Math.floor(cols * 0.62);
    for (let i = 0; i < N; i++) {
      const c = i % cols, rr = Math.floor(i / cols);
      let x = w * m + (c / (cols - 1)) * w * (1 - 2 * m), y = h * m + (rr / (rows - 1)) * h * (1 - 2 * m), a = 0.8, acc = false;
      if (c === killed) { y += h * 0.06 + r() * h * 0.04; a = 0.18; }
      else if (r() < 0.012) { x += gauss(r) * 14; y += gauss(r) * 14; acc = true; a = 1; }
      pts.push({ x, y, a, acc });
    }
    return pts;
  }

  // Writing: dots set as lines of a paragraph, with word gaps and a short last line.
  function lines(w, h, r) {
    const L = 11, step = 5.2, lens = [];
    for (let l = 0; l < L; l++) lens.push(l === L - 1 ? 0.38 : 0.74 + r() * 0.26);
    const slots = [];
    for (let l = 0; l < L; l++) {
      const y = h * 0.08 + (l / (L - 1)) * h * 0.84, cells = Math.floor(lens[l] * w * 0.96 / step);
      let next = 3 + Math.floor(r() * 8);
      for (let c = 0; c < cells; c++) {
        if (c === next) { next = c + 4 + Math.floor(r() * 9); continue; }
        slots.push({ x: w * 0.02 + c * step, y, first: l === 0 && c < 14 });
      }
    }
    const pts = [];
    for (let i = 0; i < N; i++) {
      const s = slots[Math.floor(i * slots.length / N)], dup = i > 0 && slots[Math.floor((i - 1) * slots.length / N)] === s;
      pts.push({ x: s.x, y: s.y + (dup ? 5 : 0), a: dup ? 0.35 : 0.85, acc: s.first && !dup });
    }
    return pts;
  }

  // CV: the dots become a dotted rule across the page, with four markers.
  function rule(w, h, r) {
    const pts = [], marks = [0.08, 0.36, 0.62, 0.86];
    for (let i = 0; i < N; i++) {
      const t = i / N, x = w * t;
      const near = marks.some(m => Math.abs(t - m) < 0.006);
      const y = h / 2 + gauss(r) * (near ? h * 0.22 : h * 0.06);
      pts.push({ x, y, a: near ? 1 : 0.35 + r() * 0.5, acc: near });
    }
    return pts;
  }

  // Contact: an open ring seen at an angle.
  function ring(w, h, r) {
    const pts = [], cx = w / 2, cy = h / 2, R = Math.min(w, h * 1.6) * 0.36, tube = R * 0.16, tilt = 1.1;
    for (let i = 0; i < N; i++) {
      const th = r() * Math.PI * 2, ph = r() * Math.PI * 2;
      const X = (R + tube * Math.cos(ph)) * Math.cos(th), Y = (R + tube * Math.cos(ph)) * Math.sin(th), Z = tube * Math.sin(ph);
      const y2 = Y * Math.cos(tilt) - Z * Math.sin(tilt), z2 = Y * Math.sin(tilt) + Z * Math.cos(tilt);
      pts.push({ x: cx + X, y: cy + y2, a: 0.25 + 0.65 * (0.5 + z2 / (2 * (R + tube))), acc: false });
    }
    pts.slice(0, 14).forEach(p => (p.acc = true, p.a = 1));
    return pts;
  }

  const SHAPES = { settle, fault, lines, rule, ring };
  function shape(name, w, h, seed) { const r = rng(seed || 7); return SHAPES[name](w, h, r); }

  function colors(el) {
    const cs = getComputedStyle(el);
    return { ink: cs.getPropertyValue("--ink").trim(), accent: cs.getPropertyValue("--accent").trim() };
  }
  function draw(ctx, pts, col, size) {
    ctx.fillStyle = col.ink;
    for (const p of pts) { if (p.acc) continue; ctx.globalAlpha = p.a; ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size); }
    ctx.globalAlpha = 1; ctx.fillStyle = col.accent;
    for (const p of pts) if (p.acc) ctx.fillRect(p.x - size, p.y - size, size * 2, size * 2);
  }

  // Static render: every <canvas data-shape> gets its final frame (used for the mockups and the no-motion case).
  function renderStatic() {
    document.querySelectorAll("canvas[data-shape]").forEach(c => {
      const dpr = window.devicePixelRatio || 1, b = c.getBoundingClientRect();
      c.width = b.width * dpr; c.height = b.height * dpr;
      const ctx = c.getContext("2d"); ctx.scale(dpr, dpr);
      draw(ctx, shape(c.dataset.shape, b.width, b.height), colors(c), b.width < 420 ? 2 : 2.4);
    });
  }

  root.Dots = { N, shape, draw, colors, renderStatic };
  if (document.readyState !== "loading") renderStatic(); else document.addEventListener("DOMContentLoaded", renderStatic);
})(window);
