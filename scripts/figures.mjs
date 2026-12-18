// Renders each maths dust object at rest to public/figures/<name>[-phone]-<theme>.png at 2x (transparent),
// for the <noscript> images in src/components/Figure.astro. Images for names no longer drawn are removed.
import { chromium } from "playwright-core";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { points, drawDots } from "./dots-still.mjs";

const out = fileURLToPath(new URL("../public/figures/", import.meta.url));

// Box sizes in CSS px: desktop column is 5/12 of 1200 minus the gap (480); phone content is 390 - 2 x 20.
const figures = [
  ["silk", 480, 480],
  ["silk-phone", 350, 263],
  ["torus", 480, 360],
  ["sphere", 480, 360],
  ["halo", 480, 360],
  ["strip", 1200, 72],
  ["strip-phone", 350, 48],
];
// Same values as --ink and --accent in src/styles/tokens.css.
const themes = {
  light: { ink: "#111110", accent: "#c93a0a", dark: false },
  dark: { ink: "#ecebe6", accent: "#ff6a2b", dark: true },
};

await mkdir(out, { recursive: true });
const keep = new Set(figures.flatMap(([file]) => [`${file}-light.png`, `${file}-dark.png`]));
for (const f of await readdir(out)) if (f.endsWith(".png") && !keep.has(f)) await rm(out + f);
// shortcut: uses the installed Edge instead of a downloaded Chromium; set PW_CHANNEL=chrome (or install Chromium) on other machines.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
const page = await browser.newPage();
await page.setContent("<canvas></canvas>");
let n = 0;
for (const [file, w, h] of figures) {
  const [name, variant] = file.split("-");
  const pts = points(name, w, h, variant === "phone");
  for (const [theme, c] of Object.entries(themes)) {
    const dataUrl = await page.evaluate(
      ([draw, args]) => {
        const canvas = document.querySelector("canvas");
        new Function(`return ${draw}`)()({ ...args, canvas });
        return canvas.toDataURL("image/png");
      },
      [drawDots.toString(), { pts, w, h, dpr: 2, ...c }],
    );
    await writeFile(`${out}${file}-${theme}.png`, Buffer.from(dataUrl.split(",")[1], "base64"));
    n++;
  }
}
await browser.close();
console.log(`Wrote ${n} figures to public/figures/`);
