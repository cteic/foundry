---
'@cteic/validate': patch
---

Remove numbers, bigints, booleans and short strings from a custom error message that includes the rejected value. Before, only strings of four or more characters were removed. A value under four characters is removed where it stands alone, so the limits in Zod's own messages stay readable.
