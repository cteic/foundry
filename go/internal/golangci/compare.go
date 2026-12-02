package golangci

import (
	"fmt"
	"maps"
	"reflect"
	"slices"

	"github.com/cteic/foundry/go/internal/report"
)

// Rules this package checks.
const (
	// RuleVersion fails a config that is not golangci-lint v2.
	RuleVersion report.Rule = "golangci-version"
	// RuleLinterMissing fails a baseline linter that the repo does not run.
	RuleLinterMissing report.Rule = "linter-missing"
	// RuleFormatterMissing fails a baseline formatter that the repo does not run.
	RuleFormatterMissing report.Rule = "formatter-missing"
	// RuleSettingChanged fails a baseline linter setting the repo changed.
	RuleSettingChanged report.Rule = "setting-changed"
	// RuleDownloadMode fails a config that lets lint runs edit go.mod.
	RuleDownloadMode report.Rule = "modules-download-mode"
)

// The linters golangci-lint runs under `default: standard`.
// Source: https://golangci-lint.run/docs/linters/ (enabled by default).
func standardLinters() []string {
	return []string{"errcheck", "govet", "ineffassign", "staticcheck", "unused"}
}

// Compare returns every way got is weaker than baseline. A repo may enable
// more linters and add settings. It may not drop a baseline linter or
// formatter, or change a value the baseline sets. File names the config in
// findings.
func Compare(baseline, got Config, file string) []report.Finding {
	var findings []report.Finding
	add := func(rule report.Rule, format string, args ...any) {
		findings = append(findings, report.Finding{Rule: rule, File: file, Message: fmt.Sprintf(format, args...)})
	}
	if got.Version != baseline.Version {
		add(RuleVersion, "version is %q, want %q", got.Version, baseline.Version)
	}
	if got.Run.ModulesDownloadMode != baseline.Run.ModulesDownloadMode {
		add(RuleDownloadMode, "run.modules-download-mode is %q, want %q", got.Run.ModulesDownloadMode, baseline.Run.ModulesDownloadMode)
	}
	for _, linter := range baseline.Linters.Enable {
		if !runs(got.Linters, linter) {
			add(RuleLinterMissing, "enable %s: the baseline runs it", linter)
		}
	}
	for _, formatter := range baseline.Formatters.Enable {
		if !slices.Contains(got.Formatters.Enable, formatter) {
			add(RuleFormatterMissing, "enable formatter %s: the baseline runs it", formatter)
		}
	}
	return append(findings, compareSettings(baseline.Linters.Settings, got.Linters.Settings, file)...)
}

func compareSettings(baseline, got map[string]map[string]any, file string) []report.Finding {
	var findings []report.Finding
	for _, linter := range sortedKeys(baseline) {
		for _, key := range sortedKeys(baseline[linter]) {
			want := baseline[linter][key]
			have, ok := got[linter][key]
			if ok && covers(have, want) {
				continue
			}
			findings = append(findings, report.Finding{
				Rule:    RuleSettingChanged,
				File:    file,
				Message: fmt.Sprintf("linters.settings.%s.%s is %v, want %v", linter, key, describe(have, ok), want),
			})
		}
	}
	return findings
}

// runs reports whether a linter is on, given golangci-lint's rule that
// enable and disable apply on top of the default set.
func runs(linters Linters, name string) bool {
	if slices.Contains(linters.Disable, name) {
		return false
	}
	if slices.Contains(linters.Enable, name) {
		return true
	}
	switch linters.Default {
	case "all":
		return true
	case "", "standard":
		return slices.Contains(standardLinters(), name)
	default:
		// "none", and "fast" whose members change between releases.
		return false
	}
}

func describe(value any, ok bool) string {
	if !ok {
		return "unset"
	}
	return fmt.Sprint(value)
}

// covers reports whether have keeps everything want sets. A list may gain
// entries, so a repo can add revive rules. Any other value must be equal.
func covers(have, want any) bool {
	wantList, isList := want.([]any)
	if !isList {
		return reflect.DeepEqual(have, want)
	}
	haveList, isList := have.([]any)
	if !isList {
		return false
	}
	for _, entry := range wantList {
		if !slices.ContainsFunc(haveList, func(candidate any) bool { return reflect.DeepEqual(candidate, entry) }) {
			return false
		}
	}
	return true
}

func sortedKeys[V any](values map[string]V) []string {
	return slices.Sorted(maps.Keys(values))
}
