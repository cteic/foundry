import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

import { designSystem } from './design-system.js';
import { hasRawColour } from './no-raw-colour.js';
import { uiReplacements } from './no-raw-primitive.js';

function createEslint(): ESLint {
  return new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser } },
      { linterOptions: { reportUnusedDisableDirectives: 'error' } },
      ...designSystem({ colourFiles: ['src/brand/**'] }),
    ],
  });
}

async function ruleIdsFor(code: string, filePath = 'src/screens/home.tsx'): Promise<unknown[]> {
  const [result] = await createEslint().lintText(code, { filePath });
  if (result === undefined) {
    throw new Error(`No lint result for ${filePath}`);
  }
  return result.messages.map((message) => message.ruleId);
}

const RAW_COLOUR = 'design-system/no-raw-colour';
const RAW_PRIMITIVE = 'design-system/no-raw-primitive';

describe('design-system/no-raw-colour', () => {
  it.each([
    ["const ink = '#fff';"],
    ["const ink = '#1a2b3c';"],
    ["const ink = '#1a2b3c80';"],
    ["const ink = '#000';"],
    ["const border = '1px solid #ccc';"],
    ["const shade = 'rgb(0, 0, 0)';"],
    ["const shade = 'rgba(0, 0, 0, 0.4)';"],
    ["const shade = 'hsl(220 30% 20%)';"],
    ['const shade = `rgba(0, 0, 0, ${0.4})`;'],
    ['const view = <div style={{ color: "#e11d48" }} />;'],
  ])('reports %s', async (code) => {
    expect(await ruleIdsFor(code)).toEqual([RAW_COLOUR]);
  });

  it.each([
    ["const label = 'Closes #123';"],
    ["const anchor = '#main';"],
    ["const colour = '$primary';"],
    ["const text = 'Wait 3 days';"],
  ])('passes %s', async (code) => {
    expect(await ruleIdsFor(code)).toEqual([]);
  });

  it.each([
    'src/theme.ts',
    'src/theme/dark.ts',
    'src/design-tokens.ts',
    'src/colors.ts',
    'src/lib/palette/brand.ts',
    'src/screens/home.test.tsx',
    'src/brand/logo.tsx',
  ])('allows colour literals in %s', async (filePath) => {
    expect(await ruleIdsFor("const ink = '#fff';", filePath)).toEqual([]);
  });

  it('allows one literal with a disable comment that gives a reason', async () => {
    const code = [
      '// eslint-disable-next-line design-system/no-raw-colour -- brand mark colour from the press kit',
      "const mark = '#ff5a1f';",
    ].join('\n');

    expect(await ruleIdsFor(code)).toEqual([]);
  });

  it('tells colour literals from other strings', () => {
    expect(hasRawColour(' #ABC ')).toBe(true);
    expect(hasRawColour('#12345')).toBe(false);
    expect(hasRawColour('see #42 and #43')).toBe(false);
  });
});

describe('design-system/no-raw-primitive', () => {
  it.each([
    ["import { Button } from 'tamagui';"],
    ["import { Input as TextInput } from 'tamagui';"],
    ["import { Checkbox } from '@tamagui/checkbox';"],
    ["import { Tabs } from '@tamagui/tabs';"],
    ["export { Switch } from 'tamagui';"],
  ])('reports %s', async (code) => {
    expect(await ruleIdsFor(code)).toEqual([RAW_PRIMITIVE]);
  });

  it('names the @cteic/ui export to use', async () => {
    const [result] = await createEslint().lintText("import { Input } from 'tamagui';", {
      filePath: 'src/form.ts',
    });

    expect(result?.messages[0]?.message).toContain('Import Field from @cteic/ui');
  });

  it.each([
    ["import { Button } from '@cteic/ui';"],
    ["import { View, styled } from '@tamagui/core';"],
    ["import { YStack } from 'tamagui';"],
    ["import { Button } from './button';"],
  ])('passes %s', async (code) => {
    expect(await ruleIdsFor(code)).toEqual([]);
  });

  it('points only at components @cteic/ui exports', async () => {
    const ui: Record<string, unknown> = await import('@cteic/ui');
    const missing = Object.values(uiReplacements).filter((name) => ui[name] === undefined);

    expect(missing).toEqual([]);
  });
});
