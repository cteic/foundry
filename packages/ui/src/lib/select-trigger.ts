export function triggerAccessibleName(fieldLabel: string, displayLabel: string): string {
  return `${fieldLabel}, ${displayLabel}`;
}

export function triggerExpanded(hasPicker: boolean, isOpen: boolean): boolean | undefined {
  return hasPicker ? undefined : isOpen;
}
