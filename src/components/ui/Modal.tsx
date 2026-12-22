import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  lightDismiss?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  lightDismiss = true,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="glide-dialog"
      {...({ closedby: lightDismiss ? "any" : "closerequest" } as Record<
        string,
        string
      >)}
      onPointerDown={(e) => {
        if (!lightDismiss) return;
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (!lightDismiss) return;
        if (pressedOutsideRef.current && isOutsideDialog(e)) {
          dialogRef.current?.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="flex items-start justify-between gap-4 border-b border-zinc-800/60 px-6 py-4">
        <div>
          <h1 id={titleId} className="text-base font-semibold text-zinc-100 tracking-tight">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-xs text-zinc-400">{description}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Close modal"
          onClick={() => dialogRef.current?.close()}
          className="rounded-xl p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800/50 hover:text-zinc-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto px-6 py-4">{children}</div>
      {footer && (
        <div className="flex items-center justify-end gap-2 border-t border-zinc-800/50 bg-zinc-900/30 px-6 py-3.5">
          {footer}
        </div>
      )}
    </dialog>
  );
}
