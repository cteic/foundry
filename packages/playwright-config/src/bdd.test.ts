import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const defineBddConfig = vi.fn((config: { outputDir: string }) =>
  resolve('/project', config.outputDir)
);

vi.mock('playwright-bdd', () => ({ defineBddConfig }));

const { bddDefaults, createPlaywrightBddConfig } = await import('./bdd.js');

// Expands a template the way Playwright does: tokens first, then the result is
// resolved against the config file's folder. Generation itself is checked end
// to end by the consumer fixture, which runs bddgen and lists the suite.
function screenshotPath(template: string | undefined, testDir: string): string {
  if (template === undefined) throw new Error('No snapshotPathTemplate');
  const filled = template
    .replace('{testDir}', testDir)
    .replace('{testFilePath}', 'features/home.feature.spec.js')
    .replace('{arg}', 'home')
    .replace('{-projectName}', '-chromium')
    .replace('{-platform}', '-linux')
    .replace('{ext}', '.png');
  return resolve('/project', filled);
}

const EXPECTED_SCREENSHOT =
  '/project/e2e/__screenshots__/features/home.feature.spec.js/home-chromium-linux.png';

describe('createPlaywrightBddConfig', () => {
  beforeEach(() => {
    defineBddConfig.mockClear();
  });

  it('passes the default feature and step folders to playwright-bdd', () => {
    const config = createPlaywrightBddConfig({ env: {} });

    expect(defineBddConfig).toHaveBeenCalledWith({
      ...bddDefaults,
      missingSteps: 'fail-on-gen',
    });
    expect(config.testDir).toBe('/project/.features-gen');
  });

  it('passes other feature folders to playwright-bdd', () => {
    createPlaywrightBddConfig({ paths: { features: './specs/**/*.feature' }, env: {} });

    expect(defineBddConfig).toHaveBeenCalledWith(
      expect.objectContaining({ features: './specs/**/*.feature', steps: bddDefaults.steps })
    );
  });

  it('keeps screenshots in e2e/__screenshots__ with the default output folder', () => {
    const config = createPlaywrightBddConfig({ env: {} });

    expect(screenshotPath(config.snapshotPathTemplate, String(config.testDir))).toBe(
      EXPECTED_SCREENSHOT
    );
  });

  it('keeps screenshots in e2e/__screenshots__ when the output folder is nested', () => {
    const config = createPlaywrightBddConfig({
      paths: { outputDir: './generated/bdd' },
      env: {},
    });

    expect(screenshotPath(config.snapshotPathTemplate, String(config.testDir))).toBe(
      EXPECTED_SCREENSHOT
    );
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
