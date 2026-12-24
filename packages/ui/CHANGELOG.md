# @cteic/ui

## 2.2.0

### Minor Changes

- 487dc53: Change the default colours to the indigo light and dark themes of `@cteic/tokens`, so a hex in the Foundry Figma library matches the hex in code. Every `--cteic-color-*` value changes except `on-primary`, `on-danger` and `on-accent` in light and `scrim` in both themes. The primary colour moves from `#1d4ed8` to `#3e63dd` in light and from `#60a5fa` to `#9eb1ff` in dark. Token names, class names and props do not change. An app that overrides a token keeps its override. An app that uses the defaults gets the new colours.

## 2.1.0

### Minor Changes

- 1df0856: Add the `accent` tone to `Badge` and the `quiet` variant to `Button`. An accent badge uses the `accent-bg` and `accent-text` tokens. A quiet button is a muted label with no fill. Its label takes the text colour on hover and the faint text colour when disabled. `Button` and the `Field` input already share `--cteic-radius-sm`, and a test now keeps them on one radius.
- bc6b311: Add eight colour tokens to both themes: `accent`, `on-accent`, `accent-bg`, `accent-text`, `link`, `text-faint`, `recess` and `scrim`. Add five font sizes: `xs` (12), `xl` (20), `2xl` (24), `3xl` (32) and `4xl` (40). `@cteic/ui/tokens` exports the same values. `scrim` is black with alpha, written as eight hex digits, so a native app must read the last two digits as alpha.
- f538025: Add `Link` and `StatTile`. `Link` is a native `<a>` in the link colour. It is always underlined, takes the text colour on hover and shows the focus ring of the other controls. `StatTile` shows a label, a large figure and an optional hint. It renders a `<dl>`, so a screen reader reads the label and the figure as one pair.
- 009ee74: Add token-driven scrollbar styles for `.cteic-root`, its descendants and the `.cteic-scrollbar` helper class. Both standard (`scrollbar-width`, `scrollbar-color`) and WebKit scrollbars follow the active light and dark `--cteic-*` theme tokens.
- 3fc97dc: Add `TabBar` and `TabBarItem`, bottom navigation for two to five destinations. `TabBar` is a `<nav>` that needs an `aria-label` and holds a list of items. An item with an `href` is a link, and an item without one is a button. The active item sets `aria-current="page"` and shows the accent text colour in bold.

## 2.0.0

### Major Changes

- 512ccfb: Publish the UI library as 2.0.0. The `@cteic/ui` name already has a 1.x line on npm from an earlier package, so 1.0.0 would sit below it and move the `latest` tag backwards.

## 1.0.0

### Major Changes

- dd8de13: Add the shared UI scaffold with light and dark design tokens and reusable helpers.
- d096b60: Preserve contrast during theme changes and allow explicit undefined values for optional props.
- 3a2fa74: Add TextAreaField and SelectField, CopyButton context for distinct accessible names, and AnnouncerProvider for shared copy announcements.
- 1ba1719: Add `@cteic/ui`: accessible React primitives styled by one plain CSS file of `--cteic-*` design tokens, with light and dark themes.

  - Components: `Button`, `Badge`, `Card`, `Field`, `TextAreaField`, `SelectField`, `CopyButton`, `AnnouncerProvider`, `MonoValue`, `Stack`, `Table`, `TableHeaderCell` and `TableCell`.
  - `TextAreaField` and `SelectField` share `Field`'s label, hint, error and `aria-*` wiring.
  - `CopyButton` takes a `context` prop that adds hidden text after the label, so many buttons get distinct accessible names that still start with the visible text. `AnnouncerProvider` gives every `CopyButton` inside it one shared live region.
  - `Stack` takes an `as` prop (`ul`, `ol`, `dl`, `section`, `nav`, `form` and other layout elements). Props, events and `ref` follow the element.
  - `@cteic/ui/tokens` exports the design tokens as plain typed data for a React Native or Tamagui app. `src/tokens.ts` is the single source, and a test fails when `styles.css` drifts from it.
  - The opt-in `cteic-root` class on `<body>` sets the page background, text colour and font from the tokens.
  - Every optional prop accepts an explicit `undefined`, so the components compile under `exactOptionalPropertyTypes`.
  - A theme change never animates a colour, so text keeps its contrast through the switch. The stylesheet has no colour transitions.
  - The package ships its source next to its source maps.
