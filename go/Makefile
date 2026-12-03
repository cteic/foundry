# Quality gate for the Go module. CI runs the same steps through
# .github/workflows/go-checks.yml. Run `make` before a PR.

GOLANGCI_LINT_VERSION := 2.15.0
GOVULNCHECK_VERSION := v1.10.0

export GOFLAGS := -mod=readonly

.PHONY: all fmt-check vet lint test fuzz vuln tidy-check policy

all: fmt-check vet lint test vuln tidy-check policy

fmt-check:
	@files="$$(gofmt -l .)" || exit $$?; \
		test -z "$$files" || { printf 'gofmt needed:\n%s\n' "$$files"; exit 1; }

vet:
	go vet ./...

lint:
	@golangci-lint version | grep -q "version $(GOLANGCI_LINT_VERSION) " || \
		{ echo "want golangci-lint $(GOLANGCI_LINT_VERSION), got: $$(golangci-lint version)"; exit 1; }
	golangci-lint run ./...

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
