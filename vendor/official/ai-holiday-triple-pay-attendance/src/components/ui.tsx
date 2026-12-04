import { useEffect, useRef, type ReactNode } from "react";

export function Dialog({
  title,
  titleId,
  onClose,
  children,
  wide = false,
  closeOnBackdrop = true,
}: {
  title: string;
  titleId: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  closeOnBackdrop?: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/45 px-3 py-4 sm:py-8"
      onMouseDown={() => {
        if (closeOnBackdrop) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full rounded-3xl bg-paper shadow-2xl ring-1 ring-white/40 ${wide ? "max-w-6xl" : "max-w-3xl"}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-navy/10 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-navy">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            className="rounded-full bg-white px-3 py-1.5 text-sm text-navy ring-1 ring-navy/10"
            onClick={onClose}
          >
            关闭
          </button>
        </header>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function SegmentButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm ${active ? "bg-navy text-white" : "bg-paper text-navy hover:bg-white"}`}
    >
      {children}
    </button>
  );
}
