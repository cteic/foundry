import { readFile, writeFile } from 'node:fs/promises';
import { createAnimations } from '@tamagui/animations-css';
import { describe, expect, it } from 'vitest';

import { BadgeFrame } from './badge.js';
import { ButtonFrame, ButtonLabel } from './button.js';
import { CardFrame, CardTitle } from './card.js';
import { createUiConfig } from './config.js';
import { FieldError, FieldHint, FieldLabel } from './field-frame.js';
import { FieldInput } from './field.js';

interface StyledPart {
  staticConfig: { defaultProps?: unknown; variants?: unknown };
}

/** Each component in the spec, and its styled parts. The first part carries the variant props. */
const COMPONENTS: Record<string, Record<string, StyledPart>> = {
  Button: { frame: ButtonFrame, label: ButtonLabel },
  Badge: { frame: BadgeFrame },
  Card: { frame: CardFrame, title: CardTitle },
  Field: { input: FieldInput, label: FieldLabel, hint: FieldHint, error: FieldError },
};

const COLOUR_PROPS = {
  backgroundColor: 'background',
  color: 'text',
  borderColor: 'border',
  outlineColor: 'outline',
} as const;

const LAYOUT_PROPS = {
  minHeight: 'size',
  paddingHorizontal: 'space',
  paddingVertical: 'space',
  borderRadius: 'radius',
} as const;

const SPEC_URL = new URL('../component-spec.json', import.meta.url);

const { tokens } = createUiConfig({ animations: createAnimations({}) });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordOf(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function stateSuffix(state: string): string {
  if (state === 'default') return '';
  if (state === 'focus-visible') return 'Focus';
  return state.charAt(0).toUpperCase() + state.slice(1);
}

/** The colour role for each colour prop, with a state suffix such as `backgroundHover`. */
function colourRolesOf(style: Record<string, unknown>): Record<string, string> {
  const roles: Record<string, string> = {};
  for (const [prop, name] of Object.entries(COLOUR_PROPS)) {
    const value = style[prop];
    if (typeof value === 'string') roles[name] = value;
    for (const [state, role] of Object.entries(recordOf(value))) {
      if (typeof role === 'string') roles[`${name}${stateSuffix(state)}`] = role;
    }
  }
  return roles;
}

function pixelsOf(group: string, token: string): number | undefined {
  const entry = recordOf(recordOf(tokens)[group])[token];
  const pixels = recordOf(entry).val;
  return typeof pixels === 'number' ? pixels : undefined;
}

/** Each layout prop as its token name and the token's value in pixels. */
function layoutOf(style: Record<string, unknown>) {
  const layout: Record<string, { token: string; px: number | undefined }> = {};
  for (const [prop, group] of Object.entries(LAYOUT_PROPS)) {
    const token = style[prop];
    if (typeof token === 'string') layout[prop] = { token, px: pixelsOf(group, token) };
  }
  return layout;
}

function allowedValues(values: Record<string, unknown>): (string | boolean)[] {
  const keys = Object.keys(values);
  return keys.length === 1 && keys[0] === 'true' ? [false, true] : keys;
}

function partSpec(part: StyledPart) {
  const variants: Record<string, Record<string, Record<string, string>>> = {};
  for (const [prop, values] of Object.entries(recordOf(part.staticConfig.variants))) {
    const byValue = Object.entries(recordOf(values))
      .map(([value, style]) => [value, colourRolesOf(recordOf(style))] as const)
      .filter(([, roles]) => Object.keys(roles).length > 0);
    if (byValue.length > 0) variants[prop] = Object.fromEntries(byValue);
  }
  const base = recordOf(part.staticConfig.defaultProps);
  return { layout: layoutOf(base), colors: colourRolesOf(base), variants };
}

function componentSpec(parts: Record<string, StyledPart>) {
  const [main] = Object.values(parts);
  const variants = recordOf(main?.staticConfig.variants);
  const props = Object.fromEntries(
    Object.entries(variants).map(([prop, values]) => [prop, allowedValues(recordOf(values))])
  );
  const sizes = Object.fromEntries(
    Object.entries(recordOf(variants.size)).map(([size, style]) => [
      size,
      layoutOf(recordOf(style)),
    ])
  );
  const partSpecs = Object.fromEntries(
    Object.entries(parts).map(([name, part]) => [name, partSpec(part)])
  );
  return { props, sizes, parts: partSpecs };
}

function buildSpec() {
  return {
    version: 1,
    components: Object.fromEntries(
      Object.entries(COMPONENTS).map(([name, parts]) => [name, componentSpec(parts)])
    ),
  };
}

describe('component-spec.json', () => {
  it('matches the variant definitions of the components', async () => {
    const built: unknown = JSON.parse(JSON.stringify(buildSpec()));
    if (process.env.UPDATE_COMPONENT_SPEC === '1') {
      await writeFile(SPEC_URL, `${JSON.stringify(built, null, 2)}\n`);
    }
    const committed: unknown = JSON.parse(await readFile(SPEC_URL, 'utf8'));

    // On a failure, rewrite the file: UPDATE_COMPONENT_SPEC=1 pnpm vitest run component-spec
    expect(committed).toEqual(built);
  });

  it('gives Button primary its fill, hover and label roles', () => {
    const { parts } = componentSpec(COMPONENTS.Button ?? {});

    expect(parts.frame?.variants.variant?.primary).toEqual({
      background: 'primary',
      backgroundHover: 'primaryHover',
    });
    expect(parts.label?.variants.variant?.primary).toEqual({ text: 'onPrimary' });
  });

  it('gives each Button size its minimum height and padding in pixels', () => {
    expect(componentSpec(COMPONENTS.Button ?? {}).sizes).toEqual({
      sm: { minHeight: { token: 'controlSm', px: 32 }, paddingHorizontal: { token: 'sm', px: 8 } },
      md: { minHeight: { token: 'controlMd', px: 44 }, paddingHorizontal: { token: 'md', px: 16 } },
    });
  });
});
