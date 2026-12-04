# JetBrains Mono

The brand font of the site, self-hosted (no third-party font request). The
theme names it as `"JetBrains Mono"` in `--font-sans` and `--font-mono`;
[`lib/brand-font.ts`](../../../lib/brand-font.ts) declares the faces under that
family with `next/font/local`.

- Source: [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono) v2.305, `fonts/ttf/`.
- License: SIL Open Font License 1.1 ([`OFL.txt`](./OFL.txt)). It names no
  Reserved Font Name, so the subsets keep the family name.
- The woff2 files keep Latin, Latin Extended, punctuation, currency, arrows,
  math, box drawing, blocks, shapes, dingbats and the private-use glyphs, with
  every OpenType feature. Characters outside these ranges fall back to the next
  font of the theme stack. Regenerate one weight with:

```sh
uvx --from fonttools --with brotli pyftsubset JetBrainsMono-Regular.ttf \
  --unicodes="U+0000-024F,U+02B0-02FF,U+0300-036F,U+2000-206F,U+20A0-20CF,U+2100-214F,U+2190-21FF,U+2200-22FF,U+2300-23FF,U+2500-259F,U+25A0-25FF,U+2600-26FF,U+2700-27BF,U+E000-E0FF,U+FB01-FB02" \
  --layout-features='*' --flavor=woff2 --output-file=JetBrainsMono-Regular.woff2
```

The share cards (`app/api/og`) cannot read woff2, so the Regular, Medium and
SemiBold weights also ship as WOFF files of the same subset: run the same
command with `--flavor=woff` and a `.woff` output file. Then regenerate the
cards' glyph list (`lib/og-glyphs.ts`) from the new files:

```sh
uvx --from fonttools python scripts/og-glyphs.py
```
