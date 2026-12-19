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

`motion/` holds the reference prototypes: `field-v3.js` (the dust objects, the current engine's source) and the earlier `field3d.js` with `reference.html`.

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

## Figures (the dust objects)

Each page shows one **still 3D object made of fine dust**, lit from the rim: bright at the silhouette, faint in the middle, with a little loose dust around it. One field of **60,000 round dots** (26,000 on screens under 760 px wide; 3,000 square dots where WebGL2 is missing). Dots are 1.35 px (1.45 on small screens), scaled by perspective (focal length 900 px) and by a per-dot factor of 0.75 to 1.25; accent dots are 1.8× larger. Alpha = the object's alpha × rim light × depth (0.3 to 1), times a gain of 0.62 on light and 0.42 on dark (dark blends additively). Rim light: 0.08 + 0.92 × max((1 − |n.z|)², 0.45 × |n · L|) with the light direction L = −(0.45, 0.62, 0.64), normalised; loose dust and haze have no normal and are not shaded.

| Object | Built from | Page | Box | Label (top right) |
|---|---|---|---|---|
| `bloom`: folded cloth (`obj/silk-a.webp`) | picture | Home | 5 cols, square (4:3 on phone) | `BLOOM / CLOTH` |
| `ribbons`: five looping bands (`obj/ribbons.webp`) | picture | Work | 4:3 | `RIBBONS / FIVE BANDS` |
| `shell`: a spiral shell (`obj/shell-a.webp`) | picture | Writing | 4:3 | `SHELL / SPIRAL` |
| `strip`: a long strip of cloth twisting along the page, with four accent marks | maths | CV | full width × 72 px (48 on phone) | `[ FIG. 04 ] STRIP` |
| `petals`: a cluster of petals (`obj/petals.webp`) | picture | Contact | 4:3 | `PETALS / CLUSTER` |
| `silk` (two folding sheets of cloth), `torus` (a noisy torus), `sphere` (a rim-lit dust sphere), `halo` (a steep dust ring) | maths | none; any slot can name one | | `SILK / CLOTH`, `TORUS / SCAN`, `SPHERE / DUST`, `HALO / RING` |

**Picture objects** sample a render of dust on black: each dot lands on a pixel in proportion to its brightness (luminance^1.5 above 0.06), takes its alpha from that brightness and a depth from it too (brighter is nearer, plus a gentle dome). They spin 0.35 rad while settling instead of 1.1. The pictures live in `public/obj/`; the build worker fetches one only when a slot names it, so each page fetches only its own. If a picture can't be loaded, the object falls back to the dust sphere.

**Licence:** the pictures in `public/obj/` (and their sources in `design/motion/obj/`, kept out of git) were made with Recraft on a paid plan. They are owned by the site's owner and may be used commercially, including on the live site.

**Labels around each figure** (HTML in `src/components/Figure.astro`, `aria-hidden`, so they show without JavaScript): corner ticks, a dashed line through the middle, `[ FIG. 0n ]` top left, the object's name top right, the dot count bottom left (`N 60,000`; `N —` without JavaScript) and a live yaw/pitch readout bottom right (`YAW 0.0° · PITCH 0.0°` without JavaScript). Geist Mono 10 px uppercase in `--ink-2`, the box 14 px outside the slot; on phones 9 px and 8 px. The CV strip shows only its title and the readout, above and below the band. The header shows `UTC hh:mm:ss` after the brand, updated each second (`UTC --:--:--` without JavaScript), hidden on phones; no city, as the site shows no location.

## Motion: how the morph stays seamless

The objects are still at rest; they move only when a page changes or the pointer moves.

1. **One WebGL2 canvas for the whole site,** fixed behind the content (`aria-hidden`, `pointer-events: none`), kept alive across page loads with Astro's `<ClientRouter />` and `transition:persist`. Code: `src/scripts/dust/field.ts` (engine and shaders), `src/scripts/dust/core.ts` (objects, constants and `shown()`, shared with `scripts/`), `src/scripts/dust/build.worker.ts`. Reference prototype: `design/motion/field-v3.js`.
2. **The GPU does the per-frame work:** rotate, project, light, morph, swirl and pointer push all happen in the vertex shader. The CPU only builds each object once and, at a page change, takes the snapshot.
3. **Building objects:** in a Web Worker, once per slot name and rounded slot size, cached (at most 6). Once the first page has settled, the worker builds every other page's object one at a time in idle time (the list and box kinds come from `src/figures.ts`), so later page changes never wait. If the worker fails, objects are built on the main thread when needed. While an object is being built, the dots stay where they are.
4. **Interruptible.** At a page change, `shown()` (the same maths as the vertex shader) works out where every dot is drawn at that moment, mid-flight and swirl included, and the morph starts from there.
5. **Timing.** 1.6 s per dot, cubic ease-out (1 − (1 − k)³): a dot leaves at full speed and lands softly, so the dots start moving as the page text changes. Each dot starts after a delay of 0–0.25 s by its target's x position plus up to 0.1 s of random, so the change still sweeps left to right. Mid-flight the dots swirl (up to about 160 px, peaking halfway). While it settles the object turns through 1.1 rad of yaw (0.35 for picture objects) back to rest, on the same ease. Accent colour switches on at 60% of the flight.
6. **The rest of the page** crossfades in 0.5 s (opacity plus 8 px rise) through the router's view transition.
7. **First load:** the dots start as one thin, invisible line through the slot and open into the object.
8. **Rest:** no `requestAnimationFrame` while nothing changes. A scroll or resize draws one frame; a resize rebuilds the object only if the slot's rounded size changed.
9. **Pointer (mouse only):** dots within about 70 px move away (up to 22 px), and the object leans toward the pointer while it is within 80 px of the slot (up to about 14° of yaw and 10° of pitch).
10. **A page without a slot** fades the canvas out in 0.5 s, so the dots fade in place; the next page's dots fade back in as they fly.
11. **No JavaScript:** the router falls back to normal links; each slot shows a still of its object at rest (`<noscript>` image, `npm run figures`, drawn with the engine's `shown()`, dot size, gain and rim light; picture objects from the same pictures).
12. **Reduced motion** (`prefers-reduced-motion: reduce`): no morph (dots jump), no spin, no tilt, no push, no crossfade.
13. **Cost:** device pixel ratio capped at 2. The main thread spends well under 1 ms per frame during a morph at 60,000 dots (Edge, integrated GPU); the snapshot at a page change takes a few tens of ms.

## Do not

Stock photos, AI or robot imagery, skill bars or percentages, employer logos, maps or flags, a "hire me" banner, location, gradients, shadows, rounded corners (the status dot and the field's dots are the only round things).
