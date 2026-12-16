# Figma

How cteic uses Figma on the free (Starter) plan: which files exist, how designs reach code, and what to learn first. The rules for components and tokens are in [agents/design.md](../agents/design.md). The plugin is [packages/figma-bridge](../packages/figma-bridge/README.md).

## What the free plan allows

Checked against Figma's own pages on 16 December 2026.

| Limit                    | Starter                                                                     | Effect on us                                                           | Source                                                                                    |
| ------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Team files               | One team, one folder, 3 design files                                        | Spend them on files other people edit                                  | [Compare plans](https://help.figma.com/hc/en-us/articles/360040328273)                    |
| Drafts                   | Unlimited                                                                   | One draft per product costs nothing                                    | [Pricing](https://www.figma.com/pricing/)                                                 |
| Shared libraries         | None                                                                        | Products cannot inherit Foundry through Figma. The plugin copies it in | [Compare plans](https://help.figma.com/hc/en-us/articles/360040328273)                    |
| Variable modes           | None                                                                        | Light and dark cannot be modes. The plugin re-points aliases instead   | [Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383)            |
| MCP server               | 20 tool calls a month for View and Collab seats; none listed for Full seats | Too few for a design loop. The plugin carries designs instead          | [MCP rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) |
| REST API, file reads     | Tier 1 endpoints: 20 a month for View and Collab seats                      | Same conclusion                                                        | [REST rate limits](https://developers.figma.com/docs/rest-api/rate-limits/)               |
| Variables REST API       | Enterprise only                                                             | Tokens cannot be pushed over the API. The plugin writes them           | [Variables API](https://developers.figma.com/docs/rest-api/variables/)                    |
| Importing tokens as JSON | Paid plans only                                                             | The plugin imports them                                                | [Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383)            |
| Version history          | 30 days                                                                     | The repo keeps the history that matters: snapshots and tokens          | [Compare plans](https://help.figma.com/hc/en-us/articles/360040328273)                    |
| Pages per file           | Unverified. Older plans allowed 3                                           | The plugin needs 2 pages and falls back to the current page if refused | None found                                                                                |
| Plugins in development   | No limit found                                                              | The whole loop runs through one                                        | [Compare plans](https://help.figma.com/hc/en-us/articles/360040328273)                    |

## The files

| File               | Where        | Holds                                                                                                              |
| ------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------ |
| Foundry            | Team file 1  | Foundations and Components pages, built by the plugin. A third page, Playground, for trying a theme on a component |
| Krang              | Draft        | The Krang work board's screens                                                                                     |
| Krang Desktop      | Draft        | The desktop app's screens                                                                                          |
| Tonnta             | Draft        | Tonnta's screens                                                                                                   |
| Simply FPL         | Draft        | Simply FPL's screens                                                                                               |
| Stackr             | Draft        | Stackr's screens                                                                                                   |
| Flows              | FigJam, team | User journeys across products. FigJam has its own 3-file limit                                                     |
| Team files 2 and 3 | Kept free    | Move a product's draft here when someone else needs to edit it                                                     |

Drafts are unlimited, so every product gets its own file. Team files are for sharing, not storage: on Starter a draft can be shared for viewing only.

Set up each product draft the same way:

1. Create the draft and name it after the product.
2. Run the Foundry Bridge plugin, then **Build Foundry in this file**.
3. Pick the product's theme and run **Switch theme only**.
4. Keep three pages at most: Foundations, Components, and one for screens.

A Foundry change reaches a product file when you run **Build Foundry in this file** there again. New components are drawn, existing ones are kept, and the variables update.

## The loop

| Step | Who      | Does                                                                                                            |
| ---- | -------- | --------------------------------------------------------------------------------------------------------------- |
| 1    | Designer | Builds or changes a screen in the product's draft, from Foundry instances and tokens                            |
| 2    | Designer | Starts the bridge in the product repo, selects the frame and runs **Send selected frame**                       |
| 3    | Code     | Reads `design/inbox/<frame>.json`, builds it with Foundry components, and lists any warning it could not honour |
| 4    | Designer | Reviews the running screen against the frame                                                                    |

A design never needs another explanation in chat: the snapshot carries the token and component for every part of it. When the code side needs a new token or component, it adds it to Foundry first, then the designer runs **Build Foundry in this file** to get it.

## Learn Figma as a developer

Most of Figma maps onto things you already know. Learn these five first, in this order.

| Figma                      | You know it as                                 | Try this                                                                   |
| -------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Auto layout                | Flexbox: direction, gap, padding, alignment    | Rebuild a Card from a plain frame with auto layout and token-bound padding |
| Hug, fill and fixed sizing | `fit-content`, `flex: 1`, a fixed width        | Make a Button stretch to its parent's width, then back                     |
| Components and variants    | A React component and its prop unions          | Open the Button set and read its variant properties as props               |
| Instances and overrides    | JSX: `<Button variant="ghost">Cancel</Button>` | Place a Button, change its variant and label, and leave everything else    |
| Variables                  | CSS custom properties                          | Change `color/primary` by switching the theme and watch the file repaint   |

Then build one real screen per product from instances only, and send it. A snapshot with no warnings means you used the system.

## Upgrade when

Professional removes the workarounds. Upgrade when one of these becomes true:

- Someone else needs to edit Foundry or a product file at the same time as you.
- You want one Foundry library that product files subscribe to, instead of copies the plugin keeps in step.
- You want light and dark as real variable modes.

The plugin keeps working after an upgrade.
