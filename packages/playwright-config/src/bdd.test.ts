import { beforeEach, describe, expect, it, vi } from 'vitest';

const defineBddConfig = vi.fn((config: { outputDir: string }) => `/repo/${config.outputDir}`);

vi.mock('playwright-bdd', () => ({ defineBddConfig }));

const { bddDefaults, bddSnapshotPathTemplate, createPlaywrightBddConfig } =
  await import('./bdd.js');

describe('createPlaywrightBddConfig', () => {
  beforeEach(() => {
    defineBddConfig.mockClear();
  });

  it('generates tests from the default feature and step folders', () => {
    const config = createPlaywrightBddConfig({ env: {} });

    expect(defineBddConfig).toHaveBeenCalledWith({
      ...bddDefaults,
      missingSteps: 'fail-on-gen',
    });
    expect(config.testDir).toBe('/repo/.features-gen');
  });

  it('accepts other feature and step folders', () => {
    createPlaywrightBddConfig({ paths: { features: './specs/**/*.feature' }, env: {} });

    expect(defineBddConfig).toHaveBeenCalledWith(
      expect.objectContaining({ features: './specs/**/*.feature', steps: bddDefaults.steps })
    );
  });

  it('keeps screenshots beside the features, outside the generated folder', () => {
    const config = createPlaywrightBddConfig({ env: {} });

    expect(config.snapshotPathTemplate).toBe(bddSnapshotPathTemplate);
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
