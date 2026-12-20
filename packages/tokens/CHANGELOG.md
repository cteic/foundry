# @cteic/tokens

## 1.2.0

### Minor Changes

- 054b923: Add eight colour roles to every theme: `accent`, `onAccent`, `accentBg`, `accentText`, `link`, `textFaint`, `recess` and `scrim`. `createTheme` works them out from the existing roles, so no caller has to change. Override `accent` to set a second brand colour, and its text and background follow. `scrim` is black with alpha, written as eight hex digits. It is the only role that takes eight digits in an override or a `--themes` file. `auditTheme` checks the new text pairs at 4.5:1 and `textFaint` at 3:1. `createTheme` throws on eight digits for any other role. A `Theme` or `ThemeColors` object built by hand, without `createTheme`, must add the eight roles to type-check. Generated files gain the eight roles in every theme, and the Rust output gains an `Rgba` struct for `scrim`.
- a4f15b9: Write a colour's alpha in every output format. A role can now hold eight hex digits, such as `#00000066` for black at 40%. CSS keeps the eight digits. The design tokens gain `alpha` and Swift gains `opacity`. Kotlin writes the alpha byte, Go writes a `color.NRGBA` and Rust writes an `Rgba`. An opaque colour gives the same output as before.

  Alpha is for a role that sits over other content. A role in a contrast pair must stay opaque: `auditTheme` throws on eight digits there, because the contrast depends on what is underneath. The `--themes` file does not take eight digits yet.

- 86e2822: Add five font sizes: `xs` (12), `xl` (20), `2xl` (24), `3xl` (32) and `4xl` (40). CSS writes `--cteic-font-size-2xl` and the design tokens keep `2xl`. Swift, Kotlin and Rust reject a name that starts with a digit. There the digits move to the end. Swift and Kotlin write `xl2`, `xl3` and `xl4`. Rust writes `XL2`, `XL3` and `XL4`. Go writes `FontSize2xl`.

## 1.1.0

### Minor Changes

- 5290d23: Generate a product's own themes from the CLI: `cteic-tokens <format> --themes <file.json>` reads `createTheme` options from JSON, rejects duplicate theme names, and reports WCAG AA failures. With `--strict`, contrast failures stop generation before writing any output. `--out` writes a file and `--check` fails when that file is stale. The Rust output documents the `From<Rgb> for iced::Color` conversion.

## 1.0.0

### Major Changes

- 227f4f6: Add `@cteic/tokens`: colour themes built on Radix Colors that meet WCAG AA, plus space, radius, type and motion tokens as plain data. Generators write the tokens as CSS, W3C token JSON, Swift, Kotlin, Rust and Go, and the `cteic-tokens` command prints the built-in themes in any of them.
