package foundry_test

import (
	"bufio"
	"bytes"
	"fmt"

	foundry "github.com/cteic/foundry/go"
)

// A tool that checks a repo reads the baseline from the module, with no
// network call.
func ExampleGolangciBaseline() {
	scanner := bufio.NewScanner(bytes.NewReader(foundry.GolangciBaseline()))
	scanner.Scan()
	fmt.Println(scanner.Text())
	// Output: # cteic Go lint baseline for golangci-lint v2. docs/go-baseline.md explains it.
}
