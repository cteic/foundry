import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'plugin', 'dist');

await mkdir(out, { recursive: true });
// Figma runs the plugin's main code in a sandbox with no module loader, so it is one file.
await build({
  entryPoints: [join(root, 'src', 'plugin', 'main.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  outfile: join(out, 'code.js'),
  logLevel: 'warning',
});
await copyFile(join(root, 'plugin', 'ui.html'), join(out, 'ui.html'));
