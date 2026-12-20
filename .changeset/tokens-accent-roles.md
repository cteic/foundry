---
'@cteic/tokens': minor
---

Add eight colour roles to every theme: `accent`, `onAccent`, `accentBg`, `accentText`, `link`, `textFaint`, `recess` and `scrim`. `createTheme` works them out from the existing roles, so no caller has to change. Override `accent` to set a second brand colour, and its text and background follow. `scrim` is black with alpha, written as eight hex digits. It is the only role that takes eight digits in an override or a `--themes` file. `auditTheme` checks the new text pairs at 4.5:1 and `textFaint` at 3:1. `createTheme` throws on eight digits for any other role. A `Theme` or `ThemeColors` object built by hand, without `createTheme`, must add the eight roles to type-check. Generated files gain the eight roles in every theme, and the Rust output gains an `Rgba` struct for `scrim`.
