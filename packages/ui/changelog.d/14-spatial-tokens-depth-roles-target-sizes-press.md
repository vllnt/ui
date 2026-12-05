---
type: Added
---
- **Spatial tokens: depth roles, target sizes, press and raise** (issue #846) -
  each depth step has a role (`z-0` base, `z-1` raised, `z-2` overlay, `z-3`
  floating, `z-4` modal) and two new fields, written as CSS variables in both
  modes: `--depth-z-N-border` (`--border` for `z-0` to `z-2`, the new
  `--color-border-strong` for `z-3` and `z-4`: `--border` in light, `#3a3a3a`
  in dark) and `--depth-z-N-surface` (`--background`, `--card`, then
  `--popover`). The target sizes `--size-target-pointer` (24 px),
  `--size-target-touch` (44 px) and `--size-target-spatial` (60 px) join
  `--size-target-min`, which stays 2.75rem and equals `size.target.touch`.
  `motion.press` (100 ms) and `motion.raise` (200 ms), both ease-out, are in
  `tokens.json` (no CSS variable). Every theme in `themes/presets.css` and
  `themes/products.css` sets `--color-border-strong` next to its `--border`
  (equal in light, 0.08 lighter in dark), so the top steps never draw a darker
  hairline than the theme's border. No existing CSS variable changes value, and
  no component reads the new ones yet: flat and pure-black dark stay the
  default.
