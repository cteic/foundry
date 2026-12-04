// Package report holds the finding type that every go-policy check returns.
package report

// Rule names one baseline rule. Each check package declares its own rules.
type Rule string

// Finding is one way a repo drifts from the baseline.
type Finding struct {
	// Rule is the baseline rule that failed.
	Rule Rule `json:"rule"`
	// File is the path of the file at fault, relative to the repo root.
	File string `json:"file"`
	// Message says what is wrong and how to fix it.
	Message string `json:"message"`
}

// String formats the finding as one line for a terminal.
func (f Finding) String() string {
	return f.File + ": " + string(f.Rule) + ": " + f.Message
}
