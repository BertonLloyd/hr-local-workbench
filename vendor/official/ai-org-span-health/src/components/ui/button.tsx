import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        jade: "bg-jade text-white hover:brightness-95",
        ink: "bg-ink text-paper hover:brightness-110",
        paper: "bg-paper text-ink hover:bg-white",
        outline: "border border-white/35 bg-transparent text-paper hover:bg-white/10",
        ghost: "border border-ink/20 bg-card text-ink hover:bg-paper",
        seal: "bg-seal text-white hover:brightness-95",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-10 px-3.5 text-sm",
      },
    },
    defaultVariants: { variant: "ink", size: "md" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
