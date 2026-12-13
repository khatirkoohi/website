// Renders the built /cv/ page to public/<name>-CV.pdf (A4, print CSS, real text). Run after `astro build`.
import { preview } from "astro";
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";
import { cvPdf } from "../src/facts.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = fileURLToPath(new URL(`../public${cvPdf}`, import.meta.url));
const port = 4329;

const server = await preview({ root, server: { port }, logLevel: "warn" });
// shortcut: uses the installed Edge instead of a downloaded Chromium; set PW_CHANNEL=chrome (or install Chromium) on other machines.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
try {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/cv/`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: out, format: "A4", preferCSSPageSize: true, printBackground: false });
  console.log(`Wrote public${cvPdf}`);
} finally {
  await browser.close();
  await server.stop();
}
