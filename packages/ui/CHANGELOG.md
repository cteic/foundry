# @cteic/ui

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
