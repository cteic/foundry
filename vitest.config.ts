import { createVitestConfig } from '@cteic/vitest-config';

export default createVitestConfig({
  include: ['packages/*/src/**/*.test.ts', 'packages/*/src/**/*.test.tsx', 'fixtures/*/*.test.ts'],
});
