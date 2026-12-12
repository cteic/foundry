# @cteic/mcp-kit

Guard rails for MCP servers: the parts that are easy to get wrong and expensive when they go wrong. Third-party text is fenced and kept out of the server's own sentences. Secrets never reach a log. A budget is reserved before the first `await`, so parallel calls cannot overspend it. A repeated idempotency key never acts twice.

The kit has no runtime dependencies and does not import the MCP SDK. Its results have the MCP `CallToolResult` shape and its test transport has the SDK `Transport` shape, so it works with `@modelcontextprotocol/server` v2 and `@modelcontextprotocol/sdk` v1. [agents/mcp.md](../../agents/mcp.md) holds the rules this package encodes.

```ts
import { sanitiseUntrusted, summary, toolResult, trusted } from '@cteic/mcp-kit';

return toolResult({
  schema: itemOutputSchema,
  structured: { id, description: sanitiseUntrusted(upstream.description, 'item-description') },
  summary: summary`Read catalogue item ${trusted(id)}.`,
});
```

## Install

```sh
pnpm add @cteic/mcp-kit
```

## Entry points

| Import                   | Runs in                 | Holds                                                                      |
| ------------------------ | ----------------------- | -------------------------------------------------------------------------- |
| `@cteic/mcp-kit`         | Node, browsers, Workers | Results, untrusted text, codes, secrets, audit, budgets, idempotency, HTTP |
| `@cteic/mcp-kit/node`    | Node                    | A locked file journal, a file audit sink                                   |
| `@cteic/mcp-kit/testing` | Node, in tests          | In-memory transports, a redacted transcript, secret assertions             |

## Rules

1. **A summary is the server's own sentence.** `summary` is a tagged template: numbers, bigints, booleans and `trusted()` strings only. `` summary`Got ${upstreamText}` `` does not compile. `toolResult` also refuses a summary that repeats a field marked untrusted, newlines and hidden characters included.
2. **Third-party text is data.** `sanitiseUntrusted` reveals or removes control, bidi, zero-width, tag and other invisible characters, and caps the size in bytes. `toolResult` puts each untrusted field in a fence whose closing marker carries a random id, so text inside cannot end it.
3. **Amounts are `bigint` in the smallest unit.** 30 charges of 999 thousandths are 29,970 thousandths, never 0 whole units.
4. **Reserve before you await.** `BudgetLedger.reserve` checks and records in one synchronous step. A timeout is `markUnknown()`, which stays counted. Only `release('never_sent' | 'definitive_failure')` frees a reservation.
5. **One writer per journal.** `openFileJournal` takes a lock file. A second server on the same state directory throws `JournalLockedError` instead of spending a budget the first one already spent.

## API

| Export                                                         | What it does                                                                                 |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `toolResult({ schema, structured, summary })`                  | Validates against the output schema, then returns summary, JSON and fenced untrusted fields  |
| `summary` / `trusted(value)`                                   | Builds a one-line summary from literals and server-owned values                              |
| `sanitiseUntrusted(raw, source, options)`                      | `UntrustedText` with hidden characters shown as `[U+202E]` or removed, capped in UTF-8 bytes |
| `fenceUntrusted(text)`                                         | Wraps untrusted text between markers it cannot close                                         |
| `defineCodes(codes)`                                           | A closed set of stable snake_case codes, with `failure` and `refusal` builders               |
| `toolError(failure)` / `toToolFailure(error, codes, fallback)` | An `isError` result with the code in JSON; any unknown error becomes a fixed message         |
| `SecretRegistry`                                               | Known secret values and their base64, base64url, hex, URL and JSON encodings                 |
| `createAuditLog({ sink, secrets })`                            | JSON lines with secret keys and values redacted; a line that still holds one is dropped      |
| `BudgetLedger`                                                 | Per-call, per-session and per-period limits; the tightest wins                               |
| `IdempotencyStore`                                             | `begin(key, args)` returns `started`, `in_flight`, `done`, `unresolved` or `conflict`        |
| `parseAmount(value)` / `toSmallestUnit(whole, perWhole)`       | Exact integer amounts; a fraction is `undefined` or a `RangeError`, never rounded            |
| `guardRequest(request, options)` / `corsHeaders`               | Origin allow-list, capped body read, per-caller rate limit for Streamable HTTP               |
| `createFixedWindowLimiter(options)`                            | An in-process rate limiter behind the `RateLimiter` interface                                |
| `memoryJournal()` / `openFileJournal(options)` (`/node`)       | Synchronous record storage for the ledger and the idempotency store                          |
| `connectInMemory` / `createTranscript` (`/testing`)            | Runs an SDK server against an SDK client in memory and records every message, redacted       |
| `assertNoSecrets` / `assertFileHasNoSecrets` (`/testing`)      | Fails a test that finds a registered secret, naming it but never printing it                 |

## Spend safely

```ts
const reserved = ledger.reserve({ key: input.idempotency_key, amount: cap });
if (!reserved.ok) return refuse(reserved.refusal);
try {
  const result = await upstream.charge({ maxCost: cap, key: input.idempotency_key });
  reserved.reservation.commit(result.charged);
} catch {
  reserved.reservation.markUnknown();
}
```

`fixtures/mcp-servers` in this repo holds a read-only server and a spending server built this way, each tested at the protocol level with the official v2 client on both 2025-11-25 and 2026-07-28.
