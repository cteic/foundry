package policy

import (
	"context"
	"errors"
	"io/fs"
	"testing"
	"testing/fstest"

	"github.com/google/go-cmp/cmp"

	"github.com/cteic/foundry/go/internal/golangci"
	"github.com/cteic/foundry/go/internal/gomod"
	"github.com/cteic/foundry/go/internal/report"
)

const baseline = `version: '2'
run:
  modules-download-mode: readonly
linters:
  default: none
  enable: [errcheck]
formatters:
  enable: [gofmt]
`

const goMod = "module example.com/app\n\ngo 1.27.0\n\ntoolchain go1.27.4\n\nrequire golang.org/x/mod v0.43.0\n"

const workflow = "jobs:\n  go:\n    uses: cteic/foundry/.github/workflows/go-checks.yml@0123456789abcdef0123456789abcdef01234567\n"

// passingRepo returns a module at root that meets every rule. Each test case
// removes or replaces one file to break one rule.
func passingRepo(root string) fstest.MapFS {
	join := func(name string) string {
		if root == "." {
			return name
		}
		return root + "/" + name
	}
	return fstest.MapFS{
		join("go.mod"):                 {Data: []byte(goMod)},
		join("go.sum"):                 {Data: []byte("golang.org/x/mod v0.43.0 h1:x\n")},
		join(".golangci.yml"):          {Data: []byte(baseline)},
		".github/workflows/ci.yml":     {Data: []byte("name: CI\n")},
		".github/workflows/go.yaml":    {Data: []byte(workflow)},
		".github/workflows/README.txt": {Data: []byte("not a workflow: go-checks.yml")},
	}
}

func TestCheck(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name      string
		module    string
		change    func(fstest.MapFS)
		wantRules []report.Rule
	}{
		{name: "pass at root", module: ".", change: func(fstest.MapFS) {}},
		{name: "pass in a subdirectory", module: "go", change: func(fstest.MapFS) {}},
		{
			name:      "go.sum missing",
			module:    ".",
			change:    func(repo fstest.MapFS) { delete(repo, "go.sum") },
			wantRules: []report.Rule{RuleGoSum},
		},
		{
			name:   "go.sum not needed without requirements",
			module: ".",
			change: func(repo fstest.MapFS) {
				delete(repo, "go.sum")
				repo["go.mod"] = &fstest.MapFile{Data: []byte("module example.com/app\n\ngo 1.27.4\n")}
			},
		},
		{
			name:      "no golangci config",
			module:    ".",
			change:    func(repo fstest.MapFS) { delete(repo, ".golangci.yml") },
			wantRules: []report.Rule{RuleGolangciConfig},
		},
		{
			name:   "toml golangci config",
			module: ".",
			change: func(repo fstest.MapFS) {
				delete(repo, ".golangci.yml")
				repo[".golangci.toml"] = &fstest.MapFile{Data: []byte("version = '2'\n")}
			},
			wantRules: []report.Rule{RuleGolangciConfig},
		},
		{
			name:   "config at the repo root covers a module below it",
			module: "go",
			change: func(repo fstest.MapFS) {
				delete(repo, "go/.golangci.yml")
				repo[".golangci.yml"] = &fstest.MapFile{Data: []byte(baseline)}
			},
		},
		{
			name:   "yaml extension accepted",
			module: ".",
			change: func(repo fstest.MapFS) {
				delete(repo, ".golangci.yml")
				repo[".golangci.yaml"] = &fstest.MapFile{Data: []byte(baseline)}
			},
		},
		{
			name:      "no CI gate",
			module:    ".",
			change:    func(repo fstest.MapFS) { delete(repo, ".github/workflows/go.yaml") },
			wantRules: []report.Rule{RuleCIGate},
		},
		{
			name:   "drift in go.mod and lint config together",
			module: ".",
			change: func(repo fstest.MapFS) {
				repo["go.mod"] = &fstest.MapFile{Data: []byte("module example.com/app\n\ngo 1.27\n")}
				repo[".golangci.yml"] = &fstest.MapFile{Data: []byte("version: '2'\nlinters:\n  default: all\n")}
			},
			wantRules: []report.Rule{gomod.RuleToolchainPinned, golangci.RuleDownloadMode, golangci.RuleFormatterMissing},
		},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			repo := passingRepo(test.module)
			test.change(repo)
			got, err := Check(t.Context(), repo, Options{Module: test.module, Baseline: []byte(baseline)})
			if err != nil {
				t.Fatalf("Check(module %q) returned unexpected error: %v", test.module, err)
			}
			var rules []report.Rule
			for _, finding := range got.Findings {
				rules = append(rules, finding.Rule)
			}
			if diff := cmp.Diff(test.wantRules, rules); diff != "" {
				t.Errorf("Check(module %q) rules differ (-want +got):\n%s\nfindings: %v", test.module, diff, got.Findings)
			}
			if wantPass := len(test.wantRules) == 0; got.Pass != wantPass {
				t.Errorf("Check(module %q) Pass = %v, want %v", test.module, got.Pass, wantPass)
			}
		})
	}
}

func TestCheckErrors(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name     string
		cancel   bool
		repo     fstest.MapFS
		baseline string
		module   string
		wantDesc string
		want     func(error) bool
	}{
		{
			name: "missing go.mod", repo: fstest.MapFS{}, baseline: baseline, module: ".",
			wantDesc: "fs.ErrNotExist",
			want:     func(err error) bool { return errors.Is(err, fs.ErrNotExist) },
		},
		{
			name: "module outside the repo", repo: passingRepo("."), baseline: baseline, module: "../other",
			wantDesc: "fs.ErrInvalid",
			want:     func(err error) bool { return errors.Is(err, fs.ErrInvalid) },
		},
		{
			name: "unparsable go.mod", repo: fstest.MapFS{"go.mod": {Data: []byte("go banana\n")}}, baseline: baseline, module: ".",
			wantDesc: "*gomod.ParseError",
			want: func(err error) bool {
				_, ok := errors.AsType[*gomod.ParseError](err)
				return ok
			},
		},
		{
			name: "unparsable golangci config", baseline: baseline, module: ".",
			repo: func() fstest.MapFS {
				repo := passingRepo(".")
				repo[".golangci.yml"] = &fstest.MapFile{Data: []byte("version: [")}
				return repo
			}(),
			wantDesc: "*golangci.ParseError",
			want: func(err error) bool {
				_, ok := errors.AsType[*golangci.ParseError](err)
				return ok
			},
		},
		{
			name: "bad baseline", repo: passingRepo("."), baseline: "", module: ".",
			wantDesc: "*ConfigError wrapping golangci.ErrEmpty",
			want: func(err error) bool {
				_, ok := errors.AsType[*ConfigError](err)
				return ok && errors.Is(err, golangci.ErrEmpty)
			},
		},
		{
			name: "cancelled", cancel: true, repo: passingRepo("."), baseline: baseline, module: ".",
			wantDesc: "context.Canceled",
			want:     func(err error) bool { return errors.Is(err, context.Canceled) },
		},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			ctx := t.Context()
			if test.cancel {
				var cancel context.CancelFunc
				ctx, cancel = context.WithCancel(ctx)
				cancel()
			}
			_, err := Check(ctx, test.repo, Options{Module: test.module, Baseline: []byte(test.baseline)})
			if err == nil || !test.want(err) {
				t.Errorf("Check(module %q) error = %v, want %s", test.module, err, test.wantDesc)
			}
		})
	}
}

func TestCallsGoChecks(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		data string
		want bool
	}{
		{workflow, true},
		{"jobs: {go: {uses: ./.github/workflows/go-checks.yml}}", true},
		{"# uses: ./.github/workflows/go-checks.yml", false},
		{"jobs: {go: {steps: [{uses: ./.github/workflows/go-checks.yml}]}}", false},
		{"jobs: {go: {name: ./.github/workflows/go-checks.yml}}", false},
		{"jobs: {go: {uses: owner/repo/.github/workflows/go-checks.yml.bak@main}}", false},
		{"jobs: {go: {uses: owner/repo/.github/workflows/go-checks.yml}}", false},
	} {
		if got := callsGoChecks([]byte(test.data)); got != test.want {
			t.Errorf("callsGoChecks(%q) = %t, want %t", test.data, got, test.want)
		}
	}
}
