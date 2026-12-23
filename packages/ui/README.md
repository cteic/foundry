# @cteic/ui

Accessible React primitives for cteic web apps. The package has no runtime dependencies beyond React 19. Styles ship as one plain CSS file driven by CSS custom properties, so it works next to Tailwind, CSS modules or no styling system at all.

| Component       | What it renders                                                                              |
| --------------- | -------------------------------------------------------------------------------------------- |
| `Button`        | A native `<button>` in five variants and two sizes. Defaults to `type="button"`              |
| `Badge`         | A short status label in six tones                                                            |
| `Card`          | A surface. With a `title`, it renders a named region with a heading                          |
| `Field`         | A label, an input, an optional hint and an optional error, wired together for screen readers |
| `TextAreaField` | `Field` with a multi-line `<textarea>`                                                       |
| `SelectField`   | `Field` with a native `<select>`                                                             |
| `CopyButton`    | A button that copies a value and announces "Copied" or "Could not copy"                      |
| `MonoValue`     | A hash, address or ID in a monospace font, shortened in the middle when it is long           |
| `Link`          | An `<a>` in the link colour, always underlined                                               |
| `StatTile`      | A label, a large figure and an optional hint, as a term and its description                  |
| `TabBar`        | Bottom navigation for two to five destinations, as a named `<nav>` with a list of items      |
| `Stack`         | A flex layout with token-based gaps                                                          |

Every component is presentational: it renders its props and keeps only local UI state. It never fetches data or reads a store. See `agents/react-components.md` in this repo.

## Install

```sh
pnpm add @cteic/ui
```

The package ships its TypeScript source beside the source maps, so a debugger and go to definition open the real `.tsx` file. Tests are left out.

Import the stylesheet once, at the app root:

```tsx
// app/layout.tsx in Next.js, or your entry file
import '@cteic/ui/styles.css';
```

## Themes and tokens

Every colour, space, radius and font is a custom property named `--cteic-*`, defined on `:root`.

The default colours are the indigo light and dark themes of `@cteic/tokens`, built on Radix Colors: indigo for the accent and slate for the greys. A hex in the Foundry Figma library is the same hex here. The primary colour is `#3e63dd` in light and `#9eb1ff` in dark.

| Want                                                       | Do this                                                                                       |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Follow the operating system                                | Nothing. Dark tokens apply under `prefers-color-scheme: dark`                                 |
| Force a theme for the whole page                           | `<html data-cteic-theme="dark">` or `data-cteic-theme="light"`                                |
| Force a theme for one part of the page                     | Put `data-cteic-theme` on a wrapping element                                                  |
| Give the page the theme's background, text colour and font | `<body className="cteic-root">`. Without it, dark mode styles the components but not the page |
| Match your brand                                           | Override tokens after the import: `:root { --cteic-color-primary: #0f766e; }`                 |

Eight colour roles sit beside the action and tone colours:

| Token                       | Use                                                    |
| --------------------------- | ------------------------------------------------------ |
| `--cteic-color-accent`      | A highlight that is not the primary action             |
| `--cteic-color-on-accent`   | Text on `accent`                                       |
| `--cteic-color-accent-bg`   | A tinted background, such as an accent badge           |
| `--cteic-color-accent-text` | Text on `accent-bg`, and the active item in a tab bar  |
| `--cteic-color-link`        | Link text                                              |
| `--cteic-color-text-faint`  | A disabled label. Not for hints or other body text     |
| `--cteic-color-recess`      | A well below the page, such as a track or a code block |
| `--cteic-color-scrim`       | The layer behind a dialog. Black with alpha            |

Font sizes run from `--cteic-font-size-xs` to `--cteic-font-size-4xl`:

| Name   | `xs` | `sm` | `md` | `lg` | `xl` | `2xl` | `3xl` | `4xl` |
| ------ | ---- | ---- | ---- | ---- | ---- | ----- | ----- | ----- |
| Pixels | 12   | 14   | 16   | 18   | 20   | 24    | 32    | 40    |

`text-faint` reaches 3:1 on the page and the surface, which is below WCAG AA for body text. Keep it for disabled labels. Use `text-muted` for a hint.

Every other text and background pair in both themes meets WCAG AA contrast, 4.5:1 for text and 3:1 for borders and the focus ring. `src/styles.test.ts` checks each pair, so a token change that breaks contrast fails the build. If you override a colour, check the contrast yourself.

A theme change applies at once, with no transition, so text never sits on a half-changed background. The stylesheet has no colour transitions at all: even a hover fade can drop contrast if the theme changes while the pointer rests on a button. `src/theme-switch.test.ts` fails if a colour transition is added. Every focusable element shows a 2px focus ring for keyboard users.

Class names all start with `cteic-`, so they do not clash with your own.

## Use the tokens in a Tamagui app

`src/tokens.ts` is the single source for every colour (light and dark), space, radius, font size, font stack and duration. `styles.css` declares the same values, and `src/tokens.test.ts` fails if the two drift apart. The same test fails if a colour differs from the default indigo themes of `@cteic/tokens`. That package is a development dependency only, so `@cteic/ui` still installs nothing beyond React. The contrast checks run against `tokens.ts`.

`@cteic/ui/tokens` exports the tokens as plain typed data with no React and no Tamagui dependency. Lengths are numbers in pixels, colours are hex strings and themes are flat objects, the shapes Tamagui's `createTokens` and `createTamagui` take:

```ts
import { createTamagui, createTokens } from 'tamagui';

import { colors, radius, space } from '@cteic/ui/tokens';

const tokens = createTokens({
  color: colors.light,
  space,
  size: space,
  radius,
  zIndex: { base: 0, overlay: 10 },
});

export const config = createTamagui({
  tokens,
  themes: { light: colors.light, dark: colors.dark },
});
```

Theme keys are the colour roles in camelCase: `--cteic-color-text-muted` in CSS is `textMuted` in a theme, so a styled component reads `color="$textMuted"`. Tamagui's own components expect `size` steps `1` to `10`. Give `size` your own scale if you use them. The fixture at `fixtures/consumer/react/tamagui-tokens.tsx` type-checks this example against Tamagui's types.

| Export       | What it holds                                        |
| ------------ | ---------------------------------------------------- |
| `colors`     | `{ light, dark }`, each a map of colour role to hex  |
| `space`      | `xs` 4 to `xl` 32, in pixels                         |
| `radius`     | `sm` 6, `md` 12, `full` 999, in pixels               |
| `fontSize`   | `xs` 12 to `4xl` 40, in pixels. See the table above  |
| `fontFamily` | CSS font stacks. A native app maps them to its fonts |
| `duration`   | `base` 150, in milliseconds                          |

## Button

```tsx
import { Button } from '@cteic/ui';

<Button onClick={save}>Save</Button>
<Button variant="secondary" size="sm">Cancel</Button>
<Button variant="danger" type="submit">Delete account</Button>
<Button variant="quiet" size="sm">Show details</Button>
```

| Prop      | Values                                                       | Default     |
| --------- | ------------------------------------------------------------ | ----------- |
| `variant` | `'primary'`, `'secondary'`, `'ghost'`, `'quiet'`, `'danger'` | `'primary'` |
| `size`    | `'sm'`, `'md'`                                               | `'md'`      |
| `type`    | `'button'`, `'submit'`, `'reset'`                            | `'button'`  |

`quiet` is a muted label with no fill, for an action that must not compete with the content. Its label turns to the text colour on hover. When disabled, it shows the faint text colour.

`Button` and the `Field` input share one corner radius, `--cteic-radius-sm`. Override that token to change both.

It takes every native `<button>` prop, including `ref` and `disabled`. The `md` size is 44px high, the `sm` size 32px.

## Badge

```tsx
import { Badge } from '@cteic/ui';

<Badge tone="success">Healthy</Badge>
<Badge tone="danger">At risk</Badge>
```

`tone` is `'neutral'`, `'success'`, `'warning'`, `'danger'`, `'info'` or `'accent'`. Use `accent` for a label that is not a status, such as a plan name. Always put the status in the text. Colour alone does not reach colour-blind users or screen readers. To announce a badge that changes, pass `role="status"`.

Keep the mapping from your data to a tone in a pure function in your app, with a unit test:

```ts
export function riskTone(risk: number): BadgeTone {
  if (risk >= 0.8) return 'danger';
  if (risk >= 0.5) return 'warning';
  return 'success';
}
```

## Card

```tsx
import { Card } from '@cteic/ui';

<Card title="Balance" headingLevel={2}>
  <p>42.00</p>
</Card>;
```

With a `title`, the card renders `<section aria-label={title}>` and the title as a heading, so it shows up in a screen reader's landmark list. Set `headingLevel` (2 to 6, default 2) to fit the page outline. Without a `title`, it renders a plain `<section>` with no heading.

## Field

```tsx
import { Field } from '@cteic/ui';

<Field
  label="Email"
  type="email"
  name="email"
  required
  hint="We only use it for receipts."
  error={errors.email}
/>;
```

`Field` links the parts for you:

- The `<label>` points at the input, so clicking it focuses the input.
- The hint, then the error, become the input's description through `aria-describedby`. A screen reader reads them when the input gets focus.
- An `error` sets `aria-invalid="true"` and a thicker border, so the state does not rely on colour alone.
- `required` marks the input required. The asterisk is hidden from screen readers, which already say "required".

It takes every native `<input>` prop, including `ref`, `value` and `onChange`, so it works with controlled state and form libraries. Pass your own `id` if something else on the page needs to point at the input. An `aria-describedby` you pass is kept and added after the hint and error.

### TextAreaField and SelectField

The same label, hint, error and `aria-*` wiring as `Field`, around a `<textarea>` or a native `<select>`. Each takes every native prop of its element.

```tsx
import { SelectField, TextAreaField } from '@cteic/ui';

<TextAreaField label="Raw transaction" rows={6} hint="Paste the hex." error={errors.raw} />;

<SelectField label="Network" value={network} onChange={(event) => setNetwork(event.target.value)}>
  <option value="main">Main</option>
  <option value="test">Test</option>
</SelectField>;
```

`TextAreaField` resizes vertically only. `SelectField` keeps the browser's own list, so it works with a keyboard, a screen reader and a phone's native picker.

Every optional prop on every component accepts an explicit `undefined`, so `error={errors.email}` compiles under `exactOptionalPropertyTypes`.

Move focus to the first invalid field when a form fails to submit. `Field` does not announce errors on its own, because a form with five errors would announce five times.

## CopyButton

```tsx
import { CopyButton } from '@cteic/ui';

<CopyButton value={transactionHash} label="Copy hash" />;
```

The button text and accessible name stay the same after a click, so focus and the screen reader's place are not lost. The result appears beside the button in a `role="status"` region with `aria-live="polite"`. Sighted users see it and screen reader users hear it. The message clears after `resetAfterMs` (2000 by default).

| Prop            | What it does                                                  | Default            |
| --------------- | ------------------------------------------------------------- | ------------------ |
| `value`         | The text to copy                                              | Required           |
| `label`         | The button text                                               | `'Copy'`           |
| `context`       | Hidden text added after `label` in the accessible name        | None               |
| `copiedMessage` | Status text after a successful copy                           | `'Copied'`         |
| `failedMessage` | Status text when the browser refuses                          | `'Could not copy'` |
| `resetAfterMs`  | How long the status stays                                     | `2000`             |
| `copy`          | Replaces `navigator.clipboard.writeText`, for a native bridge | Clipboard API      |

### Many copy buttons on one page

Ten rows that each say "Copy address" sound the same to a screen reader. Pass `context` to tell them apart. The text is hidden on screen and added after the label, so the name still starts with the visible words (WCAG 2.5.3, label in name) and voice control users can say "click Copy address".

```tsx
<CopyButton value={output.address} label="Copy address" context={`of output ${output.index}`} />
// Accessible name: "Copy address of output 1"
```

Each standalone `CopyButton` renders its own live region. On a page with many of them, wrap the page or the list in one `AnnouncerProvider`. Every `CopyButton` inside it then speaks through one shared live region, and its visible status stays as plain text.

```tsx
import { AnnouncerProvider } from '@cteic/ui';

<AnnouncerProvider>
  <OutputsTable outputs={outputs} />
</AnnouncerProvider>;
```

The Clipboard API needs a secure context. On plain HTTP the copy fails and the button says so, instead of failing silently.

## MonoValue

```tsx
import { CopyButton, MonoValue, Stack } from '@cteic/ui';

<Stack direction="horizontal" gap="sm" align="center">
  <MonoValue value="0x71c7656ec7ab88b098defb751b7401b5f6d8976f" />
  <CopyButton value="0x71c7656ec7ab88b098defb751b7401b5f6d8976f" label="Copy address" />
</Stack>;
```

This shows `0x71c7…976f`. The full value is in the `title` tooltip and in visually hidden text, so a screen reader reads the real value, not the shortened one. A value short enough to show in full renders as is. `head` (default 6) and `tail` (default 4) set how many characters stay at each end.

The shortening is also exported as a pure function, for places that need a string: `truncateMiddle(value, { head: 6, tail: 4 })`.

## Link

```tsx
import { Link } from '@cteic/ui';

<Link href="/pricing">See pricing</Link>;
```

It renders a native `<a>` and takes every anchor prop, including `ref`, `target` and `rel`. The underline is always on, so the link does not rely on colour alone. On hover the text takes the text colour. Keyboard focus shows the same 2px ring as a button.

For a router's own link, put the `cteic-link` class on it: `<RouterLink className="cteic-link" to="/pricing">`.

## StatTile

```tsx
import { StatTile } from '@cteic/ui';

<StatTile label="Balance" value="42.00" hint="Updated 2 minutes ago" />;
```

| Prop    | What it does                                           | Default  |
| ------- | ------------------------------------------------------ | -------- |
| `label` | What the figure measures, in muted text at 14px        | Required |
| `value` | The figure, bold at 32px. Format it before you pass it | Required |
| `hint`  | A note under the figure, in muted text at 14px         | None     |

It renders a `<dl>` with the label as its `<dt>` and the figure as its `<dd>`. A screen reader reads the label and the figure as one pair. The hint is a second `<dd>` for the same label.

The hint uses `text-muted`, which meets 4.5:1 contrast. Keep it short: it supports the value and does not replace the label.

`StatTile` has no background or border. Put it in a `Card` when it needs a surface.

## Stack

```tsx
import { Stack } from '@cteic/ui';

<Stack gap="lg">
  <Card title="Balance">...</Card>
  <Card title="Activity">...</Card>
</Stack>;
```

| Prop         | Values                                                                                                                                               | Default      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `direction`  | `'vertical'`, `'horizontal'`                                                                                                                         | `'vertical'` |
| `gap`        | `'none'`, `'xs'`, `'sm'`, `'md'`, `'lg'`, `'xl'`                                                                                                     | `'md'`       |
| `align`      | `'start'`, `'center'`, `'end'`, `'stretch'`, `'baseline'`                                                                                            | `'stretch'`  |
| `shouldWrap` | `true` lets a horizontal stack wrap onto new lines                                                                                                   | `false`      |
| `as`         | The element: `'div'`, `'ul'`, `'ol'`, `'dl'`, `'section'`, `'nav'`, `'aside'`, `'header'`, `'footer'`, `'main'`, `'article'`, `'form'`, `'fieldset'` | `'div'`      |

`as` changes the element, and the props, events and `ref` type follow it, so `<Stack as="form" onSubmit={...}>` types the event as a form event. A `ul`, `ol` or `dl` stack loses its bullets and default indent. A `ul` or `ol` stack also gets `role="list"`, because Safari stops announcing a list once its bullets are gone.

```tsx
<Stack as="ul" gap="sm" aria-label="Outputs">
  {outputs.map((output) => (
    <li key={output.index}>{output.address}</li>
  ))}
</Stack>
```

`Stack` takes only children and layout props, never data.

## TabBar

```tsx
import { TabBar, TabBarItem } from '@cteic/ui';

<TabBar aria-label="Main">
  <TabBarItem href="/" label="Home" icon={<HomeIcon />} isActive />
  <TabBarItem href="/activity" label="Activity" icon={<ActivityIcon />} />
  <TabBarItem href="/settings" label="Settings" icon={<SettingsIcon />} />
</TabBar>;
```

Use it for two to five destinations. With more, the labels no longer fit a phone.

| Part         | Prop         | What it does                                                           |
| ------------ | ------------ | ---------------------------------------------------------------------- |
| `TabBar`     | `aria-label` | Required. Names the `<nav>` landmark, such as "Main"                   |
| `TabBarItem` | `label`      | Required. The visible text and the accessible name                     |
| `TabBarItem` | `icon`       | Any node. Hidden from screen readers, because the label names the item |
| `TabBarItem` | `isActive`   | Sets `aria-current="page"`, the accent text colour and bold weight     |
| `TabBarItem` | `href`       | Makes the item a link. Without it, the item is a `<button>`            |

`TabBar` renders a `<nav>` with a list inside, so a screen reader says how many destinations there are. The active item changes weight as well as colour, so it does not rely on colour alone. Each item is 56px high.

Use `href` when an item opens a page. Leave it out and pass `onClick` when the item swaps a view in place. Mark exactly one item active.

The bar fills its container and adds the phone's bottom safe area. To pin it to the bottom of the screen, position it yourself: `<TabBar className="app-tab-bar">` with `position: fixed; inset: auto 0 0`.

## Table

```tsx
import { Table, TableCell, TableHeaderCell } from '@cteic/ui';

<Table caption={`Outputs (${outputs.length})`}>
  <thead>
    <tr>
      <TableHeaderCell>#</TableHeaderCell>
      <TableHeaderCell isNumeric>Amount</TableHeaderCell>
    </tr>
  </thead>
  <tbody>
    {outputs.map((output) => (
      <tr key={output.index}>
        <TableHeaderCell scope="row">{output.index}</TableHeaderCell>
        <TableCell isNumeric>{output.amount}</TableCell>
      </tr>
    ))}
  </tbody>
</Table>;
```

| Part              | What it does                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| `Table`           | Requires a `caption`, which names the table and its scroll region. Write the `thead`, `tbody` and `tr` yourself |
| `TableHeaderCell` | A `<th>` with `scope="col"` by default. Use `scope="row"` for the first cell of a body row                      |
| `TableCell`       | A `<td>`                                                                                                        |
| `isNumeric`       | On either cell: right-aligned, tabular figures and no wrapping, so digits line up                               |

A wide table scrolls sideways inside its region. The region takes keyboard focus, so a keyboard user can scroll it with the arrow keys.

## React Server Components

`Button`, `Badge`, `Card`, `Link`, `MonoValue`, `Stack`, `StatTile`, `TabBar` and `TabBarItem` use no hooks and carry no `'use client'` directive, so a server component can render them. Event handlers such as `onClick` still need a client component. `Field`, `TextAreaField`, `SelectField`, `CopyButton`, `AnnouncerProvider` and the `Table` parts start with `'use client'`.
