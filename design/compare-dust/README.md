# Dust objects: site vs prototype

Screenshots of the production build (`npm run build`, then `astro preview`), taken in Edge (Playwright, GPU: Intel Iris Xe through Direct3D 11) at 1440 × 900 (1x) and 390 × 844 (2x), in light and dark. Each page was reached by clicking the nav in the order Work, Writing, CV, Contact, Home, after Home had settled, with the pointer parked in the top-left corner, away from every figure. File names: `<page>-<width>-<scheme>-1s.png` (1 s after the click, mid-morph) and `-rest.png` (at rest).

`picture-bloom-home-1440-light-rest.png` is the picture test. Home was pointed at `bloom` on a scratch edit of `src/pages/index.astro` on the dev server and then reverted. The worker fetched `/obj/silk-a.webp` and built the object from it.

The prototype (the live prototype's `index.html`, `site.css`, fonts and `field-v3.js`, with the pictures from `design/motion/obj/`) was captured the same way. Side by side, the technique matches: dust density, rim light, loose dust, the gains in light and dark, the swirl and sweep of the morph, the labels and the header clock. These are the differences:

1. **Objects per page.** The prototype's pages show picture objects: Home `bloom`, Work `ribbons`, Writing `shell`, CV `strip`, Contact `petals`. The site's pages show the five maths objects: Home `silk`, Work `torus`, Writing `sphere`, CV `strip`, Contact `halo`, with labels `SILK / CLOTH`, `TORUS / SCAN`, `SPHERE / DUST`, `STRIP` and `HALO / RING`. Any slot can still name a picture object (see the picture test).
2. **Pictures load on demand.** The prototype loads all four pictures before it draws anything. The site's worker fetches a picture only when a slot names it, so the maths pages fetch none.
3. **Objects are built in a Web Worker** and cached by name and rounded size, at most 6 (the prototype builds on the main thread at a page change and keeps up to 7). A page change during a build holds the dots where they are until the object arrives.
4. **Navigation is real page navigation** (Astro's `<ClientRouter />`), not hash routing between hidden views. The text crossfade (0.5 s, 8 px rise) comes from the router's view transition.
5. **A page without a figure** fades the canvas out, so the dots fade in place, and the next page's dots fade back in while they fly. The prototype has no such page.
6. **No theme button.** Colours follow `prefers-color-scheme` and come from the `--ink`, `--accent` and `--paper` tokens.
7. **Pointer leaving the window** resets the push and the tilt. The prototype listens for `pointerleave` on `document`, which browsers don't fire, so its push stays on.
8. **Under reduced motion,** pointer moves draw no frames (the prototype draws one per move, with push and tilt off).
9. **Phone breakpoint:** the 9 px labels, the hidden clock and the hidden middle labels apply below 760 px, the site's phone breakpoint (the prototype uses 600 px). On phones the dashed middle line stops at the label box, so it can't push the page wider than the screen.
10. **Home has no caption under the figure:** "Fig. 01 — Events in, settled records out" described the earlier figure. The labels carry `[ FIG. 01 ]`.
11. **The pages around the figures** are the site's pages. The prototype's mockup copy and "Mockup only" sections are not part of the site.
12. **Silk has 24 loose-dust dots with a non-finite position** in both: a surface sample at `v` near 1 takes its normal past the end of the sheet, where `pow` of a negative sine is NaN. The GPU drops those points, so they are invisible in both. The no-JavaScript stills skip them the same way.
13. **No-JavaScript stills** (`public/figures/`, maths objects only) are clipped to the figure's box. The live object can reach slightly past it (silk's lower edge).
