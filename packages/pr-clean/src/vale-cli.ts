#!/usr/bin/env node
import { runValeCheck } from './vale.ts';

process.exitCode = runValeCheck(process.argv.slice(2), {
  cwd: process.cwd(),
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
});
