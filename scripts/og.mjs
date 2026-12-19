// Renders the link-preview image public/og.png (1200x630): name, title and the one sentence on paper, with the home page's dust object (bloom) at rest.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { facts } from "../src/facts.ts";
import { points, drawDots, loadPicture } from "./dots-still.mjs";

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const font = (file) => `url(data:font/woff2;base64,${readFileSync(path(`../node_modules/${file}`)).toString("base64")})`;
const [first, ...rest] = facts.name.split(" ");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Light-theme tokens from src/styles/tokens.css.
const html = `<style>
@font-face { font-family: Inter; src: ${font("@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2")}; font-weight: 100 900; }
@font-face { font-family: Mono; src: ${font("@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2")}; font-weight: 400; }
@font-face { font-family: Mono; src: ${font("@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff2")}; font-weight: 500; }
:root { --paper: #F4F3EF; --ink: #111110; --ink-2: #5E5D58; --rule: #D8D6CF; --guide: #E4E2DC; --accent: #C93A0A; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: var(--paper); color: var(--ink); font-family: Inter; font-optical-sizing: auto; font-feature-settings: "ss01", "cv11"; position: relative; overflow: hidden; }
.frame { position: absolute; inset: 0 64px; border-inline: 1px dashed var(--guide); }
.top { position: absolute; left: 64px; right: 64px; top: 0; height: 64px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--rule); font-family: Mono; font-size: 15px; letter-spacing: .08em; text-transform: uppercase; }
.brand { font-weight: 500; display: flex; align-items: center; gap: 10px; }
.brand::before { content: ""; width: 9px; height: 9px; background: var(--accent); }
.host { color: var(--ink-2); text-transform: none; letter-spacing: .01em; }
.text { position: absolute; left: 64px; top: 144px; width: 640px; }
.label { font-family: Mono; font-size: 15px; letter-spacing: .08em; text-transform: uppercase; color: var(--ink-2); }
.label b { color: var(--accent); font-weight: 400; }
h1 { margin-top: 20px; font-size: 88px; line-height: .94; font-weight: 500; letter-spacing: -.045em; }
p.lede { margin-top: 28px; font-size: 23px; line-height: 1.32; letter-spacing: -.012em; }
canvas { position: absolute; right: 76px; top: 140px; width: 400px; height: 400px; }
</style>
<div class="frame"></div>
<div class="top"><span class="brand">M. ${esc(rest.join(" "))}</span><span class="host">${new URL(facts.site).host}</span></div>
<div class="text"><p class="label"><b>[</b>&ensp;// ${esc(facts.title)}&ensp;<b>]</b></p><h1>${esc(first)}<br>${esc(rest.join(" "))}</h1><p class="lede">${esc(facts.sentence)}</p></div>
<canvas></canvas>`;

// shortcut: uses the installed Edge instead of a downloaded Chromium; set PW_CHANNEL=chrome (or install Chromium) on other machines.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
// the bloom object at rest, as on the home page
await page.evaluate(
  ([draw, args]) => new Function(`return ${draw}`)()({ ...args, canvas: document.querySelector("canvas") }),
  [drawDots.toString(), { pts: points("bloom", 400, 400, false, await loadPicture(page, "bloom")), w: 400, h: 400, dpr: 1, ink: "#111110", accent: "#c93a0a", dark: false }],
);
await page.screenshot({ path: path("../public/og.png") });
await browser.close();
console.log("Wrote public/og.png");
