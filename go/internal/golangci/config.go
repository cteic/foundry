// Package golangci parses a golangci-lint v2 config and compares it with the
// cteic baseline. It does no I/O, so it also compiles to WebAssembly.
package golangci

import (
	"bytes"
	"errors"
	"io"

	"go.yaml.in/yaml/v3"
)

// ErrEmpty reports a config file with no YAML document in it.
var ErrEmpty = errors.New("config is empty")

// ParseError reports a config that is not valid YAML or does not match the
// golangci-lint v2 shape.
type ParseError struct {
	Err error
}

// Error returns the underlying error with a prefix that names the file type.
func (e *ParseError) Error() string { return "parse golangci-lint config: " + e.Err.Error() }

// Unwrap returns the underlying YAML or shape error.
func (e *ParseError) Unwrap() error { return e.Err }

// Config is the subset of a golangci-lint v2 config the baseline governs.
type Config struct {
	Version    string     `yaml:"version"`
	Run        Run        `yaml:"run"`
	Linters    Linters    `yaml:"linters"`
	Formatters Formatters `yaml:"formatters"`
}

// Run holds the run section.
type Run struct {
	ModulesDownloadMode string `yaml:"modules-download-mode"`
	IssuesExitCode      *int   `yaml:"issues-exit-code"`
}

// Linters holds the linters section.
type Linters struct {
	// Default is the starting set: standard, all, none or fast.
	Default    string                    `yaml:"default"`
	Enable     []string                  `yaml:"enable"`
	Disable    []string                  `yaml:"disable"`
	Settings   map[string]map[string]any `yaml:"settings"`
	Exclusions Exclusions                `yaml:"exclusions"`
}

// Exclusions holds the rule-based linter exclusions.
type Exclusions struct {
	Rules []ExclusionRule `yaml:"rules"`
}

// ExclusionRule describes the issue filters in one exclusion.
type ExclusionRule struct {
	Linters    []string `yaml:"linters"`
	Path       string   `yaml:"path"`
	PathExcept string   `yaml:"path-except"`
	Text       string   `yaml:"text"`
	Source     string   `yaml:"source"`
}

// Formatters holds the formatters section.
type Formatters struct {
	Enable   []string                  `yaml:"enable"`
	Settings map[string]map[string]any `yaml:"settings"`
}

// Parse decodes a golangci-lint config. Unknown keys are allowed, because a
// repo may configure linters the baseline does not govern. A malformed file
// returns a *ParseError, never a panic.
func Parse(data []byte) (Config, error) {
	var config Config
	decoder := yaml.NewDecoder(bytes.NewReader(data))
	if err := decoder.Decode(&config); err != nil {
		if errors.Is(err, io.EOF) {
			return Config{}, &ParseError{Err: ErrEmpty}
		}
		return Config{}, &ParseError{Err: err}
	}
	if config.Run.IssuesExitCode != nil && *config.Run.IssuesExitCode == 0 {
		return Config{}, &ParseError{Err: errors.New("run.issues-exit-code must be nonzero")}
	}
	return config, nil
}
