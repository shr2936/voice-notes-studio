import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n';

interface Props {
  message: string;
  onConfirm(): void;
  onCancel(): void;
}

/** Native modal dialog: focus trapping, Escape and inertness come from the platform. */
export function ConfirmDialog({ message, onConfirm, onCancel }: Props) {
  const t = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    // The safe choice gets initial focus.
    keep.current!.focus();
    return () => {
      el.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-message"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <p id="confirm-message">{message}</p>
      <div className="actions">
        <button type="button" ref={keep} onClick={onCancel}>
          {t.m.keep}
        </button>
        <button type="button" className="danger" onClick={onConfirm}>
          {t.m.delete}
        </button>
      </div>
    </dialog>
  );
}
