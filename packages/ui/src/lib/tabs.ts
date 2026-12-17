/** An id-safe form of a tab value, so a value with spaces still makes valid id references. */
export function idPart(value: string): string {
  return Array.from(value, (char) =>
    /^\w$/.test(char) ? char : `-${(char.codePointAt(0) ?? 0).toString(16)}-`
  ).join('');
}

export function tabId(baseId: string, value: string): string {
  return `${baseId}-tab-${idPart(value)}`;
}

export function panelId(baseId: string, value: string): string {
  return `${baseId}-panel-${idPart(value)}`;
}

/**
 * Where a key moves focus in a row of `count` tabs, or undefined for a key the tab list ignores.
 * The arrows wrap around. Home and End jump to the first and last tab.
 */
export function nextTabIndex(key: string, current: number, count: number): number | undefined {
  if (count === 0) {
    return undefined;
  }
  const moves: Readonly<Record<string, number>> = {
    ArrowRight: (current + 1) % count,
    ArrowLeft: (current - 1 + count) % count,
    Home: 0,
    End: count - 1,
  };
  return moves[key];
}

export interface TabEntry {
  value: string;
  disabled: boolean;
}

export type TabEntryAction =
  | { type: 'add'; value: string }
  | { type: 'remove'; value: string }
  | { type: 'disable'; value: string; disabled: boolean };

export function tabEntries(
  entries: readonly TabEntry[],
  action: TabEntryAction
): readonly TabEntry[] {
  if (action.type === 'add') {
    return entries.some((entry) => entry.value === action.value)
      ? entries
      : [...entries, { value: action.value, disabled: false }];
  }
  if (action.type === 'remove') {
    return entries.filter((entry) => entry.value !== action.value);
  }
  return entries.map((entry) =>
    entry.value === action.value ? { ...entry, disabled: action.disabled } : entry
  );
}

export function tabStopValue(
  selected: string | undefined,
  entries: readonly TabEntry[]
): string | undefined {
  const enabled = entries.filter((entry) => !entry.disabled);
  if (enabled.some((entry) => entry.value === selected)) {
    return selected;
  }
  return enabled[0]?.value ?? selected;
}
