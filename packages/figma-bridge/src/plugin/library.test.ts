import { beforeEach, describe, expect, it } from 'vitest';

import { buildBundle } from '../bundle.ts';
import { applyVariables } from './apply-variables.ts';
import { loadFonts } from './draw.ts';
import { buildLibrary } from './library.ts';
import { brokenReferences, installFakeFigma, type FakeFigma } from './testing/fake-figma.ts';
import { planVariables } from './variable-plan.ts';

const bundle = buildBundle();
let fake: FakeFigma;

beforeEach(() => {
  fake = installFakeFigma();
});

async function build(themeId = 'foundry/indigo-light') {
  const variables = await applyVariables(planVariables(bundle, themeId));
  return buildLibrary({ variables, fonts: await loadFonts() }, bundle);
}

function page(name: string) {
  return fake.root.children.find((node) => node.name === name);
}

function componentSet(name: string) {
  return page('Components')
    ?.descendants()
    .find((node) => node.name === name && ['COMPONENT_SET', 'COMPONENT'].includes(node.type));
}

describe('applyVariables', () => {
  it('creates the palette, the roles and the sizes once', async () => {
    await applyVariables(planVariables(bundle, 'krang/light'));
    const count = fake.variables.length;
    expect(count).toBe(bundle.themes.length * 27 + 27 + 11);
    await applyVariables(planVariables(bundle, 'krang/dark'));
    expect(fake.variables).toHaveLength(count);
  });

  it('re-points the roles when the theme changes', async () => {
    await applyVariables(planVariables(bundle, 'krang/light'));
    await applyVariables(planVariables(bundle, 'stackr/terminal'));
    const primary = fake.variables.find((variable) => variable.name === 'color/primary');
    const target = fake.variables.find((variable) => variable.name === 'stackr/terminal/primary');
    expect(primary?.values.get('mode:1')).toEqual({ type: 'VARIABLE_ALIAS', id: target?.id });
    expect(primary?.codeSyntax.WEB).toBe('var(--cteic-color-primary)');
  });

  it('hides raw palette colours from the pickers', async () => {
    await applyVariables(planVariables(bundle, 'krang/light'));
    const raw = fake.variables.find((variable) => variable.name === 'krang/light/primary');
    expect(raw?.scopes).toEqual([]);
    expect(
      fake.collections.find((item) => item.name === 'Foundry palette')?.hiddenFromPublishing
    ).toBe(true);
  });
});

describe('buildLibrary', () => {
  it('draws every component into its own page', async () => {
    const report = await build();
    expect(report).toEqual({
      built: ['Button', 'Badge', 'MonoValue', 'Field', 'Card'],
      skipped: [],
      missingDrawer: [],
    });
    expect(componentSet('Button')?.children.map((child) => child.name)).toContain(
      'variant=ghost, size=sm'
    );
    expect(componentSet('Button')?.children).toHaveLength(8);
    expect(componentSet('Badge')?.children).toHaveLength(5);
    expect(componentSet('MonoValue')?.type).toBe('COMPONENT');
    expect(page('Foundations')?.children.map((node) => node.getPluginData('foundry'))).toEqual([
      'foundations',
    ]);
  });

  it('wires every text property to a property the component has', async () => {
    await build();
    for (const name of ['Button', 'Badge', 'MonoValue', 'Field', 'Card']) {
      const owner = componentSet(name);
      expect(owner, name).toBeDefined();
      if (owner !== undefined) {
        expect(brokenReferences(owner), name).toEqual([]);
        expect(Object.keys(owner.properties).length, name).toBeGreaterThan(0);
      }
    }
  });

  it('binds sizes and colours to tokens, not raw values', async () => {
    await build();
    const primary = componentSet('Button')?.children.find(
      (child) => child.name === 'variant=primary, size=md'
    );
    expect(primary?.bound).toMatchObject({
      paddingLeft: 'space/md',
      paddingTop: 'space/sm',
      topLeftRadius: 'radius/sm',
    });
    const colour = fake.variables.find((variable) => variable.name === 'color/primary');
    expect(primary?.fills).toEqual([
      {
        type: 'SOLID',
        color: { r: 0, g: 0, b: 0 },
        boundVariables: { color: { type: 'VARIABLE_ALIAS', id: colour?.id } },
      },
    ]);
  });

  it('keeps existing components on a second run, so instances stay linked', async () => {
    await build();
    const report = await build('tonnta/eiri');
    expect(report.built).toEqual([]);
    expect(report.skipped).toEqual(['Button', 'Badge', 'MonoValue', 'Field', 'Card']);
  });

  it('falls back to the current page when the plan refuses a new page', async () => {
    fake.maxPages = 1;
    const report = await build();
    expect(report.built).toHaveLength(5);
    expect(fake.root.children).toHaveLength(1);
  });
});
