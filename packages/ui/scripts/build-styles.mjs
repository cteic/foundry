// Writes dist/styles.css: the default @cteic/tokens themes, then the component rules. Also writes
// dist/components.css, the component rules alone, for a product that brings its own theme.
import { readFile, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';

import { themeCss } from '../dist/lib/theme-css.js';

const components = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

await writeFile(new URL('../dist/components.css', import.meta.url), components);
await writeFile(new URL('../dist/styles.css', import.meta.url), `${themeCss()}\n${components}`);
