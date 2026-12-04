import { useEffect, type ReactNode } from "react";
import type { ComplianceHit } from "../domain/compliance";

export function fieldClass(flagged: boolean): string {
  return `w-full rounded-lg border bg-white px-3 py-2 text-base text-navy outline-none focus:border-emerald ${
    flagged ? "border-alert" : "border-line"
  }`;
}

export function TextField({
  label,
  value,
  onChange,
  multiline = false,
  hits = [],
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  hits?: ComplianceHit[];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-navy">{label}</span>
      {multiline ? (
        <textarea className={fieldClass(hits.length > 0)} rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className={fieldClass(hits.length > 0)} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
      {hits.map((hit) => (
        <p key={hit.category} className="mt-1 rounded-md border border-alert/40 bg-paper px-2 py-1 text-sm leading-6 text-navy">
          {hit.suggestion}
        </p>
      ))}
    </label>
  );
}

export function Dialog({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-navy/45 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-paper shadow-xl sm:rounded-2xl ${
          wide ? "sm:max-w-6xl" : "sm:max-w-3xl"
        }`}
      >
        <header className="flex items-center justify-between gap-3 border-b border-line bg-paper px-4 py-3 sm:px-5">
          <h2 id="dialog-title" className="text-lg font-semibold text-navy">
            {title}
          </h2>
          <button type="button" className="rounded-lg px-3 py-1.5 text-sm text-emerald hover:bg-emerald/10" onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="overflow-auto px-4 py-4 sm:px-5">{children}</div>
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  tone = "emerald",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "emerald" | "navy" | "ghost" | "alert";
  type?: "button" | "submit";
}) {
  const toneClass = {
    emerald: "bg-emerald text-white hover:bg-emerald/90",
    navy: "bg-navy text-paper hover:bg-navy/90",
    ghost: "border border-line bg-white text-navy hover:border-emerald",
    alert: "border border-alert/40 bg-white text-alert hover:bg-alert/5",
  }[tone];
  return (
    <button type={type} onClick={onClick} className={`rounded-lg px-3 py-2 text-sm font-medium ${toneClass}`}>
      {children}
    </button>
  );
}
