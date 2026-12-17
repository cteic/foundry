---
'@cteic/pr-clean': minor
---

Add the opt-in `prose` rule. It fails filler words, hedges, sentences over 25 words and a dense run of soft tells. It reads changed prose, commit message bodies and the PR body. Turn it on with `--prose`, `"prose": true` or the reusable workflow's `prose` input. Existing callers see no change.
