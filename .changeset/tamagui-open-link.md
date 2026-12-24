---
'@cteic/ui-tamagui': minor
---

Add `openLink` to `PlatformProvider`, and the `useOpenLink` hook that reads it. React Native follows no `href`, so a native app passes a function that opens one, such as a call to `Linking.openURL`. The web needs nothing.
