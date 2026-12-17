import { createAnimations } from '@tamagui/animations-css';
import { TamaguiProvider } from '@tamagui/core';
import type { ReactNode } from 'react';

import { createUiConfig } from './config.js';

const config = createUiConfig({ animations: createAnimations({}) });

export interface TestProviderProps {
  children: ReactNode;
}

export function TestProvider({ children }: TestProviderProps) {
  return (
    <TamaguiProvider config={config} defaultTheme="light">
      {children}
    </TamaguiProvider>
  );
}
