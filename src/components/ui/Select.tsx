import { forwardRef, type SelectHTMLAttributes } from "react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
    hasError?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
    ({ hasError = false, className = "", children, ...rest }, ref) => {
        return (
            <select
                ref={ref}
                className={`block w-full h-9 rounded-md border bg-white px-3 text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500 ${
                    hasError
                        ? "border-red-300 focus:border-red-500 focus:ring-red-500/20"
                        : "border-slate-300 focus:border-blue-500 focus:ring-blue-500/20"
                } ${className}`}
                {...rest}
            >
                {children}
            </select>
        );
    },
);

Select.displayName = "Select";
