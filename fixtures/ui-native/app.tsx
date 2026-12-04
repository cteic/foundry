import { createAnimations } from '@tamagui/animations-react-native';
import { TamaguiProvider } from '@tamagui/core';
import { AccessibilityInfo, ScrollView } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Demo } from '@cteic/fixture-ui-demo/demo';
import { createUiConfig, PlatformProvider } from '@cteic/ui-tamagui';

const config = createUiConfig({
  animations: createAnimations({}),
  bodyFontFamily: 'System',
  monoFontFamily: 'Menlo',
});

function announce(message: string) {
  AccessibilityInfo.announceForAccessibility(message);
}

export function App() {
  return (
    <SafeAreaProvider>
      <TamaguiProvider config={config} defaultTheme="light">
        <PlatformProvider announce={announce}>
          <SafeAreaView style={{ flex: 1 }}>
            <ScrollView>
              <Demo />
            </ScrollView>
          </SafeAreaView>
        </PlatformProvider>
      </TamaguiProvider>
    </SafeAreaProvider>
  );
}
