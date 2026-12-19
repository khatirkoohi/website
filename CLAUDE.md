# CLAUDE.md: khatirkoohi.com

The source of khatirkoohi.com, the personal site of Mojtaba Khatirkoohi. Astro, deployed to GitHub Pages from `main` by `.github/workflows/deploy.yml`.

## This repo is public

Everything here can be read by anyone, for good: the files, every commit message, branch names, tags and the Actions logs. Write all of it for a stranger reading the code.

- **Commit messages and code comments describe the code only:** what changed and, in technical terms, why ("Fix the morph jump on resize", "Tighten CV spacing on phone").
- **Never write**, in a file, a commit message, a branch name or a log: anything about the owner's life outside this code (plans, dates, places), clients or employers beyond what `src/cv.ts` already says, task ids, links to or names of private repos and notes, or why the owner wants a change.
- **Commit straight to `main`.** No pull requests and no long-lived branches: a pull request is a public page that can't be deleted.
- The private word list is never written into this repo, a commit or a log. `scripts/check-words.mjs` reads it from outside.

## Checks before every commit

1. `npm run check` and `npm run build` pass.
2. `npm run check:words` passes. The git hooks in `.githooks/` run it on every commit (staged files and the message); `npm install` turns them on (`prepare` sets `core.hooksPath`). The deploy runs it again on the files and every commit message, with the list from the `BANNED_WORDS` secret, and won't deploy if it fails.
3. If the check finds something, change the text. Never skip the hooks (`--no-verify`) and never weaken the check.

## Where things are

| What | Where |
|---|---|
| Name, title, the one sentence, bio, stack, email, links | `src/facts.ts` (the only place) |
| CV page and the PDF | `src/cv.ts` (the only place); `npm run cv:pdf` writes `public/Mojtaba-Khatirkoohi-CV.pdf` |
| Design: colours, type, spacing, figures, motion, the do-not list | `design/README.md`, the PNGs in `design/` |
| The dust field, its objects and the morph between pages | `src/figures.ts` (which object each page shows), `src/components/DotField.astro`, `src/components/Figure.astro` (slot and labels), `src/scripts/dust/` (`field.ts` engine, `core.ts` objects and maths, `build.worker.ts`); pictures in `public/obj/`; prototype in `design/motion/`; still images with `npm run figures` |
| Link preview image | `npm run og` writes `public/og.png` |
| Projects and posts | `src/content/` (Work and Writing show their placeholders until the first one is published) |

## Content rules

- Change `src/facts.ts` and `src/cv.ts` only with text the owner gives you, word for word.
- A number appears only with its method next to it.
- Follow `design/README.md` for any UI change; its "Do not" list holds (no stock photos, AI imagery, skill bars, logos, maps, flags, gradients, shadows or rounded corners).
- The site must work without JavaScript and respect `prefers-reduced-motion`.
