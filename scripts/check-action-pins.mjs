import console from 'node:console';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const USES = /^\s*(?:-\s+)?uses:\s*['"]?([^\s'"#]+)/;
const FULL_SHA = /@[0-9a-f]{40}$/;
const DOCKER_DIGEST = /@sha256:[0-9a-f]{64}$/;

export function findUnpinned(text) {
  const found = [];
  text.split('\n').forEach((line, index) => {
    const match = USES.exec(line);
    if (!match) return;
    const ref = match[1];
    if (ref.startsWith('./')) return;
    if (ref.startsWith('docker://') ? DOCKER_DIGEST.test(ref) : FULL_SHA.test(ref)) return;
    found.push({ line: index + 1, ref });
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
  return [...workflows, ...actions].flatMap((path) =>
    findUnpinned(readFileSync(path, 'utf8')).map((hit) => ({
      file: relative(root, path),
      ...hit,
    }))
  );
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
