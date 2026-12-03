import type { ComponentPropsWithRef, ReactNode } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface DisclosureProps extends Omit<
  ComponentPropsWithRef<'details'>,
  'open' | 'onToggle' | 'children'
> {
  /** The always-visible text that opens and closes the panel. */
  summary: ReactNode;
  children?: ReactNode;
  /** Uncontrolled: whether the panel starts open. The browser keeps the state after that. */
  isInitiallyOpen?: boolean | undefined;
  /** Controlled: whether the panel is open. Pair it with `onOpenChange`. */
  isOpen?: boolean | undefined;
  /** Runs with the new state whenever the panel opens or closes, by the user or by a prop. */
  onOpenChange?: ((isOpen: boolean) => void) | undefined;
}

/**
 * Shows and hides a panel, built on the native `<details>` and `<summary>` elements. The browser
 * supplies the keyboard support, the expanded state for screen readers and find-in-page.
 */
export function Disclosure({
  summary,
  isInitiallyOpen = false,
  isOpen,
  onOpenChange,
  className,
  children,
  ...rest
}: DisclosureProps) {
  return (
    <details
      className={joinDefined(['cteic-disclosure', className])}
      open={isOpen ?? isInitiallyOpen}
      onToggle={(event) => {
        onOpenChange?.(event.currentTarget.open);
      }}
      {...rest}
    >
      <summary className="cteic-disclosure__summary">{summary}</summary>
      <div className="cteic-disclosure__panel">{children}</div>
    </details>
  );
}
