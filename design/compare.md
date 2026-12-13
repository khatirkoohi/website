# Design vs build: direction "Signal"

Screenshots of the built site (`npm run build`, then `astro preview`), taken with Playwright in Edge on Windows. Full page; desktop at 1440 px wide, 1x; phone at 390 px, 2x (780 px wide, like the mockups). Mockup on the left, build on the right. Build screenshots are in `design/screens/`.

## Page heights (px)

| Page | Mockup | Build | Why they differ |
|---|---|---|---|
| Home, desktop | 1968 | 1975 | Within a few px |
| Home, phone (2x) | 4526 | 4636 | Phone hero and footer spacing, about 55 CSS px in all |
| Work, desktop | 1605 | 1092 | The "Mockup only" project card is left out (by design) |
| Work, phone (2x) | 3504 | 2126 | Same |
| Writing, desktop | 1458 | 1058 | The "Mockup only" post is left out (by design) |
| Writing, phone (2x) | 2744 | 1914 | Same |
| CV, desktop | 3041 | 2986 | Section spacing; the date column holds longer text (see below) |
| CV, phone (2x) | 8772 | 8496 | Tighter section spacing on phone |
| Contact, desktop | 1222 | 1222 | Same |
| Contact, phone (2x) | 2186 | 2130 | Phone contact rows are about 10 px shorter each |

## Home

| Mockup | Build |
|---|---|
| ![](home-desktop-1440.png) | ![](screens/home-desktop-1440.png) |
| ![](home-phone-390.png) | ![](screens/home-phone-390.png) |

## Home, dark

| Mockup | Build |
|---|---|
| ![](home-desktop-1440-dark.png) | ![](screens/home-desktop-1440-dark.png) |
| ![](home-phone-390-dark.png) | ![](screens/home-phone-390-dark.png) |

## Work

| Mockup | Build |
|---|---|
| ![](work-desktop-1440.png) | ![](screens/work-desktop-1440.png) |
| ![](work-phone-390.png) | ![](screens/work-phone-390.png) |

## Writing

| Mockup | Build |
|---|---|
| ![](writing-desktop-1440.png) | ![](screens/writing-desktop-1440.png) |
| ![](writing-phone-390.png) | ![](screens/writing-phone-390.png) |

## CV

| Mockup | Build |
|---|---|
| ![](cv-desktop-1440.png) | ![](screens/cv-desktop-1440.png) |
| ![](cv-phone-390.png) | ![](screens/cv-phone-390.png) |

## Contact

| Mockup | Build |
|---|---|
| ![](contact-desktop-1440.png) | ![](screens/contact-desktop-1440.png) |
| ![](contact-phone-390.png) | ![](screens/contact-phone-390.png) |

## Differences I didn't fix

1. **Work and Writing are shorter.** The example project card and the example post are mockup notes, so they are not built. Each page shows only its placeholder until a project or post is published.
2. **Links that point to files that don't exist yet.** "Download PDF" (Home and CV) points to `/Mojtaba-Khatirkoohi-CV.pdf`, and "RSS" in the footer points to `/rss.xml`. Both return 404 until the PDF and the feed are added.
3. **CV dates use the words in `src/cv.ts`, not the mockup's short forms.** The mockup has "Mar 2025 – present", "Lead Apr 2023 – Dec 2024" and "2019 – early 2022". The build keeps the full CV text, such as "March 2025 – present" and "2019 – early 2022 (part-time from 2019, full-time from mid-2020)". So the date column is wider, and the Uoozet dates wrap to two lines.
4. **Accent brackets are 11–12 px.** This applies to `[ // NAME ]` labels and the active nav link. The mockups draw them this way. Their label text is ink-2; only the bracket characters are accent, so they sit below the "no accent text under 14 px on light" rule. Accent text that carries meaning (the row arrows, the Download PDF arrow) is 14 px or larger.
5. **Figures are static PNGs.**
   - Only `settle` and `rule` have separate phone images, because their box shape changes on phone. On phone, `fault`, `lines` and `ring` are the desktop image scaled down, so their dots are about 1.75 px instead of 2 px.
   - Between 760 and 1200 px wide, the CV `rule` image stretches sideways to fill its 72 px tall box.
6. **Display and page-title sizes scale between the phone and desktop values** (`clamp`). The README gives only the two end sizes.
7. **The ↗ arrows on phone look thinner than in the mockup.** They are Geist Mono glyphs at the label size.
8. **On the Home CV row, "Read online" is part of the row link to /cv/.** Only "Download PDF" is its own link, because links can't be nested.
9. **Hover and focus states are not in these screenshots.**
   - Hover: index rows (Home "Start here", Contact) invert to ink with paper text, 24 px past each side, or 20 px on phone where the gutter is narrower.
   - Focus: a 2 px accent outline. On index rows, focus also inverts the row.
10. **Text rendering differs a little from the mockups**, because these screenshots come from Edge on Windows.
