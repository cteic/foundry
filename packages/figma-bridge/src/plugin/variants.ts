/** Every combination of a component's variant values, in a stable order. */
export function combinations(
  variants: Readonly<Record<string, readonly string[]>>
): Record<string, string>[] {
  return Object.entries(variants).reduce<Record<string, string>[]>(
    (combos, [property, values]) =>
      combos.flatMap((combo) => values.map((value) => ({ ...combo, [property]: value }))),
    [{}]
  );
}

/** Figma's name for one variant: `variant=primary, size=md`. */
export function variantName(combo: Readonly<Record<string, string>>): string {
  return Object.entries(combo)
    .map(([property, value]) => `${property}=${value}`)
    .join(', ');
}
