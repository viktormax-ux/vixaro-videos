---
name: omniglyph
description: Read large read-only text (logs, docs, exports, data dumps over about 10,000 characters) as compressed PNG pages with OmniGlyph's offline export, to use fewer tokens. Use it whenever you only need the overview of large text. Not for files you will edit, and never as the source of exact values (numbers, IDs, captions, hashes, paths).
---

# OmniGlyph export

OmniGlyph (npm `omniglyph`, MIT, pinned to 1.4.0) draws text into dense
black-and-white PNG pages. Reading a page costs image tokens, which is about
4× less than the same text. Measured here: 3,821 characters came to about
1,033 tokens as text and about 258 tokens as one page.

## Accuracy problem: read this first

Its authors approve only one model for reading these pages, and it is not the
one these sessions run. A test in this repo on 2026-12-16 read 7 of 24 values
wrong, with no sign of doubt:

- "the secret for coffee" was read as "the secret for fitness"
- views 67510 was read as 62510
- ID R538485 was read as R530405

The repo owner chose to install it anyway. So:

- Use the pages for the overview only: what a log is about, where an error
  happens, how a document is laid out.
- Take every exact value from `factsheet.txt` (verbatim text written next to
  the pages) or from the original file, never from the image.
- Never use it for files you will edit, captions or text to publish, or
  anything you will quote.
- If a page is unclear, or the answer depends on exact wording, read the
  original text instead.
- Tell the user when an answer came from OmniGlyph pages.

## When to use it

- Text over about 10,000 characters that you only need to understand.
- Skip it for smaller text: the saving is small and the risk is the same.

## How to run

From the repo root. Write pages outside the repo (the scratchpad or a temp
folder), never inside it:

```bash
.claude/skills/omniglyph/scripts/export.sh --out <temp-dir> <file-or-dir> ...
some-command | .claude/skills/omniglyph/scripts/export.sh --stdin --out <temp-dir>
```

The first run installs omniglyph@1.4.0 from npm into `~/.cache` (a few
seconds). Then:

1. Read the `page-NNN.png` files in the `out:` folder it prints, with the Read tool.
2. Read `factsheet.txt` in the same folder for exact paths, IDs and numbers.
3. Check anything that matters against the original text.

Other options: `--include` / `--exclude <glob>`, `--git` (uncommitted
changes), `--diff <ref>`, `--json`. Full list: `export.sh --help`.

## Notes

- The `omniglyph` command in 1.4.0 does nothing (its launcher never starts the
  main file), so the script runs `dist/node.js` directly.
- This is not the OmniGlyph proxy. The proxy cannot run in cloud sessions,
  because their model traffic is managed by Anthropic.
