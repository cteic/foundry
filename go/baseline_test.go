package foundry_test

import (
	"testing"

	foundry "github.com/cteic/foundry/go"
	"github.com/cteic/foundry/go/internal/golangci"
)

func TestGolangciBaselineParsesAndMatchesItself(t *testing.T) {
	t.Parallel()
	config, err := golangci.Parse(foundry.GolangciBaseline())
	if err != nil {
		t.Fatalf("the shipped baseline does not parse: %v", err)
	}
	if config.Version != "2" || config.Linters.Default != "none" {
		t.Errorf("version %q, default %q: want golangci-lint v2 with default none", config.Version, config.Linters.Default)
	}
	if findings := golangci.Compare(config, config, ".golangci.yml"); len(findings) > 0 {
		t.Errorf("the baseline drifts from itself: %v", findings)
	}
}

func TestGolangciBaselineReturnsACopy(t *testing.T) {
	t.Parallel()
	first := foundry.GolangciBaseline()
	first[0] = 'X'
	if second := foundry.GolangciBaseline(); second[0] == 'X' {
		t.Error("a caller changed the embedded baseline")
	}
}
