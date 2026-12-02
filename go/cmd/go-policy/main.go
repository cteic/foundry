// Command go-policy fails when a Go repo drifts from the cteic Go baseline.
//
// Usage:
//
//	go-policy [-C dir] [-module path] [-json]
//
// Exit codes: 0 pass, 1 drift from the baseline, 2 usage error or unreadable
// file.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"syscall"

	foundry "github.com/cteic/foundry/go"
	"github.com/cteic/foundry/go/internal/policy"
)

// Exit codes, matching @cteic/install-policy.
const (
	exitPass  = 0
	exitDrift = 1
	exitError = 2
)

// errDrift reports that the checks ran and found drift. main maps it to exit
// code 1. Every other error is exit code 2.
var errDrift = errors.New("repo drifts from the Go baseline")

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	err := run(ctx, os.Args[1:], os.Stdout, os.Stderr)
	stop()
	os.Exit(exitCode(err))
}

func exitCode(err error) int {
	switch {
	case err == nil:
		return exitPass
	case errors.Is(err, errDrift):
		return exitDrift
	default:
		return exitError
	}
}

// run is main without the process: it takes the arguments and writers, and
// returns an error instead of exiting, so tests call it directly. run prints
// every error it returns, so main only maps the error to an exit code.
func run(ctx context.Context, args []string, stdout, stderr io.Writer) error {
	flags := flag.NewFlagSet("go-policy", flag.ContinueOnError)
	flags.SetOutput(stderr)
	dir := flags.String("C", ".", "repo root: the directory that holds .github")
	module := flags.String("module", ".", "directory that holds go.mod, relative to the repo root")
	asJSON := flags.Bool("json", false, "print the report as JSON")
	if err := flags.Parse(args); err != nil {
		if errors.Is(err, flag.ErrHelp) {
			return nil
		}
		// The flag package has already printed the error and the usage.
		return fmt.Errorf("parse flags: %w", err)
	}
	if flags.NArg() > 0 {
		return report(stderr, fmt.Errorf("unexpected argument %q", flags.Arg(0)))
	}
	result, err := policy.Check(ctx, os.DirFS(*dir), policy.Options{
		Module:   *module,
		Baseline: foundry.GolangciBaseline(),
	})
	if err != nil {
		return report(stderr, err)
	}
	if err := write(stdout, result, *asJSON); err != nil {
		return report(stderr, err)
	}
	if !result.Pass {
		return errDrift
	}
	return nil
}

// report prints err to stderr and returns it. A failed write joins the
// original error, so neither is lost.
func report(stderr io.Writer, err error) error {
	if _, writeErr := fmt.Fprintf(stderr, "go-policy: %v\n", err); writeErr != nil {
		return errors.Join(err, writeErr)
	}
	return err
}

func write(stdout io.Writer, result policy.Report, asJSON bool) error {
	if asJSON {
		encoder := json.NewEncoder(stdout)
		encoder.SetIndent("", "  ")
		if err := encoder.Encode(result); err != nil {
			return fmt.Errorf("write report: %w", err)
		}
		return nil
	}
	if result.Pass {
		_, err := fmt.Fprintf(stdout, "go-policy: %s matches the Go baseline\n", result.Module)
		return err
	}
	for _, finding := range result.Findings {
		if _, err := fmt.Fprintln(stdout, finding); err != nil {
			return err
		}
	}
	_, err := fmt.Fprintf(stdout, "go-policy: %d finding(s). See docs/go-baseline.md in cteic/foundry\n", len(result.Findings))
	return err
}
