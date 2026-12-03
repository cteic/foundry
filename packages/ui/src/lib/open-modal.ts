interface FocusTarget {
  readonly current: { focus: () => void } | null;
}

/**
 * Opens a dialog element as a modal, moves focus into it, and returns the cleanup that closes it
 * and puts focus back where it was. Written as a React 19 ref callback: React passes the element
 * on mount and runs the returned cleanup on unmount.
 */
export function openModal(
  dialog: HTMLDialogElement | null,
  initialFocus: FocusTarget | undefined
): (() => void) | undefined {
  if (dialog === null) return undefined;
  const opener = dialog.ownerDocument.activeElement;
  showModal(dialog);
  initialFocus?.current?.focus();
  return () => {
    closeModal(dialog);
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  };
}

// A browser without the modal methods (jsdom, Safari before 15.4) falls back to the open
// attribute: the dialog shows and works, but the page behind it is not inert.
function showModal(dialog: HTMLDialogElement) {
  if (dialog.hasAttribute('open')) return;
  try {
    dialog.showModal();
  } catch {
    dialog.setAttribute('open', '');
  }
}

function closeModal(dialog: HTMLDialogElement) {
  if (!dialog.hasAttribute('open')) return;
  try {
    dialog.close();
  } catch {
    dialog.removeAttribute('open');
  }
}
