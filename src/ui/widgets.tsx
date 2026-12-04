import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export function Banner({ tone, children }: { tone: "info" | "ok" | "bad"; children: ReactNode }) {
  const toneClass = tone === "bad"
    ? "border-[#D94343]/30 bg-[#D94343]/10 text-[#8d2430]"
    : tone === "ok"
      ? "border-[#1F8A5B]/30 bg-[#1F8A5B]/10 text-[#146443]"
      : "border-[#1E3A5F]/15 bg-white text-[#1E3A5F]";
  return <div className={`rounded-xl border px-4 py-3 text-sm leading-6 ${toneClass}`}>{children}</div>;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "amber" }) {
  const variantClass = variant === "danger"
    ? "bg-[#D94343] text-white"
    : variant === "amber"
      ? "bg-[#D9822B] text-white"
      : variant === "ghost"
        ? "border border-[#1E3A5F]/20 bg-white text-[#1E3A5F]"
        : "bg-[#1E3A5F] text-[#F8F6F1]";
  return (
    <button
      {...props}
      className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${variantClass} ${className}`}
    />
  );
}

export function Field({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm text-[#1E3A5F]">
      {label}
      <input {...props} className={`mt-1 w-full rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm outline-none focus:border-[#1E3A5F] ${props.className ?? ""}`} />
    </label>
  );
}

export function DateField({
  label,
  name,
  defaultValue = "",
}: {
  label: string;
  name: string;
  defaultValue?: string;
}) {
  return (
    <Field
      label={`${label}（年-月-日）`}
      name={name}
      type="text"
      inputMode="numeric"
      placeholder="年-月-日"
      autoComplete="off"
      defaultValue={defaultValue}
    />
  );
}

export function readDate(data: FormData, name: string, label: string, optional = false): string {
  const value = String(data.get(name) ?? "").trim();
  if (!value) {
    if (optional) return "";
    throw new Error(`请填写${label}，格式为年-月-日，例如 2026-12-20。`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label}请按年-月-日填写，例如 2026-12-20。`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new Error(`${label}不是有效日期，请按年-月-日填写。`);
  }
  return value;
}

export function SelectField({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block text-sm text-[#1E3A5F]">
      {label}
      <select {...props} className="mt-1 w-full rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm outline-none focus:border-[#1E3A5F]">
        {children}
      </select>
    </label>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1E3A5F]/45 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full overflow-auto rounded-t-2xl bg-[#F8F6F1] p-4 shadow-card sm:max-w-3xl sm:rounded-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#1E3A5F]">{title}</h2>
          <Button variant="ghost" onClick={onClose}>关闭</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-card">
      <p className="text-sm text-[#1E3A5F]/70">{label}</p>
      <p className="tabular mt-1 text-2xl font-semibold text-[#1E3A5F]">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-[#1E3A5F]/70">{hint}</p> : null}
    </div>
  );
}
