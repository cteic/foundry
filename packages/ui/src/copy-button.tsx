'use client';

import { useRef, useState, type ComponentPropsWithRef } from 'react';

import { Button } from './button.js';
import { joinDefined } from './lib/join-defined.js';
import { writeToClipboard } from './lib/write-to-clipboard.js';

export type CopyStatus = 'idle' | 'copied' | 'failed';

const DEFAULT_RESET_MS = 2000;

export interface CopyButtonProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'onClick' | 'value'
> {
  /** The text written to the clipboard. */
  value: string;
  /** The button's visible text and accessible name. It never changes, so focus is not lost. */
  label?: string | undefined;
  copiedMessage?: string | undefined;
  failedMessage?: string | undefined;
  /** How long the status message stays before it clears. */
  resetAfterMs?: number | undefined;
  /** Replaces the Clipboard API call, for a native bridge or a test. */
  copy?: ((text: string) => Promise<void>) | undefined;
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedMessage = 'Copied',
  failedMessage = 'Could not copy',
  resetAfterMs = DEFAULT_RESET_MS,
  copy = writeToClipboard,
  className,
  ...rest
}: CopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const messages: Record<CopyStatus, string> = {
    idle: '',
    copied: copiedMessage,
    failed: failedMessage,
  };

  async function handleCopy() {
    try {
      await copy(value);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => {
      setStatus('idle');
    }, resetAfterMs);
  }

  return (
    <span className={joinDefined(['cteic-copy', className])} data-status={status}>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          void handleCopy();
        }}
        {...rest}
      >
        {label}
      </Button>
      <span className="cteic-copy__status" role="status" aria-live="polite">
        {messages[status]}
      </span>
    </span>
  );
}
