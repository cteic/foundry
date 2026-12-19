# @cteic/tokens

Design tokens as plain data: colour themes built on [Radix Colors](https://www.radix-ui.com/colors), plus space, radius, type and motion. The package has no React and no styling library in it, so a web app, a React Native app, a Rust build script and a watch app can all read the same values.

```ts
import { auditTheme, createTheme } from '@cteic/tokens';

const theme = createTheme({
  name: 'jade-dark',
  label: 'Jade dark',
  mode: 'dark',
  neutral: 'sage',
  accent: 'jade',
});

theme.colors.primary; // '#29a383'
auditTheme(theme); // [] when every pair meets WCAG AA
```

## Install

```sh
pnpm add @cteic/tokens
```

## Themes

A theme is a name, a label, a mode and one hex colour for each of the 35 colour roles. A component names a role such as `primary` or `textMuted`. It never names a raw colour, so a theme change reaches every component.

`createTheme` takes Radix scale names and assigns each role a step, following the job Radix gives that step.

| Radix steps | Job                                     | Roles                                               |
| ----------- | --------------------------------------- | --------------------------------------------------- |
| 1 and 2     | Page backgrounds                        | `bg`, `surface`                                     |
| 3 and 4     | Component backgrounds, normal and hover | `secondary`, `secondaryHover`, the tone backgrounds |
| 6           | Decorative borders                      | `border`                                            |
| 9 and 10    | Solid fills, normal and hover           | `primary`, `primaryHover`, `danger`, `dangerHover`  |
| 11 and 12   | Text                                    | `textMuted`, `text`, the tone text                  |

Three rules depart from the plain Radix steps, because every theme must meet WCAG AA:

- **Text on a solid fill.** White on step 9 fails 4.5:1 for many scales. Blue gives 3.26:1. `createTheme` tries white, then a near-black ink. If neither passes on steps 9 and 10, it moves the fill to darker steps.
- **Control borders and the focus ring.** They need 3:1 on the page. Radix step 8 gives about 1.9:1 in light mode, so `borderStrong` starts at step 9.
- **Tone text.** Step 11 on step 3 fails for some scales. Those use step 12.

A test builds all 300 combinations of neutral, accent and mode, and each one passes.

### Roles worked out from the others

Eight roles follow from the roles above, so a theme gets them with no extra option. A mix moves each sRGB channel from the first colour towards the second.

| Role         | Job                                              | How `createTheme` works it out                                              |
| ------------ | ------------------------------------------------ | --------------------------------------------------------------------------- |
| `accent`     | A highlight that is not the primary action       | `primary`                                                                   |
| `onAccent`   | Text on `accent`                                 | `onPrimary`. On a custom accent, `#111111` or white, whichever reads better |
| `accentBg`   | A tinted background, such as an accent badge     | `bg` mixed 14% towards `accent` in light mode, 22% in dark                  |
| `accentText` | Text on `accentBg`, and the active tab label     | `accent`, mixed towards `text` in 5% steps until it reaches 4.5:1           |
| `link`       | Link text on `bg` and `surface`                  | `primary`, mixed towards `text` in 5% steps until it reaches 4.5:1          |
| `textFaint`  | A disabled label, or a hint beside a value       | `textMuted`, faded towards `bg` while it stays above 3:1                    |
| `recess`     | A well below the page, such as a track or a code | `bg` mixed 5% towards `text` in light mode, 30% towards black in dark       |
| `scrim`      | The layer behind a dialog                        | Black at 40% in light mode and 60% in dark, as `#00000066` and `#00000099`  |

`recess` uses a smaller mix when `textMuted` would drop under 4.5:1 on it. On a page that is already near black, `recess` is 4% lighter than `bg`.

`textFaint` must reach 3:1, which is below WCAG AA for body text. Use it only for a disabled label or a hint the reader can do without. `auditTheme` checks it against `faintTextPairs` at `FAINT_TEXT_CONTRAST`.

To set a second brand colour, override `accent`. Then `onAccent`, `accentBg` and `accentText` follow it:

```ts
createTheme({ ...options, overrides: { accent: '#0f766e' } });
```

### Pick the scales

| Option                                 | Choices                                                            | Default                         |
| -------------------------------------- | ------------------------------------------------------------------ | ------------------------------- |
| `neutral`                              | `gray`, `mauve`, `slate`, `sage`, `olive`, `sand`                  | Required                        |
| `accent`                               | Any of the 25 Radix colour scales                                  | Required                        |
| `danger`, `success`, `warning`, `info` | Any colour scale                                                   | `red`, `green`, `amber`, `blue` |
| `overrides`                            | A hex colour for any role, for a brand colour that is not in Radix | None                            |

Only `scrim` takes alpha digits in an override. An override can break contrast. Call `auditTheme` on the result: it lists each failing pair with its ratio.

### Built-in themes

`presetThemes` holds a light and a dark theme for four pairings: `indigo` on `slate`, `jade` on `sage`, `amber` on `sand` and `violet` on `mauve`. `defaultLightTheme` and `defaultDarkTheme` are the indigo pair. `themeSwatch(theme)` returns three colours to show a theme in a picker.

## Sizes

`space`, `radius` and `fontSize` are numbers in CSS pixels. The same number is a point on iOS and a dp on Android.

| `fontSize` | `xs` | `sm` | `md` | `lg` | `xl` | `2xl` | `3xl` | `4xl` |
| ---------- | ---- | ---- | ---- | ---- | ---- | ----- | ----- | ----- |
| Pixels     | 12   | 14   | 16   | 18   | 20   | 24    | 32    | 40    |

A name cannot start with a digit in Swift, Kotlin or Rust. There the digits move to the end, so `2xl` is `xl2` in Swift and Kotlin and `XL2` in Rust. CSS keeps `--cteic-font-size-2xl`, the design tokens keep `2xl`, and Go writes `FontSize2xl`.

## Motion

| Token           | Value                                    | Use                                    |
| --------------- | ---------------------------------------- | -------------------------------------- |
| `easing.out`    | `cubic-bezier(0.23, 1, 0.32, 1)`         | Enter, exit and press                  |
| `easing.inOut`  | `cubic-bezier(0.77, 0, 0.175, 1)`        | Movement on screen                     |
| `easing.drawer` | `cubic-bezier(0.32, 0.72, 0, 1)`         | Sheets and drawers                     |
| `duration`      | 125ms to 250ms, and 400ms for an overlay | Press is 160ms                         |
| `pressScale`    | 0.97                                     | How far a control shrinks when pressed |
| `enterScale`    | 0.95                                     | The scale an element enters from       |

Animate only transform and opacity. Change colours at once, so text never sits on a half-changed background.

## Generate code for another platform

Every value is a literal, so any target can use it. A generator writes the tokens in a target's own syntax.

```sh
pnpm exec cteic-tokens swift > Tokens.swift
```

With no `--themes` file, the command prints the built-in themes. To generate your product's own themes, see [Use the tokens outside TypeScript](#use-the-tokens-outside-typescript). From a TypeScript script, call a generator directly:

```ts
import { writeFileSync } from 'node:fs';

import { createTheme, toRust } from '@cteic/tokens';

const light = createTheme({
  name: 'light',
  label: 'Light',
  mode: 'light',
  neutral: 'sand',
  accent: 'amber',
});
writeFileSync('src/tokens.rs', toRust([light]));
```

| Format   | Function             | Output                                                                                    |
| -------- | -------------------- | ----------------------------------------------------------------------------------------- |
| `css`    | `toCss`              | Custom properties. Space and font sizes are in rem, so they follow the reader's text size |
| `json`   | `toDesignTokensJson` | W3C Design Tokens format, version 2025.10, for design tools                               |
| `swift`  | `toSwift`            | SwiftUI constants, for an iOS widget or a watchOS app                                     |
| `kotlin` | `toKotlin`           | Jetpack Compose constants, for an Android widget or a Wear OS app                         |
| `rust`   | `toRust`             | A module with no dependencies. An Iced app maps `Rgb` to its own colour type              |
| `go`     | `toGo`               | A file that uses only the standard library, formatted as `gofmt` formats it               |

In the CSS, the first theme applies by default. The first dark theme applies when the system asks for dark and the page sets no theme. Set `data-cteic-theme="jade-dark"` on any element to force a theme there.

Swift and Kotlin theme groups use names such as `ThemeIndigoLight`; Rust uses `theme_indigo_light`. These names stay separate from the shared spacing, type and motion groups. Go prefixes each colour with the theme, as in `IndigoLightPrimary`. The generators reject names that produce the same identifier or no valid identifier.

A colour can carry alpha as eight hex digits, such as `#00000066` for black at 40%. Each format keeps it in its own way.

| Format   | Opaque `#3e63dd`                     | With alpha `#00000066`                                       |
| -------- | ------------------------------------ | ------------------------------------------------------------ |
| `css`    | `#3e63dd`                            | `#00000066`                                                  |
| `json`   | `components` and `hex`               | The same, plus `alpha: 0.4`. `hex` stays six digits          |
| `swift`  | `Color(red:green:blue:)`             | `Color(red:green:blue:opacity:)`                             |
| `kotlin` | `Color(0xFF3E63DD)`                  | `Color(0x66000000)`                                          |
| `rust`   | `Rgb(0x3e, 0x63, 0xdd)`              | `Rgba(0x00, 0x00, 0x00, 0x66)`, a second struct              |
| `go`     | `color.RGBA`, which is premultiplied | `color.NRGBA`, which is not, so the channels stay as written |

A widget or a watch app cannot run React Native, so it draws its own components from these constants.

## Use the tokens outside TypeScript

A Rust, Swift, Kotlin or Go app needs no TypeScript code. It lists its themes in a JSON file and runs the CLI.

```json
[
  { "name": "desk-light", "label": "Light", "mode": "light", "neutral": "sand", "accent": "amber" },
  {
    "name": "desk-dark",
    "label": "Dark",
    "mode": "dark",
    "neutral": "sand",
    "accent": "amber",
    "overrides": { "primary": "#c2410c" }
  }
]
```

Each entry takes the `createTheme` options: `name`, `label`, `mode`, `neutral`, `accent`, the optional `danger`, `success`, `warning` and `info`, and `overrides` as role to hex. The CLI rejects an unknown option, scale or role and names the entry at fault, such as `themes.json: [1].overrides.brand: unknown role`.

| Flag              | Effect                                                                         |
| ----------------- | ------------------------------------------------------------------------------ |
| `--themes <file>` | Generates these themes in place of the built-in ones                           |
| `--out <path>`    | Writes the output to a file in place of stdout                                 |
| `--check`         | With `--out`, writes nothing and exits 1 when the file differs from the output |
| `--strict`        | Exits 1 when a theme misses WCAG AA                                            |

The CLI prints every pair that misses WCAG AA to stderr, as in `desk-dark: onPrimary on primary is 3.65:1, needs 4.5:1`. It exits 1 on those only with `--strict`, so the file above fails `--strict` until the `desk-dark` override passes.

### Rust with Iced

Commit the generated file, so `cargo build` needs no Node:

```sh
npx @cteic/tokens rust --themes design/themes.json --out src/tokens.rs --strict
```

The file holds an `Rgb` struct and one module per theme, such as `theme_desk_dark::PRIMARY`. Role names become upper snake case: `textMuted` is `TEXT_MUTED`. Add the conversion to Iced's colour type once in your crate:

```rust
mod tokens;
use tokens::Rgb;

impl From<Rgb> for iced::Color {
    fn from(Rgb(r, g, b): Rgb) -> Self { iced::Color::from_rgb8(r, g, b) }
}

fn primary() -> iced::Color {
    tokens::theme_desk_dark::PRIMARY.into()
}
```

`scrim` has alpha, so it is an `Rgba`, a second struct in the same file. Add its conversion too:

```rust
impl From<tokens::Rgba> for iced::Color {
    fn from(tokens::Rgba(r, g, b, a): tokens::Rgba) -> Self {
        iced::Color::from_rgba8(r, g, b, f32::from(a) / 255.0)
    }
}
```

In CI, fail the build when someone changes `themes.json` and forgets to regenerate:

```sh
npx @cteic/tokens rust --themes design/themes.json --out src/tokens.rs --check
```

The same flags work for `swift`, `kotlin`, `go`, `css` and `json`.

## Targets without a generator yet

| Target         | Output needed               | Constraint                                                            |
| -------------- | --------------------------- | --------------------------------------------------------------------- |
| Garmin watches | Monkey C constants          | Some screens show 8 or 64 colours, so each role needs a nearest match |
| HTML email     | Inline hex and pixel values | No CSS variables                                                      |
| Terminal       | The nearest of 256 colours  | Colour only                                                           |
