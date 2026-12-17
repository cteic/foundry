import type { ESLint } from 'eslint';
import type { Config } from 'eslint/config';

import { testFiles } from './index.js';
import { noRawColour } from './no-raw-colour.js';
import { noRawPrimitive } from './no-raw-primitive.js';

export interface DesignSystemOptions {
  /** The files to check. Defaults to every .ts and .tsx file. */
  files?: string[];
  /** More files that may hold colour literals, on top of theme, token, colour and palette files. */
  colourFiles?: string[];
}

const defaultFiles = ['**/*.{ts,tsx,mts,cts}'];

const COLOUR_PATH_WORDS = ['theme', 'tokens', 'colors', 'colours', 'palette'];

/** Files that define colours, so they may write them out: any path with one of the words. */
export const colourFiles: string[] = COLOUR_PATH_WORDS.flatMap((word) => [
  `**/*${word}*`,
  `**/*${word}*/**`,
]);

const plugin: ESLint.Plugin = {
  rules: { 'no-raw-colour': noRawColour, 'no-raw-primitive': noRawPrimitive },
};

/**
 * Rules for a product on `@cteic/ui` and `@cteic/tokens`: no hand-written colours, and no
 * Tamagui primitive that `@cteic/ui` already wraps.
 */
export function designSystem(options: DesignSystemOptions = {}): Config[] {
  const files = options.files ?? defaultFiles;
  return [
    {
      files,
      plugins: { 'design-system': plugin },
      rules: {
        'design-system/no-raw-colour': 'error',
        'design-system/no-raw-primitive': 'error',
      },
    },
    {
      files: [...colourFiles, ...testFiles, ...(options.colourFiles ?? [])],
      plugins: { 'design-system': plugin },
      rules: { 'design-system/no-raw-colour': 'off' },
    },
  ];
}
