import { describe, expect, it } from 'vitest';

import { installFakeFigma } from './fake-figma.ts';

describe('the fake Figma enforces the rules real Figma does', () => {
  it('refuses text before its font loads', () => {
    const fake = installFakeFigma();
    const text = fake.createText();
    text.fontName = { family: 'Inter', style: 'Regular' };
    expect(() => {
      text.characters = 'Hi';
    }).toThrow('unloaded font');
  });

  it('refuses FILL sizing outside auto-layout', () => {
    const fake = installFakeFigma();
    const child = fake.createFrame();
    fake.createFrame().appendChild(child);
    expect(() => {
      child.layoutSizingHorizontal = 'FILL';
    }).toThrow('auto-layout');
  });

  it('refuses a variant without a property=value name', () => {
    const fake = installFakeFigma();
    const component = fake.createComponent();
    component.name = 'Primary';
    expect(() => fake.combineAsVariants([component], fake.currentPage)).toThrow('as a variant');
  });
});
