import { joinDefined } from './join-defined.js';

interface FieldMessages {
  hint: string | undefined;
  error: string | undefined;
  describedByProp: string | undefined;
}

export function fieldDescription(inputId: string, { hint, error, describedByProp }: FieldMessages) {
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const hasHint = hint !== undefined && hint !== '';
  const hasError = error !== undefined && error !== '';
  const describedBy = joinDefined([hasHint && hintId, hasError && errorId, describedByProp]);
  return { hintId, errorId, hasHint, hasError, describedBy };
}
