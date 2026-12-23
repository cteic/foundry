---
'@cteic/ui': minor
---

Change the default colours to the indigo light and dark themes of `@cteic/tokens`, so a hex in the Foundry Figma library matches the hex in code. Every `--cteic-color-*` value changes except `on-primary`, `on-danger` and `on-accent` in light and `scrim` in both themes. The primary colour moves from `#1d4ed8` to `#3e63dd` in light and from `#60a5fa` to `#9eb1ff` in dark. Token names, class names and props do not change. An app that overrides a token keeps its override. An app that uses the defaults gets the new colours.
