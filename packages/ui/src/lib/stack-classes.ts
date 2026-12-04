import { joinDefined } from './join-defined.js';

export type StackDirection = 'vertical' | 'horizontal';
export type StackGap = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type StackAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';

interface StackClassOptions {
  direction: StackDirection;
  gap: StackGap;
  align: StackAlign;
  shouldWrap: boolean;
  className: string | undefined;
}

export function stackClasses({ direction, gap, align, shouldWrap, className }: StackClassOptions) {
  return joinDefined([
    'cteic-stack',
    `cteic-stack--${direction}`,
    `cteic-stack--gap-${gap}`,
    `cteic-stack--align-${align}`,
    shouldWrap && 'cteic-stack--wrap',
    className,
  ]);
}
