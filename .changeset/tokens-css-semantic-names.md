---
'@cteic/tokens': minor
---

Add the `semanticNames` option to `toCss`. With it on, the CSS also declares `--cteic-font-body`, `--cteic-radius-control` and `--cteic-radius-card`, the names the Figma library uses, each pointing at a scale step with `var()`. Off by default, so existing output does not change.
