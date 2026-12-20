---
'@cteic/tokens': minor
---

Add five font sizes: `xs` (12), `xl` (20), `2xl` (24), `3xl` (32) and `4xl` (40). CSS writes `--cteic-font-size-2xl` and the design tokens keep `2xl`. Swift, Kotlin and Rust reject a name that starts with a digit. There the digits move to the end. Swift and Kotlin write `xl2`, `xl3` and `xl4`. Rust writes `XL2`, `XL3` and `XL4`. Go writes `FontSize2xl`.
