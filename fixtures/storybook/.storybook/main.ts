import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  addons: [
    '@storybook/addon-a11y',
    '@storybook/addon-vitest',
    '@github-ui/storybook-addon-performance-panel',
  ],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
  viteFinal(viteConfig) {
    // Tamagui reads process.env at module load. A browser has no process, so plain Vite needs this.
    return { ...viteConfig, define: { ...viteConfig.define, 'process.env': {} } };
  },
};

export default config;
