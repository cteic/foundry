//go:build js && wasm

// Command policy-wasm runs the golangci-lint baseline check in a browser or
// Node, through GOOS=js GOARCH=wasm and syscall/js.
//
// The host creates a namespace object, passes its global name as the first
// argument (go.argv[1]), and gives it a ready(info) function. The program
// adds checkGolangci(text) and shutdown() to the namespace, calls ready, and
// blocks until shutdown is called. @cteic/go-wasm implements the host side.
//
// Every function returns {ok: true, value} or {ok: false, error: {code,
// message}}. No Go panic crosses into JavaScript.
package main

import (
	"errors"
	"fmt"
	"os"
	"runtime"
	"sync"
	"syscall/js"

	foundry "github.com/cteic/foundry/go"
	"github.com/cteic/foundry/go/internal/golangci"
)

// Error codes the host maps to typed JavaScript errors.
const (
	codeBadArgument = "bad_argument"
	codeParse       = "parse_error"
	codeInternal    = "internal"
)

func main() {
	if err := serve(os.Args); err != nil {
		fmt.Fprintln(os.Stderr, "policy-wasm:", err)
		os.Exit(1)
	}
}

func serve(args []string) error {
	if len(args) < 2 {
		return errors.New("want the namespace name as the first argument")
	}
	namespace := js.Global().Get(args[1])
	if namespace.Type() != js.TypeObject || namespace.Get("ready").Type() != js.TypeFunction {
		return fmt.Errorf("globalThis.%s must be an object with a ready function", args[1])
	}
	baseline, err := golangci.Parse(foundry.GolangciBaseline())
	if err != nil {
		return fmt.Errorf("embedded baseline: %w", err)
	}

	done := make(chan struct{})
	var once sync.Once
	check := js.FuncOf(func(_ js.Value, jsArgs []js.Value) any {
		return guard(func() map[string]any { return checkGolangci(baseline, jsArgs) })
	})
	shutdown := js.FuncOf(func(js.Value, []js.Value) any {
		once.Do(func() { close(done) })
		return map[string]any{"ok": true, "value": nil}
	})
	namespace.Set("checkGolangci", check)
	namespace.Set("shutdown", shutdown)
	if err := callReady(namespace); err != nil {
		check.Release()
		shutdown.Release()
		return err
	}

	<-done
	namespace.Delete("checkGolangci")
	namespace.Delete("shutdown")
	check.Release()
	shutdown.Release()
	return nil
}

// callReady signals the host. A JavaScript exception thrown by ready reaches
// Go as a panic carrying a js.Error, so it is recovered into an error here.
func callReady(namespace js.Value) (err error) {
	defer func() {
		if recovered := recover(); recovered != nil {
			err = fmt.Errorf("ready threw: %v", recovered)
		}
	}()
	namespace.Call("ready", map[string]any{"goVersion": runtime.Version()})
	return nil
}

// guard turns a panic into an error result, so a bug in Go surfaces as a
// typed JavaScript error instead of killing the Go runtime.
func guard(call func() map[string]any) (result map[string]any) {
	defer func() {
		if recovered := recover(); recovered != nil {
			result = failure(codeInternal, fmt.Sprint(recovered))
		}
	}()
	return call()
}

func checkGolangci(baseline golangci.Config, args []js.Value) map[string]any {
	if len(args) != 1 || args[0].Type() != js.TypeString {
		return failure(codeBadArgument, "checkGolangci takes one string: the config file text")
	}
	config, err := golangci.Parse([]byte(args[0].String()))
	if err != nil {
		return failure(codeParse, err.Error())
	}
	findings := golangci.Compare(baseline, config, ".golangci.yml")
	values := make([]any, 0, len(findings))
	for _, finding := range findings {
		values = append(values, map[string]any{
			"rule":    string(finding.Rule),
			"file":    finding.File,
			"message": finding.Message,
		})
	}
	return map[string]any{
		"ok":    true,
		"value": map[string]any{"pass": len(findings) == 0, "findings": values},
	}
}

func failure(code, message string) map[string]any {
	return map[string]any{
		"ok":    false,
		"error": map[string]any{"code": code, "message": message},
	}
}
