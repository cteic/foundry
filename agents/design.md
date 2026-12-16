# Design system rules

Every cteic product builds its interface from one design system: Foundry's tokens and components, organised by atomic design. These rules apply in Figma and in code alike, because each Figma component mirrors a code component. If a repo's own instruction file conflicts, follow the repo and say so in the PR.

## The levels

Atomic design sorts an interface by size. Foundry keeps the bottom three levels. A product keeps the rest.

| Level    | What it is                                         | Figma                                                   | Code                                | Lives in                    |
| -------- | -------------------------------------------------- | ------------------------------------------------------- | ----------------------------------- | --------------------------- |
| Token    | One named value: a colour role, a space, a radius  | A variable in the `Foundry` collection                  | `@cteic/tokens`, `--cteic-*` in CSS | Foundry                     |
| Atom     | The smallest useful control                        | Button, Badge, MonoValue                                | `@cteic/ui`, `@cteic/ui-tamagui`    | Foundry                     |
| Molecule | A few atoms or elements with one job               | Field, Card                                             | `@cteic/ui`, `@cteic/ui-tamagui`    | Foundry                     |
| Organism | A section of a screen with a product's own purpose | Krang Desktop's chat composer, Tonnta's sea-state strip | The product's own components        | The product's file and repo |
| Screen   | Organisms on a page at a real device size          | A frame at 390×844 or 1440×900                          | A route or screen                   | The product's file and repo |

Foundry has no organisms on purpose. A product owns anything only it needs, so Foundry stays small.

## Promote a component to Foundry only when two products need it

A component moves to Foundry when a second product needs the same thing. Until then it stays in the product that made it. Example: Simply FPL's fixture-difficulty chip stays in Simply FPL. If Stackr later needs a "risk level" chip with the same shape, the shared part becomes a Foundry atom, and each product keeps its own wording.

To add a Foundry component:

1. Check whether a variant of an existing component covers it. A new `Badge` tone beats a new `StatusPill`.
2. Write its props in `@cteic/ui` first: name, variant unions, text props. Follow [react-components.md](react-components.md).
3. Add it to `packages/figma-bridge/src/components.ts` with the same name and the same variant values, then add a drawer in `src/plugin/`. The build fails until the Figma variants match the code's unions.
4. Run the plugin's **Build Foundry in this file**. It draws only the new component and keeps the rest.

## Use tokens, never raw values

Every colour, gap, padding, radius and font size binds to a token.

| Need                   | Use               | Not                       |
| ---------------------- | ----------------- | ------------------------- |
| Text that is less loud | `color/textMuted` | `#6b6862`, or 60% opacity |
| Space inside a card    | `space/lg`        | 22px                      |
| A rounded control      | `radius/sm`       | 5px                       |
| A brand colour         | `color/primary`   | The product's hex         |

Components and screens bind to roles (`color/primary`), never to the palette (`krang/light/primary`). The palette is hidden from Figma's pickers for that reason. A role names a job, so a theme change reaches everything.

A value with no token is a question, not a licence. Either an existing token is close enough, or the scale needs a new step. Raise a new step in the PR rather than hard-coding one.

## Name things the way the code does

| Figma                      | Code                                   |
| -------------------------- | -------------------------------------- |
| Component `Button`         | `<Button>`                             |
| Variant `variant=ghost`    | `variant="ghost"`                      |
| Text property `label`      | The `children` or `label` prop         |
| Variable `color/textMuted` | `--cteic-color-text-muted`             |
| Variable `space/md`        | `--cteic-space-md`                     |
| Frame named `Sign in`      | The `SignIn` screen or `sign-in` route |

## Hand a design to code

1. Build the screen from instances of Foundry components and token-bound frames.
2. Select the frame and run **Send selected frame** in the Foundry Bridge plugin. It writes `design/inbox/<frame>.json` and `.png` in the repo the bridge runs from.
3. Fix every warning in the snapshot before handing it over, or say in the hand-over why it stays. A warning means the code cannot reproduce that value from tokens.
4. The code side builds from the JSON. The picture is for checking, not for measuring.

Commit the JSON snapshot with the change it describes. It is the spec of record. Do not commit the picture: add `design/inbox/*.png` to `.gitignore`.

## Check a design before it ships

| Check       | Bar                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------ |
| Contrast    | Text 4.5:1, controls and focus ring 3:1. The plugin lists each failing pair for the active theme |
| Target size | 24×24 px at least, and 44 px for a primary touch control                                         |
| Focus       | Every control shows `color/focus` as a 2 px ring                                                 |
| States      | Empty, loading, error and full data, each drawn                                                  |
| Text        | Real copy, at the longest length it will have                                                    |

[accessibility.md](../docs/accessibility.md) holds the full standard.
