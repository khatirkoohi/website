# Design tokens — direction "Signal"

Personal site of Mojtaba Khatirkoohi. Plain, technical, mostly text. Light theme first; dark theme follows `prefers-color-scheme` (no toggle). One accent colour. Built from the SYNRA reference (Behance), translated to light and stripped of its AI and robot imagery: what is kept is the type pairing, the bracketed mono labels, the dashed layout guides, numbered index rows, the cropped wordmark footer and a point-cloud figure.

## Screens in this folder

| Screen | Desktop (1440 px, 1x) | Phone (390 px, rendered at 2x = 780 px wide) |
|---|---|---|
| Home | `home-desktop-1440.png` | `home-phone-390.png` |
| Work (empty + example card) | `work-desktop-1440.png` | `work-phone-390.png` |
| Writing (empty + example post) | `writing-desktop-1440.png` | `writing-phone-390.png` |
| CV | `cv-desktop-1440.png` | `cv-phone-390.png` |
| Contact | `contact-desktop-1440.png` | `contact-phone-390.png` |
| Home, dark (bonus) | `home-desktop-1440-dark.png` | `home-phone-390-dark.png` |

The grey boxes that say "Mockup only" on Work and Writing are notes for the build, not part of the site. `NN,NNN` and the bracketed method on the project card are placeholders: real values come from the claim ledger when the project ships.

`motion/` holds the working reference prototype for the 3D dot field (`field3d.js`) and `reference.html`, the five pages with the live morph.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#F4F3EF` | `#0E0E0D` | Page background |
| `--ink` | `#111110` | `#ECEBE6` | Text, dots, wordmark |
| `--ink-2` | `#5E5D58` | `#9A9992` | Secondary text, labels, dates |
| `--rule` | `#D8D6CF` | `#2E2E2B` | Hairlines between rows and sections |
| `--guide` | `#E4E2DC` | `#1E1E1C` | Dashed layout guides (content edges and centre) |
| `--surface` | `#ECEBE6` | `#171716` | "Mockup only" notes; spare |
| `--accent` | `#C93A0A` | `#FF6A2B` | The one accent: brackets in labels, active nav, arrows, link underlines, status dot, accent dots in figures |

Contrast on `--paper`: ink 17.0:1, ink-2 5.9:1, accent 4.6:1 (light, passes AA for body text); dark: ink 16.2:1, ink-2 6.8:1, accent 6.8:1. Never put accent text below 14 px on light.

Hover on index rows (Home links, Contact rows): the row inverts, `--ink` background and `--paper` text, full row width plus 24 px each side.

## Type

Two families, both self-hosted with @fontsource (no Google Fonts requests):

- **Inter** variable (`@fontsource-variable/inter`, opsz axis on, `font-optical-sizing: auto` so large sizes use the Display cut). Features: `ss01`, `cv11`.
- **Geist Mono** 400 and 500 (`@fontsource/geist-mono`).

| Role | Family | Desktop size / line-height | Phone | Weight | Tracking | Notes |
|---|---|---|---|---|---|---|
| Display (Home name) | Inter | 104 / 0.94 | 52 / 0.94 | 500 | −0.045em | Two lines: first name, surname |
| Page title (Work, Writing, CV, Contact) | Inter | 104 / 0.94 | 64 / 0.94 | 500 | −0.045em | One `h1` per page |
| Lede (the one sentence, placeholders) | Inter | 26 / 1.32 | 20 / 1.32 | 400 | −0.012em | Max 21em |
| Index row title (CV, GitHub…) | Inter | 44 / 1.1 | 28 / 1.1 | 500 | −0.03em | |
| Contact row value | Inter | 48 / 1.1 | 22 / 1.1 | 500 | −0.035em | |
| H2 / card title | Inter | 40 / 1.1 | 28 / 1.1 | 500 | −0.025em | |
| Post title | Inter | 32 / 1.15 | 24 / 1.15 | 500 | −0.02em | |
| CV name / role title | Inter | 32 / 1.15 · 22 / 1.3 | same | 500 | −0.02em / −0.01em | Company in ink, role in ink-2 400 |
| Bio, CV summary | Inter | 20 / 1.6 | 17 / 1.6 | 400 | 0 | Max 34–36em |
| Body, CV bullets | Inter | 18 / 1.6 · 17 / 1.6 | 17 · 16 | 400 | 0 | Max 46em |
| Big number (project card) | Inter | 72 / 1 | 56 / 1 | 500 | −0.04em | `tabular-nums`; unit below at 16 px ink-2 |
| Label | Geist Mono | 12 / 1.4 | 11 / 1.4 | 400 | +0.08em, uppercase | Pattern `[ // NAME ]`, brackets in accent |
| Mono text (URLs, stack, dates, method) | Geist Mono | 13–15 / 1.6 | 12–13 | 400 | +0.01em | |
| Brand (header) | Geist Mono | 13 | 13 | 500 | +0.08em, uppercase | `M. KHATIRKOOHI` with an 8 px accent square |
| Wordmark (footer) | Inter | `min(200px, (100vw − 2 × gutter) / 6.12)` / 0.8 | same formula (≈ 57 px) | 600 | −0.055em, uppercase | `KHATIRKOOHI`, cropped to 0.62em tall, `aria-hidden` |

## Spacing

Steps (px): **4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192** (`--s1` … `--s11`).

- Content width 1200 px; gutter 120 px at 1440, 20 px on phone. Centre guide hidden on phone.
- Grid: desktop columns 7fr / 5fr (text / figure) with a 48 px gap; CV 3fr / 9fr (label / content). Phone: one column.
- Header 72 px tall, hairline under it. Phone: brand row, then nav row (all five links visible, no menu, works without JavaScript).
- Hero: 96 px above and below. Sections: 64 px top and bottom (48 on phone), hairline on top.
- Index rows: 18 px vertical padding (16 on phone), hairline between; columns 80 px index / title / detail / 40 px arrow.
- Footer: 96 px above; meta row 24 px padding; wordmark 48 px below the meta row.

## Figures (the dots)

One field of **16,000 round dots** (7,000 on screens under 760 px wide or with 4 CPU cores or fewer; 2,500 square dots where WebGL2 is missing). Each page's figure is a **living 3D object**: a function of particle index and time, rotated and seen in perspective (focal length 900 px). Dots are about 2 px (1.9 on small screens), scaled by depth; alpha fades with depth (×0.25 to ×1); accent dots are 1.9× larger. Light theme: ink on paper; dark: additive glow. Each page has one figure in a fixed box; the object may reach a little past the box.

| Page | Shape | Box | Meaning |
|---|---|---|---|
| Home | `settle`, **vortex to lattice**: a spinning vortex swallows scattered events, a thin stream carries them out, and they settle into a slowly turning block of records with a write-wave running through it | 5 cols, square (4:3 on phone) | Events in, settled records out: the one sentence |
| Work | `fault`, **fault lattice**: a turning lattice of records; a fault plane sweeps through and throws accent events out of place, and one worker's layer drops away, fades and climbs back in | 4:3 | Faulty events and a killed worker, self-healing: the harness |
| Writing | `lines`, **turning book**: an open book of dotted lines; one page keeps turning, its far edge lagging like paper | 4:3 | Text |
| CV | `rule`, **double helix**: a turning double helix across the page with four accent rungs | full width × 72 px (48 on phone) | A divider; four roles |
| Contact | `ring`, **linked rings**: two linked rings (a Hopf link) with dots flowing round them and one bright message travelling | 4:3 | A connection |

## Motion: how the morph stays seamless

The figures are alive all the time they are on screen; between pages one field of dots morphs from one object to the next.

1. **One WebGL2 canvas for the whole site.** A single `<canvas>` fixed behind the content (`aria-hidden`, `pointer-events: none`), kept alive across page loads with Astro's `<ClientRouter />` and `transition:persist`. Code: `src/scripts/field3d.ts` (engine), `src/scripts/shapes3d.ts` (shapes), `src/scripts/field3d.worker.ts` (shape evaluation off the main thread). Reference prototype: `design/motion/field3d.js` with `reference.html`.
2. **Same particles, index-matched.** Particle *i* of one shape flies to particle *i* of the next. No dots appear or vanish in a morph.
3. **Each page only names a slot.** `<div data-slot="fault">` marks where the figure belongs. After each navigation (`astro:after-swap`) the engine retargets to the new slot. A Web Worker evaluates the shape every frame relative to the slot; the main thread adds the slot's current screen position, so the figure scrolls with the page and refits on resize. A page without a slot fades the dots out where they are.
4. **Interruptible.** At each retarget every dot starts from where it is shown at that moment, mid-flight and swirl included, so clicking again mid-morph never makes a dot jump.
5. **Timing.** 1.5 s per dot, cubic in-out. Each dot starts after a delay of 0–0.55 s by its target's x position plus up to 0.25 s of random, so the change sweeps left to right. Mid-flight the dots swirl like dust (up to about 190 px, peaking halfway). Accent colour switches on at 60% of the flight.
6. **The rest of the page** crossfades in 0.5 s (opacity plus 8 px rise) through the router's view transition.
7. **First load:** the dots start as one thin, invisible line through the figure's box and open into the object.
8. **Pointer:** dots within about 85 px of the pointer move away (up to 34 px) and grow a little. Mouse and pen on hover; touch only while a finger moves.
9. **Loop:** runs while a morph is running or the slot is on screen; stops when the slot is off screen or the tab is hidden, and starts again on scroll, pointer move or tab return.
10. **No JavaScript:** the router falls back to normal links; each slot shows a still of its shape at t = 3 (`<noscript>` image, `npm run figures`, drawn with the engine's projection, dot size and alpha).
11. **Reduced motion** (`prefers-reduced-motion: reduce`): time frozen at t = 3, no swirl, no idle motion, no pointer effect; dots jump to the new shape; no crossfade.
12. **Cost:** device pixel ratio capped at 2; no allocations in the frame loop (scratch arrays). Main thread about 1 ms per frame settled and 3–5 ms during a morph at 16,000 dots (Edge, integrated GPU); the GPU draws one point list.

## Do not

Stock photos, AI or robot imagery, skill bars or percentages, employer logos, maps or flags, a "hire me" banner, location, gradients, shadows, rounded corners (the status dot and the field's dots are the only round things).
