import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { parseFlow } from './flow.ts';
import { checkFlow, type Problem } from './rules.ts';

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export const exitCode = { pass: 0, problems: 1, error: 2 } as const;

const help = `maestro-check: check Maestro flows against the cteic conventions

Usage: maestro-check [flows-dir] [options]

Arguments:
  flows-dir      Folder of flow files. Default: .maestro

Options:
  --root <dir>   Folder that "Source feature" paths are relative to. Default: current folder
  --help         Print this help

Checks every top-level .yaml or .yml flow except config.yaml, Maestro's
workspace config. Exit codes: 0 pass, 1 a flow breaks a rule, 2 usage error.
`;

// Maestro reads config.yaml in the flows folder as workspace settings, not a flow.
const WORKSPACE_CONFIG = new Set(['config.yaml', 'config.yml']);

function flowFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.ya?ml$/.test(entry.name))
    .filter((entry) => !WORKSPACE_CONFIG.has(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function formatProblems(file: string, problems: Problem[]): string {
  return problems.map((problem) => `${file}: [${problem.rule}] ${problem.message}\n`).join('');
}

export function run(argv: string[], io: Io): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: { root: { type: 'string' }, help: { type: 'boolean' } },
    });
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n\n${help}`);
    return exitCode.error;
  }
  if (parsed.values.help === true) {
    io.stdout(help);
    return exitCode.pass;
  }

  const dir = resolve(io.cwd, parsed.positionals[0] ?? '.maestro');
  const root = resolve(io.cwd, parsed.values.root ?? '.');
  if (!existsSync(dir)) {
    io.stderr(`No flows folder at ${dir}.\n`);
    return exitCode.error;
  }

  const files = flowFiles(dir);
  const context = { featureExists: (path: string) => existsSync(join(root, path)) };
  let failures = 0;
  for (const file of files) {
    const problems = checkFlow(parseFlow(readFileSync(join(dir, file), 'utf8')), context);
    if (problems.length > 0) failures += 1;
    io.stderr(formatProblems(file, problems));
  }

  io.stdout(
    `maestro-check: ${String(files.length - failures)} of ${String(files.length)} flows pass.\n`
  );
  return failures === 0 ? exitCode.pass : exitCode.problems;
}
