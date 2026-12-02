package main

import (
	"bytes"
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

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
				t.Fatalf("exit code = %d, want %d\nerr: %v\nstderr: %s", got, test.wantCode, err, stderr.String())
			}
			if test.wantCode == exitError && stderr.Len() == 0 {
				t.Error("an error exit printed nothing to stderr")
			}
			if test.golden != "" {
				assertGolden(t, test.golden, stdout.Bytes())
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
		t.Fatalf("run() error = %v, want context.Canceled", err)
	}
}

func TestReportJoinsWriteErrors(t *testing.T) {
	t.Parallel()
	cause := errors.New("cause")
	err := report(failingWriter{}, cause)
	if !errors.Is(err, cause) || !errors.Is(err, errWrite) {
		t.Fatalf("report() = %v, want both the cause and the write error", err)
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
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "svc", ".golangci.yml"), foundry.GolangciBaseline(), 0o600); err != nil {
		t.Fatal(err)
	}
	return dir
}

// assertGolden compares output with testdata/<name>. Run
// `UPDATE_GOLDEN=1 go test ./cmd/go-policy` to rewrite the files after an
// intended change, then review the diff.
func assertGolden(t *testing.T, name string, got []byte) {
	t.Helper()
	path := filepath.Join("testdata", name)
	if os.Getenv("UPDATE_GOLDEN") == "1" {
		if err := os.WriteFile(path, got, 0o600); err != nil {
			t.Fatal(err)
		}
		return
	}
	want, err := fs.ReadFile(os.DirFS("testdata"), name)
	if err != nil {
		t.Fatalf("read golden file: %v (run with UPDATE_GOLDEN=1 to create it)", err)
	}
	if !bytes.Equal(got, want) {
		t.Errorf("output differs from %s\ngot:\n%s\nwant:\n%s", path, got, want)
	}
}
