// Renders each dot figure with Dots.renderStatic (design/motion/dots.js) to public/figures/<name>[-phone]-<theme>.png at 2x.
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const dots = fileURLToPath(new URL("design/motion/dots.js", root));
const out = fileURLToPath(new URL("public/figures/", root));

// Box sizes in CSS px: desktop column is 5/12 of 1200 minus the gap (480); phone content is 390 - 2 x 20.
const figures = [
  ["settle", 480, 480],
  ["settle-phone", 350, 263],
  ["fault", 480, 360],
  ["lines", 480, 360],
  ["ring", 480, 360],
  ["rule", 1200, 72],
  ["rule-phone", 350, 48],
];
// Same values as --ink and --accent in src/styles/tokens.css.
const themes = {
  light: { ink: "#111110", accent: "#C93A0A" },
  dark: { ink: "#ECEBE6", accent: "#FF6A2B" },
};

await mkdir(out, { recursive: true });
// shortcut: uses the installed Edge instead of a downloaded Chromium; set PW_CHANNEL=chrome (or install Chromium) on other machines.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1400, height: 1200 } });

for (const [theme, c] of Object.entries(themes)) {
  const canvases = figures
    .map(([file, w, h]) => `<canvas id="${file}" data-shape="${file.split("-")[0]}" style="width:${w}px;height:${h}px"></canvas>`)
    .join("");
  await page.setContent(
    `<style>:root{--ink:${c.ink};--accent:${c.accent}}body{margin:0}canvas{display:block}</style>${canvases}`,
  );
  await page.addScriptTag({ path: dots });
  for (const [file] of figures) {
    await page.locator(`#${file}`).screenshot({ path: `${out}${file}-${theme}.png`, omitBackground: true });
  }
}
await browser.close();
console.log(`Wrote ${figures.length * 2} figures to public/figures/`);
