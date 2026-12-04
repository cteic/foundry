import { describe, expect, it } from 'vitest';

import { idPart, nextTabIndex, panelId, tabEntries, tabId, tabStopValue } from './tabs.js';

describe('nextTabIndex', () => {
  it.each([
    { key: 'ArrowRight', current: 0, expected: 1 },
    { key: 'ArrowRight', current: 2, expected: 0 },
    { key: 'ArrowLeft', current: 0, expected: 2 },
    { key: 'Home', current: 2, expected: 0 },
    { key: 'End', current: 0, expected: 2 },
    { key: 'Enter', current: 0, expected: undefined },
  ])('moves $key from $current to $expected of three', ({ key, current, expected }) => {
    expect(nextTabIndex(key, current, 3)).toBe(expected);
  });

  it('ignores every key when there are no tabs', () => {
    expect(nextTabIndex('ArrowRight', -1, 0)).toBeUndefined();
  });
});

describe('idPart', () => {
  it('keeps letters, digits and underscores', () => {
    expect(idPart('billing_2')).toBe('billing_2');
  });

  it('gives values that differ only in a space or hyphen different ids', () => {
    expect(idPart('a b')).not.toBe(idPart('a-b'));
    expect(tabId('r1', 'a b')).not.toBe(tabId('r1', 'a-b'));
    expect(panelId('r1', 'a b')).not.toBe(panelId('r1', 'a-b'));
  });

  it('makes an id with no spaces from any value', () => {
    expect(idPart('a b/ü')).toMatch(/^[\w-]+$/);
  });
});

describe('tabStopValue', () => {
  const tabs = [
    { value: 'profile', disabled: false },
    { value: 'billing', disabled: true },
    { value: 'security', disabled: false },
  ];

  it('keeps the chosen tab when it is enabled', () => {
    expect(tabStopValue('security', tabs)).toBe('security');
  });

  it('falls back to the first enabled tab when the chosen tab is disabled', () => {
    expect(tabStopValue('billing', tabs)).toBe('profile');
  });

  it('falls back to the first enabled tab when nothing is chosen', () => {
    expect(tabStopValue(undefined, tabs)).toBe('profile');
  });

  it('keeps the chosen value before any tab has registered', () => {
    expect(tabStopValue('billing', [])).toBe('billing');
  });
});

describe('tabEntries', () => {
  it('adds each tab once, in order, and updates disabled in place', () => {
    const added = tabEntries(tabEntries([], { type: 'add', value: 'a' }), {
      type: 'add',
      value: 'b',
    });
    const again = tabEntries(added, { type: 'add', value: 'a' });
    const disabled = tabEntries(again, { type: 'disable', value: 'a', disabled: true });

    expect(disabled).toEqual([
      { value: 'a', disabled: true },
      { value: 'b', disabled: false },
    ]);
  });

  it('removes a tab', () => {
    expect(tabEntries([{ value: 'a', disabled: false }], { type: 'remove', value: 'a' })).toEqual(
      []
    );
  });
});
