'use client';

import {
  useCallback,
  useId,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type RefObject,
} from 'react';

import { joinDefined } from './lib/join-defined.js';
import { openModal } from './lib/open-modal.js';

export type DialogPresentation = 'dialog' | 'sheet';

export interface DialogProps extends Omit<
  ComponentPropsWithoutRef<'dialog'>,
  'open' | 'title' | 'children' | 'onClose' | 'onCancel' | 'onClick' | 'onPointerDown'
> {
  /** Mounts the dialog and opens it as a modal. `false` closes it and returns focus. */
  isOpen: boolean;
  /** The heading, and the dialog's accessible name. */
  title: string;
  /** Runs when the user asks to close: Escape, a backdrop click, or a `method="dialog"` form. */
  onClose: () => void;
  /** A sentence under the title, read as the dialog's description. */
  description?: string | undefined;
  children?: ReactNode;
  /** The buttons at the foot of the dialog. Put the safe choice first in the source. */
  actions?: ReactNode;
  /** The element to focus on open. Point it at the safe choice in a destructive confirmation. */
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  /** `false` keeps the dialog open on a backdrop click, for a form that holds unsaved input. */
  shouldCloseOnBackdropClick?: boolean | undefined;
  /** `'sheet'` slides up from the bottom edge on screens narrower than 40rem. */
  presentation?: DialogPresentation | undefined;
}

/**
 * A modal dialog on the native `<dialog>` element, opened with `showModal()`. The browser makes the
 * page behind it inert, keeps focus inside it and turns Escape into a close request.
 */
export function Dialog({ isOpen, ...props }: DialogProps) {
  if (!isOpen) return null;
  return <OpenDialog {...props} />;
}

type OpenDialogProps = Omit<DialogProps, 'isOpen'>;

type DismissHandlers = Pick<
  ComponentPropsWithoutRef<'dialog'>,
  'onCancel' | 'onClose' | 'onPointerDown' | 'onClick'
>;

/** Turns Escape, a native close and a backdrop click into one `onClose` call. */
function useDismissHandlers(
  onClose: () => void,
  shouldCloseOnBackdropClick: boolean
): DismissHandlers {
  const isPressOnBackdrop = useRef(false);
  return {
    onCancel: (event) => {
      event.preventDefault();
      onClose();
    },
    onClose: (event) => {
      // A close the cleanup started can arrive after a remount has opened the dialog again.
      if (!event.currentTarget.open) onClose();
    },
    onPointerDown: (event) => {
      isPressOnBackdrop.current = event.target === event.currentTarget;
    },
    onClick: (event) => {
      const isBackdropClick = isPressOnBackdrop.current && event.target === event.currentTarget;
      if (shouldCloseOnBackdropClick && isBackdropClick) onClose();
    },
  };
}

function OpenDialog({
  title,
  onClose,
  description,
  children,
  actions,
  initialFocusRef,
  shouldCloseOnBackdropClick = true,
  presentation = 'dialog',
  className,
  ...rest
}: OpenDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dismissHandlers = useDismissHandlers(onClose, shouldCloseOnBackdropClick);
  // This package ships without React Compiler. A new ref callback on each render would make React
  // close and reopen the dialog, so the callback keeps one identity.
  const dialogRef = useCallback(
    (dialog: HTMLDialogElement | null) => openModal(dialog, initialFocusRef),
    [initialFocusRef]
  );
  const hasDescription = description !== undefined && description !== '';

  return (
    <dialog
      ref={dialogRef}
      className={joinDefined(['cteic-dialog', `cteic-dialog--${presentation}`, className])}
      aria-labelledby={titleId}
      aria-describedby={hasDescription ? descriptionId : undefined}
      {...dismissHandlers}
      {...rest}
    >
      <DialogPanel
        title={title}
        titleId={titleId}
        description={hasDescription ? description : undefined}
        descriptionId={descriptionId}
        actions={actions}
      >
        {children}
      </DialogPanel>
    </dialog>
  );
}

interface DialogPanelProps {
  title: string;
  titleId: string;
  description: string | undefined;
  descriptionId: string;
  actions: ReactNode;
  children: ReactNode;
}

function DialogPanel({
  title,
  titleId,
  description,
  descriptionId,
  actions,
  children,
}: DialogPanelProps) {
  return (
    <div className="cteic-dialog__panel">
      <h2 id={titleId} className="cteic-dialog__title">
        {title}
      </h2>
      {description !== undefined && (
        <p id={descriptionId} className="cteic-dialog__description">
          {description}
        </p>
      )}
      {children !== undefined && <div className="cteic-dialog__body">{children}</div>}
      {actions !== undefined && <div className="cteic-dialog__actions">{actions}</div>}
    </div>
  );
}
