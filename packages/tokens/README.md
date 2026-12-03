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

A theme is a name, a label, a mode and one hex colour for each of the 27 colour roles. A component names a role such as `primary` or `textMuted`. It never names a raw colour, so a theme change reaches every component.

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

### Pick the scales

| Option                                 | Choices                                                            | Default                         |
| -------------------------------------- | ------------------------------------------------------------------ | ------------------------------- |
| `neutral`                              | `gray`, `mauve`, `slate`, `sage`, `olive`, `sand`                  | Required                        |
| `accent`                               | Any of the 25 Radix colour scales                                  | Required                        |
| `danger`, `success`, `warning`, `info` | Any colour scale                                                   | `red`, `green`, `amber`, `blue` |
| `overrides`                            | A hex colour for any role, for a brand colour that is not in Radix | None                            |

An override can break contrast. Call `auditTheme` on the result: it lists each failing pair with its ratio.

### Built-in themes

`presetThemes` holds a light and a dark theme for four pairings: `indigo` on `slate`, `jade` on `sage`, `amber` on `sand` and `violet` on `mauve`. `defaultLightTheme` and `defaultDarkTheme` are the indigo pair. `themeSwatch(theme)` returns three colours to show a theme in a picker.

## Sizes

`space`, `radius` and `fontSize` are numbers in CSS pixels. The same number is a point on iOS and a dp on Android.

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

## Targets

Every value is a literal, so any target can use it. Each target below needs a generator that writes the tokens in its own syntax. None is built yet.

| Target                      | Output                          | Constraint                                                            |
| --------------------------- | ------------------------------- | --------------------------------------------------------------------- |
| Web                         | CSS custom properties           | None                                                                  |
| React Native                | This package, imported as it is | None                                                                  |
| iOS widgets and watchOS     | Swift constants for SwiftUI     | A widget or watch app cannot run React Native                         |
| Android widgets and Wear OS | Kotlin constants for Compose    | Same                                                                  |
| Garmin watches              | Monkey C constants              | Some screens show 8 or 64 colours, so each role needs a nearest match |
| Rust and Go apps            | A module of constants           | Sizes and colours only. Each UI kit draws its own components          |
| HTML email                  | Inline hex and pixel values     | No CSS variables                                                      |
| Terminal                    | The nearest of 256 colours      | Colour only                                                           |
| Design tools                | W3C design token JSON           | None                                                                  |
