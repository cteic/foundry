---
'@cteic/tokens': minor
---

Write a colour's alpha in every output format. A role can now hold eight hex digits, such as `#00000066` for black at 40%. CSS keeps the eight digits. The design tokens gain `alpha` and Swift gains `opacity`. Kotlin writes the alpha byte, Go writes a `color.NRGBA` and Rust writes an `Rgba`. An opaque colour gives the same output as before.

Alpha is for a role that sits over other content. A role in a contrast pair must stay opaque: `auditTheme` throws on eight digits there, because the contrast depends on what is underneath. The `--themes` file does not take eight digits yet.
