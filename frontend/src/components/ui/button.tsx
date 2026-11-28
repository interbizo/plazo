import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    const base =
      "inline-flex items-center justify-center font-medium rounded-ds-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";

    // Warna primary & outline mengikuti --color-primary (CMS), sehingga
    // perubahan warna tema dari Superadmin langsung konsisten di seluruh UI.
    // Warna status & efek mengikuti design system Plazo (token --ds-*).
    const variants = {
      primary:
        "bg-brand text-white shadow-ds-base hover:brightness-110 focus:ring-brand",
      secondary:
        "bg-ds-surface-secondary text-ds-text hover:bg-ds-disabled focus:ring-ds-border-secondary",
      outline:
        "border border-ds-border-secondary text-ds-text hover:bg-ds-surface-secondary focus:ring-brand",
      ghost:
        "text-ds-text hover:bg-ds-surface-secondary focus:ring-ds-border-secondary",
      danger: "bg-ds-error text-white hover:brightness-110 focus:ring-ds-error",
    };

    const sizes = {
      sm: "px-3 py-1.5 text-sm",
      md: "px-4 py-2 text-sm",
      lg: "px-6 py-3 text-base",
    };

    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
export { Button };
