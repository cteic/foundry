import { configDefaults } from 'vitest/config';

import { createVitestConfig } from '@cteic/vitest-config';

const testFiles = [
  'packages/*/src/**/*.test.ts',
  'packages/*/src/**/*.test.tsx',
  'fixtures/*/*.test.ts',
];
const compilerFixtures = [
  'fixtures/consumer/load.test.ts',
  'packages/eslint-config/src/index.test.ts',
  'packages/eslint-config/src/react.test.ts',
];
const config = createVitestConfig({ include: [] });

export default {
  ...config,
  test: {
    ...config.test,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: testFiles,
          exclude: [...configDefaults.exclude, ...compilerFixtures],
        },
      },
      {
        extends: true,
        test: {
          name: 'compiler-fixtures',
          include: compilerFixtures,
          // These suites start real TypeScript and ESLint instances on cold CI workers.
          testTimeout: 20_000,
        },
      },
      // Every Storybook story as a browser test: render, play function and accessibility check.
      'fixtures/storybook/vitest.config.ts',
    ],
  },
};
