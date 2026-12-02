# Go for agents

Go code is read by people who expect it to look like the standard library: small packages, plain errors, no magic. Write code a Go reviewer can check in one pass.

## The base standard: Google's Go Style Guide

**The [Google Go Style Guide](https://google.github.io/styleguide/go/) is the base standard for every cteic Go file.** Where this file is silent, follow Google. Google's guide builds on [Effective Go](https://go.dev/doc/effective_go) and the [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments), so those hold too.

Google publishes three documents. Read them in this order of authority:

| Document                                                                | Status               | Use it for                                 |
| ----------------------------------------------------------------------- | -------------------- | ------------------------------------------ |
| [Style Guide](https://google.github.io/styleguide/go/guide)             | Canonical, normative | The principles and core rules              |
| [Style Decisions](https://google.github.io/styleguide/go/decisions)     | Normative            | Naming, comments, errors, language, tests  |
| [Best Practices](https://google.github.io/styleguide/go/best-practices) | Advisory             | Patterns: option structs, helpers, globals |

This file lists two things only:

1. **The rules we emphasise.** Each links to the Google section it comes from. The example is ours.
2. **Every place we differ or go further**, with the reason. See [Where we differ or go further](#where-we-differ-or-go-further).

[docs/go-style-conformance.md](../docs/go-style-conformance.md) maps every Google section to the linter or review step that enforces it, with evidence in `go/`. [clean-code.md](clean-code.md) still applies: its size limits and naming rules hold in Go too.

Google's guide is licensed CC BY 3.0. Link to it and summarise it in your own words; do not paste its text or code samples into this repo.

Each rule says how it is checked. **Lint** means the golangci-lint baseline in `go/.golangci.yml` fails the build. **Vet** means `go vet`. **CI** means a step in `go-checks.yml`. **Review** means a reviewer checks it.

## From the TypeScript rules to Go

| TypeScript rule                                | Go equivalent                                                                        | Checked by                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------- |
| No `as` cast                                   | No unchecked type assertion: always `v, ok := x.(T)`                                 | Lint: `forcetypeassert`       |
| No `any`                                       | No `any` or `interface{}` in an exported signature. Use a concrete type or a generic | Review                        |
| No `!` non-null assertion                      | Check a pointer, map lookup or slice index before use. `v, ok := m[k]`               | Lint: `govet` nilness, Review |
| Type guards on external data                   | Decode into a typed struct, then validate it in one function at the edge             | Review                        |
| No `enum`, use a union                         | A named type with constants, and every `switch` covers every constant                | Lint: `exhaustive`            |
| Never swallow an error in `catch`              | Never drop an `error`, not even with `_ =`                                           | Lint: `errcheck`              |
| Function 50 lines, complexity 10, 3 parameters | `funlen` 50 lines, `cyclop` 10. Pass an options struct past 3 or 4 parameters        | Lint: `funlen`, `cyclop`      |
| kebab-case file names                          | lower-case file names, `snake_case` only for a suffix: `config.go`, `config_test.go` | Review                        |
| Prettier                                       | `gofmt` and `goimports`. No style debate                                             | CI: format check              |

## Module layout

```text
go/
  go.mod                 module github.com/cteic/foundry/go
  baseline.go            package foundry: the public API, as small as it can be
  cmd/go-policy/main.go  one directory per binary
  internal/gomod/        everything else: importable only inside this module
  internal/golangci/
```

- **`cmd/<name>/`** holds one `main` package per binary. It parses flags and calls into `internal/`. No logic a test would need lives there.
- **`internal/`** is the default home for a package. The compiler stops any other module importing it, so you can change it freely.
- **A package is public only when another module must import it.** Each public identifier is a promise you keep for the life of the major version. Example: `foundry.GolangciBaseline()` is public because other tools read the baseline. The parser is not.
- **Name a package for what it provides**, in one lower-case word: `gomod`, `policy`. Never `util`, `common` or `helpers`.
- **No `pkg/` directory.** It adds a path segment and says nothing. The Go team's [module layout guide](https://go.dev/doc/modules/layout) does not use it.

## Naming and comments

| Rule                                                                                                  | Example                                                | Checked by                         | Google                                                                                |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------- |
| No package name in an exported name                                                                   | `policy.Options`, not `policy.PolicyOptions`           | Lint: `revive` `exported`          | [Repetition](https://google.github.io/styleguide/go/decisions#repetition)             |
| Initialisms keep one case                                                                             | `asJSON`, `RuleCIGate`, `moduleID`, never `asJson`     | Lint: staticcheck ST1003           | [Initialisms](https://google.github.io/styleguide/go/decisions#initialisms)           |
| Receivers are one or two letters, the same on every method                                            | `func (e *ParseError) Error()`, never `this` or `self` | Lint: `revive`, staticcheck ST1016 | [Receiver names](https://google.github.io/styleguide/go/decisions#receiver-names)     |
| No `Get` prefix on a getter                                                                           | `GolangciBaseline()`, not `GetGolangciBaseline()`      | Review                             | [Getters](https://google.github.io/styleguide/go/decisions#getters)                   |
| Every exported name has a doc comment: a sentence that starts with the name and ends with a full stop | `// Check runs every baseline check ...`               | Lint: `revive`, `godot`            | [Doc comments](https://google.github.io/styleguide/go/decisions#doc-comments)         |
| One package comment per package; a `main` package names its command                                   | `// Command go-policy fails when ...`                  | Lint: `revive` `package-comments`  | [Package comments](https://google.github.io/styleguide/go/decisions#package-comments) |
| Imports in groups: standard library, third-party, then cteic                                          | See `go/internal/gomod/gomod.go`                       | Format: `goimports`                | [Import grouping](https://google.github.io/styleguide/go/decisions#import-grouping)   |
| No variable that hides an outer one or an import                                                      | `jsArgs` inside a function that already has `args`     | Lint: `govet` shadow, `revive`     | [Shadowing](https://google.github.io/styleguide/go/best-practices#shadowing)          |

## Errors

Return an error. Never panic for a failure the caller can expect: bad input, a missing file, a network error. Google: [Don't panic](https://google.github.io/styleguide/go/decisions#dont-panic), [Returning errors](https://google.github.io/styleguide/go/decisions#returning-errors).

```go
// Wrap with %w so the caller can still match the cause.
data, err := fs.ReadFile(repo, "go.mod")
if err != nil {
	return nil, fmt.Errorf("read go.mod: %w", err)
}
```

| Case                                    | Do this                                        | Example                                           |
| --------------------------------------- | ---------------------------------------------- | ------------------------------------------------- |
| The caller needs to know which failure  | A sentinel: `var ErrEmpty = errors.New("...")` | `errors.Is(err, golangci.ErrEmpty)`               |
| The caller needs data from the failure  | A typed error with an `Unwrap` method          | `pe, ok := errors.AsType[*gomod.ParseError](err)` |
| Adding context on the way up            | `fmt.Errorf("doing X: %w", err)`               | `read go.mod: open go.mod: file does not exist`   |
| Two errors at once                      | `errors.Join(err, closeErr)`                   | A write fails after the real error                |
| A bug: a state the code can never reach | `panic` is acceptable, inside the package only | An index the code just checked                    |

- **Compare with `errors.Is` and `errors.As`, never `==` or a type switch.** Wrapping breaks both. Lint: `errorlint`. Google: [Error structure](https://google.github.io/styleguide/go/best-practices#error-structure).
- **Name sentinels `ErrX` and types `XError`.** Lint: `errname`.
- **Error strings are lower case with no full stop**, because they get wrapped: `read go.mod: file does not exist`. Lint: `revive`. Google: [Error strings](https://google.github.io/styleguide/go/decisions#error-strings).
- **`%w` goes at the end**: `fmt.Errorf("read %s: %w", name, err)`, so the text reads newest to oldest like the chain. Review. Google: [Placement of %w](https://google.github.io/styleguide/go/best-practices#placement-of-w-in-errors).
- **Report "not found" with `ok` or an error, never a magic value.** `findGolangci` returns `found bool`, not an empty name. Lint: `nilnil`. Google: [In-band errors](https://google.github.io/styleguide/go/decisions#in-band-errors).
- **Handle an error once.** Log it or return it, never both. Google: [Logging errors](https://google.github.io/styleguide/go/best-practices#logging-errors).
- **No panic crosses an API boundary.** A function that JavaScript, a goroutine pool or a plugin host calls recovers and returns an error. See `guard` in `go/cmd/policy-wasm/main.go`. Google: [When to panic](https://google.github.io/styleguide/go/best-practices#when-to-panic).

## Context

Google: [Contexts](https://google.github.io/styleguide/go/decisions#contexts), [Custom contexts](https://google.github.io/styleguide/go/decisions#custom-contexts).

- **`ctx context.Context` is the first parameter** of any function that does I/O, waits or can be cancelled. Lint: `revive` `context-as-argument`.
- **Pass the caller's context down.** Never call `context.Background()` below `main` or a test. Lint: `contextcheck`.
- **Never store a context in a struct**, not even in a test table. Pass it to each call. A table that needs a cancelled context holds `cancel bool` and builds the context in the subtest. Lint: `containedctx`.
- **Check `ctx.Err()` between steps** of a long loop, so a cancel stops the work.
- **Tests use `t.Context()`**, which is cancelled when the test ends. Lint: `usetesting`.

```go
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	err := run(ctx, os.Args[1:], os.Stdout, os.Stderr)
	stop()
	os.Exit(exitCode(err))
}
```

## `main` stays thin

`main` builds the context, calls `run`, and turns the error into an exit code. `run` takes its arguments and writers, and returns an error. A test calls `run` with a buffer, so the whole binary is tested without a subprocess.

```go
func run(ctx context.Context, args []string, stdout, stderr io.Writer) error
```

`os.Exit` skips deferred calls, so only `main` calls it.

## Interfaces

Google: [Interfaces](https://google.github.io/styleguide/go/decisions#interfaces).

- **Define an interface where it is used, not where it is implemented.** The consumer names the two methods it needs. The producer returns a concrete type.
- **Accept interfaces, return structs.** `policy.Check` takes an `fs.FS`, so a test passes `fstest.MapFS` and the CLI passes `os.DirFS`.
- **Keep interfaces small.** One or two methods. `io.Reader` has one.
- **Do not write an interface for a single implementation "for testing".** Write it when the second caller needs it.

```go
// Good: the consumer asks for the standard library's file system interface.
func Check(ctx context.Context, repo fs.FS, options Options) (Report, error)
```

## Make the zero value useful

Google: [Nil slices](https://google.github.io/styleguide/go/decisions#nil-slices), [Declaring variables with zero values](https://google.github.io/styleguide/go/best-practices#declaring-variables-with-zero-values).

Design a type so `var x T` works with no constructor. `bytes.Buffer`, `sync.Mutex` and `strings.Builder` all do.

```go
var findings []report.Finding    // a nil slice: append and range both work
var mu sync.Mutex                // ready to Lock
var options policy.Options       // Module "" is cleaned to ".", the repo root
```

Add a `New` function only when the type needs a value the zero value cannot hold, such as an open file.

A local empty slice starts as `nil`. The one exception is a slice that becomes JSON, where a reader expects `[]`, not `null`: `findings := []report.Finding{}` in `policy.Check`.

## No globals, no `init`

Google: [Global state](https://google.github.io/styleguide/go/best-practices#global-state). We go further than Google: see the differences section.

- **No package-level variables** except sentinel errors and `//go:embed` data. Pass state in as a parameter or a struct field. Lint: `gochecknoglobals`.
- **No `init` functions.** An `init` runs on import, so a test cannot control it and a reader cannot see it. Lint: `gochecknoinits`.
- **A flag set is local to `run`**: `flag.NewFlagSet`, never the global `flag.Parse`.

A real exception gets a `//nolint` with the reason, which the linter requires. Example: the WebAssembly reactor in `go/cmd/policy-wasi` keeps a buffer table at package level, because a `//go:wasmexport` function has no receiver.

## Tests

Google: [Useful test failures](https://google.github.io/styleguide/go/decisions#useful-test-failures), [Test structure](https://google.github.io/styleguide/go/decisions#test-structure).

### Table-driven, with subtests

```go
func TestCheck(t *testing.T) {
	t.Parallel()
	tests := []struct {
		file      string
		wantRules []report.Rule
	}{
		{file: "pinned.mod", wantRules: nil},
		{file: "no-go.mod", wantRules: []report.Rule{RuleGoDirective}},
	}
	for _, test := range tests {
		t.Run(test.file, func(t *testing.T) {
			t.Parallel()
			// ...
		})
	}
}
```

- **`t.Run` per case**, so a failure names the case and `go test -run 'TestCheck/no-go.mod'` reruns one.
- **`t.Parallel()`** in every test that does not touch process state. It finds hidden shared state early.
- **Fixtures go in `testdata/`.** The go command ignores that directory when it builds.
- **Helpers call `t.Helper()`**, so a failure points at the caller. Lint: `thelper`. Google: [Test helpers](https://google.github.io/styleguide/go/decisions#test-helpers).
- **A helper does setup and returns a value. The `Test` function does the comparing.** `golden(t, name, got)` returns the wanted text; the test calls `cmp.Diff`. Google: [Leave testing to the Test function](https://google.github.io/styleguide/go/best-practices#leave-testing-to-the-test-function).

### Failure messages

A failure must make sense without reading the test. Name the function, show the input, print got before want. Google: [Identify the function](https://google.github.io/styleguide/go/decisions#identify-the-function), [Got before want](https://google.github.io/styleguide/go/decisions#got-before-want).

```go
if got := exitCode(err); got != test.wantCode {
	t.Errorf("run(%q) exit code = %d, want %d", test.args, got, test.wantCode)
}
if diff := cmp.Diff(test.wantRules, rules(findings)); diff != "" {
	t.Errorf("Check(%q) rules differ (-want +got):\n%s", test.file, diff)
}
```

- **Compare with `==`, or with `cmp.Diff(want, got)` for slices, maps and structs.** Say the direction: `(-want +got)`. Never `reflect.DeepEqual` in a test. Lint: `forbidigo`. Google: [Equality comparison and diffs](https://google.github.io/styleguide/go/decisions#equality-comparison-and-diffs).
- **No assertion library and no `assert`-style helper.** Plain `if` and `t.Errorf`. Lint: `forbidigo`. Google: [Assertion libraries](https://google.github.io/styleguide/go/decisions#assertion-libraries).
- **`t.Errorf` by default, so one run shows every failure.** `t.Fatalf` only when the rest of the test would be meaningless: a setup step failed, or a value the next line dereferences is wrong. Google: [Keep going](https://google.github.io/styleguide/go/decisions#keep-going), [t.Error vs t.Fatal](https://google.github.io/styleguide/go/best-practices#terror-vs-tfatal).
- **Setup failures start with `Setup:`**: `t.Fatalf("Setup: read fixture: %v", err)`. Google: [Level of detail](https://google.github.io/styleguide/go/decisions#level-of-detail).
- **Check an error by type or sentinel, never by its text.** `errors.Is`, `errors.AsType`. Google: [Test error semantics](https://google.github.io/styleguide/go/decisions#test-error-semantics).
- **Compare meaning, not bytes another package emits.** The JSON golden file is decoded before the diff. Google: [Compare stable results](https://google.github.io/styleguide/go/decisions#compare-stable-results).

### Race detector

CI runs every test with `-race`. It finds two goroutines touching one variable without a lock, which a normal run passes by luck. A race report is a bug, never a flake to retry.

### Fuzz every parser

Any function that takes bytes from outside the program gets a fuzz test. The fuzzer finds the input that panics.

```go
func FuzzParse(f *testing.F) {
	f.Add([]byte("version: '2'\n"))
	f.Fuzz(func(t *testing.T, data []byte) {
		if _, err := Parse(data); err != nil {
			if _, ok := errors.AsType[*ParseError](err); !ok {
				t.Fatalf("Parse(%q) error = %T, want *ParseError", data, err)
			}
		}
	})
}
```

`go test` runs the seed corpus every time. `make fuzz` runs the fuzzer for 30 seconds per target. A crash the fuzzer finds lands in `testdata/fuzz/`. Commit it: it becomes a regression test.

### Golden files

Compare long output with a file in `testdata/`, and regenerate it on purpose: `UPDATE_GOLDEN=1 go test ./cmd/go-policy`. Review the golden diff like code.

### Benchmarks

Write a benchmark before you optimise, and compare runs with [benchstat](https://pkg.go.dev/golang.org/x/perf/cmd/benchstat). Use `for b.Loop()`, which Go 1.24 added. It keeps the compiler from deleting the work.

```go
func BenchmarkParseAndCompare(b *testing.B) {
	baseline := mustParse(b, "baseline.yml")
	data := readFixture(b, "weakened.yml")
	for b.Loop() {
		config, err := Parse(data)
		if err != nil {
			b.Fatal(err)
		}
		Compare(baseline, config, ".golangci.yml")
	}
}
```

Run it with `go test -run='^$' -bench=. -benchmem ./internal/golangci`. Read `allocs/op` as well as `ns/op`: allocations are what a garbage-collected hot path pays for.

## Dependencies

- **Prefer the standard library.** Justify each new module in the PR: what it does that the standard library cannot, and who maintains it. List it in [go-baseline.md](../docs/go-baseline.md#module-dependencies). Google: [Least mechanism](https://google.github.io/styleguide/go/guide#least-mechanism).
- **`github.com/google/go-cmp` is the one test library.** Google recommends it and the Go team maintains it. Import it only from `_test.go` files: it panics on types it cannot compare.
- **Commit `go.mod` and `go.sum`.** `go.sum` pins the hash of every module, so a changed download fails the build.
- **Pin the toolchain.** `go 1.27.0` sets the language version. `toolchain go1.27.4` names the exact release CI and every laptop use. `actions/setup-go` reads it.
- **No `replace` pointing at a directory** in a committed `go.mod`. It builds only on your machine. Use a `go.work` file, and do not commit it. Lint: `gomoddirectives`. Check: `go-policy`.
- **CI sets `GOFLAGS=-mod=readonly`**, so no build quietly edits `go.mod`.
- **CI runs `go mod tidy -diff`**, which fails when `go.mod` or `go.sum` is not tidy.
- **CI runs `govulncheck`**, which reports only vulnerabilities in code you actually call.

## Where we differ or go further

Google is the base. These are the only places we depart from it. Each says why.

### Where we go further

| Google says                                                                                                                             | We say                                                                                           | Why                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| No fixed function length ([Line length](https://google.github.io/styleguide/go/guide#line-length) covers lines only)                    | `funlen` 50 lines, `cyclop` 10, `nestif` 4                                                       | The same limits as `@cteic/eslint-config`, so a reviewer holds one rule across languages                           |
| Package state is allowed in narrow cases ([Global state](https://google.github.io/styleguide/go/best-practices#global-state))           | No package variable except sentinels and `//go:embed` data. No `init`                            | A test cannot reset hidden state. A justified exception gets a `//nolint` with the reason                          |
| A deliberate `_ = f()` with a comment is fine ([Handle errors](https://google.github.io/styleguide/go/decisions#handle-errors))         | No `_ =` on an error. `errcheck` runs with `check-blank`                                         | A comment does not stop the next change from making the dropped error matter                                       |
| Use `%w` or `%v` by intent ([Adding information](https://google.github.io/styleguide/go/best-practices#adding-information-to-errors))   | Always `%w` inside a module. At a JavaScript or WASI boundary, send a code and a message instead | One rule in review. The boundary is where internals must not leak, so that is where we hide them                   |
| Panics must not escape a package ([When to panic](https://google.github.io/styleguide/go/best-practices#when-to-panic))                 | Every function a host calls recovers: `guard` in policy-wasm, the exports in policy-wasi         | A panic in WebAssembly kills the whole runtime, not one request                                                    |
| `any` is fine ([Use any](https://google.github.io/styleguide/go/decisions#use-any))                                                     | No `any` in an exported signature                                                                | The Go form of the TypeScript `any` ban: a caller should not need a type assertion                                 |
| No assertion libraries, checked in review ([Assertion libraries](https://google.github.io/styleguide/go/decisions#assertion-libraries)) | `forbidigo` fails `assert.`, `require.` and `reflect.DeepEqual` calls                            | A lint rule stops the habit before review. Production code that must compare decoded data says why in a `//nolint` |
| Contexts are not stored in structs ([Contexts](https://google.github.io/styleguide/go/decisions#contexts))                              | Not even in a test table. Lint: `containedctx`                                                   | A table entry built outside the subtest outlives it, and `t.Context()` is per subtest                              |
| Test style is reviewed                                                                                                                  | `tparallel`, `thelper`, `usetesting`, `recvcheck` and staticcheck ST checks run in lint          | Lint is cheaper than a review round                                                                                |

### Where we differ

| Google says                                                                                                                                                  | We do                                                                   | Why                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Standard library, then project and third-party imports in one group ([Import grouping](https://google.github.io/styleguide/go/decisions#import-grouping))    | Standard library, third-party, then `github.com/cteic` in its own group | A reviewer sees at a glance which imports we own. `goimports` `local-prefixes` enforces it    |
| A sentinel may lead the message: `"%w: detail"` ([Sentinel error placement](https://google.github.io/styleguide/go/best-practices#sentinel-error-placement)) | `%w` goes last for sentinels too                                        | One placement rule is easy to check, and `errors.Is` matches either way                       |
| Option structs and variadic options are both fine ([Function argument lists](https://google.github.io/styleguide/go/best-practices#function-argument-lists)) | An option struct. No variadic options without a reviewer's agreement    | A struct is plain data: its zero value is the default and a failing test prints it with `%+v` |

## The gate

Run `make` in the module directory before a PR. CI runs the same steps through `.github/workflows/go-checks.yml`.

| Step            | Command                                          | Fails on                           |
| --------------- | ------------------------------------------------ | ---------------------------------- |
| Format          | `gofmt -l .`                                     | Any file listed                    |
| Vet             | `go vet ./...`                                   | Any report                         |
| Lint            | `golangci-lint run ./...`                        | Any issue under `go/.golangci.yml` |
| Test            | `go test -race -coverprofile=coverage.out ./...` | A failing test or a data race      |
| Tidy            | `go mod tidy -diff`                              | A diff                             |
| Vulnerabilities | `govulncheck ./...`                              | A reachable known vulnerability    |
| Baseline drift  | `go-policy`                                      | Drift from the cteic baseline      |

[docs/go-baseline.md](../docs/go-baseline.md) explains each linter in the baseline and how a repo adopts it.

## Before you open the PR

1. Run `make`. Every step must pass.
2. Read your diff as the reviewer will. Any `//nolint` without a reason, any `_ =` on an error and any `panic` gets a second look.
