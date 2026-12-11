# Go baseline

Every cteic Go module runs the same lint config and the same CI gate. golangci-lint cannot inherit config from a package, so foundry ships the baseline as a file, `go/.golangci.yml`, plus a check, `go-policy`, that fails CI when a repo drifts from it. This is the pattern `@cteic/install-policy` uses for pnpm settings.

[agents/go.md](../agents/go.md) holds the coding rules, on top of the [Google Go Style Guide](https://google.github.io/styleguide/go/). [go-style-conformance.md](go-style-conformance.md) maps each Google section to the linter or review step that enforces it. This file covers the config, the checks and adoption.

## Versions

| Tool          | Version | Where it is pinned                                               |
| ------------- | ------- | ---------------------------------------------------------------- |
| Go            | 1.27.5  | `toolchain go1.27.5` in `go/go.mod`. `actions/setup-go` reads it |
| golangci-lint | 2.15.0  | `golangci-lint-version` input of `go-checks.yml`, `go/Makefile`  |
| govulncheck   | v1.10.0 | `govulncheck-version` input of `go-checks.yml`, `go/Makefile`    |

The config uses the golangci-lint v2 schema (`version: '2'`). `golangci-lint config verify` passes on it.

## The linters, and why each one

The config starts from `default: none`, so a golangci-lint upgrade never turns on a linter nobody chose.

| Linter                                       | What it catches                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------- |
| `errcheck`                                   | An error dropped on the floor, including `_ =` and unchecked type assertions      |
| `govet` (all analyzers but fieldalignment)   | `go vet`, plus `nilness` and `shadow`. Field order for padding is noise           |
| `ineffassign`, `unused`                      | A value assigned and never read. Code nothing calls                               |
| `staticcheck`                                | Bugs and deprecated APIs: the most widely used Go analyzer                        |
| `errorlint`                                  | `err == ErrX` or a type switch on an error, which wrapping breaks                 |
| `nilerr`, `nilnesserr`                       | `if err != nil { return nil }`: a failure reported as success                     |
| `errname`                                    | Sentinels not named `ErrX`, error types not named `XError`                        |
| `forcetypeassert`                            | `x.(T)` without `, ok`. The Go form of the `as` ban                               |
| `exhaustive`                                 | A `switch` on a constant set that misses a case. The Go form of a checked union   |
| `gochecknoglobals`, `gochecknoinits`         | Package state and `init` side effects                                             |
| `contextcheck`, `noctx`                      | A function that drops its caller's context. An HTTP request with no context       |
| `bodyclose`                                  | An HTTP response body never closed, which leaks a connection                      |
| `gosec`                                      | File permissions, path traversal, weak crypto, integer overflow on conversion     |
| `funlen` (50 lines), `cyclop` (10), `nestif` | The same size limits as `@cteic/eslint-config`                                    |
| `revive` (26 rules)                          | Doc comments on exported names, error string style, receiver names                |
| `misspell`, `predeclared`                    | Typos in comments and strings. A variable named `len` or `new`                    |
| `unconvert`, `unparam`                       | A conversion to the same type. A parameter every caller passes the same value to  |
| `usestdlibvars`, `modernize`                 | `"GET"` for `http.MethodGet`. Code that a newer Go feature makes shorter          |
| `thelper`, `usetesting`                      | A test helper without `t.Helper()`. `context.Background()` in a test              |
| `gomoddirectives`                            | A `replace` that points at a local directory                                      |
| `nolintlint`                                 | A `//nolint` that names no linter or gives no reason                              |
| `staticcheck` with `checks: ['all']`         | Adds the ST style checks the default skips: initialisms, receiver names, doc form |
| `godot`                                      | A doc comment that does not end with a full stop                                  |
| `nilnil`                                     | `return nil, nil`, which leaves the caller to guess what a nil value means        |
| `containedctx`                               | A `context.Context` stored in a struct field                                      |
| `recvcheck`                                  | A type that mixes value and pointer receivers                                     |
| `forbidigo`                                  | `reflect.DeepEqual` and `assert.`/`require.` calls: use `cmp.Diff` in tests       |
| `tparallel`                                  | A parallel test whose subtests are not parallel, or the reverse                   |

Formatters: `gofmt` and `goimports`. `goimports` keeps `github.com/cteic` imports in their own group, after third-party modules.

Test files skip `funlen` and `cyclop`, because a table-driven test is long by design.

## Module dependencies

The `go/` module needs three modules besides the standard library. Each one does something the standard library cannot.

| Module                     | Version | Used by             | Why                                                                                                                                                                                                                                                      |
| -------------------------- | ------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `go.yaml.in/yaml/v3`       | v3.0.6  | `internal/golangci` | The standard library has no YAML parser. This is the YAML project's maintained fork of `gopkg.in/yaml.v3`                                                                                                                                                |
| `golang.org/x/mod`         | v0.43.0 | `internal/gomod`    | Parses `go.mod` exactly as the go command does. Maintained by the Go team                                                                                                                                                                                |
| `github.com/google/go-cmp` | v0.7.0  | tests only          | `cmp.Diff` prints a readable `(-want +got)` diff, as the [Google guide](https://google.github.io/styleguide/go/decisions#equality-comparison-and-diffs) asks. Maintained by the Go team. Tests only: it can panic, so production code does not import it |

`go-cmp` v0.7.0 was released on 14 January 2025, and `govulncheck` reports no vulnerability in it.

## Adopt the baseline in a repo

1. Copy `go/.golangci.yml` to `.golangci.yml` next to the module's `go.mod`.
2. Pin the toolchain in `go.mod`: a `go 1.27.0` line and a `toolchain go1.27.5` line.
3. Run `golangci-lint run ./...` and fix what it reports. Add a `//nolint:<linter> // <reason>` only where the code is right and the linter is wrong.
4. Call the shared workflow:

```yaml
jobs:
  go:
    permissions:
      contents: read
    uses: cteic/foundry/.github/workflows/go-checks.yml@<commit sha>
    with:
      working-directory: .
      go-policy-ref: <the same commit sha>
```

5. Adapt the portable targets in `go/Makefile` for your module. Replace the `policy` invocation with the pinned `go run` command below. Point `wasm` and `wasm-vet` at your module’s own WebAssembly packages, or omit those targets if your module does not build WebAssembly.

A repo may enable more linters and add settings. It may not drop a linter, a formatter or a setting the baseline sets. The `revive` rules list may gain entries. Every other baseline setting must match exactly, because an extra entry in a list such as `govet.disable` turns a check off.

## The workflow

`go-checks.yml` runs on `ubuntu-24.04`, with `GOFLAGS=-mod=readonly` so no step edits `go.mod`.

| Step            | Command                                                                            |
| --------------- | ---------------------------------------------------------------------------------- |
| Format check    | `gofmt -l .` must print nothing                                                    |
| Vet             | `go vet ./...`                                                                     |
| Lint            | `golangci/golangci-lint-action` at the pinned version                              |
| Test            | `go test -race -coverprofile=coverage.out ./...`. Coverage goes to the job summary |
| Tidy drift      | `go mod tidy -diff`, which fails on any difference                                 |
| Vulnerabilities | `go run golang.org/x/vuln/cmd/govulncheck@<version> ./...`                         |
| Baseline drift  | `go-policy`, when `go-policy-ref` is set                                           |

| Input                   | Default   | What it sets                                                            |
| ----------------------- | --------- | ----------------------------------------------------------------------- |
| `working-directory`     | `.`       | Directory that holds `go.mod`                                           |
| `go-version`            | empty     | Go version. Empty reads the `toolchain`, then the `go` directive        |
| `golangci-lint-version` | `v2.15.0` | Exact golangci-lint version                                             |
| `govulncheck-version`   | `v1.10.0` | Exact govulncheck version                                               |
| `go-policy-ref`         | empty     | Full commit SHA of cteic/foundry for `go-policy`. Empty skips the check |
| `test-args`             | empty     | Extra `go test` arguments, such as `-short`                             |
| `wasm-package`          | empty     | Package to build for WebAssembly. Empty skips the job                   |
| `wasm-goos`             | `js`      | `js` or `wasip1`                                                        |
| `wasm-build-flags`      | empty     | Extra flags, such as `-buildmode=c-shared` for a wasip1 reactor         |
| `wasm-max-raw-bytes`    | `0`       | Raw `.wasm` budget in bytes. `0` means none                             |
| `wasm-max-brotli-bytes` | `0`       | Brotli `.wasm` budget in bytes. `0` means none                          |

The WebAssembly job runs `go vet` and golangci-lint with the target `GOOS`, because the main job skips files that build only for `js` or `wasip1`. It then builds with `-trimpath -ldflags='-s -w'` and writes raw, gzip and brotli sizes to the job summary. [go-wasm.md](go-wasm.md) explains why both budgets matter.

## Run the check

```sh
go run github.com/cteic/foundry/go/cmd/go-policy@<commit sha> -C . -module .
```

| Flag      | Default | What it sets                                             |
| --------- | ------- | -------------------------------------------------------- |
| `-C`      | `.`     | Repo root: the directory that holds `.github`            |
| `-module` | `.`     | Directory that holds `go.mod`, relative to the repo root |
| `-json`   | off     | Print the report as JSON                                 |

Exit code 0 means the repo matches the baseline. 1 means drift, with one line per finding. 2 means a usage error or a file it cannot read or parse.

| Rule                      | Fails when                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------- |
| `go-directive`            | `go.mod` has no `go` line                                                             |
| `toolchain-pinned`        | Neither a `toolchain` line nor a patch version on the `go` line, such as `go 1.27`    |
| `toolchain-older-than-go` | The `toolchain` line names an older release than the `go` line                        |
| `local-replace`           | A `replace` points at a directory                                                     |
| `go-sum`                  | `go.mod` requires modules and `go.sum` is missing. In CI, missing means not committed |
| `golangci-config`         | No `.golangci.yml`, or a TOML or JSON config the check cannot compare                 |
| `golangci-version`        | The config is not golangci-lint v2                                                    |
| `linter-missing`          | A baseline linter is not enabled, or is disabled                                      |
| `formatter-missing`       | A baseline formatter is not enabled                                                   |
| `setting-changed`         | A setting the baseline sets has another value                                         |
| `modules-download-mode`   | `run.modules-download-mode` is not `readonly`                                         |
| `issues-exit-code`        | `run.issues-exit-code` differs from the baseline. Unset means 1                       |
| `exclusion-added`         | A `linters.exclusions.rules` entry the baseline lacks covers a baseline linter        |
| `ci-gate`                 | No job in `.github/workflows` calls `go-checks.yml` through `uses`                    |

The check reads `linters.exclusions.rules` only. A repo can still exclude code through `linters.exclusions.paths` or `presets`, and review catches that.
