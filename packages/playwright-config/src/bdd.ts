import type { PlaywrightTestConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

import { createPlaywrightConfig } from './index.js';

/**
 * Where a cteic project keeps its Gherkin specs. Paths resolve against the
 * directory of the Playwright config file, not the current directory.
 */
export interface BddPaths {
  features: string;
  steps: string;
  outputDir: string;
}

export const bddDefaults: BddPaths = {
  features: './e2e/features/**/*.feature',
  steps: './e2e/steps/**/*.ts',
  outputDir: '.features-gen',
};

/**
 * Keeps screenshots next to the features they belong to. Without it, they land
 * under the generated output directory, which is gitignored and rebuilt on
 * every run.
 */
export const bddSnapshotPathTemplate =
  '{testDir}/../e2e/__screenshots__/{testFilePath}/{arg}{-projectName}{-platform}{ext}';

export interface PlaywrightBddOptions {
  paths?: Partial<BddPaths>;
  overrides?: PlaywrightTestConfig;
  env?: NodeJS.ProcessEnv;
}

/**
 * The cteic Playwright defaults, with tests generated from Gherkin features by
 * playwright-bdd. A missing step definition fails generation, so an unwritten
 * step never passes silently.
 */
export function createPlaywrightBddConfig({
  paths = {},
  overrides = {},
  env = process.env,
}: PlaywrightBddOptions = {}): PlaywrightTestConfig {
  const testDir = defineBddConfig({
    ...bddDefaults,
    ...paths,
    missingSteps: 'fail-on-gen',
  });
  return createPlaywrightConfig(
    { testDir, snapshotPathTemplate: bddSnapshotPathTemplate, ...overrides },
    env
  );
}
