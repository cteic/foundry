import { boundary, createConfig } from '@cteic/eslint-config';
import { react } from '@cteic/eslint-config/react';

export default [
  ...createConfig({
    tsconfigRootDir: import.meta.dirname,
    ignores: [
      'packages/eslint-config/src/fixtures/**',
      'packages/go-wasm/testdata/**',
      'templates/**',
    ],
    // Files over a size limit when the limits landed. Split one, then delete its line.
    oversized: [
      'packages/charts/src/core/area.ts',
      'packages/charts/src/core/axis.ts',
      'packages/charts/src/core/depth-chart.ts',
      'packages/charts/src/core/line.ts',
      'packages/charts/src/core/paths.ts',
      'packages/charts/src/core/sparkline.ts',
      'packages/charts/src/react/area-chart.tsx',
      'packages/charts/src/react/depth-chart.tsx',
      'packages/charts/src/react/price-chart.tsx',
      'packages/fix-has-test/src/diff.ts',
      'packages/posthog/src/web/index.ts',
      'packages/pr-clean/src/config.ts',
      'packages/pr-clean/src/diff.ts',
      'packages/pr-clean/src/rules.ts',
      'packages/pr-clean/src/run.ts',
      'packages/pr-size/src/config.ts',
      'packages/pr-size/src/run.ts',
      'packages/pr-size/src/size.ts',
      'packages/stale-base/src/run.test.ts',
      'packages/stale-base/src/run.ts',
      'packages/stale-base/src/staleness.test.ts',
      'packages/stale-base/src/staleness.ts',
      'packages/validate/src/body.ts',
      'packages/validate/src/json.ts',
      'scripts/renovate-preset.test.mjs',
      'scripts/toolchain-bench-lib.mjs',
      'scripts/toolchain-bench.mjs',
    ],
  }),
  react({ files: ['packages/ui/src/**/*.{ts,tsx}', 'packages/features/src/**/*.ts'] }),
  {
    // Tamagui picks the web element with `render` and needs the role for native screen readers.
    files: ['packages/ui/src/**/*.tsx'],
    rules: { 'jsx-a11y-x/prefer-tag-over-role': 'off' },
  },
  boundary({
    files: ['packages/features/src/sky/**/*.ts', 'packages/features/src/met-eireann/**/*.ts'],
    imports: [
      'react',
      'react-*',
      'react/*',
      '@testing-library/*',
      '../react/*',
      '../activity-feed/*',
    ],
    message:
      'The sky and met-eireann subpaths must load without React, for sites and Workers that have none.',
  }),
  {
    ...boundary({
      files: ['packages/mcp-kit/src/**/*.ts'],
      imports: ['node:*'],
      globals: ['process', 'Buffer'],
      message:
        'The @cteic/mcp-kit core also runs in browsers and Workers. Node code goes in node.ts, file-*.ts or testing.ts.',
    }),
    ignores: [
      'packages/mcp-kit/src/node.ts',
      'packages/mcp-kit/src/file-*.ts',
      'packages/mcp-kit/src/testing.ts',
      'packages/mcp-kit/src/**/*.test.ts',
    ],
  },
];
