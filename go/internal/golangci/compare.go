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
	// RuleIssuesExitCode fails a change to the exit code reported for lint issues.
	RuleIssuesExitCode report.Rule = "issues-exit-code"
	// RuleExclusionAdded fails a new or changed exclusion for a baseline linter.
	RuleExclusionAdded report.Rule = "exclusion-added"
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
	if have, want := issuesExitCode(got.Run), issuesExitCode(baseline.Run); have != want {
		add(RuleIssuesExitCode, "run.issues-exit-code is %d, want %d", have, want)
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
	findings = append(findings, compareExclusions(baseline.Linters, got.Linters.Exclusions, file)...)
	findings = append(findings, compareSettings("linters.settings", baseline.Linters.Settings, got.Linters.Settings, file)...)
	return append(findings, compareSettings("formatters.settings", baseline.Formatters.Settings, got.Formatters.Settings, file)...)
}

func issuesExitCode(run Run) int {
	if run.IssuesExitCode == nil {
		return 1
	}
	return *run.IssuesExitCode
}

func compareExclusions(baseline Linters, got Exclusions, file string) []report.Finding {
	var findings []report.Finding
	for i, rule := range got.Rules {
		if rule.weakens(baseline) {
			findings = append(findings, report.Finding{
				Rule:    RuleExclusionAdded,
				File:    file,
				Message: fmt.Sprintf("linters.exclusions.rules entry %d adds or changes an exclusion for a baseline linter", i+1),
			})
		}
	}
	return findings
}

func (rule ExclusionRule) appliesTo(linter string) bool {
	return len(rule.Linters) == 0 || slices.Contains(rule.Linters, linter)
}

func (rule ExclusionRule) weakens(baseline Linters) bool {
	for _, linter := range baseline.Enable {
		if rule.appliesTo(linter) && !slices.ContainsFunc(baseline.Exclusions.Rules, func(allowed ExclusionRule) bool {
			return allowed.appliesTo(linter) && rule.sameFilters(allowed)
		}) {
			return true
		}
	}
	return false
}

func (rule ExclusionRule) sameFilters(allowed ExclusionRule) bool {
	return rule.Path == allowed.Path && rule.PathExcept == allowed.PathExcept &&
		rule.Text == allowed.Text && rule.Source == allowed.Source
}

func compareSettings(section string, baseline, got map[string]map[string]any, file string) []report.Finding {
	var findings []report.Finding
	for _, name := range sortedKeys(baseline) {
		for _, key := range sortedKeys(baseline[name]) {
			setting := section + "." + name + "." + key
			want := baseline[name][key]
			have, ok := got[name][key]
			if ok && covers(setting, have, want) {
				continue
			}
			findings = append(findings, report.Finding{
				Rule:    RuleSettingChanged,
				File:    file,
				Message: fmt.Sprintf("%s is %v, want %v", setting, describe(have, ok), want),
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

// covers allows additional revive rules. Other settings must match exactly;
// adding a govet.disable entry, for example, would turn off a check.
func covers(setting string, have, want any) bool {
	if setting != "linters.settings.revive.rules" {
		return equal(have, want)
	}
	wantList, isList := want.([]any)
	if !isList {
		return equal(have, want)
	}
	haveList, isList := have.([]any)
	if !isList {
		return false
	}
	haveRules := reviveRulesByName(haveList)
	for name, wantRule := range reviveRulesByName(wantList) {
		if !equal(haveRules[name], wantRule) {
			return false
		}
	}
	return true
}

func reviveRulesByName(entries []any) map[string]map[string]any {
	rules := make(map[string]map[string]any, len(entries))
	for _, entry := range entries {
		fields, ok := entry.(map[string]any)
		if !ok {
			continue
		}
		if name, ok := fields["name"].(string); ok {
			rules[name] = fields
		}
	}
	return rules
}

// equal reports whether two decoded YAML values hold the same data.
func equal(a, b any) bool {
	// cmp is for tests only: it panics on types it cannot compare, and this
	// runs on untrusted input. Decoded YAML holds only maps, slices and
	// scalars, which reflect.DeepEqual compares by value.
	return reflect.DeepEqual(a, b) //nolint:forbidigo // production comparison of decoded YAML; see above.
}

func sortedKeys[V any](values map[string]V) []string {
	return slices.Sorted(maps.Keys(values))
}
