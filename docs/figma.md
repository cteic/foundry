# Figma

Foundry is one Figma library, and each cteic product is a brand of it. A designer draws a component once in Foundry. A product's file picks its brand, then light or dark, and every component follows. Code stays the source of truth for tokens. Figma is where screens are designed with them.

The team is on Figma Professional with one Full seat. [agents/design.md](../agents/design.md) holds the design-system rules this setup serves.

## Files

| File          | Holds                                                                       |
| ------------- | --------------------------------------------------------------------------- |
| Foundry       | The `Brand` and `Appearance` variables, type, spacing and shared components |
| One per brand | That product's screens and the parts only it uses                           |
| Flows         | A FigJam board for user journeys and rough ideas                            |

A product file has three pages: **Screens**, **Parts** and **Archive**. A part moves into Foundry when a second product needs it.

Two sites can share a brand and a file while they share a look. cteic.ie and the Cteic Labs site do today.

## Variables

Foundry has two variable collections. Components only ever use `Appearance`.

| Collection   | Modes           | Holds                                                                  |
| ------------ | --------------- | ---------------------------------------------------------------------- |
| `Brand`      | One per product | Each product's light and dark colours, plus its font and corner radius |
| `Appearance` | `light`, `dark` | Every colour role, each pointing at the chosen brand's value           |

Example: a Button's fill uses `Appearance/color/primary`. In the `light` mode that points to `Brand/light/primary`. With Simply FPL's brand chosen, that resolves to `#0f766e`.

A product file sets both modes on its top frame, so its screens show its own brand. Themes held in a product's own file would not reach Foundry's components, because a component keeps the variables of the library it comes from.

Professional allows 10 modes in a collection, so `Brand` holds 10 products at most.

## Who changes what

| Thing                            | Changes in | Then                                        |
| -------------------------------- | ---------- | ------------------------------------------- |
| A colour, space, radius or font  | Code       | The Figma variables are synced to match     |
| A component's variants or states | Both       | The code props and the Figma variants match |
| A layout or a screen             | Figma      | The code is built from the frame            |

Each value has one home, so the two never drift. A colour changed only in Figma is a bug.

## The loop

1. Design a screen in the product's file from Foundry components.
2. Copy the frame's link and paste it into the task.
3. The code side reads the frame through the Figma MCP server and builds it with the product's own components and tokens.
4. The PR links the frame, so a reviewer can compare the two.

## Each code stack

| Stack                  | Tokens                               | Components                                             |
| ---------------------- | ------------------------------------ | ------------------------------------------------------ |
| React and React Native | `@cteic/tokens`                      | `packages/ui-tamagui`, one library for web and native  |
| Rust and Iced          | Generated `tokens.rs`, checked in CI | The app's own widgets, named like the Figma components |
| Plain web              | Generated CSS custom properties      | None. The site's own markup                            |
| SwiftUI and Compose    | Generated Swift and Kotlin           | None until a product has a native screen               |

Code Connect shows a component's real code beside it in Figma. Professional allows one library and one framework, so it is used for React.

## Plan limits

Checked on 17 December 2026.

| Limit                          | Professional                                            | Source                                                                                       |
| ------------------------------ | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| MCP server calls               | 5,000 a day on a Full seat. Some write tools are exempt | [Rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)        |
| Writing to files through MCP   | Yes, with edit access to the file                       | [Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/)       |
| Modes in a variable collection | 10                                                      | [Pricing](https://www.figma.com/pricing/)                                                    |
| Publishing a library           | Yes, by hand from the Assets panel                      | [Publish a library](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library) |
| Code Connect                   | One active library and one framework                    | [Code Connect](https://developers.figma.com/docs/code-connect/)                              |

Fonts that are only installed on a computer cannot be used through MCP. Upload a font to the Figma account, or use one Figma supplies.
