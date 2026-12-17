---
'@cteic/ui': major
---

`@cteic/ui` is now the Tamagui component library, one codebase for the web and React Native. It replaces the React DOM library of 2.x.

Requirements: React 19 and `@tamagui/core` 3.3 as peer dependencies, plus an animation driver for each platform. Wrap the app in `TamaguiProvider` with the config from `createUiConfig`, then in `PlatformProvider`.

Removed, with what replaces each:

- `@cteic/ui/styles.css` and the `cteic-root` class. Styles come from the Tamagui config that `createUiConfig` builds.
- `@cteic/ui/tokens`. Import tokens and themes from `@cteic/tokens`.
- `AnnouncerProvider`. `PlatformProvider` gives every `CopyButton` one shared announcer.
- `truncateMiddle`, `joinDefined` and `writeToClipboard`. `MonoValue` shortens a value in the middle, and `PlatformProvider` supplies the clipboard writer.
- `Stack`'s element-typed props and `ref`. `as` still picks the element on the web and sets the role on native.
- `SelectField` children. Pass `options` as `{ value, label }` objects.
- `Table` with raw `<tbody>`, `<tr>`. Use `TableBody`, `TableRow` and the other table exports.
- `Button` and `Badge` children other than a string.

New: `Checkbox`, `Switch`, `RadioGroup`, `Tabs`, `FieldShell`, `VisuallyHidden`, the motion tokens and the platform hooks.
