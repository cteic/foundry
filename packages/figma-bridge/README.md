# @cteic/figma-bridge

A Figma plugin and a small local server that move design work between Figma and a repo. Tokens and components go into Figma. A frame you select comes back to the repo as a short JSON description and a picture. Nothing goes through Figma's REST API or MCP server, so the free plan's limit of 20 calls a month does not apply.

```mermaid
flowchart LR
  T["@cteic/tokens + product themes"] -->|GET /bundle| P[Foundry Bridge plugin]
  P -->|variables, components| F[(Figma file)]
  F -->|selected frame| P
  P -->|POST /inbox| I["design/inbox/*.json + *.png"]
  I --> C[Code built from the snapshot]
```

The repo is the design library. The free plan cannot publish a Figma library, so the plugin builds the same tokens and components into every file you run it in.

## Set up, once

1. Build it: `pnpm --filter @cteic/figma-bridge build` in this repo.
2. Open the **Figma desktop app**. A plugin in development runs only there, not in the browser.
3. Open any file, then **Plugins → Development → Import plugin from manifest…** and pick `packages/figma-bridge/plugin/manifest.json`.

## Use it

Start the bridge from the product repo you are designing for, so frames land in that repo:

```sh
cd ~/src/tonnta
node ~/src/foundry/packages/figma-bridge/dist/cli.js
# Figma bridge on http://localhost:4719
# Pairing code: 7KQ2MXNA
# Frames you send land in ~/src/tonnta/design/inbox
```

In Figma, run **Plugins → Development → Foundry Bridge**:

| Step | Button                     | What happens                                                                                                                                                 |
| ---- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Connect                    | Paste the pairing code. The plugin keeps it for next time                                                                                                    |
| 2    | Build Foundry in this file | Writes the variables, then draws a Foundations page and a Components page. A component already in the file is kept, so instances in your designs stay linked |
| 2    | Switch theme only          | Re-points the 27 colour roles at another product's theme. Everything bound to a role repaints                                                                |
| 3    | Send selected frame        | Writes `design/inbox/<frame-name>.json` and `.png`. If the bridge is down, the plugin downloads the JSON instead                                             |

The theme picker shows how many roles came from the product's own code and lists every colour pair that misses WCAG AA.

## What it puts in Figma

Two variable collections, in two tiers:

| Collection        | Holds                                                                                              | Who uses it                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `Foundry palette` | Every product theme's 27 raw colours, named `product/theme/role`. Hidden from the colour pickers   | Only the aliases below                                           |
| `Foundry`         | `color/<role>` aliases into the active theme, plus `space/*`, `radius/*` and `font-size/*` numbers | Components and your designs. Each shows its CSS name in Dev Mode |

Figma's free plan has no variable modes, so a theme switch re-points the aliases rather than changing a mode. The effect is the same: one click repaints the file.

| Page        | Holds                                                        |
| ----------- | ------------------------------------------------------------ |
| Foundations | Every colour role, the spacing scale and the type sizes      |
| Components  | Atoms (Button, Badge, MonoValue) and molecules (Field, Card) |

Each Figma component mirrors an `@cteic/ui` component: the same name, and its variant properties are the code's props. `src/components.ts` checks this at compile time. If `ButtonVariant` gains a value in code, this package stops compiling until Figma gets it too.

## What comes back to the repo

A snapshot describes a frame by tokens and components, not by pixels:

```json
{
  "schema": "cteic.figma-snapshot/1",
  "file": "Tonnta",
  "theme": "tonnta/eiri",
  "root": {
    "type": "FRAME",
    "name": "Sign in",
    "size": "390×844",
    "layout": { "direction": "vertical", "gap": "space/md", "padding": "space/lg" },
    "fill": "color/bg",
    "children": [
      {
        "type": "INSTANCE",
        "name": "Button",
        "size": "342×44",
        "component": {
          "name": "Button",
          "properties": { "variant": "primary", "size": "md", "label": "Sign in" }
        }
      }
    ]
  },
  "components": { "Button": 1 },
  "warnings": [
    { "path": "Sign in/Promo", "kind": "raw-colour", "detail": "#ff00aa is not a colour role" }
  ]
}
```

An instance is one line, because the code already has the component. `warnings` lists everything not tied to a token, and any frame that copies a Foundry component instead of using it. A clean frame has no warnings.

## Product themes

`src/products/` maps each product's own colours onto Foundry's 27 roles. Each file names the source file it copied from. Foundry derives any role the product does not define, so a theme records which roles are the product's (`sourcedRoles`) and which pairs fail contrast.

## Security

The bridge listens on `127.0.0.1` only. Every request except `/health` needs the pairing code. After 20 wrong codes it refuses everything until restarted, so a web page cannot guess it. It writes only `<slug>.json` and `<slug>.png` inside the inbox folder. The plugin's manifest allows network access to `http://localhost:4719` and nothing else.
