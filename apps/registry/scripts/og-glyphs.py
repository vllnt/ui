"""Writes lib/og-glyphs.ts: every character the share card fonts draw.

Run from apps/registry after any change to the card fonts:

    uvx --from fonttools python scripts/og-glyphs.py
"""

from pathlib import Path

from fontTools.ttLib import TTFont

FONTS = Path("assets/fonts/jetbrains-mono")
FILES = (
    "JetBrainsMono-Regular.woff",
    "JetBrainsMono-Medium.woff",
    "JetBrainsMono-SemiBold.woff",
)
OUTPUT = Path("lib/og-glyphs.ts")

HEADER = """/**
 * Every character the card fonts draw (JetBrains Mono Regular, Medium and
 * SemiBold WOFF in `assets/fonts/jetbrains-mono`), as inclusive code point
 * ranges in decimal, controls left out. Generated from the fonts' cmap by
 * `scripts/og-glyphs.py`: run it after a font change.
 *
 * `app/api/og/monolith.test.ts` renders every one of them with `fetch`
 * blocked, so a range the fonts do not draw fails the test.
 */
export const CARD_GLYPH_RANGES: readonly (readonly [number, number])[] = [
"""


def drawable() -> list[int]:
    maps = [set(TTFont(FONTS / name).getBestCmap()) for name in FILES]
    shared = set.intersection(*maps)
    return sorted(c for c in shared if c >= 0x20 and not 0x7F <= c <= 0x9F)


def ranges(points: list[int]) -> list[tuple[int, int]]:
    result: list[tuple[int, int]] = []
    for point in points:
        if result and result[-1][1] == point - 1:
            result[-1] = (result[-1][0], point)
        else:
            result.append((point, point))
    return result


def literal(point: int) -> str:
    """A code point in decimal, as the repo's lint writes it, e.g. 57_504."""
    return f"{point:_}" if point >= 10_000 else str(point)


def main() -> None:
    lines = "".join(
        f"  [{literal(a)}, {literal(b)}],\n" for a, b in ranges(drawable())
    )
    OUTPUT.write_text(HEADER + lines + "];\n")


if __name__ == "__main__":
    main()
