import { useEffect, useRef, type ReactNode } from "react";

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[90vh] flex-col overflow-hidden rounded-2xl border-2 border-ink bg-paper p-4 sm:p-6 ${wide ? "w-[min(1080px,calc(100vw-1.5rem))]" : "w-[min(760px,calc(100vw-1.5rem))]"}`}
      >
        <div className="mb-3 flex shrink-0 items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button type="button" className="rounded-lg border border-ink px-2 py-1 text-sm text-ink" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="mt-3 shrink-0 border-t border-ink pt-3">{footer}</div> : null}
      </div>
    </dialog>
  );
}
