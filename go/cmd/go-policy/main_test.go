package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/google/go-cmp/cmp"

	foundry "github.com/cteic/foundry/go"
)

func TestRun(t *testing.T) {
	t.Parallel()
	pass := passingRepo(t)
	tests := []struct {
		name     string
		args     []string
		golden   string
		wantCode int
	}{
		{name: "pass", args: []string{"-C", pass, "-module", "svc"}, golden: "pass.golden", wantCode: exitPass},
		{name: "drift", args: []string{"-C", "testdata/drift"}, golden: "drift.golden", wantCode: exitDrift},
		{name: "drift as JSON", args: []string{"-C", "testdata/drift", "-json"}, golden: "drift.json.golden", wantCode: exitDrift},
		{name: "help", args: []string{"-h"}, wantCode: exitPass},
		{name: "unknown flag", args: []string{"-nope"}, wantCode: exitError},
		{name: "extra argument", args: []string{"extra"}, wantCode: exitError},
		{name: "no go.mod", args: []string{"-C", "testdata"}, wantCode: exitError},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			var stdout, stderr bytes.Buffer
			err := run(t.Context(), test.args, &stdout, &stderr)
			if got := exitCode(err); got != test.wantCode {
				t.Errorf("run(%q) exit code = %d, want %d\nerr: %v\nstderr: %s", test.args, got, test.wantCode, err, stderr.String())
			}
			if test.wantCode == exitError && stderr.Len() == 0 {
				t.Errorf("run(%q) printed nothing to stderr, want the error", test.args)
			}
			if test.golden == "" {
				return
			}
			got := stdout.String()
			want := golden(t, test.golden, got)
			if strings.HasSuffix(test.golden, ".json.golden") {
				// Compare the decoded report, not the bytes: encoding/json
				// does not promise stable spacing.
				if diff := cmp.Diff(decodeJSON(t, want), decodeJSON(t, got)); diff != "" {
					t.Errorf("run(%q) JSON differs from testdata/%s (-want +got):\n%s", test.args, test.golden, diff)
				}
				return
			}
			if diff := cmp.Diff(want, got); diff != "" {
				t.Errorf("run(%q) stdout differs from testdata/%s (-want +got):\n%s", test.args, test.golden, diff)
			}
		})
	}
}

func TestRunStopsWhenCancelled(t *testing.T) {
	t.Parallel()
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	var stdout, stderr bytes.Buffer
	err := run(ctx, []string{"-C", passingRepo(t), "-module", "svc"}, &stdout, &stderr)
	if !errors.Is(err, context.Canceled) {
		t.Errorf("run() with a cancelled context: error = %v, want context.Canceled", err)
	}
}

func TestReportJoinsWriteErrors(t *testing.T) {
	t.Parallel()
	cause := errors.New("cause")
	err := report(failingWriter{}, cause)
	if !errors.Is(err, cause) || !errors.Is(err, errWrite) {
		t.Errorf("report(failingWriter, %v) = %v, want an error matching both %v and %v", cause, err, cause, errWrite)
	}
}

var errWrite = errors.New("write failed")

type failingWriter struct{}

func (failingWriter) Write([]byte) (int, error) { return 0, errWrite }

// passingRepo copies testdata/pass to a temporary directory and adds the
// current baseline, so the fixture never holds a stale copy of it.
func passingRepo(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.CopyFS(dir, os.DirFS(filepath.Join("testdata", "pass"))); err != nil {
		t.Fatalf("Setup: copy testdata/pass: %v", err)
	}
	if err := os.WriteFile(filepath.Join(dir, "svc", ".golangci.yml"), foundry.GolangciBaseline(), 0o600); err != nil {
		t.Fatalf("Setup: write the baseline: %v", err)
	}
	return dir
}

// golden returns the wanted output stored in testdata/<name>. With
// UPDATE_GOLDEN=1 it first writes got to that file, so
// `UPDATE_GOLDEN=1 go test ./cmd/go-policy` rewrites the files after an
// intended change. Review the diff. The comparison stays in the test.
func golden(t *testing.T, name, got string) string {
	t.Helper()
	if os.Getenv("UPDATE_GOLDEN") == "1" {
		if err := os.WriteFile(filepath.Join("testdata", name), []byte(got), 0o600); err != nil {
			t.Fatalf("Setup: write golden file: %v", err)
		}
	}
	want, err := fs.ReadFile(os.DirFS("testdata"), name)
	if err != nil {
		t.Fatalf("Setup: read golden file: %v (run with UPDATE_GOLDEN=1 to create it)", err)
	}
	return string(want)
}

// decodeJSON decodes a JSON report into generic values for comparison.
func decodeJSON(t *testing.T, data string) any {
	t.Helper()
	var value any
	if err := json.Unmarshal([]byte(data), &value); err != nil {
		t.Fatalf("Setup: decode JSON report: %v", err)
	}
	return value
}
