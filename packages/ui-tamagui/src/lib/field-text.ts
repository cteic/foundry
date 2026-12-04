export function isPresent(text: string | undefined): text is string {
  return text !== undefined && text !== '';
}

export function joinIds(ids: readonly (string | false | undefined)[]): string | undefined {
  const present = ids.filter((id) => typeof id === 'string' && id !== '');
  return present.length > 0 ? present.join(' ') : undefined;
}

export function fieldMessageIds(controlId: string): { hintId: string; errorId: string } {
  return { hintId: `${controlId}-hint`, errorId: `${controlId}-error` };
}

export function requiredSuffix(requiredText: string): string {
  return ` (${requiredText})`;
}

/** The input's accessible name. React Native has no required state, so the name carries it. */
export function accessibleLabel(label: string, required: boolean, requiredText: string): string {
  return required ? `${label}${requiredSuffix(requiredText)}` : label;
}

interface DescribedByParts {
  hintId: string;
  errorId: string;
  hint: string | undefined;
  error: string | undefined;
  describedBy: string | undefined;
}

export function fieldDescribedBy({
  hintId,
  errorId,
  hint,
  error,
  describedBy,
}: DescribedByParts): string | undefined {
  return joinIds([isPresent(hint) && hintId, isPresent(error) && errorId, describedBy]);
}
