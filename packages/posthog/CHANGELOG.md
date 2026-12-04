# @cteic/posthog

## 1.0.2

### Patch Changes

- be9be4d: `@cteic/eslint-config`: the React preset now parses JSX in `.js` and `.jsx` files instead of failing on them.

  `@cteic/posthog`: `webOptions` turns automatic pageleave capture off and masks every URL and path property the SDK adds, such as `$pathname` and `$prev_pageview_pathname`, and `sanitizePath` masks every matching segment when a custom pattern has the `g` or `y` flag.

## 1.0.1

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.0.0

### Major Changes

- 9d4eb2a: Add `@cteic/posthog`: privacy-first PostHog options for web and React Native, path masking for pageviews, and a typed `track` helper.
