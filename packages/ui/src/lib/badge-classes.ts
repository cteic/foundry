import { joinDefined } from './join-defined.js';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export function badgeClasses(tone: BadgeTone, className?: string) {
  return joinDefined(['cteic-badge', `cteic-badge--${tone}`, className]);
}
