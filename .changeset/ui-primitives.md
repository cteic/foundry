---
'@cteic/ui': major
---

Add `@cteic/ui`: accessible React primitives styled by one plain CSS file of `--cteic-*` design tokens, with light and dark themes.

- Components: `Button`, `Badge`, `Card`, `Field`, `TextAreaField`, `SelectField`, `CopyButton`, `AnnouncerProvider`, `MonoValue`, `Stack`, `Table`, `TableHeaderCell` and `TableCell`.
- `TextAreaField` and `SelectField` share `Field`'s label, hint, error and `aria-*` wiring.
- `CopyButton` takes a `context` prop that adds hidden text after the label, so many buttons get distinct accessible names that still start with the visible text. `AnnouncerProvider` gives every `CopyButton` inside it one shared live region.
- `Stack` takes an `as` prop (`ul`, `ol`, `dl`, `section`, `nav`, `form` and other layout elements). Props, events and `ref` follow the element.
- `@cteic/ui/tokens` exports the design tokens as plain typed data for a React Native or Tamagui app. `src/tokens.ts` is the single source, and a test fails when `styles.css` drifts from it.
- The opt-in `cteic-root` class on `<body>` sets the page background, text colour and font from the tokens.
- Every optional prop accepts an explicit `undefined`, so the components compile under `exactOptionalPropertyTypes`.
- A theme change never animates a colour, so text keeps its contrast through the switch. The stylesheet has no colour transitions.
- The package ships its source next to its source maps.
- `Heading` sets its visual size apart from its outline level. `Text` renders body text in five variants, with a typed `as` for the element. New font size tokens `xl` (24px) and `xxl` (32px).
- `Notice` shows a message in four tones. It is a `status` region, or an `alert` for `danger`, with an optional title, heading level and actions.
- `Spinner` is a labelled `status`, or hidden from screen readers when decorative. `Skeleton` holds the space of loading content and announces nothing. Both stop under reduced motion. New duration token `spin` (800ms).
- `Button` takes `isLoading`: it shows a spinner, keeps its width and name, sets `aria-busy`, and ignores activation while staying focusable. `CopyButton` takes `size`, `onCopied` and `onCopyError`.
- `Disclosure` shows and hides a panel on native `<details>` and `<summary>`, uncontrolled with `isInitiallyOpen` or controlled with `isOpen` and `onOpenChange`.
- `Dialog` opens a native `<dialog>` with `showModal()`, is named by its title, focuses `initialFocusRef` so a destructive confirmation can default to the safe choice, returns focus on close, and turns into a bottom sheet below 40rem with `presentation="sheet"`. New colour token `overlay` for the backdrop.
- `SecretField` is a masked input with a pressed-state reveal button and secret-safe defaults for `autoComplete`, `autoCapitalize`, `autoCorrect` and `spellCheck`. `SecretValue` shows a read-only secret masked, with reveal and copy.
- `SegmentedControl` is a native radio group styled as joined buttons: one tab stop, arrow keys, typed values. `RangeField` is a labelled native range input with a visible `<output>`, `min`, `max`, `step` and a `formatValue` that also sets `aria-valuetext`. Both use the shared field hint and error wiring.
- `DefinitionList` and `Fact` lay out term and description pairs in a responsive grid, with an optional secondary line and a monospace option.
- `useAnnouncer` and the `Announce` type are exported, so an app can read its own status messages through the shared live region of `AnnouncerProvider`.
