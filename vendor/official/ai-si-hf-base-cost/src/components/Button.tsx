import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "navy" | "ghost";

const styles: Record<Variant, string> = {
  primary: "bg-jade text-paper hover:brightness-95",
  navy: "bg-ink text-paper hover:brightness-110",
  ghost: "border border-ink bg-paper text-ink hover:border-jade",
};

export function Button({
  variant = "ghost",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      type="button"
      className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-left text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
    />
  );
}
