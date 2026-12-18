# @cteic/tokens

## 1.1.0

### Minor Changes

- 5290d23: Generate a product's own themes from the CLI: `cteic-tokens <format> --themes <file.json>` reads `createTheme` options from JSON, rejects duplicate theme names, and reports WCAG AA failures. With `--strict`, contrast failures stop generation before writing any output. `--out` writes a file and `--check` fails when that file is stale. The Rust output documents the `From<Rgb> for iced::Color` conversion.

## 1.0.0

### Major Changes

- 227f4f6: Add `@cteic/tokens`: colour themes built on Radix Colors that meet WCAG AA, plus space, radius, type and motion tokens as plain data. Generators write the tokens as CSS, W3C token JSON, Swift, Kotlin, Rust and Go, and the `cteic-tokens` command prints the built-in themes in any of them.
