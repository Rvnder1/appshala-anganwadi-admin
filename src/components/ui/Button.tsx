import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    leftIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
    primary:
        "bg-blue-600 text-white border border-blue-600 hover:bg-blue-700 hover:border-blue-700 shadow-2xs disabled:bg-blue-300 disabled:border-blue-300",
    secondary:
        "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-slate-900 shadow-2xs disabled:bg-slate-50 disabled:text-slate-400",
    ghost: "bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-300",
    danger:
        "bg-red-600 text-white border border-red-600 hover:bg-red-700 hover:border-red-700 shadow-2xs disabled:bg-red-300 disabled:border-red-300",
};

const sizeClasses: Record<ButtonSize, string> = {
    sm: "h-8 px-2.5 text-xs rounded-md gap-1.5",
    md: "h-9 px-3.5 text-sm rounded-md gap-2",
    lg: "h-10 px-4 text-sm rounded-md gap-2",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            variant = "secondary",
            size = "md",
            loading = false,
            disabled,
            leftIcon,
            className = "",
            children,
            type = "button",
            ...rest
        },
        ref,
    ) => {
        const isDisabled = Boolean(disabled || loading);
        return (
            <button
                ref={ref}
                type={type}
                disabled={isDisabled}
                className={`inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 disabled:cursor-not-allowed whitespace-nowrap ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
                {...rest}
            >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> : leftIcon}
                {children}
            </button>
        );
    },
);

Button.displayName = "Button";
