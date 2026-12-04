import { createPlaywrightConfig } from '@cteic/playwright-config';

export default createPlaywrightConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://localhost:4321' },
  webServer: {
    command: 'pnpm preview --port 4321',
    url: 'http://localhost:4321',
    reuseExistingServer: process.env.CI === undefined,
  },
});
