---
'@cteic/features': minor
---

Add the `@cteic/features/sky` and `@cteic/features/met-eireann` subpaths, and a `useSky` hook in the root entry.

`sky` works out the sun's position, the six sky phases, sunrise and sunset, sun height and the moon phase for any latitude and longitude. `met-eireann` parses Met Éireann's point forecast and its weather warnings (RSS and CAP), and adds Fetch API handlers that serve them as JSON with a shared edge cache. Neither subpath imports React, so a site without React can use them. React is now an optional peer dependency.
