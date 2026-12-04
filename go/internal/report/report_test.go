package report

import "testing"

func TestFindingString(t *testing.T) {
	t.Parallel()
	finding := Finding{Rule: "go-sum", File: "go.sum", Message: "go.sum is missing"}
	if got, want := finding.String(), "go.sum: go-sum: go.sum is missing"; got != want {
		t.Errorf("String() = %q, want %q", got, want)
	}
}
