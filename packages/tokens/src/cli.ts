#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { run } from './run.ts';

process.exitCode = run(process.argv.slice(2), {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
  readFile: (path) => (existsSync(path) ? readFileSync(path, 'utf8') : undefined),
  writeFile: (path, text) => {
    writeFileSync(path, text);
  },
});
