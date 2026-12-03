# Quality gate for the Go module. CI runs the same steps through
# .github/workflows/go-checks.yml. Run `make` before a PR.

GOLANGCI_LINT_VERSION := 2.15.0
GOVULNCHECK_VERSION := v1.10.0

export GOFLAGS := -mod=readonly

.PHONY: all fmt-check vet wasm-vet lint test fuzz vuln tidy-check policy wasm

all: fmt-check vet wasm-vet lint test vuln tidy-check policy

fmt-check:
	@files="$$(gofmt -l .)" || exit $$?; \
		test -z "$$files" || { printf 'gofmt needed:\n%s\n' "$$files"; exit 1; }

vet:
	go vet ./...

# The WebAssembly entry points build only for their GOOS, so vet them there.
wasm-vet:
	GOOS=js GOARCH=wasm go vet ./cmd/policy-wasm
	GOOS=wasip1 GOARCH=wasm go vet ./cmd/policy-wasi

# unused cannot see //go:wasmexport functions as roots, so it would report
# every wasip1 export. go vet and the other linters still run on that package.
lint:
	@golangci-lint version | grep -q "version $(GOLANGCI_LINT_VERSION) " || \
		{ echo "want golangci-lint $(GOLANGCI_LINT_VERSION), got: $$(golangci-lint version)"; exit 1; }
	golangci-lint run ./...
	GOOS=js GOARCH=wasm golangci-lint run ./cmd/policy-wasm
	GOOS=wasip1 GOARCH=wasm golangci-lint run --disable unused ./cmd/policy-wasi

test:
	go test -race -coverprofile=coverage.out ./...
	go tool cover -func=coverage.out | tail -1

# Short fuzz runs on top of the seed corpus that `go test` already runs.
fuzz:
	go test -run='^$$' -fuzz=FuzzCheck -fuzztime=30s ./internal/gomod
	go test -run='^$$' -fuzz=FuzzParse -fuzztime=30s ./internal/golangci

vuln:
	go run golang.org/x/vuln/cmd/govulncheck@$(GOVULNCHECK_VERSION) ./...

# Fails when go.mod or go.sum differs from what `go mod tidy` would write.
tidy-check:
	go mod tidy -diff

# Dogfood: this repo must meet its own baseline.
policy:
	go run ./cmd/go-policy -C .. -module go

# The Go entry point layer does not depend on the later TypeScript loader.
WASM_OUTPUT ?= dist

wasm:
	mkdir -p "$(WASM_OUTPUT)"
	GOOS=js GOARCH=wasm go build -trimpath -ldflags='-s -w' -o "$(WASM_OUTPUT)/policy.wasm" ./cmd/policy-wasm
	GOOS=wasip1 GOARCH=wasm go build -trimpath -ldflags='-s -w' -buildmode=c-shared -o "$(WASM_OUTPUT)/policy-wasi.wasm" ./cmd/policy-wasi
