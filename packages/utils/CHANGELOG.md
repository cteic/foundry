# @cteic/utils

## 1.0.0

### Major Changes

- 2a69c6e: Add `@cteic/utils`: locale-aware formatting for money, numbers, dates and text, built on `Intl` with no runtime dependencies.

  Date strings must carry `Z` or an offset, so a result never depends on the machine's time zone. Currency codes are checked against the codes the runtime recognises.
