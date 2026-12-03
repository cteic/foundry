import { createAnimations } from '@tamagui/animations-react-native';
import { TamaguiProvider } from '@tamagui/core';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Demo } from '@cteic/fixture-ui-demo/demo';
import { createUiConfig } from '@cteic/ui-tamagui';

const config = createUiConfig({ animations: createAnimations({}), bodyFontFamily: 'System' });

export function App() {
  return (
    <SafeAreaProvider>
      <TamaguiProvider config={config} defaultTheme="light">
        <SafeAreaView style={{ flex: 1 }}>
          <Demo />
        </SafeAreaView>
      </TamaguiProvider>
    </SafeAreaProvider>
  );
}
