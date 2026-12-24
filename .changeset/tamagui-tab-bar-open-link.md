---
'@cteic/ui-tamagui': minor
---

Open a native `TabBarItem` that has an `href` through `openLink` from `PlatformProvider`. An item with its own `onPress` runs that and nothing else, and an item in an app that passes no `openLink` does nothing. The web does not change: the browser follows the anchor.
