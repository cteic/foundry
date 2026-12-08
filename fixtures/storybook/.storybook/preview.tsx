import type { Decorator, Preview, StoryContext } from '@storybook/react-vite';
import { createAnimations } from '@tamagui/animations-css';
import { TamaguiProvider, Theme, View } from '@tamagui/core';

import { createUiConfig, PlatformProvider } from '@cteic/ui-tamagui';

const tamaguiConfig = createUiConfig({ animations: createAnimations({}) });

type ThemeName = 'light' | 'dark';

function themeOf(value: unknown): ThemeName {
  return value === 'dark' ? 'dark' : 'light';
}

/** Wraps every story in the providers an app gives the library, in the theme the toolbar picks. */
function withTamagui(Story: Parameters<Decorator>[0], context: StoryContext) {
  const theme = themeOf(context.globals.theme);
  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <PlatformProvider>
        <Theme name={theme}>
          <View backgroundColor="bg" padding="lg" minHeight="100vh">
            <Story />
          </View>
        </Theme>
      </PlatformProvider>
    </TamaguiProvider>
  );
}

const preview: Preview = {
  decorators: [withTamagui],
  globalTypes: {
    theme: {
      description: 'Tamagui theme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    layout: 'fullscreen',
    // An accessibility violation fails the story's test, in the Vitest run and in the test widget.
    a11y: { test: 'error' },
  },
};

export default preview;
