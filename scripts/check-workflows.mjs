import console from 'node:console';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isAlias, isMap, isScalar, LineCounter, parseDocument } from 'yaml';

import { checkRepo as checkPins, findUnpinned } from './check-action-pins.mjs';

const BROAD_PERMISSIONS = new Set(['write-all', 'read-all']);

function lineOf(lines, node) {
  return lines.linePos(node?.range?.[0] ?? 0).line;
}

function deref(doc, node) {
  return isAlias(node) ? node.resolve(doc) : node;
}

function permissionProblems({ doc, lines }, node, where) {
  if (node === undefined || node === null) return [];
  const value = deref(doc, node);
  if (isScalar(value) && BROAD_PERMISSIONS.has(String(value.value))) {
    return [
      {
        line: lineOf(lines, node),
        rule: 'broad-permissions',
        message: `${where} sets permissions: ${String(value.value)}. List each scope it needs.`,
      },
    ];
  }
  return [];
}

function topLevelWrites({ doc, lines }, node) {
  const value = deref(doc, node);
  if (!isMap(value)) return [];
  return value.items
    .filter((pair) => {
      const scope = deref(doc, pair.value);
      return isScalar(scope) && scope.value === 'write';
    })
    .map((pair) => ({
      line: lineOf(lines, pair.key),
      rule: 'broad-permissions',
      message: `The workflow grants ${String(pair.key.value)}: write to every job. Grant it on the job that needs it.`,
    }));
}

function unpinned({ line, ref }) {
  return { line, rule: 'unpinned-action', message: `${ref} is not pinned to a full commit SHA.` };
}

export function lintWorkflow(text, { pins = true } = {}) {
  const lines = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lines });
  if (doc.errors.length > 0) throw new Error(`not valid YAML: ${doc.errors[0].message}`);
  const problems = pins ? findUnpinned(text).map(unpinned) : [];

  const workflowPermissions = doc.get('permissions', true);
  const context = { doc, lines };
  problems.push(...permissionProblems(context, workflowPermissions, 'The workflow'));
  problems.push(...topLevelWrites(context, workflowPermissions));

  const jobs = deref(doc, doc.get('jobs', true));
  if (isMap(jobs)) {
    for (const pair of jobs.items) {
      problems.push(...jobProblems(context, pair, workflowPermissions !== undefined));
    }
  }
  return problems.sort((a, b) => a.line - b.line);
}

function jobProblems(context, pair, hasWorkflowPermissions) {
  const { doc, lines } = context;
  const id = String(pair.key.value);
  const job = deref(doc, pair.value);
  if (!isMap(job)) return [];
  const line = lineOf(lines, pair.key);
  const jobPermissions = job.get('permissions', true);
  const problems = permissionProblems(context, jobPermissions, `Job ${id}`);
  if (!hasWorkflowPermissions && jobPermissions === undefined) {
    problems.push({
      line,
      rule: 'broad-permissions',
      message: `Job ${id} has no permissions block and the workflow sets none, so it gets the repository default token.`,
    });
  }
  // A job that calls a reusable workflow cannot set a timeout; the called jobs do.
  if (job.has('runs-on') && !job.has('timeout-minutes')) {
    problems.push({
      line,
      rule: 'missing-timeout',
      message: `Job ${id} has no timeout-minutes, so a hung step runs for six hours.`,
    });
  }
  return problems;
}

function workflowFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => join(dir, name));
}

// Pins are checked across .github and packages/*/action.yml, the wider set
// check-action-pins covers. The other rules apply to workflows only.
export function checkRepo(root) {
  const pins = checkPins(root).map(({ file, ...hit }) => ({ file, ...unpinned(hit) }));
  const rest = workflowFiles(join(root, '.github/workflows')).flatMap((path) => {
    const file = relative(root, path);
    try {
      return lintWorkflow(readFileSync(path, 'utf8'), { pins: false }).map((problem) => ({
        file,
        ...problem,
      }));
    } catch (error) {
      throw new Error(`${file} is ${error instanceof Error ? error.message : String(error)}`, {
        cause: error,
      });
    }
  });
  return [...pins, ...rest];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? '.');
  const problems = checkRepo(root);
  for (const { file, line, rule, message } of problems) {
    console.log(`::error file=${file},line=${line},title=${rule}::${message}`);
  }
  if (problems.length > 0) process.exit(1);
  console.log('Every workflow pins its actions, sets timeouts and scopes its token.');
}
