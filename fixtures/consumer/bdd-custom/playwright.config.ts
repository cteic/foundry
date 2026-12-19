import { createPlaywrightBddConfig } from '@cteic/playwright-config/bdd';

export default createPlaywrightBddConfig({
  paths: {
    features: './specs/**/*.feature',
    steps: './specs/steps/*.ts',
    outputDir: '.features-gen/nested',
  },
});
