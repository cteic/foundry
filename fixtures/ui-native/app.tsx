import { createAnimations } from '@tamagui/animations-react-native';
import { TamaguiProvider } from '@tamagui/core';
import { AccessibilityInfo, ActionSheetIOS, Linking, Platform, ScrollView } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Demo } from '@cteic/fixture-ui-demo/demo';
import { createUiConfig, PlatformProvider, type PickOptionRequest } from '@cteic/ui-tamagui';

const config = createUiConfig({ animations: createAnimations({}) });

function announce(message: string) {
  AccessibilityInfo.announceForAccessibility(message);
}

/** Hands the destination to the system, which opens a browser or the app that owns the link. */
function openLink(href: string) {
  void Linking.openURL(href);
}

/** The iOS action sheet, built into React Native. Android falls back to the field's own list. */
function pickWithActionSheet({ title, options }: PickOptionRequest): Promise<string | undefined> {
  return new Promise((resolve) => {
    const cancelButtonIndex = options.length;
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: [...options.map((option) => option.label), 'Cancel'], cancelButtonIndex },
      (index) => {
        resolve(index === cancelButtonIndex ? undefined : options[index]?.value);
      }
    );
  });
}

export function App() {
  return (
    <SafeAreaProvider>
      <TamaguiProvider config={config} defaultTheme="light">
        <PlatformProvider
          announce={announce}
          openLink={openLink}
          pickOption={Platform.OS === 'ios' ? pickWithActionSheet : undefined}
        >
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
