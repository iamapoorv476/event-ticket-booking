import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

/**
 * Native <dialog> opened with showModal(): the browser provides focus
 * trapping, Escape to close, and an inert background.
 * Content is rendered only while open, so forms start fresh each time.
 */
export function Dialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/60"
    >
      {open && (
        <div className="p-6 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <h2 id={titleId} className="font-display text-3xl font-bold leading-tight">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-full px-3 py-1 text-2xl leading-none text-ink-soft hover:bg-ink/10"
            >
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}