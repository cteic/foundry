---
'@cteic/ui-tamagui': minor
---

Open a native `Link` through `openLink` from `PlatformProvider`. A press hands the `href` to it. A link with its own `onPress` runs that and nothing else, and a link in an app that passes no `openLink` does nothing. The web does not change: the browser follows the anchor.
