# 3D field: site vs prototype

Screenshots of the site on the dev server (`npm run dev`), in Edge (Playwright) with a GPU, at 1440 × 900 (1x) and 390 × 844 (2x). Each page was reached by clicking the nav, in the order Work, Writing, CV, Contact, Home, after Home had settled. For each page there are two captures: `-0.6s` (mid-morph) and `-3s` (settled). Astro's dev toolbar is hidden.

The prototype (`design/motion/field3d.js` with `reference.html`, the same files as the live prototype) was captured the same way. Side by side, the figures match: the same objects, sizes, density, depth fade, accent dots, swirl and sweep. These are the differences:

1. **The pages around the figures** are the site's pages, not the prototype's mockups. Work and Writing have no "Mockup only" card or post, and the CV page's button and helix spacing follow the site's CSS. The figure boxes are the same size.
2. **The animation phase differs between any two captures.** The shapes run on the page clock (for example, the book's page turn and the fault sweep), so the same moment after a click shows a different phase on each run.
3. **Navigation is real page navigation** (Astro's `<ClientRouter />`), not the prototype's hash routing between hidden views. The canvas and its particles persist across pages, so the morph looks the same. The text crossfade (0.5 s, 8 px rise) comes from the router's view transition instead of a CSS animation on each view.
4. **A page without a figure** fades the dots out where they are. The prototype has no such page.
5. **No theme button.** Colours follow `prefers-color-scheme` and are read from the `--ink`, `--accent` and `--paper` tokens.
6. **Touch:** the pointer effect ends when the finger lifts. In the prototype it stays on after a touch until the pointer leaves the page.
7. **Shapes are evaluated in a Web Worker.** On screen this makes no difference: the worker returns 60 results a second at 60 fps. The living motion can trail the clock by one frame (about 16 ms).
8. **Landed dots skip the swirl maths.** A dot that has landed is placed exactly on its target. The prototype gets there through `sin(π)`, about 1e-16 off zero, so the two differ by under 1e-13 px.
9. **No-JavaScript stills** (`public/figures/`, `npm run figures`) show each shape at t = 3, clipped to the figure's box. The live object reaches a little past the box (the Home vortex's left edge, the Work lattice's corners).
