# @cteic/fixture-storybook

Storybook for `@cteic/ui-tamagui` and for the `SankeyChart` and `BarLineChart` of `@cteic/charts`. It shows every component in every variant, size and state, in the light and dark themes. Each story also runs as a browser test.

## Run it

Run these from the repo root. The first command builds the workspace packages, because the stories import `@cteic/ui-tamagui` and `@cteic/charts` from their `dist` folders.

| Command                                                  | What it does                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| `pnpm build`                                             | Builds the workspace packages                                 |
| `pnpm --filter @cteic/fixture-storybook storybook`       | Starts Storybook at http://localhost:6106                     |
| `pnpm --filter @cteic/fixture-storybook build-storybook` | Builds a static Storybook into `storybook-static`             |
| `pnpm --filter @cteic/fixture-storybook test-storybook`  | Runs every story as a test in headless Chrome                 |
| `pnpm test`                                              | Runs the story tests along with every other suite in the repo |

The **Theme** button in the toolbar switches between `light` and `dark`. A global decorator in `.storybook/preview.tsx` wraps each story in `TamaguiProvider`, `PlatformProvider` and the chosen theme, as an app would.

## Stories as tests

The Vitest addon turns each story into a test. A test fails when the story throws, when its `play` function fails, or when the accessibility check finds a violation.

The tests run in headless Chrome through Playwright. They use the Google Chrome installed on the machine (`channel: 'chrome'`), so no Playwright browser download is needed. A machine without Google Chrome cannot run them.

## Addons

| Addon                                          | What it does                                                                                                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@storybook/addon-a11y`                        | Runs axe on each story. The **Accessibility** panel lists violations. `a11y.test` is `error`, so a violation fails the story's test                             |
| `@storybook/addon-vitest`                      | Runs stories as Vitest browser tests, from the command line or from the test widget in the Storybook sidebar                                                    |
| `@github-ui/storybook-addon-performance-panel` | Adds a **Performance** panel for the open story: React Profiler mount and update counts, slow updates over 16 ms, frame timing, input latency and layout shifts |

## Spot slow renders and re-renders

1. Open a story in the canvas view, not the docs view.
2. Open the **Performance** panel.
3. Interact with the story, for example type in a field.
4. Read the React section. A `Post-Mount Update Count` that climbs while nothing visible changes points to unnecessary re-renders. `Slow Updates` counts React updates over the 16 ms frame budget.

The panel measures the whole story, not each component. To find which component re-renders, use the React DevTools Profiler on the same story.
