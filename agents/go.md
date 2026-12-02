# Go for agents

Go code is read by people who expect it to look like the standard library: small packages, plain errors, no magic. Write code a Go reviewer can check in one pass.

These rules follow [Effective Go](https://go.dev/doc/effective_go), the [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments) and the [Google Go Style Guide](https://google.github.io/styleguide/go/). [clean-code.md](clean-code.md) still applies: its size limits and naming rules hold in Go too.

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

## Errors

Return an error. Never panic for a failure the caller can expect: bad input, a missing file, a network error.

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

- **Compare with `errors.Is` and `errors.As`, never `==` or a type switch.** Wrapping breaks both. Lint: `errorlint`.
- **Name sentinels `ErrX` and types `XError`.** Lint: `errname`.
- **Error strings are lower case with no full stop**, because they get wrapped: `read go.mod: file does not exist`. Lint: `revive`.
- **Handle an error once.** Log it or return it, never both.
- **No panic crosses an API boundary.** A function that JavaScript, a goroutine pool or a plugin host calls recovers and returns an error. See `guard` in `go/cmd/policy-wasm/main.go`.

## Context

- **`ctx context.Context` is the first parameter** of any function that does I/O, waits or can be cancelled. Lint: `revive` `context-as-argument`.
- **Pass the caller's context down.** Never call `context.Background()` below `main` or a test. Lint: `contextcheck`.
- **Never store a context in a struct.** Pass it to each call.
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

- **Define an interface where it is used, not where it is implemented.** The consumer names the two methods it needs. The producer returns a concrete type.
- **Accept interfaces, return structs.** `policy.Check` takes an `fs.FS`, so a test passes `fstest.MapFS` and the CLI passes `os.DirFS`.
- **Keep interfaces small.** One or two methods. `io.Reader` has one.
- **Do not write an interface for a single implementation "for testing".** Write it when the second caller needs it.

```go
// Good: the consumer asks for the standard library's file system interface.
func Check(ctx context.Context, repo fs.FS, options Options) (Report, error)
```

## Make the zero value useful

Design a type so `var x T` works with no constructor. `bytes.Buffer`, `sync.Mutex` and `strings.Builder` all do.

```go
var findings []report.Finding    // a nil slice: append and range both work
var mu sync.Mutex                // ready to Lock
var options policy.Options       // Module "" is cleaned to ".", the repo root
```

Add a `New` function only when the type needs a value the zero value cannot hold, such as an open file.

## No globals, no `init`

- **No package-level variables** except sentinel errors and `//go:embed` data. Pass state in as a parameter or a struct field. Lint: `gochecknoglobals`.
- **No `init` functions.** An `init` runs on import, so a test cannot control it and a reader cannot see it. Lint: `gochecknoinits`.
- **A flag set is local to `run`**: `flag.NewFlagSet`, never the global `flag.Parse`.

A real exception gets a `//nolint` with the reason, which the linter requires. Example: the WebAssembly reactor in `go/cmd/policy-wasi` keeps a buffer table at package level, because a `//go:wasmexport` function has no receiver.

## Tests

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
- **Helpers call `t.Helper()`**, so a failure points at the caller. Lint: `thelper`.
- **Compare with `slices.Equal`, `maps.Equal` or `reflect.DeepEqual`.** Add a test library only when the standard ones are not enough.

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
				t.Fatalf("want *ParseError, got %T", err)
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

- **Prefer the standard library.** Justify each new module in the PR: what it does that the standard library cannot, and who maintains it.
- **Commit `go.mod` and `go.sum`.** `go.sum` pins the hash of every module, so a changed download fails the build.
- **Pin the toolchain.** `go 1.27.0` sets the language version. `toolchain go1.27.4` names the exact release CI and every laptop use. `actions/setup-go` reads it.
- **No `replace` pointing at a directory** in a committed `go.mod`. It builds only on your machine. Use a `go.work` file, and do not commit it. Lint: `gomoddirectives`. Check: `go-policy`.
- **CI sets `GOFLAGS=-mod=readonly`**, so no build quietly edits `go.mod`.
- **CI runs `go mod tidy -diff`**, which fails when `go.mod` or `go.sum` is not tidy.
- **CI runs `govulncheck`**, which reports only vulnerabilities in code you actually call.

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
