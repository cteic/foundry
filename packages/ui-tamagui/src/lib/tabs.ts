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
