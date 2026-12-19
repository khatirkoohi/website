# Dust objects: site vs prototype

Screenshots of the production build (`npm run build`, then `astro preview`), taken in Edge (Playwright, GPU: Intel Iris Xe through Direct3D 11) at 1440 × 900 (1x) and 390 × 844 (2x), in light and dark. Each page was reached by clicking the nav in the order Work, Writing, CV, Contact, Home, after Home had settled, with the pointer parked in the top-left corner, away from every figure. File names: `<page>-<width>-<scheme>-1s.png` (1 s after the click, mid-morph) and `-rest.png` (at rest).

The prototype (the live prototype's `index.html`, `site.css`, fonts and `field-v3.js`, with the pictures from `design/motion/obj/`) was captured the same way. Side by side, the pages show the same objects (Home `bloom`, Work `ribbons`, Writing `shell`, CV `strip`, Contact `petals`) with the same dust density, rim light, gains in light and dark, swirl and sweep, labels and header clock. These are the differences:

1. **Pictures load on demand.** The prototype loads all four pictures before it draws anything. On the site each page's worker job fetches only that page's picture, the first time the page is shown.
2. **Objects are built in a Web Worker** and cached by name and rounded size, at most 6 (the prototype builds on the main thread at a page change and keeps up to 7). Once the first page has settled, the worker builds the other pages' objects in idle time, so a first visit doesn't wait for a build. A page change during a build holds the dots where they are until the object arrives.
3. **Navigation is real page navigation** (Astro's `<ClientRouter />`), not hash routing between hidden views. The text crossfade (0.5 s, 8 px rise) comes from the router's view transition.
4. **A page without a figure** fades the canvas out, so the dots fade in place, and the next page's dots fade back in while they fly. The prototype has no such page.
5. **No theme button.** Colours follow `prefers-color-scheme` and come from the `--ink`, `--accent` and `--paper` tokens.
6. **Pointer leaving the window** resets the push and the tilt. The prototype listens for `pointerleave` on `document`, which browsers don't fire, so its push stays on.
7. **Under reduced motion,** pointer moves draw no frames (the prototype draws one per move, with push and tilt off).
8. **Phone breakpoint:** the 9 px labels, the hidden clock and the hidden middle labels apply below 760 px, the site's phone breakpoint (the prototype uses 600 px). On phones the dashed middle line stops at the label box, so it can't push the page wider than the screen.
9. **Home has no caption under the figure;** the labels carry `[ FIG. 01 ]`.
10. **The pages around the figures** are the site's pages. The prototype's mockup copy and "Mockup only" sections are not part of the site.
11. **Faster start.** The prototype eases each dot in and out over 1.6 s with start delays of up to 0.6 s by position and 0.25 s at random, so its dots begin to move about 0.4 s after a page change. The site uses a cubic ease-out (full speed at the start, a soft landing) and delays of up to 0.25 s and 0.1 s, so half the dots are moving about 0.3 s after the new page appears instead of 0.6 s. The 1 s captures therefore show the morph further along than the prototype's.
12. **No-JavaScript stills** (`public/figures/`) are drawn from the same pictures and maths at rest, clipped to the figure's box. The live object can reach slightly past it.
