# @cteic/eslint-config

Shared ESLint flat config for cteic projects.

| Export                               | What it is                                                  |
| ------------------------------------ | ----------------------------------------------------------- |
| `@cteic/eslint-config`               | `createConfig()`: the base rules for every TypeScript repo  |
| `@cteic/eslint-config/react`         | `react()`: React hooks and accessibility rules              |
| `@cteic/eslint-config/design-system` | `designSystem()`: opt-in rules for a product on `@cteic/ui` |

## Design system rules

Turn them on after the base config:

```js
import { createConfig } from '@cteic/eslint-config';
import { designSystem } from '@cteic/eslint-config/design-system';

export default [...createConfig({ tsconfigRootDir: import.meta.dirname }), ...designSystem()];
```

| Rule                             | What it reports                                                                                             |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `design-system/no-raw-colour`    | A colour literal in a string: `'#fff'`, `'#1a2b3c80'`, `'1px solid #ccc'`, `'rgba(0,0,0,.4)'`, `'hsl(...)'` |
| `design-system/no-raw-primitive` | A Tamagui primitive that `@cteic/ui` wraps, imported from `tamagui` or `@tamagui/*`                         |

### Colours

Use a theme colour role, such as `color="$textMuted"`, or a value from `@cteic/tokens`. A literal skips the dark theme and the contrast checks.

The rule checks `.ts` and `.tsx` files. These files may hold literals, because they define colours:

- any path that contains `theme`, `tokens`, `colors`, `colours` or `palette`, such as `src/theme/dark.ts` or `lib/palette.ts`
- test files, such as `button.test.tsx`

Add more with `designSystem({ colourFiles: ['src/brand/**'] })`. Pick other files to check with `files`.

Inside longer text, a hex colour needs a letter from a to f, or six or eight digits. `'Closes #123'` passes; `'#123'` on its own is reported.

For one literal that must stay, disable the rule on that line and give the reason after `--`. A reviewer reads the reason.

```ts
// eslint-disable-next-line design-system/no-raw-colour -- brand mark colour from the press kit
const mark = '#ff5a1f';
```

### Primitives

| Tamagui import   | Use from `@cteic/ui` |
| ---------------- | -------------------- |
| `Button`         | `Button`             |
| `Card`           | `Card`               |
| `Checkbox`       | `Checkbox`           |
| `Input`          | `Field`              |
| `RadioGroup`     | `RadioGroup`         |
| `Select`         | `SelectField`        |
| `Switch`         | `Switch`             |
| `Tabs`           | `Tabs`               |
| `TextArea`       | `TextAreaField`      |
| `VisuallyHidden` | `VisuallyHidden`     |

The `@cteic/ui` components carry the theme roles, control sizes and accessibility wiring. Layout primitives such as `YStack` and `View`, and `styled` from `@tamagui/core`, stay allowed.
