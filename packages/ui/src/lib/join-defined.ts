export type MaybeToken = string | false | null | undefined;

/**
 * Joins the non-empty strings with single spaces. Returns `undefined` when none are left,
 * so React leaves the attribute off instead of rendering an empty `class` or `aria-describedby`.
 */
export function joinDefined(tokens: readonly MaybeToken[]): string | undefined {
  const kept = tokens.filter((token): token is string => typeof token === 'string' && token !== '');
  return kept.length === 0 ? undefined : kept.join(' ');
}
