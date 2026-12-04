import type { ReactNode } from 'react';

type TextContent = string | number | readonly (string | number)[];

function isTextValue(value: unknown): value is string | number {
  return typeof value === 'string' || typeof value === 'number';
}

/** True for a string, a number, or a list of them: children that native must wrap in Text. */
export function isTextContent(children: ReactNode): children is TextContent {
  return isTextValue(children) || (Array.isArray(children) && children.every(isTextValue));
}
