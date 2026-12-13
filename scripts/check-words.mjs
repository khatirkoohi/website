// Blocks words and phrases that must never appear in this public repo:
// in tracked files, in a commit message, or in the history.
//
// The list itself is private and is never stored here. It is read from,
// in order: the BANNED_WORDS environment variable (one entry per line),
// the file named by BANNED_WORDS_FILE, or docs/plan/site-words.txt in any folder
// next to this repo's folder.
// Each entry is a word or phrase matched as whole words, case-insensitive;
// an entry starting with "re:" is a regular expression (case-insensitive).
//
// Usage:
//   node scripts/check-words.mjs             every tracked file
//   node scripts/check-words.mjs --staged    staged files only (pre-commit hook)
//   node scripts/check-words.mjs --msg FILE  one commit message (commit-msg hook)
//   node scripts/check-words.mjs --history   every commit message on this branch
//
// In CI the matched text is never printed, only where it was found, because
// Actions logs of a public repo are public too.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const CI = !!process.env.CI;
const args = process.argv.slice(2);

function loadList() {
  let text = process.env.BANNED_WORDS || "";
  let from = "BANNED_WORDS";
  if (!text.trim()) {
    const file = process.env.BANNED_WORDS_FILE || siblingList();
    if (file && existsSync(file)) {
      text = readFileSync(file, "utf8");
      from = file;
    }
  }
  const entries = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  return { entries, from };
}

function siblingList() {
  let dirs = [];
  try {
    dirs = readdirSync("..", { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch {
    return null;
  }
  for (const d of dirs) {
    const f = resolve("..", d.name, "docs", "plan", "site-words.txt");
    if (existsSync(f)) return f;
  }
  return null;
}

function toRegex(entry) {
  if (entry.startsWith("re:")) return new RegExp(entry.slice(3), "iu");
  const body = entry
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "iu");
}

const SKIP = /(^|\/)(package-lock\.json)$|\.(png|jpe?g|gif|webp|avif|ico|pdf|woff2?|ttf|otf|mp4|zip)$/i;

function git(...a) {
  return execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function scanText(label, text, rules, hits) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const { entry, rx } of rules) {
      if (rx.test(line)) hits.push({ where: `${label}:${i + 1}`, entry });
    }
  });
}

const { entries, from } = loadList();
if (!entries.length) {
  const msg = "check-words: no word list found (set BANNED_WORDS or BANNED_WORDS_FILE, or keep the folder that holds docs/plan/site-words.txt next to this repo).";
  if (CI) {
    console.error(msg);
    process.exit(1);
  }
  console.warn(`${msg} Skipping.`);
  process.exit(0);
}
const rules = entries.map((entry) => ({ entry, rx: toRegex(entry) }));
const hits = [];

if (args[0] === "--msg") {
  scanText("commit message", readFileSync(args[1], "utf8"), rules, hits);
} else if (args[0] === "--history") {
  const log = git("log", "--format=%H%x00%B%x1e");
  for (const rec of log.split("\x1e")) {
    const [sha, body] = rec.replace(/^\n/, "").split("\x00");
    if (sha && body !== undefined) scanText(`commit ${sha.slice(0, 7)}`, body, rules, hits);
  }
} else {
  const staged = args[0] === "--staged";
  const files = (staged ? git("diff", "--cached", "--name-only", "--diff-filter=ACMR") : git("ls-files"))
    .split("\n")
    .filter((f) => f && !SKIP.test(f));
  for (const f of files) {
    let text;
    try {
      text = staged ? git("show", `:${f}`) : readFileSync(f, "utf8");
    } catch {
      continue;
    }
    if (text.includes("\u0000")) continue; // binary
    scanText(f, text, rules, hits);
  }
}

if (hits.length) {
  console.error(`check-words: ${hits.length} match(es). Remove them before committing or pushing:`);
  for (const h of hits) console.error(CI ? `  ${h.where}` : `  ${h.where}  "${h.entry}"`);
  process.exit(1);
}
console.log(`check-words: clean (${rules.length} entries from ${CI ? "the CI secret" : from}).`);
