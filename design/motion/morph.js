// One persistent particle field. Each page names a slot ([data-slot=shape]);
// on navigation every particle flies from where it is now to its index-matched
// target in the new slot. Targets are stored relative to the slot, so the dots
// scroll with the page.
{
  const cv = document.getElementById("dots"), ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const N = Dots.N, P = [];
  let first = true, slot = null, t0 = 0, dpr = 1, col = Dots.colors(document.documentElement), raf = 0;
  const DUR = 1.1, SPREAD = 0.45;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    if (slot) retarget(false);
    kick();
  }

  function targets() {
    const r = slot.getBoundingClientRect();
    return Dots.shape(slot.dataset.slot, r.width, r.height);
  }

  // morph: true = animate from current positions; false = just refit the shape (resize)
  function retarget(morph) {
    const T = targets(), r = slot.getBoundingClientRect();
    for (let i = 0; i < N; i++) {
      const p = P[i], g = T[i];
      if (morph) { p.sx = p.x; p.sy = p.y; p.sa = p.a; p.d = (g.x / r.width) * SPREAD + Math.random() * 0.12; }
      p.tx = g.x; p.ty = g.y; p.ta = g.a; p.acc = g.acc;
    }
    if (morph) t0 = performance.now() / 1000;
  }

  function show(name) {
    document.querySelectorAll(".view").forEach(v => v.hidden = v.dataset.view !== name);
    document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.dataset.go === name));
    scrollTo(0, 0);
    slot = document.querySelector(`.view[data-view="${name}"] [data-slot]`);
    if (first) {
      // first load: the dots start as one thin line through the figure's box, then settle into the figure
      const r = slot.getBoundingClientRect();
      P.forEach((p, i) => { p.x = r.left + (i / N) * r.width; p.y = r.top + r.height / 2 + (Math.random() - .5) * 4; });
      first = false;
    }
    retarget(!reduce.matches);
    if (reduce.matches) t0 = -99;
    kick();
  }

  function frame() {
    raf = 0;
    const now = performance.now() / 1000, r = slot.getBoundingClientRect(), size = r.width < 420 ? 2 : 2.4;
    let busy = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const visible = r.bottom > -40 && r.top < innerHeight + 40;
    for (let i = 0; i < N; i++) {
      const p = P[i];
      let k = (now - t0 - p.d) / DUR; k = k < 0 ? 0 : k > 1 ? 1 : k;
      if (k < 1) busy = true;
      const e = ease(k), bx = r.left + p.tx, by = r.top + p.ty;
      // a small sideways swing mid-flight, so paths curve instead of crossing in straight lines
      const sw = Math.sin(k * Math.PI) * p.w;
      p.x = p.sx + (bx - p.sx) * e + sw;
      p.y = p.sy + (by - p.sy) * e - sw * 0.6;
      p.a = p.sa + (p.ta - p.sa) * e;
      if (!visible && k === 1) continue;
      // idle: each dot breathes by under a pixel once it has landed
      const jx = reduce.matches ? 0 : Math.sin(now * 0.9 + p.ph) * 0.5 * e;
      const acc = p.acc && k > 0.6;
      ctx.globalAlpha = acc ? 1 : p.a;
      ctx.fillStyle = acc ? col.accent : col.ink;
      const s = acc ? size * 2 : size;
      ctx.fillRect(p.x + jx - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    // keep running while morphing or while the figure is on screen (idle breathing); stop otherwise
    if (!document.hidden && (busy || (visible && !reduce.matches))) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  for (let i = 0; i < N; i++) {
    const x = (i / N) * innerWidth, y = innerHeight * 0.5 + (Math.random() - .5) * 6;
    P.push({ x, y, sx: x, sy: y, a: 0, sa: 0, ta: 0, tx: 0, ty: 0, d: 0, acc: false, w: (Math.random() - .5) * 60, ph: Math.random() * 6.3 });
  }
  const route = () => { const h = location.hash.slice(1); show(["work", "writing", "cv", "contact"].includes(h) ? h : "index"); };
  addEventListener("hashchange", route);
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  document.addEventListener("visibilitychange", kick);
  document.getElementById("theme").addEventListener("click", () => {
    const d = document.documentElement; d.dataset.theme = d.dataset.theme === "dark" ? "light" : "dark";
    col = Dots.colors(d); kick();
  });
  resize(); route();
}
