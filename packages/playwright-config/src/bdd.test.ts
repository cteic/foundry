import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const defineBddConfig = vi.fn((config: { outputDir: string }) =>
  resolve('/project', config.outputDir)
);

vi.mock('playwright-bdd', () => ({ defineBddConfig }));

const { createPlaywrightBddConfig } = await import('./bdd.js');

// The consumer fixtures run bddgen and Playwright for real: default folders, custom
// folders, where screenshots land, and a feature with a missing step.
describe('createPlaywrightBddConfig', () => {
  it('runs the generated tests from the output folder', () => {
    const config = createPlaywrightBddConfig({ env: {} });

    expect(config.testDir).toBe('/project/.features-gen');
  });

  it('runs the generated tests from a custom output folder', () => {
    const config = createPlaywrightBddConfig({ paths: { outputDir: './generated/bdd' }, env: {} });

    expect(config.testDir).toBe('/project/generated/bdd');
  });

  it('keeps the shared CI defaults and the consumer overrides', () => {
    const config = createPlaywrightBddConfig({
      overrides: { use: { baseURL: 'http://localhost:3000' } },
      env: { CI: 'true' },
    });

    expect(config).toMatchObject({ retries: 2, forbidOnly: true, reporter: 'blob' });
    expect(config.use).toMatchObject({ baseURL: 'http://localhost:3000', trace: 'on-first-retry' });
  });
});
