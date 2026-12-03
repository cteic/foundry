package gomod

import (
	"errors"
	"io/fs"
	"os"
	"slices"
	"testing"

	"github.com/cteic/foundry/go/internal/report"
)

func TestCheck(t *testing.T) {
	t.Parallel()
	tests := []struct {
		file            string
		wantRules       []report.Rule
		wantRequirement bool
	}{
		{file: "pinned.mod", wantRules: nil, wantRequirement: true},
		{file: "patch-only.mod", wantRules: nil},
		{file: "default-toolchain-patch.mod", wantRules: nil},
		{file: "default-toolchain-language.mod", wantRules: []report.Rule{RuleToolchainPinned}},
		{file: "language-only.mod", wantRules: []report.Rule{RuleToolchainPinned}},
		{file: "no-go.mod", wantRules: []report.Rule{RuleGoDirective}},
		{file: "old-toolchain.mod", wantRules: []report.Rule{RuleToolchainOlder}},
		{file: "local-replace.mod", wantRules: []report.Rule{RuleLocalReplace}, wantRequirement: true},
	}
	for _, test := range tests {
		t.Run(test.file, func(t *testing.T) {
			t.Parallel()
			module, findings, err := Check(test.file, readFixture(t, test.file))
			if err != nil {
				t.Fatalf("Check() error = %v", err)
			}
			if got := rules(findings); !slices.Equal(got, test.wantRules) {
				t.Errorf("rules = %v, want %v", got, test.wantRules)
			}
			if module.HasRequirements != test.wantRequirement {
				t.Errorf("HasRequirements = %v, want %v", module.HasRequirements, test.wantRequirement)
			}
			for _, finding := range findings {
				if finding.File != test.file || finding.Message == "" {
					t.Errorf("finding %+v: want File %q and a message", finding, test.file)
				}
			}
		})
	}
}

func TestCheckRejectsUnknownToolchain(t *testing.T) {
	t.Parallel()
	_, findings, err := Check("go.mod", []byte("module example.com/mod\ngo 1.27.4\ntoolchain go1.bogus\n"))
	if err != nil {
		t.Fatal(err)
	}
	if got := rules(findings); !slices.Equal(got, []report.Rule{RuleToolchainPinned}) {
		t.Errorf("unexpected rules: %v", got)
	}
}

func TestCheckReturnsParseError(t *testing.T) {
	t.Parallel()
	_, _, err := Check("broken.mod", readFixture(t, "broken.mod"))
	parseErr, ok := errors.AsType[*ParseError](err)
	if !ok {
		t.Fatalf("Check() error = %v, want *ParseError", err)
	}
	if parseErr.File != "broken.mod" || parseErr.Unwrap() == nil {
		t.Errorf("ParseError = %+v, want the file name and a cause", parseErr)
	}
}

// FuzzCheck feeds arbitrary bytes to the go.mod check. A file from a
// consumer repo is untrusted input: Check must return a finding or a
// *ParseError, and never panic.
func FuzzCheck(f *testing.F) {
	for _, name := range []string{"pinned.mod", "local-replace.mod", "broken.mod", "no-go.mod"} {
		f.Add(readFixture(f, name))
	}
	f.Fuzz(func(t *testing.T, data []byte) {
		_, findings, err := Check("go.mod", data)
		if _, ok := errors.AsType[*ParseError](err); err != nil && !ok {
			t.Fatalf("Check() error = %T, want *ParseError", err)
		}
		if err != nil && len(findings) > 0 {
			t.Fatalf("Check() returned findings and an error")
		}
	})
}

func readFixture(tb testing.TB, name string) []byte {
	tb.Helper()
	data, err := fs.ReadFile(os.DirFS("testdata"), name)
	if err != nil {
		tb.Fatal(err)
	}
	return data
}

func rules(findings []report.Finding) []report.Rule {
	var got []report.Rule
	for _, finding := range findings {
		got = append(got, finding.Rule)
	}
	return got
}
