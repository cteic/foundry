package foundry_test

import (
	"strings"
	"testing"

	foundry "github.com/cteic/foundry/go"
	"github.com/cteic/foundry/go/internal/golangci"
	"github.com/cteic/foundry/go/internal/report"
)

func TestGolangciBaselineParsesAndMatchesItself(t *testing.T) {
	t.Parallel()
	config, err := golangci.Parse(foundry.GolangciBaseline())
	if err != nil {
		t.Fatalf("golangci.Parse(GolangciBaseline()) returned unexpected error: %v", err)
	}
	if config.Version != "2" || config.Linters.Default != "none" {
		t.Errorf("GolangciBaseline() version = %q, default = %q, want version %q, default %q", config.Version, config.Linters.Default, "2", "none")
	}
	if findings := golangci.Compare(config, config, ".golangci.yml"); len(findings) > 0 {
		t.Errorf("Compare(baseline, baseline) = %v, want no findings", findings)
	}
}

func TestGolangciBaselineReturnsACopy(t *testing.T) {
	t.Parallel()
	first := foundry.GolangciBaseline()
	first[0] = 'X'
	if second := foundry.GolangciBaseline(); second[0] == 'X' {
		t.Errorf("GolangciBaseline() after a caller changed byte 0 = %q..., want an unchanged copy", second[:1])
	}
}

func TestGolangciBaselineRejectsWeakenedCoverage(t *testing.T) {
	t.Parallel()
	data := foundry.GolangciBaseline()
	baseline, err := golangci.Parse(data)
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct {
		old, replacement string
		want             report.Rule
	}{
		{"- name: exported", "- name: exported\n        - name: exported\n          disabled: true", golangci.RuleSettingChanged},
		{"- fieldalignment", "- fieldalignment\n        - printf", golangci.RuleSettingChanged},
		{`path: _test\.go`, `path: .*`, golangci.RuleExclusionAdded},
		{"rules:\n      # Table", "rules:\n      - path: .*\n        linters: [errcheck]\n      # Table", golangci.RuleExclusionAdded},
		{"checks: ['all']", "checks: ['all', '-ST1000']", golangci.RuleSettingChanged},
		{"- github.com/cteic", "- github.com/other", golangci.RuleSettingChanged},
		{"local-prefixes:", "module-path:", golangci.RuleSettingChanged},
		{"- funlen\n          - cyclop", "- cyclop\n          - funlen", ""},
	} {
		updated := strings.Replace(string(data), test.old, test.replacement, 1)
		if updated == string(data) {
			t.Fatalf("baseline no longer contains %q", test.old)
		}
		config, err := golangci.Parse([]byte(updated))
		if err != nil {
			t.Fatal(err)
		}
		findings := golangci.Compare(baseline, config, ".golangci.yml")
		if test.want == "" && len(findings) == 0 {
			continue
		}
		if len(findings) != 1 || findings[0].Rule != test.want {
			t.Errorf("replacing %q with %q: findings = %v, want %q", test.old, test.replacement, findings, test.want)
		}
	}
}
