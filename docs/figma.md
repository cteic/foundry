# Figma

Foundry is one Figma library, and each cteic product is a brand of it. A designer draws a component once in Foundry. A product's file picks its brand, then light or dark, and every component follows. Code stays the source of truth for tokens. Figma is where screens are designed with them.

The team is on Figma Professional with one Full seat. [agents/design.md](../agents/design.md) holds the design-system rules this setup serves.

## Files

| File          | Holds                                                                          |
| ------------- | ------------------------------------------------------------------------------ |
| Foundry       | The `Brand`, `Appearance` and `Foundation` variables and the shared components |
| One per brand | That product's screens and the parts only it uses                              |
| Flows         | A FigJam board for user journeys and rough ideas                               |

A product file has three pages: **Cover**, **Screens** and **Components**. A part moves into Foundry when a second product needs it.

Two sites can share a brand and a file while they share a look. cteic.ie and the Cteic Labs site do today.

## Variables

Foundry has three variable collections. Components use `Appearance` and `Foundation`, never `Brand`.

| Collection   | Modes           | Holds                                                                               |
| ------------ | --------------- | ----------------------------------------------------------------------------------- |
| `Brand`      | One per product | Each product's light and dark colours, its fonts, and its control and card radius   |
| `Appearance` | `light`, `dark` | Every colour, font and brand radius role, each pointing at the chosen brand's value |
| `Foundation` | One             | Space, the radius scale and font sizes, the same for every brand                    |

Example: a Button's fill uses `Appearance/color/primary`. In the `light` mode that points to `Brand/light/primary`. With Simply FPL's brand chosen, that resolves to `#0f766e`. <!-- pr-clean-allow -->

A product file sets both modes on its top frame, so its screens show its own brand. Themes held in a product's own file would not reach Foundry's components, because a component keeps the variables of the library it comes from.

Professional allows 10 modes in a collection, so `Brand` holds 10 products at most. It holds eight today.

A brand's fonts and its two radii exist only in Figma today. `@cteic/tokens` emits one font set and one radius scale for every theme. A product sets its own fonts in its own repo until the tokens carry them.

## Who changes what

| Thing                                         | Changes in | Then                                            |
| --------------------------------------------- | ---------- | ----------------------------------------------- |
| A colour, space, font size or radius step     | Code       | The Figma variables are synced to match         |
| A brand's font or its control and card radius | Figma      | The product sets the same value in its own code |
| A component's variants or states              | Both       | The code props and the Figma variants match     |
| A layout or a screen                          | Figma      | The code is built from the frame                |

Each value has one home, so the two never drift. A colour changed only in Figma is a bug.

## The loop

1. Design a screen in the product's file from Foundry components.
2. Copy the frame's link and paste it into the task.
3. The code side reads the frame through the Figma MCP server and builds it with the product's own components and tokens.
4. The PR links the frame, so a reviewer can compare the two.

A library change reaches a product file in two steps. Publish the library from the Assets panel, then accept the update in each product file. Both steps are done by hand: the plugin API cannot accept an update.

## Each code stack

| Stack               | Tokens                               | Components                                                 |
| ------------------- | ------------------------------------ | ---------------------------------------------------------- |
| React               | `@cteic/tokens`                      | `@cteic/ui`                                                |
| React Native        | `@cteic/tokens`                      | The app's own components. `packages/ui-tamagui` is a spike |
| Rust and Iced       | Generated `tokens.rs`, checked in CI | The app's own widgets, named like the Figma components     |
| Plain web           | Generated CSS custom properties      | None. The site's own markup                                |
| SwiftUI and Compose | Generated Swift and Kotlin           | None until a product has a native screen                   |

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
