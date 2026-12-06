import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Accessible native <dialog> modal following modern-web-guidance:
 * - Uses native showModal() (top-layer, inert page, focus return, Esc dismissal)
 * - No redundant role="dialog" or aria-modal
 * - Progressive enhancement for closedby="any" with pointerdown/pointerup fallback
 * - Uses CSS overscroll-behavior: contain instead of locking body overflow
 */
export const NativeDialog: React.FC<NativeDialogProps> = ({
  open,
  onClose,
  titleId,
  title,
  subtitle,
  children,
  maxWidthClass = 'w-[min(94vw,40rem)]',
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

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
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('close', handleClose);

    // Fallback light-dismiss when native closedby="any" is unavailable
    let cleanupPointer: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer?.();
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      className="text-inherit"
    >
      {open && (
        <div
          className={`${maxWidthClass} max-h-[88dvh] flex flex-col rounded-3xl silk-card overflow-hidden shadow-2xl border border-[#D4AF37]/45`}
        >
          <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#D4AF37]/25 bg-gradient-to-r from-[#E59A24]/10 via-transparent to-[#C83E2B]/10">
            <div>
              <h1
                id={titleId}
                className="font-serif-display text-xl sm:text-2xl font-bold text-[#241C16] dark:text-[#F8F1E7]"
              >
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#625347] dark:text-[#C5B7A6] mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-2 rounded-full border border-[#D4AF37]/30 text-[#625347] dark:text-[#C5B7A6] hover:bg-[#E59A24]/15 hover:text-[#241C16] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
};
