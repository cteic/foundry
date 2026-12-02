package golangci

import (
	"errors"
	"io/fs"
	"os"
	"strings"
	"testing"

	"github.com/google/go-cmp/cmp"

	"github.com/cteic/foundry/go/internal/report"
)

func TestCompare(t *testing.T) {
	t.Parallel()
	baseline := mustParse(t, "baseline.yml")
	tests := []struct {
		file      string
		wantRules []report.Rule
	}{
		{file: "match.yml", wantRules: nil},
		{file: "default-all.yml", wantRules: nil},
		{
			// No default means standard, which runs errcheck.
			file: "null-settings.yml",
			wantRules: []report.Rule{
				RuleDownloadMode,
				RuleLinterMissing,
				RuleLinterMissing,
				RuleFormatterMissing,
				RuleSettingChanged,
				RuleSettingChanged,
			},
		},
		{
			file: "weakened.yml",
			wantRules: []report.Rule{
				RuleDownloadMode,
				RuleLinterMissing,
				RuleLinterMissing,
				RuleFormatterMissing,
				RuleSettingChanged,
				RuleSettingChanged,
			},
		},
		{
			file: "v1.yml",
			wantRules: []report.Rule{
				RuleVersion,
				RuleDownloadMode,
				RuleLinterMissing,
				RuleLinterMissing,
				RuleFormatterMissing,
				RuleSettingChanged,
				RuleSettingChanged,
			},
		},
	}
	for _, test := range tests {
		t.Run(test.file, func(t *testing.T) {
			t.Parallel()
			findings := Compare(baseline, mustParse(t, test.file), test.file)
			var got []report.Rule
			for _, finding := range findings {
				got = append(got, finding.Rule)
			}
			if diff := cmp.Diff(test.wantRules, got); diff != "" {
				t.Errorf("Compare(baseline, %s) rules differ (-want +got):\n%s\nfindings: %v", test.file, diff, findings)
			}
		})
	}
}

func TestRuns(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name    string
		linters Linters
		linter  string
		want    bool
	}{
		{name: "standard member", linters: Linters{Default: "standard"}, linter: "errcheck", want: true},
		{name: "empty default is standard", linters: Linters{}, linter: "unused", want: true},
		{name: "standard non-member", linters: Linters{Default: "standard"}, linter: "errorlint", want: false},
		{name: "all", linters: Linters{Default: "all"}, linter: "errorlint", want: true},
		{name: "all minus disabled", linters: Linters{Default: "all", Disable: []string{"errorlint"}}, linter: "errorlint", want: false},
		{name: "none plus enabled", linters: Linters{Default: "none", Enable: []string{"errorlint"}}, linter: "errorlint", want: true},
		{name: "fast is not trusted", linters: Linters{Default: "fast"}, linter: "errcheck", want: false},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			if got := runs(test.linters, test.linter); got != test.want {
				t.Errorf("runs(%+v, %q) = %v, want %v", test.linters, test.linter, got, test.want)
			}
		})
	}
}

func TestParseErrors(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name    string
		data    []byte
		wantErr error
	}{
		{name: "empty", data: nil, wantErr: ErrEmpty},
		{name: "not a mapping", data: readFixture(t, "not-a-mapping.yml")},
		{name: "bad yaml", data: []byte("version: [")},
		{name: "zero issues exit code", data: []byte("run: {issues-exit-code: 0}")},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			_, err := Parse(test.data)
			parseErr, ok := errors.AsType[*ParseError](err)
			if !ok {
				t.Fatalf("Parse(%q) error = %v, want *ParseError", test.data, err)
			}
			if parseErr.Error() == "" {
				t.Errorf("Parse(%q) error message is empty, want a message", test.data)
			}
			if test.wantErr != nil && !errors.Is(err, test.wantErr) {
				t.Errorf("Parse(%q) error = %v, want %v", test.data, err, test.wantErr)
			}
		})
	}
}

// FuzzParse feeds arbitrary bytes to the config parser and, when they parse,
// to Compare. A config from a consumer repo, or pasted into the browser demo,
// is untrusted input: neither function may panic.
func FuzzParse(f *testing.F) {
	for _, name := range []string{"baseline.yml", "match.yml", "weakened.yml", "v1.yml", "null-settings.yml"} {
		f.Add(readFixture(f, name))
	}
	baseline := mustParse(f, "baseline.yml")
	f.Fuzz(func(t *testing.T, data []byte) {
		config, err := Parse(data)
		if err != nil {
			if _, ok := errors.AsType[*ParseError](err); !ok {
				t.Fatalf("Parse(%q) error = %T, want *ParseError", data, err)
			}
			return
		}
		Compare(baseline, config, ".golangci.yml")
	})
}

func mustParse(tb testing.TB, name string) Config {
	tb.Helper()
	config, err := Parse(readFixture(tb, name))
	if err != nil {
		tb.Fatalf("Setup: parse %s: %v", name, err)
	}
	return config
}

func readFixture(tb testing.TB, name string) []byte {
	tb.Helper()
	data, err := fs.ReadFile(os.DirFS("testdata"), name)
	if err != nil {
		tb.Fatalf("Setup: read fixture: %v", err)
	}
	return data
}

func TestCompareIssuesExitCode(t *testing.T) {
	t.Parallel()
	data := string(readFixture(t, "baseline.yml"))
	baseline := mustParse(t, "baseline.yml")
	if baseline.Run.IssuesExitCode != nil {
		t.Fatal("omitted issues-exit-code was retained as an explicit value")
	}
	for _, test := range []struct {
		value string
		want  int
	}{
		{value: "1", want: 0},
		{value: "2", want: 1},
	} {
		config, err := Parse([]byte(strings.Replace(data, "run:", "run:\n  issues-exit-code: "+test.value, 1)))
		if err != nil {
			t.Fatal(err)
		}
		if config.Run.IssuesExitCode == nil {
			t.Fatalf("explicit issues-exit-code %s was discarded", test.value)
		}
		findings := Compare(baseline, config, ".golangci.yml")
		if len(findings) != test.want || (test.want > 0 && findings[0].Rule != RuleIssuesExitCode) {
			t.Errorf("issues-exit-code %s: unexpected findings: %v", test.value, findings)
		}
	}
}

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
