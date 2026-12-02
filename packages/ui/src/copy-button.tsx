'use client';

import { useRef, useState, type ComponentPropsWithRef } from 'react';

import { useAnnouncer } from './announcer.js';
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
  /**
   * Hidden text added after the label in the accessible name, to tell many buttons apart.
   * `label="Copy address" context="of output 1"` is named "Copy address of output 1".
   */
  context?: string | undefined;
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
  context,
  copiedMessage = 'Copied',
  failedMessage = 'Could not copy',
  resetAfterMs = DEFAULT_RESET_MS,
  copy = writeToClipboard,
  className,
  ...rest
}: CopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const announce = useAnnouncer();
  const messages: Record<CopyStatus, string> = {
    idle: '',
    copied: copiedMessage,
    failed: failedMessage,
  };

  async function handleCopy() {
    clearTimeout(resetTimer.current);
    const result = await copyValue(copy, value);
    setStatus(result);
    announce?.(messages[result]);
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
        <HiddenContext context={context} />
      </Button>
      <CopyStatusText message={messages[status]} isLive={announce === undefined} />
    </span>
  );
}

interface HiddenContextProps {
  context: string | undefined;
}

/** Context for screen readers only. The space sits outside the span, so it survives name trimming. */
function HiddenContext({ context }: HiddenContextProps) {
  if (context === undefined || context === '') return null;
  return (
    <>
      {' '}
      <span className="cteic-visually-hidden">{context}</span>
    </>
  );
}

interface CopyStatusTextProps {
  message: string;
  isLive: boolean;
}

/** The visible result. It is a live region only when no shared announcer speaks for it. */
function CopyStatusText({ message, isLive }: CopyStatusTextProps) {
  if (!isLive) return <span className="cteic-copy__status">{message}</span>;
  return (
    <span className="cteic-copy__status" role="status" aria-live="polite">
      {message}
    </span>
  );
}

async function copyValue(
  copy: (text: string) => Promise<void>,
  value: string
): Promise<'copied' | 'failed'> {
  try {
    await copy(value);
    return 'copied';
  } catch {
    return 'failed';
  }
}
