# @cteic/ui

Accessible React primitives for cteic web apps. The package has no runtime dependencies beyond React 19. Styles ship as one plain CSS file driven by CSS custom properties, so it works next to Tailwind, CSS modules or no styling system at all.

| Component          | What it renders                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `Button`           | A native `<button>` in four variants and two sizes. Defaults to `type="button"`              |
| `Badge`            | A short status label in five tones                                                           |
| `Card`             | A surface. With a `title`, it renders a named region with a heading                          |
| `Field`            | A label, an input, an optional hint and an optional error, wired together for screen readers |
| `TextAreaField`    | `Field` with a multi-line `<textarea>`                                                       |
| `SelectField`      | `Field` with a native `<select>`                                                             |
| `SegmentedControl` | Joined buttons for one choice of a few, on a native radio group                              |
| `RangeField`       | A labelled native range input with its value shown in an `<output>`                          |
| `SecretField`      | A masked input with a reveal button, for passwords, keys and recovery words                  |
| `SecretValue`      | A masked read-only secret with reveal and copy buttons                                       |
| `CopyButton`       | A button that copies a value and announces "Copied" or "Could not copy"                      |
| `MonoValue`        | A hash, address or ID in a monospace font, shortened in the middle when it is long           |
| `DefinitionList`   | Term and description pairs (`Fact`) in a responsive grid                                     |
| `Stack`            | A flex layout with token-based gaps                                                          |
| `Heading`          | An `h1` to `h6` whose visual size is set apart from its level                                |
| `Notice`           | A message block in four tones, announced as a status or an alert                             |
| `Spinner`          | An indeterminate loading indicator, labelled or decorative                                   |
| `Skeleton`         | A placeholder that holds the space of content still loading                                  |
| `Disclosure`       | A summary that shows and hides a panel, on native `<details>`                                |
| `Dialog`           | A modal on native `<dialog>`, with initial focus control and a bottom-sheet option           |
| `Text`             | Body text in five variants, on the element you choose                                        |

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

| Want                                                       | Do this                                                                                       |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Follow the operating system                                | Nothing. Dark tokens apply under `prefers-color-scheme: dark`                                 |
| Force a theme for the whole page                           | `<html data-cteic-theme="dark">` or `data-cteic-theme="light"`                                |
| Force a theme for one part of the page                     | Put `data-cteic-theme` on a wrapping element                                                  |
| Give the page the theme's background, text colour and font | `<body className="cteic-root">`. Without it, dark mode styles the components but not the page |
| Match your brand                                           | Override tokens after the import: `:root { --cteic-color-primary: #0f766e; }`                 |

Every text and background pair in both themes meets WCAG AA contrast, 4.5:1 for text and 3:1 for borders and the focus ring. `src/styles.test.ts` checks each pair, so a token change that breaks contrast fails the build. If you override a colour, check the contrast yourself.

A theme change applies at once, with no transition, so text never sits on a half-changed background. The stylesheet has no colour transitions at all: even a hover fade can drop contrast if the theme changes while the pointer rests on a button. `src/theme-switch.test.ts` fails if a colour transition is added. Every focusable element shows a 2px focus ring for keyboard users.

Class names all start with `cteic-`, so they do not clash with your own.

## Use the tokens in a Tamagui app

`src/tokens.ts` is the single source for every colour (light and dark), space, radius, font size, font stack and duration. `styles.css` declares the same values, and `src/tokens.test.ts` fails if the two drift apart. The contrast checks run against `tokens.ts`.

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
| `fontSize`   | `sm` 14, `md` 16, `lg` 18, `xl` 24, `xxl` 32, in px  |
| `fontFamily` | CSS font stacks. A native app maps them to its fonts |
| `duration`   | `base` 150, `spin` 800 (one spinner turn), in ms     |

## Button

```tsx
import { Button } from '@cteic/ui';

<Button onClick={save}>Save</Button>
<Button variant="secondary" size="sm">Cancel</Button>
<Button variant="danger" type="submit">Delete account</Button>
```

| Prop        | Values                                            | Default     |
| ----------- | ------------------------------------------------- | ----------- |
| `variant`   | `'primary'`, `'secondary'`, `'ghost'`, `'danger'` | `'primary'` |
| `size`      | `'sm'`, `'md'`                                    | `'md'`      |
| `type`      | `'button'`, `'submit'`, `'reset'`                 | `'button'`  |
| `isLoading` | `true` while the action runs                      | `false`     |

It takes every native `<button>` prop, including `ref` and `disabled`. The `md` size is 44px high, the `sm` size 32px.

### Loading

```tsx
<Button type="submit" isLoading={isSaving}>
  Save
</Button>
```

While `isLoading` is true the button:

- shows a spinner over its label. The label turns transparent but stays in the layout, so the width does not change, and stays in the accessibility tree, so the name stays "Save";
- sets `aria-busy="true"` and `aria-disabled="true"`, so a screen reader says it is unavailable;
- ignores clicks, Enter and Space, and does not submit its form, even from Enter in a text field;
- stays focusable. `disabled` would drop focus to the page body, and a keyboard user would lose their place.

Screen readers do not reliably announce `aria-busy` on a button. If the wait is long or the result matters, announce it: `announce('Saving')` from `useAnnouncer`, then a `Notice` or `announce('Saved')` when it ends. `isLoading` attaches a click handler, so a button that uses it must render in a client component.

## Badge

```tsx
import { Badge } from '@cteic/ui';

<Badge tone="success">Healthy</Badge>
<Badge tone="danger">At risk</Badge>
```

`tone` is `'neutral'`, `'success'`, `'warning'`, `'danger'` or `'info'`. Always put the status in the text. Colour alone does not reach colour-blind users or screen readers. To announce a badge that changes, pass `role="status"`.

Keep the mapping from your data to a tone in a pure function in your app, with a unit test:

```ts
export function riskTone(risk: number): BadgeTone {
  if (risk >= 0.8) return 'danger';
  if (risk >= 0.5) return 'warning';
  return 'success';
}
```

## Notice

```tsx
import { Button, Notice } from '@cteic/ui';

<Notice tone="success" title="Saved">Your changes are live.</Notice>

<Notice
  tone="danger"
  title="Could not load activity"
  actions={<Button variant="secondary" size="sm" onClick={retry}>Retry</Button>}
>
  Check your connection and try again.
</Notice>
```

| Prop           | What it does                                                    | Default                                      |
| -------------- | --------------------------------------------------------------- | -------------------------------------------- |
| `tone`         | `'info'`, `'success'`, `'warning'` or `'danger'`                | `'info'`                                     |
| `title`        | A bold summary before the message                               | None                                         |
| `headingLevel` | Renders the title as `h2` to `h6`, so it joins the page outline | None: the title is a paragraph               |
| `actions`      | Buttons or links beside the message                             | None                                         |
| `toneLabel`    | The hidden word read first, for translation                     | `Information`, `Success`, `Warning`, `Error` |
| `isLive`       | `false` renders a static notice with no live region role        | `true`                                       |

The role follows the tone:

| Tone                         | Role     | What a screen reader does                           |
| ---------------------------- | -------- | --------------------------------------------------- |
| `info`, `success`, `warning` | `status` | Reads the change when it finishes what it is saying |
| `danger`                     | `alert`  | Interrupts and reads the change at once             |

Keep `alert` for problems that block the user, such as a failed payment. A warning that the user can read in their own time stays a `status`. A notice that is part of the page from the start, such as a standing "read only" banner, takes `isLive={false}`.

A screen reader announces a live region when its content changes, not reliably when the region itself appears. Render the `Notice` before the message arrives and change its children, or announce the change with `useAnnouncer`. An `alert` is the exception: most screen readers read one as it appears.

Each tone has its own colours and a 4px leading border, and the hidden tone word is read first, so the tone never relies on colour alone. Write a title that states the problem in words as well.

## Card

```tsx
import { Card } from '@cteic/ui';

<Card title="Balance" headingLevel={2}>
  <p>42.00</p>
</Card>;
```

With a `title`, the card renders `<section aria-label={title}>` and the title as a heading, so it shows up in a screen reader's landmark list. Set `headingLevel` (2 to 6, default 2) to fit the page outline. Without a `title`, it renders a plain `<section>` with no heading.

## Dialog

```tsx
import { Button, Dialog } from '@cteic/ui';

function DeleteWallet({ onDelete }: DeleteWalletProps) {
  const [isOpen, setIsOpen] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button variant="danger" onClick={() => setIsOpen(true)}>
        Delete wallet
      </Button>
      <Dialog
        isOpen={isOpen}
        title="Delete this wallet?"
        description="You need the recovery phrase to restore it."
        initialFocusRef={keepRef}
        onClose={() => setIsOpen(false)}
        presentation="sheet"
        actions={
          <>
            <Button ref={keepRef} variant="secondary" onClick={() => setIsOpen(false)}>
              Keep wallet
            </Button>
            <Button variant="danger" onClick={onDelete}>
              Delete
            </Button>
          </>
        }
      />
    </>
  );
}
```

`Dialog` mounts a native `<dialog>` while `isOpen` is true and opens it with `showModal()`. It unmounts when `isOpen` turns false.

| Behaviour     | What happens                                                                                                                                                                           |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name          | `title` renders as an `h2` and names the dialog through `aria-labelledby`. `description` becomes its `aria-describedby`                                                                |
| Opening focus | `initialFocusRef` gets focus. Without it, the browser focuses the first focusable element. In a destructive confirmation, point it at the safe choice, so a stray Enter keeps the data |
| Focus inside  | The browser makes the page behind inert. Tab moves through the dialog and the browser's own controls, never the page                                                                   |
| Escape        | The browser sends a cancel request. `Dialog` stops the browser closing it by itself and calls `onClose`, so your state stays the single source                                         |
| Backdrop      | A click on the backdrop calls `onClose`. A drag that starts inside and ends on the backdrop does not. `shouldCloseOnBackdropClick={false}` turns it off, for a form with unsaved input |
| Closing       | Focus returns to the element that had it when the dialog opened, usually the button that opened it                                                                                     |
| Forms         | A `<form method="dialog">` inside closes the dialog on submit and calls `onClose`                                                                                                      |

Escape always calls `onClose`. Never make Escape do the destructive action, and never block it: a keyboard user needs a way out.

`presentation="sheet"` keeps the centred dialog on wide screens and turns it into a sheet along the bottom edge below 40rem, with CSS only. Actions wrap with the first one in the source on the bottom row, closest to the thumb. The opening animation is a short fade or slide, and none under `prefers-reduced-motion: reduce`. The backdrop uses the `overlay` colour token.

A browser without `showModal()`, such as Safari before 15.4, shows the dialog without the modal layer: it works, but the page behind stays reachable. `src/dialog.test.tsx` runs in jsdom, which has no `showModal()`, no top layer and no Escape-to-cancel. It tests the naming, the initial focus, the focus return, the cancel handling and the backdrop click. The browser's own focus trap and inert page are not tested in this package.

## Disclosure

```tsx
import { Disclosure } from '@cteic/ui';

<Disclosure summary="Technical details">
  <pre>{rawError}</pre>
</Disclosure>;
```

`Disclosure` renders the native `<details>` and `<summary>` elements. The browser supplies the rest: the summary is a tab stop, Enter and Space toggle it, a screen reader hears "collapsed" or "expanded", and find-in-page opens a closed panel that holds a match. Pass a native `name` to several disclosures to make an exclusive group, where opening one closes the others.

It works uncontrolled or controlled:

| Mode         | Props                             | Use it for                                                                   |
| ------------ | --------------------------------- | ---------------------------------------------------------------------------- |
| Uncontrolled | `isInitiallyOpen` (default false) | Most cases. The browser keeps the state                                      |
| Controlled   | `isOpen` and `onOpenChange`       | Opening it from outside, such as an "Expand all" button, or saving the state |

In controlled mode the browser opens and closes the panel first, then `onOpenChange` reports the new state. Store that value in `isOpen`. If you ignore it, the panel and your state disagree until `isOpen` next changes.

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
| `size`          | The button size, `'sm'` or `'md'`                             | `'sm'`             |
| `onCopied`      | Runs with the value after a successful copy                   | None               |
| `onCopyError`   | Runs with the reason when the browser refuses                 | None               |

`onCopied` and `onCopyError` run after the status message is set. Use them for work the page owns, such as clearing a secret from the clipboard after a delay or logging a refusal. Never log the copied value itself if it is a secret.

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

### Announce your own status changes

`useAnnouncer` gives any component inside an `AnnouncerProvider` the same shared live region. It returns `announce(message)`, or `undefined` outside a provider, so a component can fall back to its own region or skip the message.

```tsx
import { useAnnouncer } from '@cteic/ui';

function SaveButton({ onSave }: SaveButtonProps) {
  const announce = useAnnouncer();
  async function save() {
    announce?.('Saving');
    await onSave();
    announce?.('Saved');
  }
  return <Button onClick={() => void save()}>Save</Button>;
}
```

The region is polite: the screen reader finishes what it is saying first. The same message twice is read twice.

| Use it for                                                            | Do not use it for                                                                 |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A result with no visible focus change: "Saved", "Copied", "3 results" | A form error. Show it on the field and move focus to the first invalid field      |
| The start and end of a long wait, such as a `Button` with `isLoading` | Text that is already in a live region, such as a `Notice` or a labelled `Spinner` |
| A change in another part of the page, such as "Balance updated"       | Every keystroke or every tick of a timer. Announce the settled result once        |
| A message a sighted user sees only as a brief visual change           | A route change. Move focus to the new page's heading (`Heading isFocusTarget`)    |

Keep messages short and in plain words. An announcement is gone once read, so anything the user must act on also belongs on screen.

The Clipboard API needs a secure context. On plain HTTP the copy fails and the button says so, instead of failing silently.

## Spinner and Skeleton

```tsx
import { Skeleton, Spinner } from '@cteic/ui';

<Spinner label="Loading activity" />

<section aria-label="Balance" aria-busy={isLoading}>
  {isLoading ? <Skeleton width="12ch" height="2rem" /> : <Heading level={2}>{balance}</Heading>}
</section>
```

`Spinner` with a `label` renders a `role="status"` region holding the label as hidden text. Without a `label` it is decorative: `aria-hidden="true"` takes it out of the accessibility tree. Use the decorative form only where text nearby already says what is happening, as `Button` does while `isLoading`. `size` is `'sm'` (16px) or `'md'` (20px). The ring takes the current text colour, so it shows on any background. It shows progress without a number: never pair it with a made-up percentage.

`Skeleton` holds the space of content that has not arrived, so the page does not jump when it does. Set `width` and `height` as CSS lengths that match the real content: `'12ch'` for a 12-character value, `'1em'` (the default height) for one line of text. It is always hidden from screen readers. Mark the container `aria-busy` while it loads, and say what is loading once, with a labelled `Spinner` or `useAnnouncer`, not once per shape.

Both stop moving under `prefers-reduced-motion: reduce`. The spinner then shows a still ring. Both animate only `transform` and `opacity`.

## Heading and Text

```tsx
import { Heading, Text } from '@cteic/ui';

<Heading level={1}>Wallet</Heading>
<Heading level={2} size="display">12,000 sats</Heading>
<Text variant="lede">Your balance updates every minute.</Text>
<Text as="span" variant="mono">0x71c7…976f</Text>
```

`level` sets the place in the page outline and renders `h1` to `h6`. `size` sets the look: `'display'` 32px, `'title'` 24px, `'section'` 18px or `'label'` 16px. Without `size`, level 1 is `display`, 2 is `title`, 3 is `section` and 4 to 6 are `label`. Pick the level for the outline first, then the size for the design. Never skip a level to get a smaller heading.

`isFocusTarget` sets `tabIndex={-1}`, so a script can move focus to the heading after a route change without adding it to the tab order.

`Text` renders a `p` by default. `as` picks another element for its meaning: `'span'`, `'div'`, `'small'`, `'strong'`, `'em'` or `'code'`. Props, events and `ref` follow the element, as with `Stack`. `variant` picks the look:

| Variant   | Use                                                            |
| --------- | -------------------------------------------------------------- |
| `'body'`  | Default. 16px, line height 1.5, lines of at most 75 characters |
| `'lede'`  | The first paragraph of a page, at 18px                         |
| `'muted'` | Secondary text in the muted colour, still 4.5:1 contrast       |
| `'small'` | 14px muted text, for dense tables and footnotes only           |
| `'mono'`  | Hashes, amounts and code, with tabular figures                 |

## SegmentedControl

```tsx
import { SegmentedControl, type SegmentedOption } from '@cteic/ui';

type Theme = 'system' | 'light' | 'dark';

const themes: readonly SegmentedOption<Theme>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

<SegmentedControl
  label="Colour theme"
  isLabelHidden
  options={themes}
  value={theme}
  onChange={setTheme}
/>;
```

It looks like a row of joined buttons, and it is a native radio group in a `<fieldset>`, with the `label` as its `<legend>`. The browser supplies the keyboard model: the group is one tab stop, the arrow keys move to the next choice and select it, and a screen reader says "Light, radio button, 2 of 3". `onChange` gets the option's value with its literal type, so `setTheme` needs no cast.

Use it for two to five short choices that take effect at once, such as a theme or a playback speed. For more choices, or for a value inside a form that is submitted later, use `SelectField`.

| Prop            | What it does                                              | Default   |
| --------------- | --------------------------------------------------------- | --------- |
| `options`       | `{ value, label, isDisabled? }` in display order          | Required  |
| `value`         | The selected value. The control is always controlled      | Required  |
| `hint`, `error` | Wired to the group with `aria-describedby`, as on `Field` | None      |
| `isLabelHidden` | Hides the legend on screen. It still names the group      | `false`   |
| `name`          | The radios' name. Set it to submit the value with a form  | Generated |
| `size`          | `'sm'` (32px) or `'md'` (44px)                            | `'md'`    |

The selected segment takes the primary colour, a disabled one is struck through, and the focus ring sits inside the focused segment.

## RangeField

```tsx
import { RangeField } from '@cteic/ui';

<RangeField
  label="Spending cap"
  hint="The agent refuses any invoice above this."
  min={100}
  max={10_000}
  step={100}
  value={cap}
  onChange={setCap}
  formatValue={(sats) => `${sats.toLocaleString()} sats`}
/>;
```

A native `<input type="range">` with the label, hint and error wiring of `Field`. The current value shows at the end of the label row in an `<output>`. `formatValue` (default `String`) turns the number into the text shown there. The same text becomes the slider's `aria-valuetext`, so a screen reader reads "2,500 sats", not "2500". The `<output>` has `aria-live="off"`, because the slider already reads its value and every step would otherwise be read twice.

`onChange` receives a number. The field is always controlled. The arrow keys, Page Up, Page Down, Home and End move it, as with any native range input.

## SecretField and SecretValue

```tsx
import { SecretField, SecretValue } from '@cteic/ui';

<SecretField label="Password" name="password" autoComplete="current-password" error={errors.password} />
<SecretField label="Recovery word 3" hint="Type the word exactly as written." />

<SecretValue label="API key" value={apiKey} visibleTail={4} />
```

`SecretField` is `Field` with `type="password"` and a reveal button. It takes the same label, hint, error and native input props.

| Default                 | Why                                                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoComplete="off"`    | Keys and recovery words should not land in autofill. Pass `current-password` or `new-password` for a real password, so a password manager can fill and save it |
| `autoCapitalize="none"` | A phone keyboard must not capitalise the first letter of a secret                                                                                              |
| `autoCorrect="off"`     | Safari must not replace a recovery word with a dictionary word                                                                                                 |
| `spellCheck={false}`    | Some browsers send checked text to a spelling service                                                                                                          |

The reveal button is a real `<button>` with `aria-pressed`, so a screen reader says "Show Password, toggle button, not pressed". Its name stays the same while the pressed state changes, and focus stays on it. `revealLabel` changes the visible word (default `Show`). The field label is added after it as hidden text.

`SecretValue` shows a secret the user already has, such as an API key or a token. It renders a group named by `label`, the value masked as eight dots, a reveal toggle and a `CopyButton`. The mask is always eight dots, so it does not give away the length. `visibleTail` keeps the last few characters visible to tell two keys apart; it is ignored when it would show half the value or more. A screen reader hears `hiddenLabel` (default "Hidden") and the tail. The copy button copies the full value without revealing it. `isCopyable={false}` leaves the button out. `copy`, `onCopied` and `onCopyError` pass through to the `CopyButton`.

### What masking does not do

- Masking hides the value from people looking at the screen. It does not protect it in the page. The value is in the DOM, in React's props and in memory, where browser extensions and developer tools can read it.
- A revealed value shows in screenshots and screen shares. Reveal is always a deliberate press and never the default.
- A copied value sits in the clipboard, where other apps and clipboard managers can read it, and may land in clipboard history. Use `onCopied` to tell the user, or to clear the clipboard after a delay where the platform allows it.
- Neither component logs, stores or sends the value. Your own code must not either: keep secrets out of URLs, analytics, error reports and `console` calls.
- Send a secret to your server only over HTTPS, and never ship one in the client bundle.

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

## DefinitionList and Fact

```tsx
import { DefinitionList, Fact } from '@cteic/ui';

<DefinitionList>
  <Fact term="Amount" detail="0.0025 BTC">
    250,000 sats
  </Fact>
  <Fact term="Payment hash" isMono>
    <MonoValue value={paymentHash} />
  </Fact>
  <Fact term="Expires">In 59 minutes</Fact>
</DefinitionList>;
```

`DefinitionList` renders a `<dl>` laid out as a grid: as many columns as fit, each at least 12rem, down to one column on a phone. Each `Fact` renders a `<div>` holding a `<dt>` for `term` and a `<dd>` for its children, which HTML allows inside a `<dl>`. A screen reader reads each term with its value.

`detail` adds a secondary line in muted text under the value, inside the same `<dd>`, such as the amount in another unit. `isMono` sets the value in the monospace font with tabular figures. The term and the detail are 14px muted text, which keeps 4.5:1 contrast in both themes.

Use it for facts about one thing, such as an invoice or a transaction. For rows of many things with the same columns, use `Table`.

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
| `DefinitionList`  | Term and description pairs (`Fact`) in a responsive grid                                                        |
| `Table`           | Requires a `caption`, which names the table and its scroll region. Write the `thead`, `tbody` and `tr` yourself |
| `TableHeaderCell` | A `<th>` with `scope="col"` by default. Use `scope="row"` for the first cell of a body row                      |
| `TableCell`       | A `<td>`                                                                                                        |
| `isNumeric`       | On either cell: right-aligned, tabular figures and no wrapping, so digits line up                               |

A wide table scrolls sideways inside its region. The region takes keyboard focus, so a keyboard user can scroll it with the arrow keys.

## Hidden text inside a control

When you add screen-reader-only text to a button or link, put the separating space outside the hidden span:

```tsx
<button type="button">
  Replay <span className="cteic-visually-hidden">step 3</span>
</button>
```

A space inside the span, as in `Replay<span className="cteic-visually-hidden"> step 3</span>`, works in browsers: Chromium names both forms "Replay step 3". jsdom does not. Its accessible name code trims each inline element's text, so Testing Library reports "Replaystep 3" and a `getByRole('button', { name: 'Replay step 3' })` query fails. The outside-space form is right in both, so tests match what users hear. Every component in this package composes hidden text that way. `src/hidden-text-name.test.tsx` shows both forms.

## React Server Components

`Button`, `Badge`, `Card`, `Notice`, `Heading`, `Text`, `Spinner`, `Skeleton`, `Disclosure`, `DefinitionList`, `Fact`, `MonoValue` and `Stack` use no hooks and carry no `'use client'` directive, so a server component can render them. Event handlers such as `onClick` still need a client component. `Field`, `TextAreaField`, `SelectField`, `SecretField`, `SecretValue`, `SegmentedControl`, `RangeField`, `CopyButton`, `Dialog`, `AnnouncerProvider`, `useAnnouncer` and the `Table` parts start with `'use client'`. `Disclosure` needs a client component only when it gets `onOpenChange`, and `Button` only when it gets `isLoading` or an event handler.
