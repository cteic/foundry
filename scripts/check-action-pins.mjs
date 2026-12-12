import console from 'node:console';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isScalar, LineCounter, parseDocument, visit } from 'yaml';

const FULL_SHA = /@[0-9a-f]{40}$/;
const DOCKER_DIGEST = /@sha256:[0-9a-f]{64}$/;

export function findUnpinned(text) {
  const lines = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lines });
  if (doc.errors.length > 0) throw new Error(`not valid YAML: ${doc.errors[0].message}`);
  const found = [];
  visit(doc, {
    Pair(_, pair) {
      if (!isScalar(pair.key) || pair.key.value !== 'uses') return;
      if (!isScalar(pair.value) || typeof pair.value.value !== 'string') return;
      const ref = pair.value.value.trim();
      if (ref.startsWith('./')) return;
      if (ref.startsWith('docker://') ? DOCKER_DIGEST.test(ref) : FULL_SHA.test(ref)) return;
      const offset = pair.value.range?.[0] ?? 0;
      found.push({ line: lines.linePos(offset).line, ref });
    },
  });
  return found;
}

function yamlFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : yamlFiles(path);
    return /\.ya?ml$/.test(entry.name) ? [path] : [];
  });
}

export function checkRepo(root) {
  const workflows = yamlFiles(join(root, '.github'));
  const actions = existsSync(join(root, 'packages'))
    ? readdirSync(join(root, 'packages'))
        .map((name) => join(root, 'packages', name, 'action.yml'))
        .filter((path) => existsSync(path))
    : [];
  return [...workflows, ...actions].flatMap((path) => {
    const file = relative(root, path);
    try {
      return findUnpinned(readFileSync(path, 'utf8')).map((hit) => ({ file, ...hit }));
    } catch (error) {
      throw new Error(`${file} is ${error instanceof Error ? error.message : String(error)}`, {
        cause: error,
      });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? '.');
  const unpinned = checkRepo(root);
  for (const { file, line, ref } of unpinned) {
    console.log(
      `::error file=${file},line=${line}::${ref} is not pinned to a full commit SHA. Pin it as owner/repo@<40-character sha> # vX.Y.Z.`
    );
  }
  if (unpinned.length > 0) process.exit(1);
  console.log('Every action is pinned to a full commit SHA.');
}
