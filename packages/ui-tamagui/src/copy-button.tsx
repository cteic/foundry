import { styled, Text, View } from '@tamagui/core';
import { useEffect, useRef, useState } from 'react';

import { Button, type ButtonProps } from './button.js';
import { useAnnouncer, useCopyText, type CopyText } from './platform.js';

const CopyFrame = styled(View, {
  name: 'CopyButton',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 'sm',
});

const CopyStatusLabel = styled(Text, {
  name: 'CopyStatus',
  fontFamily: 'body',
  fontSize: 'sm',
  color: 'textMuted',
});

export type CopyStatus = 'idle' | 'copied' | 'failed';

const DEFAULT_RESET_MS = 2000;

export interface CopyButtonProps extends Omit<ButtonProps, 'children' | 'onPress'> {
  /** The text written to the clipboard. */
  value: string;
  /** The button's visible text. It never changes, so focus is not lost. */
  label?: string | undefined;
  /**
   * Text added after the label in the accessible name, to tell many buttons apart.
   * `label="Copy address" context="of output 1"` is named "Copy address of output 1".
   */
  context?: string | undefined;
  copiedMessage?: string | undefined;
  failedMessage?: string | undefined;
  /** How long the status message stays before it clears. */
  resetAfterMs?: number | undefined;
  /** Replaces the clipboard writer from `PlatformProvider`, for one button or a test. */
  copy?: CopyText | undefined;
}

interface CopyResult {
  status: CopyStatus;
  /** Counts copies, so the same result twice still re-renders and is announced twice. */
  count: number;
}

async function copyValue(copy: CopyText, value: string): Promise<'copied' | 'failed'> {
  try {
    await copy(value);
    return 'copied';
  } catch {
    return 'failed';
  }
}

function accessibleName(label: string, context: string | undefined): string {
  return context === undefined || context === '' ? label : `${label} ${context}`;
}

interface CopyStatusState {
  result: CopyResult;
  /** Shows a result until the reset delay ends. Returns false once the button has unmounted. */
  show: (status: 'copied' | 'failed') => boolean;
  cancelReset: () => void;
}

/** The latest copy result and its reset timer, which stops when the button unmounts. */
function useCopyStatus(resetAfterMs: number): CopyStatusState {
  const [result, setResult] = useState<CopyResult>({ status: 'idle', count: 0 });
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      clearTimeout(resetTimer.current);
    };
  }, []);

  function cancelReset() {
    clearTimeout(resetTimer.current);
  }

  function show(status: 'copied' | 'failed'): boolean {
    if (!isMounted.current) {
      return false;
    }
    setResult((previous) => ({ status, count: previous.count + 1 }));
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => {
      setResult((previous) => ({ ...previous, status: 'idle' }));
    }, resetAfterMs);
    return true;
  }

  return { result, show, cancelReset };
}

export function CopyButton({
  value,
  label = 'Copy',
  context,
  copiedMessage = 'Copied',
  failedMessage = 'Could not copy',
  resetAfterMs = DEFAULT_RESET_MS,
  copy,
  ...rest
}: CopyButtonProps) {
  const { result, show, cancelReset } = useCopyStatus(resetAfterMs);
  const announce = useAnnouncer();
  const platformCopy = useCopyText();
  const messages: Record<CopyStatus, string> = {
    idle: '',
    copied: copiedMessage,
    failed: failedMessage,
  };

  async function handleCopy() {
    cancelReset();
    const status = await copyValue(copy ?? platformCopy, value);
    if (show(status)) {
      announce?.(messages[status]);
    }
  }

  return (
    <CopyFrame>
      <Button
        variant="secondary"
        size="sm"
        aria-label={accessibleName(label, context)}
        onPress={() => {
          void handleCopy();
        }}
        {...rest}
      >
        {label}
      </Button>
      <CopyStatusText
        message={messages[result.status]}
        count={result.count}
        isLive={announce === undefined}
      />
    </CopyFrame>
  );
}

interface CopyStatusTextProps {
  message: string;
  count: number;
  isLive: boolean;
}

/** The visible result. It is a live region only when no shared announcer speaks for it. */
function CopyStatusText({ message, count, isLive }: CopyStatusTextProps) {
  if (!isLive) {
    return <CopyStatusLabel>{message}</CopyStatusLabel>;
  }
  return (
    <CopyStatusLabel role="status" aria-live="polite" aria-atomic>
      <Text key={count}>{message}</Text>
    </CopyStatusLabel>
  );
}
