---
'@cteic/tokens': minor
---

Generate a product's own themes from the CLI: `cteic-tokens <format> --themes <file.json>` reads `createTheme` options from JSON, rejects duplicate theme names, and reports WCAG AA failures. With `--strict`, contrast failures stop generation before writing any output. `--out` writes a file and `--check` fails when that file is stale. The Rust output documents the `From<Rgb> for iced::Color` conversion.
