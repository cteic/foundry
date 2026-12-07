import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const configDir = fileURLToPath(new URL('.storybook', import.meta.url));

// Runs every story as a test in a real browser: it renders, runs its play function and checks
// accessibility. Playwright drives the Chrome installed on the machine, so no browser download.
export default defineConfig({
  plugins: [storybookTest({ configDir })],
  define: { 'process.env': {} },
  test: {
    name: 'storybook',
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ launchOptions: { channel: 'chrome' } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});
