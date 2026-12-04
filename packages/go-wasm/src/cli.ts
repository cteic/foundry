#!/usr/bin/env node
import { parseArgs } from 'node:util';

import { buildGoWasm } from './build.ts';

const USAGE = `Usage: go-wasm-build --package ./cmd/app --out public/wasm [options]

Builds a Go package with GOOS=js GOARCH=wasm, copies the matching wasm_exec.js
next to it, and writes a manifest with the Go version, sizes and SRI digests.

  --package   Go package to build (required)
  --out       output directory (required)
  --dir       directory that holds go.mod (default: .)
  --name      module file name (default: <package>.wasm)
  --manifest  manifest file name (default: go-wasm.json)
`;

async function main(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: {
      package: { type: 'string' },
      out: { type: 'string' },
      dir: { type: 'string' },
      name: { type: 'string' },
      manifest: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help === true) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (values.package === undefined || values.out === undefined) {
    process.stderr.write(`go-wasm-build: --package and --out are required\n\n${USAGE}`);
    return 2;
  }
  const manifest = await buildGoWasm({
    package: values.package,
    out: values.out,
    ...(values.dir === undefined ? {} : { dir: values.dir }),
    ...(values.name === undefined ? {} : { name: values.name }),
    ...(values.manifest === undefined ? {} : { manifest: values.manifest }),
  });
  process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(
    `go-wasm-build: ${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
}
