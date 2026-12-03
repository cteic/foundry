import { createAnimations } from '@tamagui/animations-css';
import { TamaguiProvider } from '@tamagui/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createUiConfig } from '@cteic/ui-tamagui';

import { Demo } from './demo.js';

const config = createUiConfig({ animations: createAnimations({}) });

const root = document.getElementById('root');
if (root === null) {
  throw new Error('The page has no #root element');
}

createRoot(root).render(
  <StrictMode>
    <TamaguiProvider config={config} defaultTheme="light">
      <Demo />
    </TamaguiProvider>
  </StrictMode>
);
