import eslintPluginAstro from 'eslint-plugin-astro';

import { createConfig } from '@cteic/eslint-config';

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname, ignores: ['.astro/', 'dev-dist/'] }),
  ...eslintPluginAstro.configs.recommended,
];
