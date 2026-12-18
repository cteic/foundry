---
'@cteic/tokens': minor
---

Generate a product's own themes from the CLI: `cteic-tokens <format> --themes <file.json>` reads `createTheme` options from JSON, validates them, and reports WCAG AA failures (`--strict` fails on them). `--out` writes a file and `--check` fails when that file is stale. The Rust output documents the `From<Rgb> for iced::Color` conversion.
