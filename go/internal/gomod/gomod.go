// Package gomod checks a go.mod file against the cteic Go baseline.
package gomod

import (
	"fmt"
	"go/version"

	"golang.org/x/mod/modfile"

	"github.com/cteic/foundry/go/internal/report"
)

// Rules this package checks.
const (
	// RuleGoDirective fails a go.mod with no go directive.
	RuleGoDirective report.Rule = "go-directive"
	// RuleToolchainPinned fails a go.mod that names no exact toolchain release.
	RuleToolchainPinned report.Rule = "toolchain-pinned"
	// RuleToolchainOlder fails a toolchain directive older than the go directive.
	RuleToolchainOlder report.Rule = "toolchain-older-than-go"
	// RuleLocalReplace fails a replace directive that points at a directory.
	RuleLocalReplace report.Rule = "local-replace"
)

// ParseError reports a go.mod that the go command itself would reject.
type ParseError struct {
	File string
	Err  error
}

// Error returns the underlying error with the go.mod file name.
func (e *ParseError) Error() string {
	return fmt.Sprintf("parse %s: %v", e.File, e.Err)
}

// Unwrap returns the underlying modfile error.
func (e *ParseError) Unwrap() error { return e.Err }

// Module is the part of a parsed go.mod the other checks need.
type Module struct {
	// HasRequirements is true when go.mod requires at least one module, so a
	// go.sum must exist.
	HasRequirements bool
}

// Check parses go.mod content and returns every baseline rule it breaks.
// The name is used in findings and errors only. An unparsable file returns a
// *ParseError, never a panic.
func Check(name string, data []byte) (Module, []report.Finding, error) {
	file, err := modfile.Parse(name, data, nil)
	if err != nil {
		return Module{}, nil, &ParseError{File: name, Err: err}
	}
	findings := checkToolchain(name, file)
	findings = append(findings, checkReplaces(name, file)...)
	return Module{HasRequirements: len(file.Require) > 0}, findings, nil
}

func checkToolchain(name string, file *modfile.File) []report.Finding {
	if file.Go == nil {
		return []report.Finding{{
			Rule:    RuleGoDirective,
			File:    name,
			Message: "add a go directive, for example `go 1.27.0`",
		}}
	}
	goVersion := "go" + file.Go.Version
	if file.Toolchain == nil || file.Toolchain.Name == "default" {
		if version.Lang(goVersion) == goVersion {
			return []report.Finding{{
				Rule:    RuleToolchainPinned,
				File:    name,
				Message: fmt.Sprintf("go %s names a language version, not a release: add a patch version or a toolchain directive", file.Go.Version),
			}}
		}
		return nil
	}
	if !version.IsValid(file.Toolchain.Name) {
		return []report.Finding{{
			Rule:    RuleToolchainPinned,
			File:    name,
			Message: fmt.Sprintf("toolchain %q is not a valid Go version", file.Toolchain.Name),
		}}
	}
	if version.Compare(file.Toolchain.Name, goVersion) < 0 {
		return []report.Finding{{
			Rule:    RuleToolchainOlder,
			File:    name,
			Message: fmt.Sprintf("toolchain %s is older than go %s", file.Toolchain.Name, file.Go.Version),
		}}
	}
	return nil
}

// A replace whose new side has no version is a filesystem path. It builds on
// the author's machine only, and `go install module@version` rejects it.
func checkReplaces(name string, file *modfile.File) []report.Finding {
	var findings []report.Finding
	for _, replace := range file.Replace {
		if replace.New.Version != "" {
			continue
		}
		findings = append(findings, report.Finding{
			Rule:    RuleLocalReplace,
			File:    name,
			Message: fmt.Sprintf("replace %s => %s points at a local directory: use a workspace (go.work) for local development", replace.Old.Path, replace.New.Path),
		})
	}
	return findings
}
