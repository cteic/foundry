# Design system rules

Every cteic product builds its interface from one design system: Foundry's tokens and components, organised by atomic design. Each product is a brand of that system, not a separate one. These rules apply in Figma and in every code stack, because each Figma component mirrors a code component with the same name and variants. [docs/figma.md](../docs/figma.md) sets up the Figma side. If a repo's own instruction file conflicts, follow the repo and say so in the PR.

## The levels

Atomic design sorts an interface by size. Foundry keeps the bottom three levels. A product keeps the rest.

| Level    | What it is                                         | Figma                                                   | Code                                                                  | Lives in                    |
| -------- | -------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------- |
| Token    | One named value: a colour role, a space, a radius  | A variable in `Appearance` or `Foundation`              | `@cteic/tokens`, and its generated CSS, Rust, Swift and Kotlin        | Foundry                     |
| Atom     | The smallest useful control                        | Button, Badge, MonoValue, Link                          | `@cteic/ui` for React; the app's own widgets in React Native and Rust | Foundry                     |
| Molecule | A few atoms or elements with one job               | Field, Card, StatTile, Table, TabBar                    | `@cteic/ui` for React; the app's own widgets in React Native and Rust | Foundry                     |
| Organism | A section of a screen with a product's own purpose | Krang Desktop's chat composer, Tonnta's sea-state strip | The product's own components                                          | The product's file and repo |
| Screen   | Organisms on a page at a real device size          | A frame at 390×844 or 1440×900                          | A route or screen                                                     | The product's file and repo |

Foundry has no organisms on purpose. A product owns anything only it needs, so Foundry stays small.

## Promote a component to Foundry only when two products need it

A component moves to Foundry when a second product needs the same thing. Until then it stays in the product that made it. Example: Simply FPL's fixture-difficulty chip stays in Simply FPL. Stackr may later need a "risk level" chip with the same shape. The shared part then becomes a Foundry atom, and each product keeps its own wording. <!-- pr-clean-allow -->

To add a Foundry component:

1. Check whether a variant of an existing component covers it. A new `Badge` tone beats a new `StatusPill`.
2. Write its props in `packages/ui` first, with a union for each variant. Follow [react-components.md](react-components.md).
3. Add it to the Foundry Figma library with the same name, the same variant property names and the same values. `variant=danger` in Figma is `variant="danger"` in code.
4. Bind every colour, space, radius and font size to an `Appearance` or `Foundation` variable, then publish the library.
5. A Rust app that needs it builds a widget with the same name and variants in its own repo. It moves to a shared crate when a second Rust app needs it.

## Use tokens, never raw values

Every colour, gap, padding, radius and font size binds to a token.

| Need                   | Use               | Not                       |
| ---------------------- | ----------------- | ------------------------- |
| Text that is less loud | `color/textMuted` | `#6b6862`, or 60% opacity |
| Space inside a card    | `space/lg`        | 22px                      |
| A rounded control      | `radius/sm`       | 5px                       |
| A brand colour         | `color/primary`   | The product's hex         |

Components and screens bind to `Appearance` roles (`color/primary`), never to a brand's own value (`Brand/light/primary`). `Appearance` points at the chosen brand in the chosen light or dark mode, so switching either reaches everything. A role names a job, not a colour.

A value with no token is a question, not a licence. Either an existing token is close enough, or the scale needs a new step. Raise a new step in the PR rather than hard-coding one.

## Name things the way the code does

| Figma                      | Code                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Component `Button`         | `<Button>`                                                                               |
| Variant `variant=ghost`    | `variant="ghost"`                                                                        |
| Text property `label`      | The `children` or `label` prop                                                           |
| Variable `color/textMuted` | `--cteic-color-text-muted` in CSS, `TEXT_MUTED` in Rust, `textMuted` in Swift and Kotlin |
| Variable `space/md`        | `--cteic-space-md` in CSS, `space::MD` in Rust                                           |
| Frame named `Sign in`      | The `SignIn` screen or `sign-in` route                                                   |

## Hand a design to code

1. Build the screen from instances of Foundry components and token-bound frames, in the product's own Figma file.
2. Copy the frame's link (right-click, **Copy link to selection**) and paste it into the task or chat.
3. The code side reads the frame through the Figma MCP server and builds it from the product's own components and tokens. The frame is a reference to adapt, not code to paste.
4. A value in the frame with no token is flagged in the PR, not copied. Either the design uses an existing token or the scale gets a new step.

The frame link goes in the PR description, so a reviewer can compare the build with the design.

## Check a design before it ships

| Check       | Bar                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Contrast    | Text 4.5:1. Controls and the focus ring 3:1. `auditTheme` in `@cteic/tokens` checks a fixed list of pairs. Check any other pair a screen draws by hand |
| Target size | 24×24 px at least, and 44 px for a primary touch control                                                                                               |
| Focus       | Every control shows `color/focus` as a 2 px ring                                                                                                       |
| States      | Empty, loading, error and full data, each drawn                                                                                                        |
| Text        | Real copy, at the longest length it will have                                                                                                          |

[accessibility.md](../docs/accessibility.md) holds the full standard.
