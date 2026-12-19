import { joinDefined } from './join-defined.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md';

export function buttonClasses(variant: ButtonVariant, size: ButtonSize, className?: string) {
  return joinDefined([
    'cteic-button',
    `cteic-button--${variant}`,
    `cteic-button--${size}`,
    className,
  ]);
}
