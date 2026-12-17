---
'@cteic/eslint-config': minor
---

Add `@cteic/eslint-config/design-system`, opt-in rules for a product on `@cteic/ui` and `@cteic/tokens`. `design-system/no-raw-colour` reports hex, `rgb()` and `hsl()` colour literals outside theme, token, colour and palette files and tests. `design-system/no-raw-primitive` reports a Tamagui `Button`, `Card`, `Input`, `Checkbox`, `Switch`, `Tabs`, `RadioGroup` and the other primitives `@cteic/ui` wraps, and names the export to use. The package also exports `testFiles`, the glob list for test files.
