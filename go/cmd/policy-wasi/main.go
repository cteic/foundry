//go:build wasip1

// Command policy-wasi exposes the golangci-lint baseline check as a WASI
// reactor, through GOOS=wasip1 GOARCH=wasm and //go:wasmexport. Build it with
// -buildmode=c-shared, so the host calls _initialize once and then the
// exports below, with no JavaScript glue file.
//
// //go:wasmexport passes only numbers and pointers, and a string as a
// parameter. To pass text in, the host calls alloc, writes UTF-8 bytes at the
// returned address, calls check_golangci with the address and length, then
// calls free.
package main

import (
	"sync"
	"unsafe"

	foundry "github.com/cteic/foundry/go"
	"github.com/cteic/foundry/go/internal/golangci"
)

// Results check_golangci returns besides a finding count.
const (
	resultParseError    = -1
	resultBaselineError = -2
	resultPanic         = -3
)

// maxAlloc caps one buffer, so a bad size from the host fails instead of
// trapping the instance on an out-of-memory panic.
const maxAlloc = 16 << 20

// pinned keeps buffers the host is writing to alive until it calls free. The
// garbage collector cannot see the host's copy of the address.
//
//nolint:gochecknoglobals // module state at the wasm boundary: exports have no receiver.
var pinned sync.Map

// A reactor's main is never called. The toolchain still requires one.
func main() {}

// alloc returns a buffer of size bytes for the host to write to, or nil when
// size is over maxAlloc. Several zero-size buffers share one address, which
// is harmless: there is nothing to write.
//
//go:wasmexport alloc
func alloc(size uint32) unsafe.Pointer {
	if size > maxAlloc {
		return nil
	}
	buffer := make([]byte, size)
	pointer := unsafe.Pointer(unsafe.SliceData(buffer)) //nolint:gosec // G103: the host needs a raw address; pinned keeps it valid.
	pinned.Store(uintptr(pointer), buffer)
	return pointer
}

//go:wasmexport free
func free(pointer unsafe.Pointer) {
	pinned.Delete(uintptr(pointer))
}

// checkGolangci returns the number of findings, 0 for a match, or a negative
// result code.
//
// A panic inside an export would trap the instance and leave the reactor
// unusable, so it is recovered into resultPanic.
//
//go:wasmexport check_golangci
func checkGolangci(config string) (result int32) {
	defer func() {
		if recover() != nil {
			result = resultPanic
		}
	}()
	baseline, err := golangci.Parse(foundry.GolangciBaseline())
	if err != nil {
		return resultBaselineError
	}
	parsed, err := golangci.Parse([]byte(config))
	if err != nil {
		return resultParseError
	}
	// The cap keeps the conversion to int32 lossless.
	return int32(min(len(golangci.Compare(baseline, parsed, ".golangci.yml")), 1<<30))
}
