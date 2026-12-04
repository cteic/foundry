---
'@cteic/eslint-config': patch
'@cteic/posthog': patch
---

`@cteic/eslint-config`: the React preset now parses JSX in `.js` and `.jsx` files instead of failing on them.

`@cteic/posthog`: `webOptions` turns automatic pageleave capture off and masks every URL and path property the SDK adds, such as `$pathname` and `$prev_pageview_pathname`, and `sanitizePath` masks every matching segment when a custom pattern has the `g` or `y` flag.
