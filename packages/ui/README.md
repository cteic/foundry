# @cteic/ui

Accessible components for cteic products, built on Tamagui 3. One codebase renders on the web and in React Native. Colours, spacing, radii and fonts come from [`@cteic/tokens`](https://www.npmjs.com/package/@cteic/tokens).

## Install

```sh
pnpm add @cteic/ui @tamagui/core react
```

`@tamagui/core` 3.3 and React 19 are peer dependencies. Add an animation driver too: `@tamagui/animations-css` on the web, or a native driver such as `@tamagui/animations-react-native` in an app.

## Set up

Build the Tamagui config once with `createUiConfig`, then wrap the app in Tamagui's provider and `PlatformProvider`:

```tsx
import { createAnimations } from '@tamagui/animations-css';
import { TamaguiProvider } from '@tamagui/core';

import { createUiConfig, PlatformProvider } from '@cteic/ui';

const config = createUiConfig({ animations: createAnimations({}) });

export function App() {
  return (
    <TamaguiProvider config={config} defaultTheme="light">
      <PlatformProvider>{/* screens */}</PlatformProvider>
    </TamaguiProvider>
  );
}
```

| Option           | What it does                                                                  |
| ---------------- | ----------------------------------------------------------------------------- |
| `animations`     | The animation driver for this platform. Required                              |
| `bodyFontFamily` | Font for body text. Defaults to the platform's own font                       |
| `monoFontFamily` | Font for hashes, addresses and IDs. Defaults to the platform's monospace font |
| `themes`         | The `light` and `dark` pair, built with `createTheme` from `@cteic/tokens`    |

`PlatformProvider` supplies what differs by platform: the clipboard writer for `CopyButton`, the screen reader announcer, and the native option picker for `SelectField`.

## Components

| Export                                                                        | What it is                                                                   |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `Button`                                                                      | `variant`: `primary`, `secondary`, `ghost`, `danger`. `size`: `sm`, `md`     |
| `Badge`                                                                       | A status in words. `tone`: `neutral`, `success`, `warning`, `danger`, `info` |
| `Card`                                                                        | A surface. With a `title`, a region named after its heading                  |
| `Field`, `TextAreaField`, `SelectField`                                       | Labelled inputs with a hint and an error                                     |
| `FieldShell`                                                                  | The label, hint and error wiring, for a custom control                       |
| `Checkbox`, `Switch`, `RadioGroup`, `RadioGroupItem`                          | Choice controls                                                              |
| `Tabs`, `TabList`, `Tab`, `TabPanel`                                          | Tabs with arrow-key focus                                                    |
| `CopyButton`, `MonoValue`                                                     | Copy a value, and show a long value shortened in the middle                  |
| `Stack`, `StackItem`                                                          | Layout on the token spacing scale                                            |
| `Table`, `TableHead`, `TableBody`, `TableRow`, `TableHeaderCell`, `TableCell` | A data table with the right roles on every platform                          |
| `VisuallyHidden`                                                              | Text for screen readers only                                                 |

The package also exports the motion tokens (`motionDuration`, `easing`, `transitionFor` and others) and the platform hooks (`useAnnouncer`, `useCopyText`, `usePickOption`).

Every optional prop accepts an explicit `undefined`, so the components compile under `exactOptionalPropertyTypes`.

## Component spec

`@cteic/ui/component-spec.json` describes the components as data, for an app in another language, such as a Rust desktop app, to test its own widgets against. It covers `Button`, `Badge`, `Card` and `Field`.

| Key                     | What it holds                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| `props`                 | Each variant prop and its allowed values. `Field`'s `invalid` is on while the field has an error |
| `sizes`                 | Each size's `minHeight` and `paddingHorizontal`, as a token name and pixels                      |
| `parts.<part>.layout`   | The part's fixed layout tokens, such as `borderRadius`                                           |
| `parts.<part>.colors`   | The colour role each property uses by default                                                    |
| `parts.<part>.variants` | The colour roles a variant value changes. Apply them over `colors`                               |

Colour keys are `background`, `text`, `border` and `outline`, with a state suffix where one applies: `backgroundHover`, `outlineFocus`. Values are role names from `@cteic/tokens`, so `"primary"` means the theme's `primary` colour. Button primary reads:

```json
{ "background": "primary", "backgroundHover": "primaryHover" }
```

and its label reads `{ "text": "onPrimary" }`.

A test builds the spec from the components' Tamagui variant definitions and fails when the file differs. After changing a component, rewrite the file:

```sh
UPDATE_COMPONENT_SPEC=1 pnpm vitest run packages/ui/src/component-spec.test.ts
pnpm format
```

## Upgrade from 2.x

3.0.0 replaces the React DOM library with this Tamagui one. The changeset for 3.0.0 in [CHANGELOG.md](CHANGELOG.md) lists what was removed and what replaces it.
