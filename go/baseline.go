// Package foundry holds the Go baselines that foundry ships, so tools can
// compare a repo with them without a network call.
package foundry

import (
	"bytes"
	_ "embed"
)

//go:embed .golangci.yml
var golangciBaseline []byte

// GolangciBaseline returns the cteic golangci-lint v2 config. Each call returns
// a fresh copy, so a caller cannot change what the next caller sees.
func GolangciBaseline() []byte {
	return bytes.Clone(golangciBaseline)
}
