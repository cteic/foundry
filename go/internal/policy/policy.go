// Package policy checks a repo against the cteic Go baseline: go.mod, go.sum,
// the golangci-lint config and the CI gate.
package policy

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"strings"

	"go.yaml.in/yaml/v3"

	"github.com/cteic/foundry/go/internal/golangci"
	"github.com/cteic/foundry/go/internal/gomod"
	"github.com/cteic/foundry/go/internal/report"
)

// Rules this package checks. The gomod and golangci packages declare the rest.
const (
	// RuleGoSum fails a module that requires modules but has no go.sum.
	RuleGoSum report.Rule = "go-sum"
	// RuleGolangciConfig fails a module with no golangci-lint config.
	RuleGolangciConfig report.Rule = "golangci-config"
	// RuleCIGate fails a repo whose workflows never call go-checks.yml.
	RuleCIGate report.Rule = "ci-gate"
)

// Options says where the module sits in the repo and what to compare it with.
type Options struct {
	// Module is the directory that holds go.mod, relative to the repo root.
	// Use "." for a module at the root.
	Module string
	// Baseline is the golangci-lint config to compare with.
	Baseline []byte
}

// Report is the result of one run.
type Report struct {
	Module   string           `json:"module"`
	Pass     bool             `json:"pass"`
	Findings []report.Finding `json:"findings"`
}

// ConfigError reports a baseline that cannot be parsed. It is a bug in the
// caller, not drift in the repo.
type ConfigError struct {
	Err error
}

// Error returns the parse error with a "baseline: " prefix.
func (e *ConfigError) Error() string { return "baseline: " + e.Err.Error() }

// Unwrap returns the parse error.
func (e *ConfigError) Unwrap() error { return e.Err }

// The names golangci-lint looks for, in its own lookup order.
// Source: https://golangci-lint.run/docs/configuration/file/
func golangciNames() []string {
	return []string{".golangci.yml", ".golangci.yaml", ".golangci.toml", ".golangci.json"}
}

// Check runs every baseline check against the repo in repo. It returns an
// error only when it cannot run a check: a missing or unreadable go.mod, an
// unparsable file, a cancelled context. Drift is a finding, not an error.
func Check(ctx context.Context, repo fs.FS, options Options) (Report, error) {
	baseline, err := golangci.Parse(options.Baseline)
	if err != nil {
		return Report{}, &ConfigError{Err: err}
	}
	module := path.Clean(options.Module)
	if !fs.ValidPath(module) {
		return Report{}, fmt.Errorf("module %q must be a relative path inside the repo: %w", options.Module, fs.ErrInvalid)
	}
	checks := []func() ([]report.Finding, error){
		func() ([]report.Finding, error) { return checkModule(repo, module) },
		func() ([]report.Finding, error) { return checkGolangci(repo, module, baseline) },
		func() ([]report.Finding, error) { return checkCIGate(repo) },
	}
	// Not nil: Report is JSON, and a reader expects "findings": [] on a pass.
	findings := []report.Finding{}
	for _, check := range checks {
		if err := ctx.Err(); err != nil {
			return Report{}, fmt.Errorf("check %s: %w", module, err)
		}
		found, err := check()
		if err != nil {
			return Report{}, err
		}
		findings = append(findings, found...)
	}
	return Report{Module: module, Pass: len(findings) == 0, Findings: findings}, nil
}

func checkModule(repo fs.FS, module string) ([]report.Finding, error) {
	name := path.Join(module, "go.mod")
	data, err := fs.ReadFile(repo, name)
	if err != nil {
		return nil, fmt.Errorf("read go.mod: %w", err)
	}
	parsed, findings, err := gomod.Check(name, data)
	if err != nil {
		return nil, err
	}
	if !parsed.HasRequirements {
		return findings, nil
	}
	sum := path.Join(module, "go.sum")
	if _, err := fs.Stat(repo, sum); err != nil {
		if !errors.Is(err, fs.ErrNotExist) {
			return nil, fmt.Errorf("stat go.sum: %w", err)
		}
		findings = append(findings, report.Finding{
			Rule:    RuleGoSum,
			File:    sum,
			Message: "go.mod requires modules but go.sum is missing: run `go mod tidy` and commit go.sum",
		})
	}
	return findings, nil
}

// checkGolangci finds the config the way golangci-lint does: in the module
// directory, then each parent up to the repo root.
func checkGolangci(repo fs.FS, module string, baseline golangci.Config) ([]report.Finding, error) {
	for dir := module; ; dir = path.Dir(dir) {
		name, data, found, err := findGolangci(repo, dir)
		if err != nil {
			return nil, err
		}
		if found {
			return compareGolangci(name, data, baseline)
		}
		if dir == "." {
			break
		}
	}
	return []report.Finding{{
		Rule:    RuleGolangciConfig,
		File:    path.Join(module, ".golangci.yml"),
		Message: "no golangci-lint config: copy go/.golangci.yml from cteic/foundry",
	}}, nil
}

// findGolangci returns the first config file in dir. found is false when dir
// holds none, so an empty name never doubles as "not found".
func findGolangci(repo fs.FS, dir string) (name string, data []byte, found bool, err error) {
	for _, base := range golangciNames() {
		candidate := path.Join(dir, base)
		contents, readErr := fs.ReadFile(repo, candidate)
		if errors.Is(readErr, fs.ErrNotExist) {
			continue
		}
		if readErr != nil {
			return "", nil, false, fmt.Errorf("read %s: %w", candidate, readErr)
		}
		return candidate, contents, true, nil
	}
	return "", nil, false, nil
}

func compareGolangci(name string, data []byte, baseline golangci.Config) ([]report.Finding, error) {
	if path.Ext(name) != ".yml" && path.Ext(name) != ".yaml" {
		return []report.Finding{{
			Rule:    RuleGolangciConfig,
			File:    name,
			Message: "the baseline is YAML: rename the config to .golangci.yml so it can be compared",
		}}, nil
	}
	config, err := golangci.Parse(data)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", name, err)
	}
	return golangci.Compare(baseline, config, name), nil
}

// checkCIGate looks for a job that calls the shared Go checks.
func checkCIGate(repo fs.FS) ([]report.Finding, error) {
	const workflows = ".github/workflows"
	for _, pattern := range []string{"*.yml", "*.yaml"} {
		names, err := fs.Glob(repo, path.Join(workflows, pattern))
		if err != nil {
			return nil, fmt.Errorf("list workflows: %w", err)
		}
		for _, name := range names {
			data, err := fs.ReadFile(repo, name)
			if err != nil {
				return nil, fmt.Errorf("read %s: %w", name, err)
			}
			if callsGoChecks(data) {
				return nil, nil
			}
		}
	}
	return []report.Finding{{
		Rule:    RuleCIGate,
		File:    workflows,
		Message: "no workflow calls go-checks.yml: add a job that uses cteic/foundry/.github/workflows/go-checks.yml",
	}}, nil
}

func callsGoChecks(data []byte) bool {
	var workflow struct {
		Jobs map[string]struct {
			Uses string `yaml:"uses"`
		} `yaml:"jobs"`
	}
	if err := yaml.Unmarshal(data, &workflow); err != nil {
		return false
	}
	for _, job := range workflow.Jobs {
		if isGoChecksCall(job.Uses) {
			return true
		}
	}
	return false
}

func isGoChecksCall(uses string) bool {
	const workflow = ".github/workflows/go-checks.yml"
	if uses == "./"+workflow {
		return true
	}
	target, ref, ok := strings.Cut(uses, "@")
	if !ok || ref == "" || strings.ContainsAny(uses, " \t\r\n") {
		return false
	}
	owner, rest, _ := strings.Cut(target, "/")
	repo, file, _ := strings.Cut(rest, "/")
	return owner != "" && repo != "" && file == workflow
}
